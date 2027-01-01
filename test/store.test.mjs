import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import express from "express";
import { setupApi, activeAds, adShape } from "../server/api.mjs";
import { createVault } from "../server/cifrado.mjs";
import { DAY, HOUR, readPayment } from "../server/util.mjs";
import ads from "../server/ads.json" with { type: "json" };

const NETFLIX = "netflix-personal-4k-premium";
const person = {
  name: "Prueba",
  email: "demo@example.org",
  password: "test-only-9021",
};

async function fixture(t) {
  let time = Date.UTC(2027, 0, 10, 15);
  const { app, db, core } = setupApi({
    adminKey: "clave-de-prueba",
    clock: () => time,
  });
  core.writeKey("config", {
    ...core.config(),
    auto: {
      yape: { on: true, to: "900000000", holder: "", mode: "codigo" },
      binance: { on: true, to: "1", holder: "" },
      paypal: { on: true, to: "p@demo.pe", holder: "" },
    },
  });
  const server = express().use("/api", app);
  const s = await new Promise((res) => {
    const l = server.listen(0, "127.0.0.1", () => res(l));
  });
  t.after(() => {
    s.close();
    db.close();
  });
  const base = "http://127.0.0.1:" + s.address().port + "/api/";
  const client = () => {
    let cookie = "";
    return async (url, body, status = 200) => {
      const response = await fetch(base + url, {
        method: body ? "POST" : "GET",
        headers: { cookie, "content-type": "application/json", "x-nova": "1" },
        body: body ? JSON.stringify(body) : undefined,
      });
      cookie = response.headers.get("set-cookie")?.split(";")[0] ?? cookie;
      const result = await response.json();
      assert.equal(
        response.status,
        status,
        url + ": " + JSON.stringify(result).slice(0, 160),
      );
      return result;
    };
  };
  const admin = client();
  await admin("account/panel", { key: "clave-de-prueba" });
  const join = async (email = person.email, balance = 0) => {
    const c = client();
    await c("account/registro", { ...person, email });
    const { user } = await c("store");
    if (balance)
      await admin("panel/member/balance", {
        id: user.id,
        amount: balance,
        detail: "Prueba",
      });
    return Object.assign(c, { id: user.id });
  };
  const plan = (product, i = 0) =>
    db
      .prepare("SELECT id FROM plans WHERE product=? ORDER BY days,price")
      .all(product)[i].id;
  const account = (product, slots = 2, extra = {}) =>
    admin("panel/account", {
      product,
      supplier: null,
      login: "madre@correo.pe",
      password: "clave-1",
      cost: 3000,
      expires: time + 60 * DAY,
      profiles: Array.from({ length: slots }, (_, i) => ({
        label: "Perfil " + (i + 1),
        pin: "100" + i,
      })),
      ...extra,
    });
  const stock = async (product, i = 0) =>
    (await admin("panel")).products.find((p) => p.id === product).plans[i]
      .stock;
  return {
    base,
    client,
    admin,
    join,
    plan,
    account,
    stock,
    core,
    db,
    skip: (ms) => (time += ms),
    now: () => time,
  };
}

