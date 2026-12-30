import express from "express";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  timingSafeEqual,
  scrypt as derive,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import catalog from "./catalog.json" with { type: "json" };
import defaults from "./ads.json" with { type: "json" };

const scrypt = promisify(derive);
const random = () => randomBytes(32).toString("hex");
const digest = (v) => createHash("sha256").update(v).digest("hex");
const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { codeHttp: status });
};
const short = (n) => z.string().trim().min(1).max(n);
const allowedPath = (s) =>
  /^\/(?!\/)[^\\\s]*$/.test(s.replaceAll(" ", "%20")) ||
  /^https:\/\/(?:wa\.me|chat\.whatsapp\.com|digitalnova360\.pro|t\.me)\//i.test(
    s,
  );
const date = z.union([z.literal(""), z.iso.datetime()]);
export const adShape = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{1,64}$/),
    slot: z.enum(["modal", "portada", "panel"]),
    art: z.enum(["regalo", "arte", "nova"]),
    title: short(75),
    copy: short(185),
    cta: short(38),
    href: short(240).refine(allowedPath),
    start: date,
    end: date,
    repeat: z.enum(["sesion", "visita"]),
    enabled: z.boolean(),
    priority: z.number().int().min(0).max(999),
    revision: z.number().int().nonnegative(),
  })
  .refine((a) => !a.start || !a.end || Date.parse(a.start) < Date.parse(a.end));
