import express from "express";
import { timingSafeEqual, scrypt as derive } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { z } from "zod";
import { createCore } from "./core.mjs";
import { openStore } from "./db.mjs";
import {
  DAY,
  HOUR,
  appOf,
  createVault,
  digest,
  fail,
  paymentApps,
  random,
  readPayment,
} from "./util.mjs";

const appFile = fileURLToPath(
  new URL("../movil/nova-pagos.apk", import.meta.url),
);
const scrypt = promisify(derive);
const same = (a, b) => timingSafeEqual(Buffer.from(a), Buffer.from(b));

// ---------- Formas de entrada ----------
const text = (n, min = 1) => z.string().trim().min(min).max(n);
const maybe = (n) => z.string().trim().max(n).default("");
const id = z.number().int().positive();
const cents = z.number().int().min(0).max(5_000_000);
const when = z.number().int().positive().nullable();
const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[^\d+]/g, ""))
  .pipe(z.string().regex(/^(\+?\d{7,15})?$/));
const allowedPath = (s) =>
  /^\/(?!\/)[^\\\s]*$/.test(s.replaceAll(" ", "%20")) ||
  /^https:\/\/(?:wa\.me|chat\.whatsapp\.com|digitalnova360\.pro|digitalstreaming\.pro|t\.me)\//i.test(
    s,
  );
const date = z.union([z.literal(""), z.iso.datetime()]);
export const adShape = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{1,64}$/),
    slot: z.enum(["modal", "portada", "panel"]),
    art: z.enum([
      "nova",
      "musica",
      "edicion",
      "cursos",
      "saldo",
      "comunidad",
      "regalo",
    ]),
    word: maybe(14),
    title: text(75),
    copy: text(185),
    cta: text(38),
    href: text(240).refine(allowedPath),
    start: date,
    end: date,
    repeat: z.enum(["sesion", "visita"]),
    enabled: z.boolean(),
    priority: z.number().int().min(0).max(999),
    revision: z.number().int().nonnegative(),
  })
  .refine((a) => !a.start || !a.end || Date.parse(a.start) < Date.parse(a.end));
const linesShape = z
  .array(
    z.union([
      z.object({ combo: id, note: maybe(120) }),
      z.object({
        plan: id,
        qty: z.number().int().min(1).max(10),
        note: maybe(120),
      }),
    ]),
  )
  .min(1)
  .max(12);