test("Lectura de avisos de pago y cifrado de credenciales", () => {
  const yape = (t) => readPayment("yape", t);
  assert.deepEqual(
    yape(
      "Confirmación de Pago Yape! ANA PEREZ te envió un pago por S/ 35. El cód. de seguridad es: 123",
    ),
    { amount: 3500, code: "123", payer: "ANA PEREZ", state: "libre" },
  );
  const big = yape(
    "Yape! Luis te envió un pago por S/ 1,250.50. El código de seguridad es 007",
  );
  assert.deepEqual([big.amount, big.code], [125050, "007"]);
  assert.equal(yape("Yape! Luis te envió un pago por S/ 10").code, null);
  assert.equal(yape("Tienes una promoción nueva").state, "ignorado");
  assert.equal(yape("Yapeaste S/ 20 a Luis").state, "ignorado");
  assert.equal(yape("Sensitive notification content hidden").state, "oculto");
  assert.equal(
    yape("Contenido de notificación sensible oculto").state,
    "oculto",
  );
  assert.equal(
    yape("Yape! S/ 900 te envió un pago por S/ 1").state,
    "ilegible",
  );
  for (const [app, t, amount] of [
    ["binance", "Payment Received You have received 10.07 USDT from Ana", 1007],
    ["binance", "Has recibido 10.07000000 USDT de Ana", 1007],
    ["paypal", "Ana Pérez te envió $10,07 USD", 1007],
    ["paypal", "You received $1,010.50 USD from Ana", 101050],
  ])
    assert.deepEqual(
      [readPayment(app, t).amount, readPayment(app, t).state],
      [amount, "libre"],
      t,
    );
  assert.equal(
    readPayment("binance", "You sent 10 USDT to Ana").state,
    "ignorado",
  );
  assert.equal(
    readPayment("binance", "BTC superó 90,000 USDT").state,
    "ilegible",
  );
  assert.equal(
    readPayment("binance", "Has recibido 1.250 USDT").state,
    "ilegible",
  );
  const vault = createVault("secreto");
  const sealed = vault.seal("Nova-123");
  assert.ok(!sealed.includes("Nova"));
  assert.equal(vault.open(sealed), "Nova-123");
  assert.throws(() => createVault("otro").open(sealed));
});

test("Programación y enlaces permitidos de los anuncios", () => {
  const start = "2026-09-10T00:00:00.000Z",
    end = "2026-09-11T00:00:00.000Z";
  const one = { ...ads[0], enabled: true, start, end },
    next = { ...ads[1], start, end };
  assert.deepEqual(
    activeAds([next, { ...ads[2], enabled: false }, one], Date.parse(start)),
    [one, next],
  );
  assert.equal(activeAds([one], Date.parse(end)).length, 0);
  for (const href of [
    "//externo.com",
    "javascript:bad",
    "/\\externo.com",
    "https://otro.com",
  ])
    assert.ok(!adShape.safeParse({ ...one, href }).success);
});

test("Sesiones, privacidad y acceso al panel", async (t) => {
  const { client, join, admin, base } = await fixture(t);
  const guest = client();
  assert.equal((await guest("store")).items.length, 23);
  await guest("panel", null, 403);
  await guest("order", { lines: [{ plan: 1, qty: 1 }] }, 401);
  await guest("account/panel", { key: "mala" }, 403);
  const c = await join();
  await guest("account/registro", person, 409);
  await guest(
    "account/ingresar",
    { ...person, password: "test-only-777" },
    401,
  );
  assert.equal((await guest("store")).mine, null);
  await c("panel/config", {}, 403);
  const raw = await fetch(base + "exit", { method: "POST" });
  assert.equal(raw.status, 403);
  await admin("panel/member/block", { id: c.id, blocked: true });
  assert.equal((await c("store")).user, null);
  await c("account/ingresar", person, 403);
});

