import catalog from "./catalog.json" with { type: "json" };
import defaultAds from "./ads.json" with { type: "json" };
import { digest, random } from "./cifrado.mjs";
import {
  DAY,
  HOUR,
  dayStart,
  fail,
  monthStart,
  paymentApps,
  readPayment,
} from "./util.mjs";

export const baseConfig = {
  whatsapp: "51935268806",
  group: "https://chat.whatsapp.com/JAyrd51QcDQDjjcWqVC4p6",
  auto: {
    // "codigo" pide los 3 dígitos del comprobante, "monto" cobra céntimos únicos
    yape: { on: false, to: "", holder: "", mode: "codigo" },
    binance: { on: false, to: "", holder: "" },
    paypal: { on: false, to: "", holder: "" },
  },
  methods: [
    { id: "plin", name: "Plin", detail: "", on: false },
    {
      id: "transferencia",
      name: "Transferencia bancaria",
      detail: "",
      on: false,
    },
  ],
  packs: [
    { amount: 3000, bonus: 500 },
    { amount: 5000, bonus: 1000 },
  ],
  minTopup: 500,
  maxTopup: 100000,
  rate: 350,
  graceHours: 24,
  remindDays: 3,
  supplierDays: 5,
  resellerDiscount: 15,
  resellerFee: 0,
};
const soles = (n) => "S/ " + (n / 100).toFixed(2);
const TRIES = 5;