export function activeAds(ads, now = Date.now()) {
  return ads
    .filter(
      (a) =>
        a.enabled &&
        (!a.start || Date.parse(a.start) <= now) &&
        (!a.end || Date.parse(a.end) > now),
    )
    .sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
}
export function setupApi({
  path = ":memory:",
  adminKey = random(),
  secure = false,
} = {}) {
  const db = new DatabaseSync(path);
  db.exec(`
 PRAGMA journal_mode=WAL;
 PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS members(id INTEGER PRIMARY KEY,name TEXT,email TEXT UNIQUE,salt TEXT,hash BLOB,balance INTEGER NOT NULL DEFAULT 0 CHECK(balance>=0));
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,member INTEGER REFERENCES members,admin INTEGER,expires INTEGER);
 CREATE TABLE IF NOT EXISTS ads(id TEXT PRIMARY KEY,body TEXT);
 CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY,member INTEGER REFERENCES members,product TEXT,variant INTEGER,price INTEGER,status TEXT,created INTEGER,renewal INTEGER);
 CREATE TABLE IF NOT EXISTS deposits(id INTEGER PRIMARY KEY,member INTEGER REFERENCES members,amount INTEGER,created INTEGER);
 CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY,member INTEGER REFERENCES members,channel TEXT,subject TEXT,body TEXT,parent INTEGER REFERENCES posts,created INTEGER);
 CREATE TABLE IF NOT EXISTS reviews(member INTEGER REFERENCES members,product TEXT,rating INTEGER,body TEXT,created INTEGER,PRIMARY KEY(member,product));
 CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY,member INTEGER REFERENCES members,subject TEXT,body TEXT,created INTEGER,reply TEXT);
 CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT);
 `);
  const run = (sql, ...v) => db.prepare(sql).run(...v);
  const get = (sql, ...v) => db.prepare(sql).get(...v);
  const all = (sql, ...v) => db.prepare(sql).all(...v);
  function transaction(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const r = fn();
      db.exec("COMMIT");
      return r;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  if (!get("SELECT 1 FROM settings WHERE key='initialized'"))
    transaction(() => {
      for (const a of defaults)
        run(
          "INSERT INTO ads VALUES(?,?)",
          a.id,
          JSON.stringify(adShape.parse(a)),
        );
      run("INSERT INTO settings VALUES('initialized','yes')");
    });
  const allAds = () =>
    all("SELECT body FROM ads")
      .map((a) => JSON.parse(a.body))
      .sort((a, b) => a.priority - b.priority);
  const remaining = (p, i) => {
    const n = p.plans[i].stock;
    return n === null
      ? null
      : Math.max(
          0,
          n -
            get(
              "SELECT count(*) n FROM orders WHERE product=? AND variant=?",
              p.id,
              i,
            ).n,
        );
  };
  const app = express.Router();
  app.use((q, r, next) => {
    r.setHeader("Cache-Control", "no-store");
    if (
      q.method !== "GET" &&
      (!q.is("application/json") ||
        q.headers["x-nova"] !== "1" ||
        (q.headers.origin && new URL(q.headers.origin).host !== q.headers.host))
    )
      return r.status(403).json({ error: "Petición no permitida" });
    next();
  });
  app.use(express.json({ limit: "16kb" }));
  app.use((q, r, next) => {
    q.token = digest(
      q.headers.cookie?.match(/(?:^|;\s*)nova=([a-f0-9]{64})(?:;|$)/)?.[1] ||
        "",
    );
    q.session = get(
      "SELECT * FROM sessions WHERE token=? AND expires>?",
      q.token,
      Date.now(),
    );
    q.uid = q.session?.member;
    next();
  });
  const admin = (q, r, next) => {
    if (!q.session?.admin) fail("Acceso reservado al panel", 403);
    next();
  };
  const member = (q, r, next) => {
    if (!q.uid) fail("Inicia sesión para continuar", 401);
    next();
  };
  function start(q, r, id, isAdmin = false) {
    const token = random(),
      ttl = 1000 * 60 * 60 * (isAdmin ? 4 : 24 * 7);
    run(
      "DELETE FROM sessions WHERE token=? OR expires<=?",
      q.token,
      Date.now(),
    );
    run(
      "INSERT INTO sessions VALUES(?,?,?,?)",
      digest(token),
      id,
      +isAdmin,
      Date.now() + ttl,
    );
    r.cookie("nova", token, {
      httpOnly: true,
      sameSite: "strict",
      secure,
      maxAge: ttl,
      path: "/",
    });
    r.json({ ok: true });
  }
  const attempts = new Map();
  function guard(q, r, next) {
    const ip = q.ip;
    const recent = (attempts.get(ip) || []).filter(
      (t) => t > Date.now() - 60000,
    );
    if (recent.length >= 15)
      fail("Espera un minuto antes de volver a intentar", 429);
    attempts.set(ip, [...recent, Date.now()]);
    next();
  }
  app.post("/account/:action", guard, async (q, r) => {
    const { action } = q.params;
    if (action === "panel") {
      if (
        !timingSafeEqual(
          Buffer.from(digest(short(200).parse(q.body.key))),
          Buffer.from(digest(adminKey)),
        )
      )
        fail("Clave incorrecta", 403);
      return start(q, r, q.uid || null, true);
    }
    const email = z.email().max(180).parse(q.body.email?.trim().toLowerCase());
    const secret = z.string().min(8).max(128).parse(q.body.password);
    const current = get("SELECT * FROM members WHERE email=?", email);
    const salt = current?.salt || random(),
      hash = await scrypt(secret, salt, 64);
    if (action === "registro") {
      const name = short(42).parse(q.body.name);
      const result = run(
        "INSERT OR IGNORE INTO members(name,email,salt,hash) VALUES(?,?,?,?)",
        name,
        email,
        salt,
        hash,
      );
      if (!result.changes) fail("Ya existe una cuenta con ese correo", 409);
      return start(q, r, result.lastInsertRowid);
    }
    if (
      action !== "ingresar" ||
      !current ||
      !timingSafeEqual(hash, current.hash)
    )
      fail("Correo o contraseña incorrectos", 401);
    start(q, r, current.id);
  });
  app.post("/exit", (q, r) => {
    run("DELETE FROM sessions WHERE token=?", q.token);
    r.clearCookie("nova", { path: "/" });
    r.json({ ok: true });
  });
  app.get("/store", (q, r) => {
    const user = q.uid
      ? get("SELECT id,name,email,balance FROM members WHERE id=?", q.uid)
      : null;
    const items = catalog.map((p) => ({
      ...p,
      plans: p.plans.map((v, i) => ({ ...v, stock: remaining(p, i) })),
    }));
    r.json({
      user,
      admin: !!q.session?.admin,
      ads: activeAds(allAds()),
      items,
      reviews: all(
        "SELECT m.name,r.product,r.rating,r.body FROM reviews r JOIN members m ON m.id=r.member ORDER BY created DESC LIMIT 500",
      ),
      orders: user
        ? all("SELECT * FROM orders WHERE member=? ORDER BY id DESC", q.uid)
        : [],
      deposits: user
        ? all("SELECT * FROM deposits WHERE member=? ORDER BY id DESC", q.uid)
        : [],
      tickets: user
        ? all("SELECT * FROM tickets WHERE member=? ORDER BY id DESC", q.uid)
        : [],
    });
  });
  app.post("/deposit", member, (q, r) => {
    const amount = z.number().int().min(100).max(20000).parse(q.body.amount);
    transaction(() => {
      run("UPDATE members SET balance=balance+? WHERE id=?", amount, q.uid);
      run(
        "INSERT INTO deposits(member,amount,created) VALUES(?,?,?)",
        q.uid,
        amount,
        Date.now(),
      );
    });
    r.json({ ok: true });
  });
  app.post("/order", member, (q, r) => {
    const { product, variant, renewal } = z
      .object({
        product: short(160),
        variant: z.number().int().min(0),
        renewal: z.number().int().positive().optional(),
      })
      .parse(q.body);
    const p = catalog.find((p) => p.id === product),
      v = p?.plans[variant];
    if (!v || !v.price) fail("Plan sin precio confirmado");
    const order = transaction(() => {
      if (
        renewal &&
        (!p.renew ||
          !get(
            "SELECT 1 FROM orders WHERE member=? AND id=? AND product=? AND status='Completado'",
            q.uid,
            renewal,
            p.id,
          ))
      )
        fail("Renovación no disponible");
      if (remaining(p, variant) === 0)
        fail("Se agotó el plan seleccionado", 409);
      if (
        !run(
          "UPDATE members SET balance=balance-? WHERE id=? AND balance>=?",
          v.price,
          q.uid,
          v.price,
        ).changes
      )
        fail("Saldo insuficiente", 409);
      return run(
        "INSERT INTO orders(member,product,variant,price,status,created,renewal) VALUES(?,?,?,?,?,?,?)",
        q.uid,
        product,
        variant,
        v.price,
        v.stock === null ? "En preparación" : "Completado",
        Date.now(),
        renewal || null,
      ).lastInsertRowid;
    });
    r.json({ order });
  });
  app.post("/review", member, (q, r) => {
    const { product, rating, body } = z
      .object({
        product: short(160),
        rating: z.number().int().min(1).max(5),
        body: short(600),
      })
      .parse(q.body);
    if (
      !get(
        "SELECT 1 FROM orders WHERE member=? AND product=? AND status='Completado'",
        q.uid,
        product,
      )
    )
      fail("Necesitas una compra completada", 403);
    run(
      "INSERT OR REPLACE INTO reviews VALUES(?,?,?,?,?)",
      q.uid,
      product,
      rating,
      body,
      Date.now(),
    );
    r.json({ ok: true });
  });
  app.get("/posts", (q, r) =>
    r.json(
      all(
        "SELECT p.*,m.name FROM posts p JOIN members m ON p.member=m.id ORDER BY p.id DESC LIMIT 500",
      ).reverse(),
    ),
  );
  app.post("/posts", member, (q, r) => {
    const { body, channel, parent, subject } = z
      .object({
        channel: z.enum(["General", "Ayuda y compras", "Novedades", "Chat"]),
        parent: z.number().int().positive().optional(),
        subject: z.string().trim().max(90).default(""),
        body: short(1200),
      })
      .parse(q.body);
    if (channel !== "Chat" && !parent && !subject) fail("Escribe un título");
    if (
      parent &&
      !get(
        "SELECT 1 FROM posts WHERE channel=? AND id=? AND parent IS NULL",
        channel,
        parent,
      )
    )
      fail("Tema no encontrado");
    if (/https?:|www\.|@|(?:\d[ -]?){8}/i.test(body + subject))
      fail("Evita enlaces y datos de contacto en la comunidad");
    run(
      "INSERT INTO posts(member,channel,subject,body,parent,created) VALUES(?,?,?,?,?,?)",
      q.uid,
      channel,
      subject,
      body,
      parent || null,
      Date.now(),
    );
    r.json({ ok: true });
  });
  app.post("/tickets", member, (q, r) => {
    run(
      "INSERT INTO tickets(member,subject,body,created) VALUES(?,?,?,?)",
      q.uid,
      short(100).parse(q.body.subject),
      short(1600).parse(q.body.body),
      Date.now(),
    );
    r.json({ ok: true });
  });
  app.get("/panel", admin, (q, r) =>
    r.json({
      ads: allAds(),
      orders: all(
        "SELECT * FROM orders WHERE status='En preparación' ORDER BY id DESC",
      ),
      tickets: all(
        "SELECT * FROM tickets WHERE reply IS NULL ORDER BY id DESC",
      ),
    }),
  );
  app.post("/panel/ad", admin, (q, r) => {
    const a = adShape.parse(q.body);
    const old = allAds().find((v) => v.id === a.id);
    if (a.revision !== (old?.revision || 0))
      fail("El anuncio cambió, vuelve a abrir el panel", 409);
    a.revision++;
    run("INSERT OR REPLACE INTO ads VALUES(?,?)", a.id, JSON.stringify(a));
    r.json({ ok: true });
  });
  app.post("/panel/remove", admin, (q, r) => {
    run("DELETE FROM ads WHERE id=?", short(64).parse(q.body.id));
    r.json({ ok: true });
  });
  app.post("/panel/answer", admin, (q, r) => {
    run(
      "UPDATE tickets SET reply=? WHERE id=?",
      short(1200).parse(q.body.reply),
      z.number().int().parse(q.body.id),
    );
    r.json({ ok: true });
  });
  app.post("/panel/complete", admin, (q, r) => {
    run(
      "UPDATE orders SET status='Completado' WHERE id=?",
      z.number().int().parse(q.body.id),
    );
    r.json({ ok: true });
  });
  app.use((q, r) => r.status(404).json({ error: "Ruta desconocida" }));
  app.use((err, q, r, next) => {
    if (r.headersSent) return next(err);
    if (err instanceof z.ZodError || err.status === 400)
      return r
        .status(400)
        .json({ error: "Comprueba los campos, la dirección y las fechas" });
    if (!err.codeHttp) console.error(err.message);
    r.status(err.codeHttp || 500).json({
      error: err.codeHttp ? err.message : "No se pudo completar la operación",
    });
  });
  return { app, db };
}