test("Compra con stock real, sin sobreventa ni saldo negativo", async (t) => {
  const { join, plan, account, stock } = await fixture(t);
  const c = await join(person.email, 5000);
  const lines = [{ plan: plan(NETFLIX), qty: 1 }];
  await c("order", { lines }, 409);
  await account(NETFLIX, 1);
  assert.equal(await stock(NETFLIX), 1);
  const results = await Promise.allSettled([
    c("order", { lines }),
    c("order", { lines }),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const { user, mine } = await c("store");
  assert.equal(user.balance, 3500);
  assert.deepEqual(
    [
      mine.accesses[0].credentials.login,
      mine.accesses[0].credentials.password,
      mine.accesses[0].credentials.pin,
    ],
    ["madre@correo.pe", "clave-1", "1000"],
  );
  await account(NETFLIX, 5);
  await c("order", { lines: [{ plan: plan(NETFLIX), qty: 4 }] }, 409);
  assert.equal(await stock(NETFLIX), 5);
  const other = await join("otra@example.org");
  await other("access/renew", { id: mine.accesses[0].id }, 404);
});

test("Editar la cuenta madre actualiza las compras y avisa solo a los afectados", async (t) => {
  const { join, plan, account, admin, db } = await fixture(t);
  const { id } = await account(NETFLIX, 2);
  const a = await join("a@example.org", 5000),
    b = await join("b@example.org", 5000);
  for (const c of [a, b])
    await c("order", { lines: [{ plan: plan(NETFLIX), qty: 1 }] });
  const detail = await admin("panel/account/" + id);
  const base = {
    id,
    product: NETFLIX,
    supplier: null,
    login: detail.login,
    cost: 3000,
    expires: null,
  };
  const profiles = detail.profiles.map(({ id, label, pin }) => ({
    id,
    label,
    pin,
  }));
  profiles[0].pin = "9999";
  assert.equal(
    (await admin("panel/account", { ...base, password: "clave-1", profiles }))
      .affected.length,
    1,
  );
  assert.equal((await a("store")).mine.accesses[0].credentials.pin, "9999");
  assert.equal((await b("store")).mine.notices.length, 0);
  assert.equal(
    (await admin("panel/account", { ...base, password: "clave-2", profiles }))
      .affected.length,
    2,
  );
  for (const c of [a, b])
    assert.equal(
      (await c("store")).mine.accesses[0].credentials.password,
      "clave-2",
    );
  await admin(
    "panel/account",
    { ...base, password: "clave-2", profiles: profiles.slice(1) },
    400,
  );
  assert.ok(
    !JSON.stringify(db.prepare("SELECT * FROM accounts").all()).includes(
      "clave-2",
    ),
  );
});

test("Vencimientos: gracia, no renovar, renovación automática y retorno al stock", async (t) => {
  const { join, plan, account, stock, core, skip, admin } = await fixture(t);
  const { id } = await account(NETFLIX, 3);
  const c = await join(person.email, 6000);
  await c("order", { lines: [{ plan: plan(NETFLIX), qty: 3 }] });
  const [late, stop, auto] = (await c("store")).mine.accesses;
  await c("access/mode", { id: stop.id, mode: "no" });
  await c("access/mode", { id: auto.id, mode: "auto" });
  assert.equal(await stock(NETFLIX), 0);
  skip(28 * DAY);
  assert.equal(core.sweep().reminded, 2);
  assert.equal(core.sweep().reminded, 0);
  skip(2 * DAY + HOUR);
  assert.deepEqual(core.sweep(), { renewed: 1, released: 1, reminded: 0 });
  assert.equal(await stock(NETFLIX), 1);
  skip(DAY);
  assert.equal(core.sweep().released, 1);
  assert.equal(await stock(NETFLIX), 2);
  const { mine, user } = await c("store");
  assert.equal(user.balance, 0);
  assert.equal(mine.accesses.find((x) => x.id === auto.id).state, "activo");
  for (const x of [late, stop])
    assert.equal(mine.accesses.find((y) => y.id === x.id).credentials, null);
  await c("access/renew", { id: late.id }, 409);
  assert.equal(
    (await admin("panel")).accounts.find((a) => a.id === id).rotate,
    2,
  );
});

test("Combo, renovación parcial y cupones", async (t) => {
  const { join, plan, account, admin, core, skip, stock } = await fixture(t);
  await account(NETFLIX, 1);
  await account("disney-7espn", 1);
  await admin("panel/combo", {
    name: "Dúo",
    price: 2000,
    enabled: true,
    plans: [plan(NETFLIX), plan("disney-7espn")],
  });
  await admin("panel/coupon", {
    code: "nova10",
    kind: "porcentaje",
    value: 10,
    minimum: 1000,
    max_uses: 5,
    audience: "todos",
    ends: null,
    enabled: true,
  });
  const c = await join(person.email, 10000);
  const { combos } = await c("store");
  assert.deepEqual(
    [combos[0].price, combos[0].list, combos[0].ready],
    [2000, 2500, true],
  );
  const lines = [{ combo: combos[0].id }];
  assert.deepEqual(await c("quote", { lines, coupon: "NOVA10" }), {
    subtotal: 2000,
    discount: 200,
    total: 1800,
  });
  await c("quote", { lines, coupon: "FALSO" }, 400);
  await c("order", { lines, coupon: "nova10" });
  await c(
    "quote",
    { lines: [{ plan: plan("spotify"), qty: 1 }], coupon: "NOVA10" },
    400,
  );
  const after = await c("store");
  assert.equal(after.user.balance, 8200);
  assert.equal(after.combos[0].ready, false);
  const { accesses } = after.mine;
  assert.equal(
    accesses.reduce((n, x) => n + x.price, 0),
    2000,
  );
  await c("access/renew", {
    id: accesses.find((x) => x.product === NETFLIX).id,
  });
  await c("access/mode", {
    id: accesses.find((x) => x.product !== NETFLIX).id,
    mode: "no",
  });
  skip(30 * DAY + 1);
  assert.equal(core.sweep().released, 1);
  assert.equal(await stock("disney-7espn"), 1);
  assert.equal(await stock(NETFLIX), 0);
});

test("Yape: acredita una vez, en cualquier orden y sin adivinar códigos", async (t) => {
  const { base, join, admin, core } = await fixture(t);
  const c = await join();
  const send = async (text, key, extra = {}) => {
    const r = await fetch(base + "hook/pago", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + key,
      },
      body: JSON.stringify({
        app: "yape",
        title: "Confirmación de Pago",
        text,
        ...extra,
      }),
    });
    return [r.status, await r.json()];
  };
  const pay = (who, sum, code) =>
    `Yape! ${who} te envió un pago por S/ ${sum}. El cód. de seguridad es: ${code}`;
  assert.equal((await send(pay("Ana", 30, 111), "x"))[0], 401);
  const { key } = await admin("panel/hook/key", {});
  assert.equal((await send(pay("Ana", 30, 111), "x"))[0], 401);

  // Primero llega el pago y luego el código, con bono
  await send(pay("Ana", 30, "111"), key);
  const one = await c("topup", { amount: 3000, method: "yape" });
  assert.equal(
    (await c("topup/code", { id: one.id, code: "222" })).credited,
    false,
  );
  assert.equal(
    (await c("topup/code", { id: one.id, code: "111" })).credited,
    true,
  );
  assert.equal((await c("store")).user.balance, 3500);
  assert.equal((await send(pay("Ana", 30, "111"), key))[1].state, "repetido");
  await c("topup/code", { id: one.id, code: "111" }, 409);

  // Primero el código y luego el pago
  const two = await c("topup", { amount: 1000, method: "yape" });
  await c("topup/code", { id: two.id, code: "333" });
  assert.equal((await send(pay("Ana", 10, "333"), key))[1].state, "acreditado");
  assert.equal((await c("store")).user.balance, 4500);

  // Los intentos tienen límite
  await send(pay("Otra", 20, "909"), key);
  const three = await c("topup", { amount: 2000, method: "yape" });
  for (const code of ["001", "002", "003", "004", "005"])
    await c("topup/code", { id: three.id, code });
  await c("topup/code", { id: three.id, code: "909" }, 429);

  // Dos recargas idénticas van a revisión
  const p = await join("p@example.org"),
    q = await join("q@example.org");
  for (const who of [p, q]) {
    const r = await who("topup", { amount: 700, method: "yape" });
    await who("topup/code", { id: r.id, code: "555" });
  }
  assert.equal((await send(pay("Leo", 7, "555"), key))[1].state, "en espera");
  assert.equal((await p("store")).mine.topups[0].state, "revision");

  // Un pago sin recarga se asigna desde el panel, una sola vez
  const loose = (await admin("panel")).payments.find((y) => y.code === "909");
  await admin("panel/payment/assign", { id: loose.id, member: c.id });
  await admin("panel/payment/assign", { id: loose.id, member: c.id }, 409);
  assert.equal((await c("store")).user.balance, 6500);
  assert.equal((await send("Tu paquete llegó", key))[1].state, "ignorado");
  assert.equal(core.readKey("hook").key.length, 64);
});

