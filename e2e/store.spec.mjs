import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const demo = "demo-nova360";
const panelKey = process.env.NOVA_TEST_KEY;
const post = (page, url, body) =>
  page.evaluate(
    async ([u, b]) => {
      const r = await fetch("/api/" + u, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Nova": "1" },
        body: JSON.stringify(b),
      });
      return { status: r.status, ...(await r.json()) };
    },
    [url, body],
  );
async function visit(page, path = "/", user = "") {
  await page.goto("/");
  if (user)
    await post(page, "account/ingresar", {
      email: user + "@demo.pe",
      password: demo,
    });
  await page.goto(path);
  await expect(page.locator("h1").first()).toBeVisible();
}
async function openPanel(page, path) {
  await visit(page);
  await post(page, "account/panel", { key: panelKey });
  await page.goto(path);
  await expect(page.locator("h1").first()).toBeVisible();
}
// La ventana de bienvenida viene apagada y se enciende desde el panel
async function showWelcome(page, enabled) {
  const { ads } = await (await page.request.get("/api/panel")).json();
  const ad = ads.find((a) => a.slot === "modal");
  expect((await post(page, "panel/ad", { ...ad, enabled })).status).toBe(200);
}
const toast = (page, text) =>
  expect(page.locator(".toast")).toContainText(text);

let bad = [];
test.beforeEach(({ page }) => {
  bad = [];
  page.on("pageerror", (e) => bad.push(e.message));
  page.on("console", (m) => m.type() === "error" && bad.push(m.text()));
});
test.afterEach(() => expect(bad).toEqual([]));