export function createCore({ store, vault, clock = Date.now }) {
  const { run, get, all, tx } = store;
  const now = clock;

  // ---------- Configuración ----------
  const readKey = (key) => {
    const row = get("SELECT value FROM settings WHERE key=?", key);
    return row ? JSON.parse(row.value) : null;
  };
  const writeKey = (key, value) =>
    run(
      "INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      key,
      JSON.stringify(value),
    );
  const config = () => ({ ...baseConfig, ...readKey("config") });
  const first = !readKey("initialized");
  if (first)
    tx(() => {
      catalog.forEach((p, i) => {
        run(
          "INSERT INTO products(id,category,name,description,rules,ask,delivery,renew,sales,position) VALUES(?,?,?,?,?,?,?,?,?,?)",
          p.id,
          p.category,
          p.name,
          p.description,
          JSON.stringify(p.rules),
          p.ask,
          p.delivery,
          +p.renew,
          p.sales,
          i,
        );
        for (const v of p.plans)
          run(
            "INSERT INTO plans(product,label,days,price,pool) VALUES(?,?,?,?,?)",
            p.id,
            v.label,
            v.days,
            v.price,
            v.pool,
          );
      });
      writeKey("initialized", true);
    });
  const saveAd = (a) =>
    run("INSERT OR REPLACE INTO ads VALUES(?,?)", a.id, JSON.stringify(a));
  // Los anuncios guardados pasan a carteles una sola vez, los editados conservan su texto
  if (!readKey("carteles"))
    tx(() => {
      const art = ({ art, href }) => {
        if (art !== "arte") return art === "nova" ? "musica" : art;
        if (/curso/i.test(href)) return "cursos";
        return /edici/i.test(href) ? "edicion" : "nova";
      };
      for (const { body } of all("SELECT body FROM ads")) {
        const a = JSON.parse(body);
        const same = a.revision === 1 && defaultAds.find((d) => d.id === a.id);
        saveAd(same || { ...a, art: art(a), word: "" });
      }
      for (const a of defaultAds) if (first || a.id === "musica") saveAd(a);
      writeKey("carteles", true);
    });
  // El de la comunidad deja su lugar al de revendedores, si nadie lo editó
  if (!readKey("revende"))
    tx(() => {
      const old = get("SELECT body FROM ads WHERE id='grupo'");
      if (old && JSON.parse(old.body).revision === 1) {
        run("DELETE FROM ads WHERE id='grupo'");
        saveAd(defaultAds.find((a) => a.id === "revende"));
      }
      writeKey("revende", true);
    });
  // La ventana de entrada pasa a la promoción de recargas, si nadie la editó
  if (!readKey("recarga"))
    tx(() => {
      const old = get("SELECT body FROM ads WHERE id='entrada'");
      if (!first && old && JSON.parse(old.body).revision === 1)
        saveAd(defaultAds.find((a) => a.id === "entrada"));
      writeKey("recarga", true);
    });

  const log = (kind, detail) =>
    run(
      "INSERT INTO events(kind,detail,created) VALUES(?,?,?)",
      kind,
      detail,
      now(),
    );
  const notify = (member, title, body, href = "/mis-compras") =>
    run(
      "INSERT INTO notices(member,title,body,href,created) VALUES(?,?,?,?,?)",
      member,
      title,
      body,
      href,
      now(),
    );
  const productName = (id) =>
    get("SELECT name FROM products WHERE id=?", id)?.name ?? id;

  // ---------- Saldo ----------
  function move(member, amount, kind, detail) {
    const r = run(
      "UPDATE members SET balance=balance+? WHERE id=? AND balance+?>=0",
      amount,
      member,
      amount,
    );
    if (!r.changes) fail("Saldo insuficiente", 409);
    const { balance } = get("SELECT balance FROM members WHERE id=?", member);
    run(
      "INSERT INTO ledger(member,amount,kind,detail,balance,created) VALUES(?,?,?,?,?,?)",
      member,
      amount,
      kind,
      detail,
      balance,
      now(),
    );
  }

  // ---------- Precios ----------
  const isReseller = (m) =>
    m?.reseller === "activo" && (!m.reseller_until || m.reseller_until > now());
  function priceFor(plan, member, c = config()) {
    if (!isReseller(member)) return plan.price;
    if (plan.reseller !== null) return Math.min(plan.reseller, plan.price);
    const off = member.discount ?? c.resellerDiscount;
    return Math.round((plan.price * (100 - off)) / 1000) * 10;
  }
  const comboPlans = (id) =>
    all(
      "SELECT v.*,p.name,p.delivery,p.ask FROM combo_items i JOIN plans v ON v.id=i.plan JOIN products p ON p.id=v.product WHERE i.combo=? ORDER BY p.position",
      id,
    );
  const freeProfiles = (product, pool) =>
    get(
      "SELECT count(*) n FROM profiles f JOIN accounts a ON a.id=f.account WHERE a.product=? AND a.pool=? AND a.state='activa' AND f.state='libre' AND (a.expires IS NULL OR a.expires>?)",
      product,
      pool,
      now(),
    ).n;

  function couponFor(code, member, subtotal) {
    const c = get(
      "SELECT * FROM coupons WHERE code=? AND enabled=1",
      code.trim().toUpperCase(),
    );
    if (!c || (c.ends && c.ends <= now())) fail("El cupón no está vigente");
    const used = (sql, ...v) =>
      get("SELECT count(*) n FROM orders WHERE coupon=?" + sql, c.id, ...v).n;
    if (c.max_uses && used("") >= c.max_uses) fail("El cupón se agotó");
    if (member && used(" AND member=?", member.id))
      fail("Ya usaste este cupón");
    if (c.audience === "revendedores" && !isReseller(member))
      fail("Este cupón es para revendedores");
    if (c.audience === "clientes" && isReseller(member))
      fail("Este cupón es para clientes");
    if (subtotal < c.minimum) fail("El cupón aplica desde " + soles(c.minimum));
    const discount =
      c.kind === "porcentaje"
        ? Math.round((subtotal * c.value) / 100)
        : c.value;
    return { id: c.id, code: c.code, discount: Math.min(discount, subtotal) };
  }

  function quote(member, lines, code = "") {
    const c = config();
    const items = [];
    let subtotal = 0;
    for (const line of lines) {
      const note = line.note?.trim() || "";
      if (line.combo) {
        const combo = get(
          "SELECT * FROM combos WHERE id=? AND enabled=1",
          line.combo,
        );
        const plans = combo ? comboPlans(combo.id) : [];
        if (plans.length < 2) fail("El combo ya no está disponible", 409);
        const sum = plans.reduce((t, v) => t + v.price, 0);
        const price = Math.min(
          combo.price,
          plans.reduce((t, v) => t + priceFor(v, member, c), 0),
        );
        let left = price;
        plans.forEach((v, i) => {
          if (v.ask && !note) fail("Completa: " + v.ask.toLowerCase());
          // El precio del combo se reparte según el valor de cada plan
          const part =
            i === plans.length - 1
              ? left
              : Math.round((price * v.price) / sum / 10) * 10;
          left -= part;
          items.push({ plan: v, price: part, note, combo: combo.id });
        });
        subtotal += price;
      } else {
        const v = get(
          "SELECT v.*,p.name,p.delivery,p.ask FROM plans v JOIN products p ON p.id=v.product WHERE v.id=? AND v.enabled=1 AND p.enabled=1",
          line.plan,
        );
        if (!v) fail("El plan ya no está disponible", 409);
        if (v.ask && !note) fail("Completa: " + v.ask.toLowerCase());
        const price = priceFor(v, member, c);
        for (let i = 0; i < line.qty; i++)
          items.push({ plan: v, price, note, combo: null });
        subtotal += price * line.qty;
      }
    }
    const coupon = code ? couponFor(code, member, subtotal) : null;
    const discount = coupon?.discount ?? 0;
    return { items, subtotal, discount, total: subtotal - discount, coupon };
  }

  // ---------- Compras y accesos ----------
  function takeProfile(plan) {
    const f = get(
      "SELECT f.id FROM profiles f JOIN accounts a ON a.id=f.account WHERE a.product=? AND a.pool=? AND a.state='activa' AND f.state='libre' AND (a.expires IS NULL OR a.expires>?) ORDER BY a.expires IS NOT NULL, a.expires DESC, f.id LIMIT 1",
      plan.product,
      plan.pool,
      now(),
    );
    if (!f) fail("Se agotó " + productName(plan.product), 409);
    run("UPDATE profiles SET state='ocupado' WHERE id=?", f.id);
    return f.id;
  }

  const place = (memberId, lines, code) =>
    tx(() => {
      const member = get("SELECT * FROM members WHERE id=?", memberId);
      const q = quote(member, lines, code);
      const detail = [...new Set(q.items.map((i) => i.plan.name))].join(", ");
      if (member.balance < q.total) fail("Saldo insuficiente", 409);
      const order = Number(
        run(
          "INSERT INTO orders(member,kind,subtotal,discount,total,coupon,detail,created) VALUES(?,?,?,?,?,?,?,?)",
          memberId,
          "compra",
          q.subtotal,
          q.discount,
          q.total,
          q.coupon?.id ?? null,
          detail,
          now(),
        ).lastInsertRowid,
      );
      if (q.total) move(memberId, -q.total, "compra", detail);
      const accesses = q.items.map(({ plan, price, note, combo }) => {
        const stock = plan.delivery === "stock";
        return Number(
          run(
            "INSERT INTO accesses(order_id,member,product,plan,combo,profile,price,note,starts,ends,state,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
            order,
            memberId,
            plan.product,
            plan.id,
            combo,
            stock ? takeProfile(plan) : null,
            price,
            note,
            stock ? now() : null,
            stock ? now() + plan.days * DAY : null,
            stock ? "activo" : "preparando",
            now(),
          ).lastInsertRowid,
        );
      });
      log(
        "venta",
        member.name + " compró " + detail + " por " + soles(q.total),
      );
      return { order, accesses, total: q.total };
    });

  const accessOf = (id, member) => {
    const x = get("SELECT * FROM accesses WHERE id=?", id);
    if (!x || (member && x.member !== member))
      fail("Acceso no encontrado", 404);
    return x;
  };

  const renew = (id, memberId, auto = false) =>
    tx(() => {
      const x = accessOf(id, memberId);
      if (x.state !== "activo") fail("Este acceso ya terminó", 409);
      const p = get("SELECT * FROM products WHERE id=?", x.product);
      const v = get("SELECT * FROM plans WHERE id=? AND enabled=1", x.plan);
      if (!p.renew || !v) fail("Este producto no admite renovación");
      const member = get("SELECT * FROM members WHERE id=?", x.member);
      const price = priceFor(v, member);
      move(x.member, -price, "renovacion", p.name);
      run(
        "INSERT INTO orders(member,kind,subtotal,discount,total,detail,created) VALUES(?,?,?,0,?,?,?)",
        x.member,
        "renovacion",
        price,
        price,
        p.name,
        now(),
      );
      const ends = Math.max(now(), x.ends) + v.days * DAY;
      run(
        "UPDATE accesses SET ends=?,price=?,renew=?,reminded=0,todo=? WHERE id=?",
        ends,
        price,
        auto || x.renew === "auto" ? "auto" : "manual",
        +(p.delivery === "manual"),
        id,
      );
      if (x.client && x.resale !== null)
        run(
          "INSERT INTO resales(reseller,access,client,price,cost,created) VALUES(?,?,?,?,?,?)",
          x.member,
          id,
          x.client,
          x.resale,
          price,
          now(),
        );
      log("renovacion", member.name + " renovó " + p.name);
      return { ends, price };
    });

  function setRenew(id, mode, member) {
    const x = accessOf(id, member);
    if (x.state !== "activo") fail("Este acceso ya terminó", 409);
    run("UPDATE accesses SET renew=? WHERE id=?", mode, id);
  }

  // El perfil vuelve al stock y la cuenta madre queda marcada para cambiar su clave
  const release = (id, reason = "venció") =>
    tx(() => {
      const x = accessOf(id);
      if (x.state === "terminado") fail("Este acceso ya terminó", 409);
      const name = productName(x.product);
      run(
        "UPDATE accesses SET state='terminado',profile=NULL,todo=0,delivery='' WHERE id=?",
        id,
      );
      if (x.profile) {
        const f = get("SELECT * FROM profiles WHERE id=?", x.profile);
        run("UPDATE profiles SET state='libre' WHERE id=?", f.id);
        run("UPDATE accounts SET rotate=rotate+1 WHERE id=?", f.account);
        log("stock", f.label + " de " + name + " volvió al stock, " + reason);
      } else log("stock", "Terminó un acceso de " + name + ", " + reason);
      notify(
        x.member,
        "Terminó tu acceso a " + name,
        "Puedes comprarlo otra vez cuando quieras",
        "/producto/" + x.product,
      );
    });

  const deliver = (id, text) =>
    tx(() => {
      const x = accessOf(id);
      if (x.state === "terminado") fail("Este acceso ya terminó", 409);
      const v = get("SELECT * FROM plans WHERE id=?", x.plan);
      const first = x.state === "preparando";
      run(
        "UPDATE accesses SET delivery=?,todo=0,state='activo',starts=?,ends=? WHERE id=?",
        text ? vault.seal(text) : x.delivery,
        first ? now() : x.starts,
        first ? now() + v.days * DAY : x.ends,
        id,
      );
      notify(
        x.member,
        (first ? "Tu " : "Actualizamos tu ") + productName(x.product),
        first ? "Ya puedes ver los datos de acceso" : "Revisa los datos nuevos",
      );
    });

  const cancel = (id) =>
    tx(() => {
      const x = accessOf(id);
      if (x.state !== "preparando") fail("Solo se anulan pedidos pendientes");
      const name = productName(x.product);
      // Con cupón se devuelve la parte realmente pagada
      const o = get("SELECT * FROM orders WHERE id=?", x.order_id);
      const paid = o.subtotal
        ? Math.round((x.price * o.total) / o.subtotal)
        : 0;
      run("UPDATE accesses SET state='terminado' WHERE id=?", id);
      if (paid) move(x.member, paid, "devolucion", name);
      notify(
        x.member,
        "Devolvimos tu pago de " + name,
        soles(paid) + " ya está en tu billetera",
        "/billetera",
      );
      log("devolucion", name + " por " + soles(paid));
    });

  // ---------- Cuentas madre ----------
  const holders = (account) =>
    all(
      "SELECT x.id,x.member,x.ends,x.renew,x.product,x.plan,f.id profile,f.label,m.name,m.phone FROM accesses x JOIN profiles f ON f.id=x.profile JOIN members m ON m.id=x.member WHERE f.account=? AND x.state='activo'",
      account,
    );

  const saveAccount = (input) =>
    tx(() => {
      const before = input.id
        ? get("SELECT * FROM accounts WHERE id=?", input.id)
        : null;
      if (input.id && !before) fail("Cuenta no encontrada", 404);
      const product = get(
        "SELECT * FROM products WHERE id=? AND delivery='stock'",
        input.product,
      );
      if (!product) fail("El producto no usa cuentas madre");
      let id = input.id;
      const keyChanged =
        !!before &&
        (before.login !== input.login ||
          vault.open(before.secret) !== input.password);
      if (before) {
        if (
          (before.product !== input.product || before.pool !== input.pool) &&
          holders(id).length
        )
          fail(
            "La cuenta tiene clientes activos, no puede cambiar de producto",
          );
        run(
          "UPDATE accounts SET product=?,pool=?,supplier=?,login=?,secret=?,cost=?,expires=?,note=?,rotate=?,updated=? WHERE id=?",
          input.product,
          input.pool,
          input.supplier,
          input.login,
          vault.seal(input.password),
          input.cost,
          input.expires,
          input.note,
          keyChanged ? 0 : before.rotate,
          now(),
          id,
        );
      } else {
        id = Number(
          run(
            "INSERT INTO accounts(product,pool,supplier,login,secret,cost,bought,expires,note,updated) VALUES(?,?,?,?,?,?,?,?,?,?)",
            input.product,
            input.pool,
            input.supplier,
            input.login,
            vault.seal(input.password),
            input.cost,
            now(),
            input.expires,
            input.note,
            now(),
          ).lastInsertRowid,
        );
        if (input.cost)
          run(
            "INSERT INTO expenses(supplier,account,amount,detail,created) VALUES(?,?,?,?,?)",
            input.supplier,
            id,
            input.cost,
            "Compra de " + product.name,
            now(),
          );
      }
      const old = all("SELECT * FROM profiles WHERE account=?", id);
      const changed = new Set();
      const kept = new Set();
      for (const f of input.profiles) {
        const prev = old.find((o) => o.id === f.id);
        if (f.id && !prev) fail("Perfil no encontrado", 404);
        if (prev) {
          kept.add(prev.id);
          if (vault.open(prev.pin) !== f.pin || prev.label !== f.label)
            changed.add(prev.id);
          run(
            "UPDATE profiles SET label=?,pin=? WHERE id=?",
            f.label,
            vault.seal(f.pin),
            prev.id,
          );
        } else
          run(
            "INSERT INTO profiles(account,label,pin) VALUES(?,?,?)",
            id,
            f.label,
            vault.seal(f.pin),
          );
      }
      for (const f of old)
        if (!kept.has(f.id)) {
          if (f.state === "ocupado")
            fail(f.label + " tiene un cliente activo, no se puede quitar");
          run("UPDATE accesses SET profile=NULL WHERE profile=?", f.id);
          run("DELETE FROM profiles WHERE id=?", f.id);
        }
      // Los clientes leen la cuenta madre, así que el cambio les llega solo
      const affected = holders(id).filter(
        (h) => keyChanged || changed.has(h.profile),
      );
      for (const h of affected)
        notify(
          h.member,
          "Cambiaron los datos de " + product.name,
          "Entra a Mis compras para ver la clave y el PIN actuales",
        );
      if (before && affected.length)
        log(
          "clave",
          product.name + ", " + affected.length + " clientes actualizados",
        );
      return { id, affected };
    });

  const failAccount = (id) =>
    tx(() => {
      const a = get("SELECT * FROM accounts WHERE id=?", id);
      if (!a) fail("Cuenta no encontrada", 404);
      run("UPDATE accounts SET state='caida',updated=? WHERE id=?", now(), id);
      const name = productName(a.product);
      let moved = 0;
      const pending = [];
      for (const h of holders(id)) {
        if (!freeProfiles(a.product, a.pool)) {
          pending.push(h);
          continue;
        }
        const target = takeProfile(a);
        run("UPDATE accesses SET profile=? WHERE id=?", target, h.id);
        run("UPDATE profiles SET state='libre' WHERE id=?", h.profile);
        notify(
          h.member,
          "Te movimos a otra cuenta de " + name,
          "Tu fecha de vencimiento no cambia, revisa los datos nuevos",
        );
        moved++;
      }
      log("caida", name + ", " + moved + " clientes reubicados");
      return { moved, pending };
    });

  const extendAccount = (id, days, cost) =>
    tx(() => {
      const a = get("SELECT * FROM accounts WHERE id=?", id);
      if (!a || a.state === "cerrada") fail("Cuenta no encontrada", 404);
      const expires = Math.max(now(), a.expires ?? 0) + days * DAY;
      run(
        "UPDATE accounts SET expires=?,cost=?,state='activa',updated=? WHERE id=?",
        expires,
        cost,
        now(),
        id,
      );
      if (cost)
        run(
          "INSERT INTO expenses(supplier,account,amount,detail,created) VALUES(?,?,?,?,?)",
          a.supplier,
          id,
          cost,
          "Renovación de " + productName(a.product),
          now(),
        );
      return { expires };
    });

  const closeAccount = (id) =>
    tx(() => {
      if (holders(id).length)
        fail("Reubica o libera a los clientes activos primero", 409);
      run(
        "UPDATE accounts SET state='cerrada',updated=? WHERE id=?",
        now(),
        id,
      );
    });

  // ---------- Recargas y pagos automáticos ----------
  const bonusFor = (amount) =>
    config()
      .packs.filter((p) => p.amount <= amount)
      .sort((a, b) => b.amount - a.amount)[0]?.bonus ?? 0;
  const toSoles = (amount, currency) =>
    currency === "PEN" ? amount : Math.round((amount * config().rate) / 100);
  const symbol = { PEN: "S/ ", USD: "US$ ", USDT: "USDT " };
  const priced = (amount, currency) =>
    symbol[currency] + (amount / 100).toFixed(2);

  // Suma centavos hasta que ninguna recarga reciente del mismo método pida ese monto
  function uniquePay(method, base) {
    for (let extra = 1; extra < 100; extra++)
      if (
        !get(
          "SELECT 1 FROM topups WHERE method=? AND pay=? AND created>?",
          method,
          base + extra,
          now() - 2 * DAY,
        )
      )
        return base + extra;
    fail("Hay muchas recargas de ese monto, prueba con otro", 409);
  }

  function requestTopup(member, amount, method, code = "") {
    const c = config();
    if (amount < c.minTopup || amount > c.maxTopup)
      fail("Recarga entre " + soles(c.minTopup) + " y " + soles(c.maxTopup));
    const auto = c.auto[method];
    if (auto ? !auto.on : !c.methods.some((m) => m.on && m.id === method))
      fail("Este método no está disponible");
    if (!auto && code.length < 4) fail("Escribe el número de operación");
    return tx(() => {
      // Una sola recarga automática abierta por cliente y método
      if (auto)
        run(
          "UPDATE topups SET state='vencida',closed=? WHERE member=? AND method=? AND state='esperando'",
          now(),
          member,
          method,
        );
      const currency = auto ? paymentApps[method].currency : "PEN";
      const mode = !auto ? "manual" : (auto.mode ?? "monto");
      const base =
        currency === "PEN" ? amount : Math.ceil((amount * 100) / c.rate);
      const pay = mode === "monto" ? uniquePay(method, base) : base;
      const id = Number(
        run(
          "INSERT INTO topups(member,amount,bonus,method,mode,pay,currency,code,state,created) VALUES(?,?,?,?,?,?,?,?,?,?)",
          member,
          mode === "monto" ? toSoles(pay, currency) : amount,
          bonusFor(amount),
          method,
          mode,
          pay,
          currency,
          auto ? "" : code,
          auto ? "esperando" : "revision",
          now(),
        ).lastInsertRowid,
      );
      if (!auto) log("recarga", "Recarga por revisar de " + soles(amount));
      return { id, pay, currency, mode };
    });
  }

  function credit(topup, payment = null) {
    const t = get("SELECT * FROM topups WHERE id=?", topup);
    if (!t || !["esperando", "revision"].includes(t.state))
      fail("La recarga ya se procesó", 409);
    run(
      "UPDATE topups SET state='acreditada',closed=?,note=? WHERE id=?",
      now(),
      payment?.payer ?? "",
      topup,
    );
    if (payment)
      run(
        "UPDATE payments SET state='usado',topup=? WHERE id=?",
        topup,
        payment.id,
      );
    move(
      t.member,
      t.amount,
      "recarga",
      paymentApps[t.method]?.name ??
        config().methods.find((m) => m.id === t.method)?.name ??
        t.method,
    );
    if (t.bonus) move(t.member, t.bonus, "bono", "Bono por recarga");
    notify(
      t.member,
      "Tu saldo ya está disponible",
      "Acreditamos " + soles(t.amount + t.bonus),
      "/billetera",
    );
    log("recarga", soles(t.amount) + " acreditados");
  }

  // Une una recarga con su pago solo si coinciden sin dudas:
  // por monto único, o por monto y código de seguridad de Yape
  function settle(app, amount, code) {
    const topups = all(
      "SELECT * FROM topups WHERE method=? AND state='esperando' AND pay=? AND (mode='monto' OR (mode='codigo' AND code<>'' AND code=?))",
      app,
      amount,
      code ?? "",
    );
    const pairs = topups.flatMap((t) =>
      all(
        "SELECT * FROM payments WHERE app=? AND state='libre' AND amount=? AND (?='monto' OR code=?) AND received>=? AND received>?",
        app,
        amount,
        t.mode,
        t.code,
        t.mode === "monto" ? t.created : t.created - 2 * HOUR,
        now() - DAY,
      ).map((p) => [t, p]),
    );
    if (!pairs.length) return false;
    if (pairs.length > 1) {
      for (const [t] of pairs)
        run("UPDATE topups SET state='revision' WHERE id=?", t.id);
      log(
        "recarga",
        "Pagos iguales en " + paymentApps[app].name + ", revísalos",
      );
      return false;
    }
    credit(pairs[0][0].id, pairs[0][1]);
    return true;
  }

  const confirmTopup = (id, member, code) =>
    tx(() => {
      const t = get("SELECT * FROM topups WHERE id=? AND member=?", id, member);
      if (!t || t.mode !== "codigo" || t.state !== "esperando")
        fail("La recarga ya no está abierta", 409);
      // El código tiene 3 dígitos: el límite de intentos evita adivinar pagos ajenos
      const spent = get(
        "SELECT coalesce(sum(tries),0) n FROM topups WHERE member=? AND state<>'acreditada' AND tried>?",
        member,
        now() - DAY,
      ).n;
      if (t.code !== code) {
        if (t.tries >= TRIES || spent >= TRIES * 2)
          fail("Demasiados intentos, escríbenos por WhatsApp", 429);
        run(
          "UPDATE topups SET code=?,tries=tries+1,tried=? WHERE id=?",
          code,
          now(),
          id,
        );
      }
      return { credited: settle(t.method, t.pay, code) };
    });

  const rejectTopup = (id) =>
    tx(() => {
      const t = get("SELECT * FROM topups WHERE id=?", id);
      if (!t || !["esperando", "revision"].includes(t.state))
        fail("La recarga ya se procesó", 409);
      run("UPDATE topups SET state='rechazada',closed=? WHERE id=?", now(), id);
      notify(
        t.member,
        "No pudimos validar tu recarga",
        "Escríbenos si ya realizaste el pago de " + priced(t.pay, t.currency),
        "/billetera",
      );
    });

  // ---------- Teléfono que reenvía los avisos ----------
  function newHookKey() {
    const key = random(24);
    writeKey("hook", { key: digest(key), created: now(), seen: null });
    return key;
  }
  // El teléfono reporta cada 15 minutos si sigue con acceso a las notificaciones
  const beat = (info = {}) =>
    writeKey("hook", { ...readKey("hook"), ...info, seen: now() });

  function receivePayment(app, text, ref = "") {
    const y = readPayment(app, text);
    beat(
      y.state === "oculto"
        ? { hidden: now() }
        : y.state === "libre"
          ? { hidden: null }
          : {},
    );
    if (["oculto", "ignorado"].includes(y.state)) {
      if (y.state === "oculto")
        log("telefono", "Android ocultó un aviso de " + paymentApps[app].name);
      return { state: y.state };
    }
    return tx(() => {
      if (ref && get("SELECT 1 FROM payments WHERE ref=?", ref))
        return { state: "repetido" };
      // El mismo texto en pocos minutos es un aviso repetido, no otro pago
      const again = get(
        "SELECT 1 FROM payments WHERE app=? AND raw=? AND received>?",
        app,
        text,
        now() - 10 * 60000,
      );
      run(
        "INSERT INTO payments(app,ref,payer,amount,currency,code,raw,state,received) VALUES(?,?,?,?,?,?,?,?,?)",
        app,
        ref || null,
        y.payer,
        y.amount,
        paymentApps[app].currency,
        y.code,
        text,
        again ? "repetido" : y.state,
        now(),
      );
      if (again) return { state: "repetido" };
      if (y.state === "ilegible") {
        log("recarga", "Revisa un aviso de " + paymentApps[app].name);
        return { state: "ilegible" };
      }
      return {
        state: settle(app, y.amount, y.code) ? "acreditado" : "en espera",
      };
    });
  }
  const assignPayment = (id, member, amount = null) =>
    tx(() => {
      const y = get("SELECT * FROM payments WHERE id=?", id);
      if (!y || !["libre", "ilegible", "repetido"].includes(y.state))
        fail("Este pago ya se usó", 409);
      const pay = y.amount ?? amount;
      if (!pay) fail("Escribe el monto del pago");
      const value = toSoles(pay, y.currency);
      const t = Number(
        run(
          "INSERT INTO topups(member,amount,bonus,method,mode,pay,currency,code,state,created) VALUES(?,?,?,?,'manual',?,?,?,'revision',?)",
          member,
          value,
          bonusFor(value),
          y.app,
          pay,
          y.currency,
          y.code ?? "",
          now(),
        ).lastInsertRowid,
      );
      credit(t, y);
    });

  // ---------- Revendedores ----------
  const activateReseller = (id) =>
    tx(() => {
      const m = get("SELECT * FROM members WHERE id=?", id);
      if (!["aprobado", "activo"].includes(m.reseller))
        fail("Tu solicitud aún no está aprobada", 403);
      const { resellerFee } = config();
      if (m.reseller === "activo" && !m.reseller_until)
        fail("Tu cuenta de revendedor ya está activa");
      if (resellerFee)
        move(id, -resellerFee, "membresia", "Revendedor 30 días");
      run(
        "UPDATE members SET reseller='activo',reseller_until=? WHERE id=?",
        resellerFee ? Math.max(now(), m.reseller_until ?? 0) + 30 * DAY : null,
        id,
      );
    });
  const assignClient = (id, reseller, client, resale) =>
    tx(() => {
      const x = accessOf(id, reseller);
      if (
        client &&
        !get(
          "SELECT 1 FROM clients WHERE id=? AND reseller=?",
          client,
          reseller,
        )
      )
        fail("Cliente no encontrado", 404);
      run(
        "UPDATE accesses SET client=?,resale=? WHERE id=?",
        client,
        client ? resale : null,
        id,
      );
      // La última venta de este acceso se corrige, no se duplica
      const last = get(
        "SELECT id FROM resales WHERE access=? ORDER BY id DESC LIMIT 1",
        id,
      );
      if (!client) {
        if (last) run("DELETE FROM resales WHERE id=?", last.id);
      } else if (last)
        run(
          "UPDATE resales SET client=?,price=? WHERE id=?",
          client,
          resale,
          last.id,
        );
      else
        run(
          "INSERT INTO resales(reseller,access,client,price,cost,created) VALUES(?,?,?,?,?,?)",
          reseller,
          id,
          client,
          resale,
          x.price,
          now(),
        );
    });

  // ---------- Tareas automáticas ----------
  function sweep() {
    const c = config();
    const done = { renewed: 0, released: 0, reminded: 0 };
    for (const x of all(
      "SELECT * FROM accesses WHERE state='activo' AND renew='auto' AND ends<=?",
      now(),
    ))
      try {
        renew(x.id, x.member, true);
        done.renewed++;
        notify(
          x.member,
          "Renovamos tu " + productName(x.product),
          "Usamos el saldo de tu billetera",
        );
      } catch (e) {
        if (!e.codeHttp) throw e;
        run("UPDATE accesses SET renew='manual' WHERE id=?", x.id);
        notify(
          x.member,
          "No pudimos renovar tu " + productName(x.product),
          "Recarga tu billetera para no perder el perfil",
          "/billetera",
        );
      }
    for (const x of all(
      "SELECT * FROM accesses WHERE state='activo' AND ends<=?",
      now(),
    ))
      if (x.renew === "no" || x.ends + c.graceHours * HOUR <= now()) {
        release(x.id, x.renew === "no" ? "no renovó" : "venció sin renovar");
        done.released++;
      }
    for (const x of all(
      "SELECT x.* FROM accesses x JOIN products p ON p.id=x.product WHERE x.state='activo' AND x.reminded=0 AND x.renew<>'no' AND p.renew=1 AND x.ends<=?",
      now() + c.remindDays * DAY,
    )) {
      run("UPDATE accesses SET reminded=1 WHERE id=?", x.id);
      notify(
        x.member,
        "Tu " + productName(x.product) + " está por vencer",
        x.renew === "auto"
          ? "Se renovará con tu saldo"
          : "Renueva para conservar tu perfil",
      );
      done.reminded++;
    }
    run(
      "UPDATE topups SET state='vencida',closed=? WHERE state='esperando' AND created<?",
      now(),
      now() - DAY,
    );
    run(
      "UPDATE members SET reseller='aprobado' WHERE reseller='activo' AND reseller_until<=?",
      now(),
    );
    run("DELETE FROM sessions WHERE expires<=?", Date.now());
    return done;
  }

  // ---------- Finanzas ----------
  function finance() {
    const month = monthStart(now());
    const today = dayStart(now());
    const sum = (sql, ...v) => get(sql, ...v).n ?? 0;
    const refunds = (from) =>
      sum(
        "SELECT sum(amount) n FROM ledger WHERE kind='devolucion' AND created>=?",
        from,
      );
    return {
      sales:
        sum("SELECT sum(total) n FROM orders WHERE created>=?", month) -
        refunds(month),
      orders: sum("SELECT count(*) n FROM orders WHERE created>=?", month),
      costs: sum("SELECT sum(amount) n FROM expenses WHERE created>=?", month),
      wallets: sum("SELECT sum(balance) n FROM members"),
      topups: sum(
        "SELECT sum(amount) n FROM topups WHERE state='acreditada' AND closed>=?",
        month,
      ),
      days: Array.from({ length: 14 }, (_, i) => {
        const from = today - (13 - i) * DAY;
        return {
          day: from,
          total: sum(
            "SELECT sum(total) n FROM orders WHERE created>=? AND created<?",
            from,
            from + DAY,
          ),
        };
      }),
    };
  }

  return {
    store,
    vault,
    now,
    config,
    readKey,
    writeKey,
    log,
    notify,
    move,
    isReseller,
    priceFor,
    comboPlans,
    freeProfiles,
    quote,
    place,
    renew,
    setRenew,
    release,
    deliver,
    cancel,
    holders,
    saveAccount,
    failAccount,
    extendAccount,
    closeAccount,
    requestTopup,
    confirmTopup,
    credit,
    rejectTopup,
    newHookKey,
    beat,
    receivePayment,
    assignPayment,
    activateReseller,
    assignClient,
    sweep,
    finance,
  };
}