test("Binance y PayPal: monto único, acreditación sola y estado del teléfono", async (t) => {
  const { base, join, admin, skip, core } = await fixture(t);
  const { key } = await admin("panel/hook/key", {});
  const post = async (path, body) => {
    const r = await fetch(base + "hook/" + path, {
      method: "POST",
      headers: { "content-type": "application/json", "x-nova-key": key },
      body: JSON.stringify(body),
    });
    return r.json();
  };
  const a = await join("a@example.org"),
    b = await join("b@example.org");
  const one = await a("topup", { amount: 3500, method: "binance" });
  const two = await b("topup", { amount: 3500, method: "binance" });
  assert.deepEqual([one.pay, two.pay, one.currency], [1001, 1002, "USDT"]);
  await a("topup/code", { id: one.id, code: "123" }, 409);
  const binance = "com.binance.dev";
  assert.equal(
    (
      await post("pago", {
        app: binance,
        id: "n1",
        text: "Has recibido 10 USDT de X",
      })
    ).state,
    "en espera",
  );
  assert.equal(
    (
      await post("pago", {
        app: binance,
        id: "n2",
        text: "Has recibido 10.02 USDT de X",
      })
    ).state,
    "acreditado",
  );
  assert.equal(
    (
      await post("pago", {
        app: binance,
        id: "n2",
        text: "Has recibido 10.02 USDT de X",
      })
    ).state,
    "repetido",
  );
  assert.equal((await a("store")).user.balance, 0);
  assert.equal((await b("store")).user.balance, 3507 + 500);

  // Un pago anterior a la recarga no se toma aunque el monto coincida
  await post("pago", { app: "paypal", text: "Ana te envió $10.01 USD" });
  skip(HOUR);
  const three = await a("topup", { amount: 3500, method: "paypal" });
  assert.equal(three.pay, 1001);
  assert.equal((await a("store")).mine.topups[0].state, "esperando");
  assert.equal(
    (
      await post("pago", {
        app: "com.paypal.android.p2pmobile",
        id: "p2",
        text: "Luz te envió $10.01 USD",
      })
    ).state,
    "acreditado",
  );

  // Yape en modo monto funciona sin código
  const c = core.config();
  core.writeKey("config", {
    ...c,
    auto: { ...c.auto, yape: { ...c.auto.yape, mode: "monto" } },
  });
  const four = await a("topup", { amount: 2000, method: "yape" });
  assert.equal(
    (
      await post("pago", {
        app: "yape",
        text:
          "Yape! Ana te envió un pago por S/ " + (four.pay / 100).toFixed(2),
      })
    ).state,
    "acreditado",
  );

  assert.ok(
    (await post("pago", { app: "com.whatsapp", text: "Has recibido 10 USDT" }))
      .error,
  );
  assert.equal(
    (
      await post("pago", {
        app: "yape",
        text: "Sensitive notification content hidden",
      })
    ).state,
    "oculto",
  );
  await post("estado", {
    device: "Pixel",
    android: 16,
    access: false,
    pending: 2,
  });
  const { hook } = await admin("panel");
  assert.deepEqual(
    [hook.device, hook.access, hook.pending, !!hook.hidden],
    ["Pixel", false, 2, true],
  );
});