test("Portada, bienvenida, búsqueda, filtros y favoritos", async ({ page }) => {
  await openPanel(page, "/panel/anuncios");
  await showWelcome(page, true);
  await page.goto("/");
  const welcome = page.getByRole("dialog", { name: /Bienvenido/ });
  await expect(welcome).toBeVisible();
  await welcome.getByRole("button", { name: "Seguir mirando" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(welcome).toHaveCount(0);
  await showWelcome(page, false);

  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Buscar productos" }).fill("musica");
  await expect(
    page.getByRole("listbox", { name: "Resultados" }).getByRole("option"),
  ).toHaveCount(2);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/youtube/);

  await page.goto("/?cat=Cursos");
  await expect(page.locator(".card")).toHaveCount(9);
  await page.goto("/");
  await page.getByLabel("Solo entrega inmediata").check();
  await expect(page.getByRole("link", { name: "Spotify Premium" })).toHaveCount(
    0,
  );
  await page
    .getByRole("button", { name: "Guardar en favoritos HBO Max" })
    .click();
  await page.goto("/favoritos");
  await expect(page.locator(".card")).toHaveCount(1);
});

test("Cuenta nueva: recarga con Yape, compra con cupón y ve sus datos", async ({
  page,
}) => {
  await visit(page, "/producto/crunchyroll");
  await page.getByRole("button", { name: "Ingresar para comprar" }).click();
  await page.getByRole("button", { name: "Crear una cuenta" }).click();
  const form = page.getByRole("dialog", { name: "Crea tu cuenta" });
  await form.getByLabel("Nombre").fill("Prueba Nueva");
  await form.getByLabel("Correo").fill("nueva@prueba.pe");
  await form.getByLabel("Contraseña").fill("clave-larga-1");
  await form.getByRole("button", { name: "Crear cuenta" }).click();
  await page.getByRole("link", { name: "Recargar billetera" }).click();

  await page.getByLabel("Monto en soles").fill("30");
  await page.getByRole("button", { name: "Continuar al pago" }).click();
  await page.getByLabel("Código de seguridad").fill("735");
  await page.getByRole("button", { name: "Confirmar pago" }).click();
  await page.getByRole("button", { name: "Simular el aviso" }).click();
  await expect(page.locator(".wallet strong")).toHaveText("S/ 35.00");

  await page.goto("/producto/netflix-personal-4k-premium");
  await page.getByRole("button", { name: "Tengo un cupón" }).click();
  await page.getByLabel("Código de cupón").fill("nova10");
  await page.getByRole("button", { name: "Aplicar" }).click();
  await expect(page.locator(".total strong")).toHaveText("S/ 13.50");
  await page.getByRole("button", { name: "Comprar ahora" }).click();
  await expect(page).toHaveURL(/mis-compras/);
  const access = page.locator(".access").filter({ hasText: "Netflix" });
  await expect(access.getByText("@correo.demo")).toBeVisible();
  await access.getByRole("button", { name: "Mostrar contraseña" }).click();
  await expect(access.getByText(/^Nova-/)).toBeVisible();
  await expect(page.locator(".balance b")).toHaveText("S/ 21.50");
});

test("El teléfono acredita pagos de Binance y PayPal", async ({
  page,
  request,
}) => {
  await openPanel(page, "/panel/pagos");
  await page
    .getByRole("button", { name: "Generar clave", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Conecta el teléfono" });
  const key = await dialog
    .locator(".datum", { hasText: "Clave" })
    .first()
    .locator("b")
    .innerText();
  expect(key).toMatch(/^[a-f0-9]{48}$/);
  const hook = (path, data, k = key) =>
    request.post("/api/hook/" + path, { data, headers: { "X-Nova-Key": k } });
  expect((await hook("estado", {}, "otra")).status()).toBe(401);
  expect(
    (
      await hook("estado", {
        device: "Prueba",
        android: 15,
        access: true,
        pending: 0,
      })
    ).status(),
  ).toBe(200);

  await post(page, "account/ingresar", {
    email: "diego@demo.pe",
    password: demo,
  });
  const text = {
    binance: (n) => `Has recibido ${n} USDT`,
    paypal: (n) => `Ana te envió $${n} USD`,
  };
  for (const app of ["binance", "paypal"]) {
    const t = await post(page, "topup", { amount: 3500, method: app });
    const sum = (t.pay / 100).toFixed(2);
    const send = () =>
      hook("pago", { app, title: "", text: text[app](sum), id: app + "-1" });
    expect(await (await send()).json()).toEqual({ state: "acreditado" });
    // El mismo aviso reenviado no vuelve a sumar
    expect(await (await send()).json()).toEqual({ state: "repetido" });
  }
  await page.goto("/billetera");
  await expect(page.locator(".tag.acreditada")).toHaveCount(2);

  await post(page, "account/panel", { key: panelKey });
  await page.goto("/panel/pagos");
  await expect(page.getByText("Teléfono conectado")).toBeVisible();
});

test("Cambiar la clave de una cuenta madre actualiza la compra del cliente", async ({
  page,
  browser,
}) => {
  await openPanel(page, "/panel/cuentas");
  await page.getByLabel("Buscar cuenta").fill("Lucía");
  const row = page.locator(".sale").filter({ hasText: "Netflix" });
  await row.locator("summary").click();
  await row.getByRole("button", { name: "Editar clave y perfiles" }).click();
  const editor = page.getByRole("dialog", { name: "Editar cuenta madre" });
  await editor.getByLabel("Contraseña").fill("Clave-Cambiada-9");
  await editor.getByLabel("PIN de Perfil 1").fill("8642");
  await editor.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByRole("dialog", { name: /ya ven? los datos nuevos/ }),
  ).toContainText("Lucía Ramos");

  const other = await browser.newPage();
  await visit(other, "/mis-compras", "cliente");
  const access = other.locator(".access").filter({ hasText: "Netflix" });
  await access.getByRole("button", { name: "Mostrar contraseña" }).click();
  await access.getByRole("button", { name: "Mostrar pin" }).click();
  await expect(access).toContainText("Clave-Cambiada-9");
  await expect(access).toContainText("8642");
  // En un combo se puede dejar solo una de las plataformas
  await access.getByRole("button", { name: "No renovar" }).click();
  await expect(access).toContainText("vuelve a la tienda");
  await expect(
    other
      .locator(".access")
      .filter({ hasText: "Disney" })
      .getByRole("button", { name: "Avisarme" }),
  ).toHaveAttribute("aria-pressed", "true");
  await other.close();
});

test("Combos y carrito se pagan juntos", async ({ page }) => {
  await visit(page, "/", "cliente");
  await page
    .getByRole("button", { name: "Agregar combo Noche de cine" })
    .click();
  await page
    .getByRole("button", { name: "Agregar Crunchyroll al carrito" })
    .click();
  await page.goto("/carrito");
  await page.getByRole("button", { name: "Agregar uno" }).click();
  await expect(page.locator(".total strong")).toHaveText("S/ 34.00");
  await page.getByRole("button", { name: "Comprar ahora" }).click();
  await expect(page.locator(".access[data-fresh]")).toHaveCount(4);
});

test("Revendedor: precios propios, cliente y ganancia", async ({ page }) => {
  await visit(page, "/gestor", "revendedor");
  await page.getByRole("button", { name: "Asignar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Cliente de HBO Max" });
  await dialog.getByRole("combobox", { name: "Cliente" }).selectOption("nuevo");
  await dialog.getByLabel("Nombre").fill("Clienta Final");
  await dialog.getByLabel("Precio de venta en soles").fill("10");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await toast(page, "Venta anotada");
  await expect(page.locator(".stat").first()).toContainText("S/ 17.60");
  await page.getByRole("button", { name: /^Clientes/ }).click();
  await expect(
    page.getByRole("cell", { name: /^Clienta Final/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Precios", exact: true }).click();
  await expect(
    page.getByRole("row", { name: /Netflix Premium 4K.*1 mes/ }),
  ).toContainText("S/ 12.80");
});

test("Panel: entregas, cupones, combos, revendedores y ajustes", async ({
  page,
}) => {
  await openPanel(page, "/panel/entregas");
  await page
    .locator(".line")
    .filter({ hasText: "Canva" })
    .getByRole("button", { name: "Entregar" })
    .click();
  await page
    .getByLabel("Datos para el cliente")
    .fill("Invitación enviada a tu correo");
  await page.getByRole("button", { name: "Entregar pedido" }).click();
  await expect(page.locator(".line")).toHaveCount(1);

  await page.getByRole("link", { name: "Combos y cupones" }).click();
  await page.getByRole("button", { name: "Cupón", exact: true }).click();
  await page.getByLabel("Código").fill("verano-20");
  await page.getByLabel("Descuento en %").fill("20");
  await page.getByRole("button", { name: "Guardar cupón" }).click();
  await expect(
    page.getByRole("cell", { name: "VERANO-20", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Combo", exact: true }).click();
  const combo = page.getByRole("dialog", { name: "Nuevo combo" });
  await combo.getByLabel("Nombre").fill("Dúo de prueba");
  await combo
    .getByLabel("Agregar plataforma")
    .selectOption({ label: "Crunchyroll, 1 mes, S/ 6.00" });
  await combo
    .getByLabel("Agregar plataforma")
    .selectOption({ label: "Prime Video, 1 mes, S/ 7.00" });
  await combo.getByLabel("Precio del combo en soles").fill("11");
  await combo.getByRole("button", { name: "Guardar combo" }).click();
  await expect(
    page.getByRole("cell", { name: /^Dúo de prueba/ }),
  ).toBeVisible();

  await page.getByRole("link", { name: /^Revendedores/ }).click();
  await page
    .locator(".line")
    .filter({ hasText: "Nadia" })
    .getByRole("button", { name: "Aprobar" })
    .click();
  await expect(page.getByRole("row", { name: /Nadia Flores/ })).toBeVisible();

  await page.getByRole("link", { name: "Ajustes" }).click();
  await page.getByLabel("Horas de espera sin renovar").fill("12");
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await toast(page, "Ajustes guardados");
  await page.reload();
  await expect(page.getByLabel("Horas de espera sin renovar")).toHaveValue(
    "12",
  );
});

test("El panel y los datos privados exigen acceso", async ({
  page,
  request,
}) => {
  expect((await request.get("/api/panel")).status()).toBe(403);
  expect((await request.get("/api/panel/app")).status()).toBe(403);
  expect((await request.get("/api/reseller")).status()).toBe(401);
  expect((await request.post("/api/order", { data: {} })).status()).toBe(403);
  await visit(page, "/panel");
  await expect(page.getByLabel("Clave del panel")).toBeVisible();
  const store = await (await request.get("/api/store")).text();
  expect(store).not.toMatch(/correo\.demo|password|secret/);
});

const publicPages = [
  "/",
  "/?cat=Cursos",
  "/favoritos",
  "/producto/netflix-personal-4k-premium",
  "/carrito",
  "/revendedores",
  "/ayuda",
  "/terminos",
  "/privacidad",
  "/foro",
];
const memberPages = [
  "/mis-compras",
  "/billetera",
  "/perfil",
  "/soporte",
  "/comunidad",
];
const panelPages = [
  "",
  "/cuentas",
  "/vencimientos",
  "/entregas",
  "/pagos",
  "/soporte",
  "/ventas",
  "/clientes",
  "/revendedores",
  "/proveedores",
  "/catalogo",
  "/ofertas",
  "/anuncios",
  "/ajustes",
].map((p) => "/panel" + p);

for (const scheme of ["light", "dark"])
  test(`Accesibilidad y anchos en tema ${scheme === "dark" ? "oscuro" : "claro"}`, async ({
    page,
  }) => {
    test.setTimeout(180000);
    await page.addInitScript(
      (theme) => localStorage.setItem("n360:tema", theme),
      scheme,
    );
    await visit(page, "/", "revendedor");
    await post(page, "account/panel", { key: panelKey });
    const found = [];
    for (const path of [
      ...publicPages,
      ...memberPages,
      "/gestor",
      ...panelPages,
    ]) {
      await page.setViewportSize({ width: 1440, height: 950 });
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      found.push(
        ...violations.map(
          (v) =>
            path +
            " " +
            v.id +
            " " +
            v.nodes[0].target.join(" ") +
            " " +
            (v.nodes[0].any[0]?.message ?? ""),
        ),
      );
      if (!path.startsWith("/panel")) {
        const mark = (await page.locator("body").innerText()).match(
          /.{0,30}(?:[·…]|\.(?:\s|$))/,
        );
        if (mark) found.push(path + " texto " + mark[0]);
      }
      const broken = await page
        .locator("img")
        .evaluateAll((all) =>
          all
            .filter((i) => i.complete && !i.naturalWidth)
            .map((i) => i.getAttribute("src")),
        );
      if (broken.length) found.push(path + " sin imagen " + broken.join(" "));
      for (const width of [320, 390, 820]) {
        await page.setViewportSize({ width, height: 844 });
        const over = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        if (over > 0) found.push(path + " desborda " + over + " a " + width);
      }
    }
    expect(found).toEqual([]);
  });