const accountShape = z.object({
  id: id.optional(),
  product: text(160),
  pool: maybe(20),
  supplier: id.nullable(),
  login: text(160),
  password: text(160),
  cost: cents,
  expires: when,
  note: maybe(400),
  profiles: z
    .array(z.object({ id: id.optional(), label: text(40), pin: maybe(20) }))
    .min(1)
    .max(12),
});
const autoShape = z.object({
  on: z.boolean(),
  to: maybe(120),
  holder: maybe(60),
});
const configShape = z.object({
  whatsapp: z.string().regex(/^\d{8,15}$/),
  group: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(200)]),
  auto: z.object({
    yape: autoShape.extend({
      to: z
        .string()
        .trim()
        .regex(/^(9\d{8})?$/),
      mode: z.enum(["codigo", "monto"]),
    }),
    binance: autoShape,
    paypal: autoShape,
  }),
  methods: z
    .array(
      z
        .object({
          id: z.string().regex(/^[a-z]{2,20}$/),
          name: text(40),
          detail: maybe(300),
          on: z.boolean(),
        })
        .refine((m) => !m.on || m.detail),
    )
    .max(8),
  packs: z
    .array(z.object({ amount: cents.min(100), bonus: cents.min(1) }))
    .max(6),
  minTopup: cents.min(100),
  maxTopup: cents.min(100),
  rate: z.number().int().min(100).max(2000),
  graceHours: z.number().int().min(0).max(240),
  remindDays: z.number().int().min(1).max(15),
  supplierDays: z.number().int().min(1).max(30),
  resellerDiscount: z.number().int().min(0).max(80),
  resellerFee: cents,
});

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
  secret = adminKey,
  secure = false,
  demo = false,
  clock = Date.now,
} = {}) {
  const store = openStore(path);
  const vault = createVault(secret);
  const core = createCore({ store, vault, clock });
  const { run, get, all, tx } = store;
  const { now, config } = core;
  const allAds = () =>
    all("SELECT body FROM ads")
      .map((a) => JSON.parse(a.body))
      .sort((a, b) => a.priority - b.priority);

  const app = express.Router();
  const attempts = new Map();
  const guard = (max) => (q, r, next) => {
    const key = max + q.ip;
    const recent = (attempts.get(key) || []).filter(
      (t) => t > Date.now() - 60000,
    );
    if (recent.length >= max)
      fail("Espera un minuto antes de volver a intentar", 429);
    attempts.set(key, [...recent, Date.now()]);
    if (attempts.size > 5000) attempts.clear();
    next();
  };

  // ---------- Receptor de pagos: lo llama el teléfono, no el navegador ----------
  const phoneOnly = (q, r, next) => {
    const sent = String(
      q.headers["x-nova-key"] ||
        q.headers.authorization?.replace(/^Bearer\s+/i, "") ||
        "",
    );
    const hook = core.readKey("hook");
    if (!hook?.key || !same(digest(sent), hook.key))
      fail("Clave de conexión incorrecta", 401);
    next();
  };
  app.post(
    "/hook/pago",
    guard(120),
    phoneOnly,
    express.json({ limit: "16kb" }),
    express.urlencoded({ extended: false, limit: "16kb" }),
    (q, r) => {
      const b = q.body ?? {};
      const kind = appOf(String(b.app ?? b.package ?? ""));
      if (!kind) fail("App no reconocida");
      const message = [
        b.title ?? b.titulo,
        b.text ?? b.texto ?? b.message ?? b.body,
      ]
        .filter((v) => typeof v === "string")
        .join(" ")
        .slice(0, 1000);
      r.json(
        core.receivePayment(kind, message, String(b.id ?? "").slice(0, 120)),
      );
    },
  );
  app.post(
    "/hook/estado",
    guard(60),
    phoneOnly,
    express.json({ limit: "4kb" }),
    (q, r) => {
      core.beat(
        z
          .object({
            device: maybe(60),
            android: z.number().int().min(0).max(100).default(0),
            access: z.boolean().default(true),
            pending: z.number().int().min(0).max(100000).default(0),
          })
          .parse(q.body ?? {}),
      );
      r.json({ ok: true });
    },
  );

  app.use((q, r, next) => {
    r.setHeader("Cache-Control", "no-store");
    if (
      q.method !== "GET" &&
      (!q.is("application/json") ||
        q.headers["x-nova"] !== "1" ||
        (q.headers.origin &&
          URL.parse(q.headers.origin)?.host !== q.headers.host))
    )
      return r.status(403).json({ error: "Petición no permitida" });
    next();
  });
  app.use(express.json({ limit: "32kb" }));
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
    q.member = q.session?.member
      ? get("SELECT * FROM members WHERE id=? AND blocked=0", q.session.member)
      : null;
    q.uid = q.member?.id;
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
  const reseller = (q, r, next) => {
    if (!core.isReseller(q.member)) fail("Activa tu cuenta de revendedor", 403);
    next();
  };

  // ---------- Sesión ----------
  function start(q, r, uid, isAdmin = false) {
    const token = random();
    const ttl = HOUR * (isAdmin ? 8 : 24 * 14);
    run("DELETE FROM sessions WHERE token=?", q.token);
    run(
      "INSERT INTO sessions VALUES(?,?,?,?)",
      digest(token),
      uid,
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
  const hashOf = (password, salt) => scrypt(password, salt, 64);
  app.post("/account/:action", guard(15), async (q, r) => {
    const { action } = q.params;
    if (action === "panel") {
      if (!same(digest(text(200).parse(q.body.key)), digest(adminKey)))
        fail("Clave incorrecta", 403);
      return start(q, r, q.uid || null, true);
    }
    const email = z.email().max(180).parse(q.body.email?.trim().toLowerCase());
    const password = z.string().min(8).max(128).parse(q.body.password);
    const current = get("SELECT * FROM members WHERE email=?", email);
    const salt = current?.salt || random();
    const hash = await hashOf(password, salt);
    if (action === "registro") {
      const name = text(42, 2).parse(q.body.name);
      const result = run(
        "INSERT OR IGNORE INTO members(name,email,phone,salt,hash,created) VALUES(?,?,?,?,?,?)",
        name,
        email,
        phone.parse(q.body.phone ?? ""),
        salt,
        hash,
        now(),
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
    if (current.blocked)
      fail("Tu cuenta está suspendida, escríbenos por WhatsApp", 403);
    start(q, r, current.id);
  });
  app.post("/exit", (q, r) => {
    run("DELETE FROM sessions WHERE token=?", q.token);
    r.clearCookie("nova", { path: "/" });
    r.json({ ok: true });
  });
  app.post("/profile", member, async (q, r) => {
    const {
      name,
      phone: tel,
      password,
      current,
    } = z
      .object({
        name: text(42, 2),
        phone,
        password: z
          .union([z.literal(""), z.string().min(8).max(128)])
          .default(""),
        current: z.string().max(128).default(""),
      })
      .parse(q.body);
    if (password) {
      if (!timingSafeEqual(await hashOf(current, q.member.salt), q.member.hash))
        fail("La contraseña actual no coincide", 403);
      const salt = random();
      run(
        "UPDATE members SET salt=?,hash=? WHERE id=?",
        salt,
        await hashOf(password, salt),
        q.uid,
      );
      run("DELETE FROM sessions WHERE member=? AND token<>?", q.uid, q.token);
    }
    run("UPDATE members SET name=?,phone=? WHERE id=?", name, tel, q.uid);
    r.json({ ok: true });
  });

  // ---------- Tienda ----------
  function catalogFor(viewer) {
    const c = config();
    const plans = all(
      "SELECT * FROM plans WHERE enabled=1 ORDER BY days,price",
    );
    return all("SELECT * FROM products WHERE enabled=1 ORDER BY position").map(
      (p) => ({
        id: p.id,
        category: p.category,
        name: p.name,
        description: p.description,
        rules: JSON.parse(p.rules),
        ask: p.ask,
        instant: p.delivery === "stock",
        renew: !!p.renew,
        sales:
          p.sales +
          get("SELECT count(*) n FROM accesses WHERE product=?", p.id).n,
        plans: plans
          .filter((v) => v.product === p.id)
          .map((v) => ({
            id: v.id,
            label: v.label,
            days: v.days,
            list: v.price,
            price: core.priceFor(v, viewer, c),
            stock:
              p.delivery === "stock" ? core.freeProfiles(p.id, v.pool) : null,
          })),
      }),
    );
  }
  function combosFor(viewer) {
    const c = config();
    return all("SELECT * FROM combos WHERE enabled=1 ORDER BY id")
      .map((combo) => {
        const plans = core.comboPlans(combo.id);
        const needed = {};
        const left = plans
          .filter((v) => v.delivery === "stock")
          .map((v) => {
            const key = v.product + "/" + v.pool;
            needed[key] = (needed[key] ?? 0) + 1;
            return { key, free: core.freeProfiles(v.product, v.pool) };
          });
        return {
          id: combo.id,
          name: combo.name,
          description: combo.description,
          price: Math.min(
            combo.price,
            plans.reduce((t, v) => t + core.priceFor(v, viewer, c), 0),
          ),
          list: plans.reduce((t, v) => t + v.price, 0),
          ask: plans.find((v) => v.ask)?.ask ?? "",
          ready: plans.length > 1 && left.every((l) => l.free >= needed[l.key]),
          items: plans.map((v) => ({
            product: v.product,
            name: v.name,
            label: v.label,
          })),
        };
      })
      .filter((combo) => combo.items.length > 1);
  }
  const accessSql = `SELECT x.*,p.name,p.renew renewable,p.delivery kind,v.label,v.days,v.price list,v.reseller vr,
    f.label profile_label,f.pin,a.login,a.secret,a.updated,c.name client_name,c.phone client_phone
    FROM accesses x JOIN products p ON p.id=x.product JOIN plans v ON v.id=x.plan
    LEFT JOIN profiles f ON f.id=x.profile LEFT JOIN accounts a ON a.id=f.account LEFT JOIN clients c ON c.id=x.client
    WHERE x.member=? ORDER BY x.state='terminado', x.ends IS NOT NULL, x.ends, x.id DESC LIMIT 400`;
  const showAccess = (viewer, c) => (x) => ({
    id: x.id,
    order: x.order_id,
    product: x.product,
    name: x.name,
    label: x.label,
    days: x.days,
    combo: x.combo,
    state: x.state,
    starts: x.starts,
    ends: x.ends,
    renew: x.renew,
    renewable: !!x.renewable,
    price: x.price,
    renewPrice: core.priceFor({ price: x.list, reseller: x.vr }, viewer, c),
    note: x.note,
    todo: !!x.todo,
    created: x.created,
    client: x.client,
    clientName: x.client_name,
    clientPhone: x.client_phone,
    resale: x.resale,
    credentials:
      x.state !== "activo"
        ? null
        : x.profile
          ? {
              login: x.login,
              password: vault.open(x.secret),
              profile: x.profile_label,
              pin: vault.open(x.pin),
              updated: x.updated,
            }
          : { text: vault.open(x.delivery) },
  });
  app.get("/store", (q, r) => {
    const m = q.member;
    const c = config();
    const mine = m && {
      accesses: all(accessSql, m.id).map(showAccess(m, c)),
      orders: all(
        "SELECT id,kind,total,discount,detail,created FROM orders WHERE member=? ORDER BY id DESC LIMIT 100",
        m.id,
      ),
      ledger: all(
        "SELECT id,amount,kind,detail,balance,created FROM ledger WHERE member=? ORDER BY id DESC LIMIT 100",
        m.id,
      ),
      topups: all(
        "SELECT id,amount,bonus,method,mode,pay,currency,code,state,created FROM topups WHERE member=? ORDER BY id DESC LIMIT 30",
        m.id,
      ),
      tickets: all(
        "SELECT id,access,subject,body,reply,created FROM tickets WHERE member=? ORDER BY id DESC LIMIT 50",
        m.id,
      ),
      notices: all(
        "SELECT id,title,body,href,seen,created FROM notices WHERE member=? ORDER BY id DESC LIMIT 30",
        m.id,
      ),
    };
    r.json({
      user: m && {
        id: m.id,
        name: m.name,
        email: m.email,
        phone: m.phone,
        balance: m.balance,
        reseller: m.reseller,
        resellerUntil: m.reseller_until,
        active: core.isReseller(m),
      },
      admin: !!q.session?.admin,
      demo,
      items: catalogFor(m),
      combos: combosFor(m),
      ads: activeAds(allAds()),
      reviews: all(
        "SELECT m.name,r.product,r.rating,r.body FROM reviews r JOIN members m ON m.id=r.member ORDER BY r.created DESC LIMIT 500",
      ),
      mine: mine || null,
      config: {
        whatsapp: c.whatsapp,
        group: c.group,
        auto: Object.entries(c.auto)
          .filter(([, v]) => v.on && v.to)
          .map(([key, v]) => ({
            id: key,
            name: paymentApps[key].name,
            currency: paymentApps[key].currency,
            to: v.to,
            holder: v.holder,
            mode: v.mode ?? "monto",
          })),
        rate: c.rate,
        methods: c.methods.filter((x) => x.on),
        packs: c.packs,
        minTopup: c.minTopup,
        maxTopup: c.maxTopup,
        graceHours: c.graceHours,
        resellerDiscount: c.resellerDiscount,
        resellerFee: c.resellerFee,
      },
    });
  });
  app.post("/quote", guard(90), (q, r) => {
    const { subtotal, discount, total } = core.quote(
      q.member,
      linesShape.parse(q.body.lines),
      maybe(24).parse(q.body.coupon),
    );
    r.json({ subtotal, discount, total });
  });
  app.post("/order", member, (q, r) =>
    r.json(
      core.place(
        q.uid,
        linesShape.parse(q.body.lines),
        maybe(24).parse(q.body.coupon),
      ),
    ),
  );
  app.post("/access/renew", member, (q, r) =>
    r.json(core.renew(id.parse(q.body.id), q.uid)),
  );
  app.post("/access/mode", member, (q, r) => {
    core.setRenew(
      id.parse(q.body.id),
      z.enum(["manual", "auto", "no"]).parse(q.body.mode),
      q.uid,
    );
    r.json({ ok: true });
  });
  app.post("/topup", member, (q, r) => {
    const { amount, method, code } = z
      .object({ amount: cents, method: text(20), code: maybe(40) })
      .parse(q.body);
    r.json(core.requestTopup(q.uid, amount, method, code));
  });
  app.post("/topup/code", member, guard(20), (q, r) =>
    r.json(
      core.confirmTopup(
        id.parse(q.body.id),
        q.uid,
        z
          .string()
          .regex(/^\d{3}$/)
          .parse(q.body.code),
      ),
    ),
  );
  app.post("/notices/seen", member, (q, r) => {
    run("UPDATE notices SET seen=1 WHERE member=?", q.uid);
    r.json({ ok: true });
  });
  app.post("/review", member, (q, r) => {
    const { product, rating, body } = z
      .object({
        product: text(160),
        rating: z.number().int().min(1).max(5),
        body: text(600),
      })
      .parse(q.body);
    if (
      !get(
        "SELECT 1 FROM accesses WHERE member=? AND product=? AND starts IS NOT NULL",
        q.uid,
        product,
      )
    )
      fail("Necesitas una compra entregada", 403);
    run(
      "INSERT OR REPLACE INTO reviews VALUES(?,?,?,?,?)",
      q.uid,
      product,
      rating,
      body,
      now(),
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
  app.post("/posts", member, guard(20), (q, r) => {
    const { body, channel, parent, subject } = z
      .object({
        channel: z.enum(["General", "Ayuda y compras", "Novedades", "Chat"]),
        parent: id.optional(),
        subject: maybe(90),
        body: text(1200),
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
      now(),
    );
    r.json({ ok: true });
  });
  app.post("/tickets", member, guard(20), (q, r) => {
    const { subject, body, access } = z
      .object({ subject: text(100), body: text(1600), access: id.optional() })
      .parse(q.body);
    if (
      access &&
      !get("SELECT 1 FROM accesses WHERE id=? AND member=?", access, q.uid)
    )
      fail("Acceso no encontrado", 404);
    run(
      "INSERT INTO tickets(member,access,subject,body,created) VALUES(?,?,?,?,?)",
      q.uid,
      access || null,
      subject,
      body,
      now(),
    );
    r.json({ ok: true });
  });

  // ---------- Revendedores ----------
  app.post("/reseller/request", member, (q, r) => {
    if (["aprobado", "activo"].includes(q.member.reseller))
      fail("Tu cuenta ya está aprobada", 409);
    const { phone: tel, note } = z
      .object({ phone, note: maybe(400) })
      .parse(q.body);
    if (!tel) fail("Escribe tu número de WhatsApp");
    run(
      "UPDATE members SET reseller='pendiente',phone=?,reseller_note=? WHERE id=?",
      tel,
      note,
      q.uid,
    );
    core.log("revendedor", q.member.name + " quiere ser revendedor");
    r.json({ ok: true });
  });
  app.post("/reseller/activate", member, (q, r) => {
    core.activateReseller(q.uid);
    r.json({ ok: true });
  });
  app.get("/reseller", member, reseller, (q, r) =>
    r.json({
      clients: all(
        "SELECT id,name,phone,note,created FROM clients WHERE reseller=? ORDER BY name COLLATE NOCASE",
        q.uid,
      ),
      resales: all(
        "SELECT s.id,s.access,s.client,s.price,s.cost,s.created,p.name product,c.name client_name FROM resales s JOIN accesses x ON x.id=s.access JOIN products p ON p.id=x.product LEFT JOIN clients c ON c.id=s.client WHERE s.reseller=? ORDER BY s.id DESC LIMIT 500",
        q.uid,
      ),
    }),
  );
  app.post("/reseller/client", member, reseller, (q, r) => {
    const c = z
      .object({ id: id.optional(), name: text(60), phone, note: maybe(300) })
      .parse(q.body);
    if (c.id) {
      if (
        !run(
          "UPDATE clients SET name=?,phone=?,note=? WHERE id=? AND reseller=?",
          c.name,
          c.phone,
          c.note,
          c.id,
          q.uid,
        ).changes
      )
        fail("Cliente no encontrado", 404);
      return r.json({ id: c.id });
    }
    r.json({
      id: Number(
        run(
          "INSERT INTO clients(reseller,name,phone,note,created) VALUES(?,?,?,?,?)",
          q.uid,
          c.name,
          c.phone,
          c.note,
          now(),
        ).lastInsertRowid,
      ),
    });
  });
  app.post("/reseller/assign", member, reseller, (q, r) => {
    const b = z
      .object({ access: id, client: id.nullable(), price: cents })
      .parse(q.body);
    core.assignClient(b.access, q.uid, b.client, b.price);
    r.json({ ok: true });
  });

  // ---------- Panel ----------
  const panel = express.Router();
  app.use("/panel", admin, panel);
  panel.get("/", (q, r) => {
    const c = config();
    const hook = core.readKey("hook");
    const profiles = all(
      "SELECT f.id,f.account,f.label,f.state,x.id access,x.ends,x.renew,m.name member,m.phone FROM profiles f LEFT JOIN accesses x ON x.profile=f.id AND x.state='activo' LEFT JOIN members m ON m.id=x.member ORDER BY f.id",
    );
    r.json({
      now: now(),
      config: c,
      demo,
      hook: {
        ready: !!hook?.key,
        seen: hook?.seen ?? null,
        created: hook?.created ?? null,
        device: hook?.device ?? "",
        android: hook?.android ?? 0,
        access: hook?.access ?? true,
        pending: hook?.pending ?? 0,
        hidden: hook?.hidden ?? null,
      },
      finance: core.finance(),
      products: all(
        "SELECT id,category,name,description,delivery,renew,ask,enabled FROM products ORDER BY position",
      ).map((p) => ({
        ...p,
        plans: all(
          "SELECT id,label,days,price,reseller,pool,enabled FROM plans WHERE product=? ORDER BY days,price",
          p.id,
        ).map((v) => ({
          ...v,
          stock:
            p.delivery === "stock" ? core.freeProfiles(p.id, v.pool) : null,
        })),
      })),
      accounts: all(
        "SELECT a.id,a.product,a.pool,a.supplier,a.login,a.cost,a.bought,a.expires,a.state,a.rotate,a.note,a.updated,p.name,s.name supplier_name,s.phone supplier_phone FROM accounts a JOIN products p ON p.id=a.product LEFT JOIN suppliers s ON s.id=a.supplier WHERE a.state<>'cerrada' ORDER BY a.expires IS NULL,a.expires",
      ).map((a) => ({
        ...a,
        profiles: profiles.filter((f) => f.account === a.id),
      })),
      suppliers: all(
        "SELECT s.*,(SELECT count(*) FROM accounts a WHERE a.supplier=s.id AND a.state<>'cerrada') accounts,(SELECT coalesce(sum(amount),0) FROM expenses e WHERE e.supplier=s.id) spent FROM suppliers s ORDER BY s.name",
      ),
      accesses: all(
        "SELECT x.id,x.member,x.product,x.combo,x.price,x.note,x.starts,x.ends,x.renew,x.state,x.todo,x.created,p.name,p.delivery kind,v.label,m.name member_name,m.phone,f.label profile,f.account FROM accesses x JOIN products p ON p.id=x.product JOIN plans v ON v.id=x.plan JOIN members m ON m.id=x.member LEFT JOIN profiles f ON f.id=x.profile WHERE x.state<>'terminado' ORDER BY x.ends IS NOT NULL,x.ends LIMIT 1500",
      ),
      orders: all(
        "SELECT o.id,o.kind,o.total,o.discount,o.detail,o.created,m.name member_name,c.code coupon FROM orders o JOIN members m ON m.id=o.member LEFT JOIN coupons c ON c.id=o.coupon ORDER BY o.id DESC LIMIT 300",
      ),
      topups: all(
        "SELECT t.*,m.name member_name,m.phone FROM topups t JOIN members m ON m.id=t.member ORDER BY t.state IN ('esperando','revision') DESC,t.id DESC LIMIT 200",
      ),
      payments: all(
        "SELECT id,app,payer,amount,currency,code,raw,state,topup,received FROM payments ORDER BY state IN ('libre','ilegible') DESC,id DESC LIMIT 100",
      ),
      members: all(
        "SELECT m.id,m.name,m.email,m.phone,m.balance,m.blocked,m.reseller,m.reseller_note,m.reseller_until,m.discount,m.created,(SELECT count(*) FROM accesses x WHERE x.member=m.id AND x.state='activo') active,(SELECT coalesce(sum(total),0) FROM orders o WHERE o.member=m.id) spent FROM members m ORDER BY m.id DESC LIMIT 1000",
      ),
      combos: all("SELECT * FROM combos ORDER BY id").map((x) => ({
        ...x,
        plans: core.comboPlans(x.id).map((v) => v.id),
      })),
      coupons: all(
        "SELECT c.*,(SELECT count(*) FROM orders o WHERE o.coupon=c.id) used FROM coupons c ORDER BY c.id DESC",
      ),
      expenses: all(
        "SELECT e.*,s.name supplier_name FROM expenses e LEFT JOIN suppliers s ON s.id=e.supplier ORDER BY e.id DESC LIMIT 100",
      ),
      events: all("SELECT * FROM events ORDER BY id DESC LIMIT 40"),
      tickets: all(
        "SELECT t.*,m.name member_name,m.phone FROM tickets t JOIN members m ON m.id=t.member ORDER BY t.reply IS NOT NULL,t.id DESC LIMIT 200",
      ),
      ads: allAds(),
    });
  });
  const ok = (r, value) => r.json(value ?? { ok: true });
  const body = (shape) => (q) => z.object(shape).parse(q.body);
  const one = body({ id });

  panel.get("/account/:id", (q, r) => {
    const a = get(
      "SELECT * FROM accounts WHERE id=?",
      id.parse(Number(q.params.id)),
    );
    if (!a) fail("Cuenta no encontrada", 404);
    ok(r, {
      id: a.id,
      login: a.login,
      password: vault.open(a.secret),
      profiles: all(
        "SELECT id,label,pin,state FROM profiles WHERE account=? ORDER BY id",
        a.id,
      ).map((f) => ({ ...f, pin: vault.open(f.pin) })),
    });
  });
  panel.post("/account", (q, r) =>
    ok(r, core.saveAccount(accountShape.parse(q.body))),
  );
  panel.post("/account/fail", (q, r) => ok(r, core.failAccount(one(q).id)));
  panel.post("/account/close", (q, r) => ok(r, core.closeAccount(one(q).id)));
  panel.post("/account/extend", (q, r) => {
    const b = body({ id, days: z.number().int().min(1).max(730), cost: cents })(
      q,
    );
    ok(r, core.extendAccount(b.id, b.days, b.cost));
  });
  panel.post("/account/rotated", (q, r) => {
    run("UPDATE accounts SET rotate=0 WHERE id=?", one(q).id);
    ok(r);
  });
  panel.post("/supplier", (q, r) => {
    const s = body({
      id: id.optional(),
      name: text(60),
      phone,
      note: maybe(300),
    })(q);
    if (s.id)
      run(
        "UPDATE suppliers SET name=?,phone=?,note=? WHERE id=?",
        s.name,
        s.phone,
        s.note,
        s.id,
      );
    else
      run(
        "INSERT INTO suppliers(name,phone,note,created) VALUES(?,?,?,?)",
        s.name,
        s.phone,
        s.note,
        now(),
      );
    ok(r);
  });
  panel.post("/access/release", (q, r) =>
    ok(r, core.release(one(q).id, "liberado desde el panel")),
  );
  panel.post("/access/cancel", (q, r) => ok(r, core.cancel(one(q).id)));
  panel.post("/access/mode", (q, r) => {
    const b = body({ id, mode: z.enum(["manual", "auto", "no"]) })(q);
    ok(r, core.setRenew(b.id, b.mode));
  });
  panel.post("/access/deliver", (q, r) => {
    const b = body({ id, text: maybe(1500) })(q);
    const x = get("SELECT state FROM accesses WHERE id=?", b.id);
    if (x?.state === "preparando" && !b.text)
      fail("Escribe los datos de entrega");
    ok(r, core.deliver(b.id, b.text));
  });
  panel.post("/topup/approve", (q, r) =>
    ok(
      r,
      tx(() => core.credit(one(q).id)),
    ),
  );
  panel.post("/topup/reject", (q, r) => ok(r, core.rejectTopup(one(q).id)));
  panel.post("/payment/assign", (q, r) => {
    const b = body({ id, member: id, amount: cents.nullable().default(null) })(
      q,
    );
    ok(r, core.assignPayment(b.id, b.member, b.amount));
  });
  panel.post("/payment/discard", (q, r) => {
    run(
      "UPDATE payments SET state='descartado' WHERE id=? AND state IN ('libre','ilegible','repetido')",
      one(q).id,
    );
    ok(r);
  });
  panel.get("/app", (q, r) => {
    if (!existsSync(appFile)) fail("Genera el APK con npm run apk", 404);
    r.download(appFile, "nova-pagos.apk");
  });
  panel.post("/hook/key", (q, r) => ok(r, { key: core.newHookKey() }));
  panel.post("/hook/read", (q, r) => {
    const b = body({ app: z.enum(Object.keys(paymentApps)), text: text(1000) })(
      q,
    );
    ok(r, {
      ...readPayment(b.app, b.text),
      currency: paymentApps[b.app].currency,
    });
  });
  panel.post("/product", (q, r) => {
    const p = body({
      id: text(160),
      name: text(80),
      description: text(300),
      ask: maybe(80),
      renew: z.boolean(),
      enabled: z.boolean(),
      plans: z
        .array(
          z.object({
            id: id.optional(),
            label: text(60),
            days: z.number().int().min(1).max(3650),
            price: cents.min(50),
            reseller: cents.min(50).nullable(),
            pool: maybe(20),
            enabled: z.boolean(),
          }),
        )
        .max(12),
    })(q);
    tx(() => {
      if (
        !run(
          "UPDATE products SET name=?,description=?,ask=?,renew=?,enabled=? WHERE id=?",
          p.name,
          p.description,
          p.ask,
          +p.renew,
          +p.enabled,
          p.id,
        ).changes
      )
        fail("Producto no encontrado", 404);
      for (const v of p.plans)
        if (v.id)
          run(
            "UPDATE plans SET label=?,days=?,price=?,reseller=?,pool=?,enabled=? WHERE id=? AND product=?",
            v.label,
            v.days,
            v.price,
            v.reseller,
            v.pool,
            +v.enabled,
            v.id,
            p.id,
          );
        else
          run(
            "INSERT INTO plans(product,label,days,price,reseller,pool,enabled) VALUES(?,?,?,?,?,?,?)",
            p.id,
            v.label,
            v.days,
            v.price,
            v.reseller,
            v.pool,
            +v.enabled,
          );
    });
    ok(r);
  });
  panel.post("/combo", (q, r) => {
    const c = body({
      id: id.optional(),
      name: text(60),
      description: maybe(160),
      price: cents.min(50),
      enabled: z.boolean(),
      plans: z.array(id).min(2).max(6),
    })(q);
    tx(() => {
      let key = c.id;
      if (key)
        run(
          "UPDATE combos SET name=?,description=?,price=?,enabled=? WHERE id=?",
          c.name,
          c.description,
          c.price,
          +c.enabled,
          key,
        );
      else
        key = Number(
          run(
            "INSERT INTO combos(name,description,price,enabled) VALUES(?,?,?,?)",
            c.name,
            c.description,
            c.price,
            +c.enabled,
          ).lastInsertRowid,
        );
      run("DELETE FROM combo_items WHERE combo=?", key);
      for (const v of new Set(c.plans))
        run("INSERT INTO combo_items VALUES(?,?)", key, v);
    });
    ok(r);
  });
  panel.post("/coupon", (q, r) => {
    const c = body({
      id: id.optional(),
      code: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9-]{3,24}$/),
      kind: z.enum(["porcentaje", "monto"]),
      value: z.number().int().positive(),
      minimum: cents,
      max_uses: z.number().int().min(0).max(100000),
      audience: z.enum(["todos", "clientes", "revendedores"]),
      ends: when,
      enabled: z.boolean(),
    })(q);
    if (c.kind === "porcentaje" && c.value > 90)
      fail("El descuento máximo es 90%");
    if (get("SELECT 1 FROM coupons WHERE code=? AND id<>?", c.code, c.id ?? 0))
      fail("Ya existe un cupón con ese código", 409);
    const v = [
      c.code,
      c.kind,
      c.value,
      c.minimum,
      c.max_uses,
      c.audience,
      c.ends,
      +c.enabled,
    ];
    if (c.id)
      run(
        "UPDATE coupons SET code=?,kind=?,value=?,minimum=?,max_uses=?,audience=?,ends=?,enabled=? WHERE id=?",
        ...v,
        c.id,
      );
    else
      run(
        "INSERT INTO coupons(code,kind,value,minimum,max_uses,audience,ends,enabled) VALUES(?,?,?,?,?,?,?,?)",
        ...v,
      );
    ok(r);
  });
  panel.post("/member/balance", (q, r) => {
    const b = body({
      id,
      amount: z
        .number()
        .int()
        .min(-1_000_000)
        .max(1_000_000)
        .refine((n) => n !== 0),
      detail: text(100),
    })(q);
    tx(() => {
      core.move(b.id, b.amount, "ajuste", b.detail);
      core.log("ajuste", b.detail);
    });
    ok(r);
  });
  panel.post("/member/block", (q, r) => {
    const b = body({ id, blocked: z.boolean() })(q);
    run("UPDATE members SET blocked=? WHERE id=?", +b.blocked, b.id);
    if (b.blocked) run("DELETE FROM sessions WHERE member=? AND admin=0", b.id);
    ok(r);
  });
  panel.post("/member/password", async (q, r) => {
    const { id: key } = one(q);
    const password = random(5);
    const salt = random();
    if (
      !run(
        "UPDATE members SET salt=?,hash=? WHERE id=?",
        salt,
        await hashOf(password, salt),
        key,
      ).changes
    )
      fail("Cliente no encontrado", 404);
    run("DELETE FROM sessions WHERE member=? AND admin=0", key);
    ok(r, { password });
  });
  panel.post("/member/reseller", (q, r) => {
    const b = body({
      id,
      state: z.enum(["", "aprobado"]),
      discount: z.number().int().min(0).max(80).nullable(),
    })(q);
    const m = get("SELECT * FROM members WHERE id=?", b.id);
    if (!m) fail("Cliente no encontrado", 404);
    tx(() => {
      const keep = b.state && m.reseller === "activo";
      run(
        "UPDATE members SET reseller=?,discount=? WHERE id=?",
        keep ? "activo" : b.state,
        b.discount,
        b.id,
      );
      if (!b.state || keep) return;
      // Sin cuota mensual la cuenta queda activa al aprobarla
      if (!config().resellerFee) core.activateReseller(b.id);
      core.notify(
        b.id,
        "Ya eres revendedor de Nova360",
        "Entra a tu gestor para ver tus precios",
        "/revendedores",
      );
    });
    ok(r);
  });
  panel.post("/config", (q, r) => {
    const c = configShape.parse(q.body);
    if (c.minTopup > c.maxTopup) fail("La recarga mínima supera a la máxima");
    core.writeKey("config", c);
    ok(r);
  });
  panel.post("/ad", (q, r) => {
    const a = adShape.parse(q.body);
    const old = allAds().find((v) => v.id === a.id);
    if (a.revision !== (old?.revision || 0))
      fail("El anuncio cambió, vuelve a abrir el panel", 409);
    a.revision++;
    run("INSERT OR REPLACE INTO ads VALUES(?,?)", a.id, JSON.stringify(a));
    ok(r);
  });
  panel.post("/ad/remove", (q, r) => {
    run("DELETE FROM ads WHERE id=?", text(64).parse(q.body.id));
    ok(r);
  });
  panel.post("/ticket", (q, r) => {
    const b = body({ id, reply: text(1200) })(q);
    const t = get("SELECT * FROM tickets WHERE id=?", b.id);
    if (!t) fail("Consulta no encontrada", 404);
    run("UPDATE tickets SET reply=? WHERE id=?", b.reply, b.id);
    core.notify(t.member, "Respondimos tu consulta", t.subject, "/soporte");
    ok(r);
  });
  panel.post("/post/remove", (q, r) => {
    const { id: key } = one(q);
    tx(() => {
      run("DELETE FROM posts WHERE parent=?", key);
      run("DELETE FROM posts WHERE id=?", key);
    });
    ok(r);
  });
  panel.post("/sweep", (q, r) => ok(r, core.sweep()));
  // Solo en la demostración: imita el aviso que enviaría el teléfono
  if (demo)
    app.post("/demo/pago", member, (q, r) => {
      const t = get(
        "SELECT * FROM topups WHERE id=? AND member=? AND state='esperando'",
        id.parse(q.body.id),
        q.uid,
      );
      if (!t) fail("La recarga ya no está abierta", 409);
      const code = z
        .string()
        .regex(/^\d{3}$/)
        .parse(q.body.code);
      const sum = (t.pay / 100).toFixed(2);
      ok(
        r,
        core.receivePayment(
          t.method,
          {
            yape: `Yape! ${q.member.name} te envió un pago por S/ ${sum}. El cód. de seguridad es: ${code}`,
            binance: `Pago recibido Has recibido ${sum} USDT de ${q.member.name}`,
            paypal: `${q.member.name} te envió $${sum} USD`,
          }[t.method],
        ),
      );
    });

  app.use((q, r) => r.status(404).json({ error: "Ruta desconocida" }));
  app.use((err, q, r, next) => {
    if (r.headersSent) return next(err);
    if (err instanceof z.ZodError || err.status === 400)
      return r.status(400).json({ error: "Revisa los campos del formulario" });
    if (!err.codeHttp) console.error(err);
    r.status(err.codeHttp || 500).json({
      error: err.codeHttp ? err.message : "No se pudo completar la operación",
    });
  });
  return { app, db: store.db, core, DAY };
}