test("Recargas manuales y entrega manual con devolución", async (t) => {
  const { join, admin, plan, core } = await fixture(t);
  core.writeKey("config", {
    ...core.config(),
    methods: [{ id: "plin", name: "Plin", detail: "900", on: true }],
  });
  const c = await join();
  await c(
    "topup",
    { amount: 2000, method: "transferencia", code: "12345" },
    400,
  );
  await c("topup", { amount: 5000, method: "plin", code: "12345" });
  assert.equal((await c("store")).user.balance, 0);
  const [topup] = (await admin("panel")).topups;
  await admin("panel/topup/approve", { id: topup.id });
  await admin("panel/topup/approve", { id: topup.id }, 409);
  assert.equal((await c("store")).user.balance, 6000);
  await c("order", { lines: [{ plan: plan("canva-pro"), qty: 1 }] }, 400);
  await c("order", {
    lines: [
      { plan: plan("canva-pro"), qty: 1, note: "yo@correo.pe" },
      { plan: plan("spotify"), qty: 1 },
    ],
  });
  const pending = (await admin("panel")).accesses;
  const canva = pending.find((x) => x.product === "canva-pro"),
    spotify = pending.find((x) => x.product === "spotify");
  assert.equal(canva.note, "yo@correo.pe");
  await c(
    "review",
    { product: "canva-pro", rating: 5, body: "Antes de recibir" },
    403,
  );
  await admin("panel/access/deliver", { id: canva.id, text: "" }, 400);
  await admin("panel/access/deliver", {
    id: canva.id,
    text: "Acepta la invitación",
  });
  await admin("panel/access/cancel", { id: spotify.id });
  const { user, mine } = await c("store");
  assert.equal(user.balance, 6000 - 350);
  assert.equal(
    mine.accesses.find((x) => x.id === canva.id).credentials.text,
    "Acepta la invitación",
  );
  await c("review", { product: "canva-pro", rating: 5, body: "Muy bien" });
});

