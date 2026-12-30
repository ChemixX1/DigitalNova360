import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { setupApi, activeAds, adShape } from "../server/api.mjs";
import ads from "../server/ads.json" with { type: "json" };

async function fixture(t) {
  const server = express(),
    { app, db } = setupApi({ adminKey: "clave-de-prueba" });
  server.use("/api", app);
  const s = await new Promise((res) => {
    const listener = server.listen(0, "127.0.0.1", () => res(listener));
  });
  t.after(() => {
    s.close();
    db.close();
  });
  return function client() {
    let cookie = "";
    return async function send(url, body, status = 200) {
      const response = await fetch(
        "http://127.0.0.1:" + s.address().port + "/api/" + url,
        {
          method: body ? "POST" : "GET",
          headers: {
            cookie,
            "content-type": "application/json",
            "x-nova": "1",
          },
          body: body ? JSON.stringify(body) : undefined,
        },
      );
      cookie = response.headers.get("set-cookie")?.split(";")[0] ?? cookie;
      const result = await response.json();
      assert.equal(
        response.status,
        status,
        url + ": " + JSON.stringify(result).slice(0, 120),
      );
      return result;
    };
  };
}
const u = {
  name: "Prueba",
  email: "demo@example.org",
  password: "test-only-9021",
};
test("Programación, orden, enlaces y validación de la portada", () => {
  const start = "2026-09-10T00:00:00.000Z",
    end = "2026-09-11T00:00:00.000Z";
  const one = { ...ads[0], start, end },
    next = { ...ads[1], start, end },
    disabled = { ...ads[2], enabled: false };
  assert.deepEqual(activeAds([next, disabled, one], Date.parse(start)), [
    one,
    next,
  ]);
  assert.equal(activeAds([one], Date.parse(end)).length, 0);
  assert.equal(activeAds([one], Date.parse(start) - 1).length, 0);
  for (const href of [
    "//externo.com",
    "javascript:bad",
    "/\\externo.com",
    "https://otro.com",
  ])
    assert.ok(!adShape.safeParse({ ...one, href }).success);
  assert.ok(!adShape.safeParse({ ...one, end: start }).success);
});
test("Autenticación, privacidad, administración y cambios de anuncios", async (t) => {
  const newClient = await fixture(t),
    c = newClient(),
    a = newClient();
  const catalog = await c("store");
  assert.equal(catalog.items.length, 23);
  assert.equal(
    catalog.items.filter((p) => p.plans[0].stock === null).length,
    15,
  );
  assert.equal(catalog.ads[0].slot, "modal");
  await c("deposit", { amount: 500 }, 401);
  await c("account/registro", u);
  await c("account/registro", u, 409);
  await c("panel", null, 403);
  await a("account/panel", { key: "wrong" }, 403);
  await a("account/panel", { key: "clave-de-prueba" });
  const original = (await a("panel")).ads[0];
  await a("panel/ad", { ...original, enabled: false });
  await a("panel/ad", original, 409);
  assert.equal(
    (await c("store")).ads.some((x) => x.slot === "modal"),
    false,
  );
  await a("panel/ad", { ...original, id: "nuevo", revision: 0 });
  assert.equal((await c("store")).ads[0].id, "nuevo");
  await a("panel/remove", { id: "nuevo" });
  assert.ok(!(await c("store")).ads.some((x) => x.id === "nuevo"));
  await c("exit", {});
  assert.equal((await c("store")).user, null);
  await c("account/ingresar", { ...u, password: "test-only-777" }, 401);
  await c("account/ingresar", u);
  assert.equal((await c("store")).user.email, u.email);
});
test("Saldo en centavos, precio del servidor, stock, renovación y reseñas", async (t) => {
  const newClient = await fixture(t),
    c = newClient(),
    other = newClient();
  await c("account/registro", u);
  const item = { product: "cap-cup-1-celular", variant: 0, price: 1 };
  await c("order", item, 409);
  await c("deposit", { amount: -1 }, 400);
  await c("deposit", { amount: 3000 });
  await c("order", { ...item, variant: 1 }, 409);
  await c(
    "order",
    { ...item, product: "meta-ads-claude-publicidad-con-ai" },
    400,
  );
  const [a, b] = await Promise.allSettled([c("order", item), c("order", item)]);
  assert.equal([a, b].filter((x) => x.status === "fulfilled").length, 1);
  const result = await c("store");
  assert.equal(result.orders.length, 1);
  assert.equal(result.user.balance, 2572);
  await c("order", item, 409);
  assert.equal((await c("store")).user.balance, 2572);
  assert.deepEqual((await other("store")).orders, []);
  await c("review", { ...item, rating: 5, body: "Muy bien" });
  assert.equal((await other("store")).reviews.length, 1);
  const net = { product: "netflix-personal-4k-premium", variant: 0 };
  const first = await c("order", net);
  await c("order", { ...net, renewal: 999 }, 400);
  await c("order", { ...net, renewal: first.order });
  assert.equal((await c("store")).orders[0].renewal, first.order);
});
test("Entrega manual, mensajes, foro y soporte separado por cuenta", async (t) => {
  const newClient = await fixture(t),
    c = newClient(),
    a = newClient();
  await c("account/registro", u);
  await c("deposit", { amount: 1000 });
  await c("order", { product: "spotify", variant: 0 });
  await c("review", { product: "spotify", rating: 4, body: "Pendiente" }, 403);
  await a("account/panel", { key: "clave-de-prueba" });
  const panel = await a("panel");
  assert.equal(panel.orders.length, 1);
  await a("panel/complete", { id: panel.orders[0].id });
  assert.equal((await c("store")).orders[0].status, "Completado");
  await c("posts", { channel: "General", subject: "Tema", body: "Pregunta" });
  await c("posts", { channel: "General", parent: 1, body: "Respuesta" });
  await c("posts", { channel: "Chat", body: "Hola comunidad" });
  await c("posts", { channel: "Chat", body: "https://example.com" }, 400);
  assert.equal((await a("posts")).length, 3);
  await c("tickets", { subject: "Ayuda", body: "Consulta de prueba" });
  await a("panel/answer", { id: 1, reply: "Respondido" });
  assert.equal((await c("store")).tickets[0].reply, "Respondido");
  assert.equal((await a("store")).tickets.length, 0);
});