test("Cuenta caída: reubica clientes y conserva a los que no caben", async (t) => {
  const { join, admin, plan, account } = await fixture(t);
  const first = await account(NETFLIX, 2);
  const c = await join(person.email, 6000);
  await c("order", { lines: [{ plan: plan(NETFLIX), qty: 2 }] });
  await account(NETFLIX, 1, { login: "nueva@correo.pe" });
  await admin("panel/account/close", { id: first.id }, 409);
  const result = await admin("panel/account/fail", { id: first.id });
  assert.deepEqual([result.moved, result.pending.length], [1, 1]);
  const { accesses } = (await c("store")).mine;
  assert.deepEqual(accesses.map((x) => x.credentials.login).sort(), [
    "madre@correo.pe",
    "nueva@correo.pe",
  ]);
});

test("Revendedores: precio, membresía, clientes y ganancias privadas", async (t) => {
  const { join, admin, plan, account, core, skip } = await fixture(t);
  await account(NETFLIX, 3);
  const c = await join(person.email, 10000),
    other = await join("otro@example.org");
  await c("reseller", null, 403);
  await c("reseller/request", { phone: "900000001", note: "Vendo por redes" });
  await c("reseller/activate", {}, 403);
  core.writeKey("config", { ...core.config(), resellerFee: 2000 });
  await admin("panel/member/reseller", {
    id: c.id,
    state: "aprobado",
    discount: 20,
  });
  assert.equal((await c("store")).user.active, false);
  await c("reseller/activate", {});
  const { user, items } = await c("store");
  assert.equal(user.balance, 8000);
  assert.equal(items.find((p) => p.id === NETFLIX).plans[0].price, 1200);
  assert.equal(
    (await other("store")).items.find((p) => p.id === NETFLIX).plans[0].price,
    1500,
  );
  await c("order", { lines: [{ plan: plan(NETFLIX), qty: 1 }] });
  const [x] = (await c("store")).mine.accesses;
  const { id } = await c("reseller/client", {
    name: "Ana",
    phone: "900000002",
  });
  await c("reseller/assign", { access: x.id, client: id, price: 1800 });
  await c("reseller/assign", { access: x.id, client: id, price: 1900 });
  await c("access/renew", { id: x.id });
  const { resales } = await c("reseller");
  assert.deepEqual(
    resales.map((s) => [s.price, s.cost]),
    [
      [1900, 1200],
      [1900, 1200],
    ],
  );
  await other("reseller/assign", { access: x.id, client: id, price: 1 }, 403);
  skip(31 * DAY);
  core.sweep();
  assert.equal(
    (await c("store")).items.find((p) => p.id === NETFLIX).plans[0].price,
    1500,
  );
});

test("Foro, chat, soporte y anuncios", async (t) => {
  const { join, admin } = await fixture(t);
  const c = await join(),
    other = await join("otro@example.org");
  await c("posts", { channel: "General", subject: "Tema", body: "Pregunta" });
  await c("posts", { channel: "General", parent: 1, body: "Respuesta" });
  await c("posts", { channel: "Chat", body: "https://example.com" }, 400);
  assert.equal((await other("posts")).length, 2);
  await admin("panel/post/remove", { id: 1 });
  assert.equal((await other("posts")).length, 0);
  await c("tickets", { subject: "Ayuda", body: "Consulta de prueba" });
  await admin("panel/ticket", { id: 1, reply: "Respondido" });
  assert.equal((await c("store")).mine.tickets[0].reply, "Respondido");
  assert.equal((await other("store")).mine.tickets.length, 0);
  const [ad] = (await admin("panel")).ads;
  await admin("panel/ad", { ...ad, enabled: false });
  await admin("panel/ad", ad, 409);
  assert.ok(!(await c("store")).ads.some((x) => x.id === ad.id));
});

test("Los anuncios guardados pasan a carteles sin perder lo editado", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "nova-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const open = () => setupApi({ path: join(dir, "tienda.sqlite") });
  const saved = ({ db }) =>
    new Map(
      db
        .prepare("SELECT body FROM ads")
        .all()
        .map((a) => JSON.parse(a.body))
        .map((a) => [a.id, a]),
    );
  const before = open();
  assert.deepEqual([...saved(before).values()], ads);
  before.db.exec(`DELETE FROM ads WHERE id IN ('musica','revende');
    DELETE FROM settings WHERE key IN ('carteles','revende','recarga')`);
  const put = ({ db }, a) =>
    db
      .prepare("INSERT OR REPLACE INTO ads VALUES(?,?)")
      .run(a.id, JSON.stringify(a));
  const old = (id, change) => {
    const a = { ...ads[1], id, ...change };
    delete a.word;
    put(before, a);
  };
  old("inicio", { title: "Título viejo", art: "nova" });
  old("crea", {
    title: "Mi título",
    art: "arte",
    href: "/?cat=Edición y diseño",
    revision: 3,
  });
  old("a-propio", { title: "Mi promoción", art: "regalo" });
  old("entrada", { slot: "modal", title: "¡Bienvenido!", art: "comunidad" });
  old("grupo", { title: "Súmate a la comunidad", art: "comunidad" });
  before.db.close();

  const after = open();
  const now = saved(after);
  assert.deepEqual(now.get("inicio"), ads[1]);
  assert.deepEqual(now.get("entrada"), ads[0]);
  assert.equal(now.get("crea").title, "Mi título");
  assert.equal(now.get("crea").art, "edicion");
  assert.equal(now.get("a-propio").art, "regalo");
  assert.ok(now.has("musica") && !now.has("grupo"));
  const revende = ads.find((a) => a.id === "revende");
  assert.deepEqual(now.get("revende"), revende);
  for (const a of now.values()) assert.ok(adShape.safeParse(a).success, a.id);

  // El de la comunidad y la ventana de entrada se quedan si alguien los editó
  after.db.exec(`DELETE FROM ads WHERE id='revende';
    DELETE FROM settings WHERE key IN ('revende','recarga')`);
  const grupo = { ...revende, id: "grupo", title: "Mi grupo", revision: 2 };
  const entrada = { ...ads[0], title: "Mi saludo", revision: 2 };
  put(after, grupo);
  put(after, entrada);
  after.db.close();
  const last = open();
  assert.deepEqual(saved(last).get("grupo"), grupo);
  assert.deepEqual(saved(last).get("entrada"), entrada);
  assert.ok(!saved(last).has("revende"));
  last.db.close();
});
