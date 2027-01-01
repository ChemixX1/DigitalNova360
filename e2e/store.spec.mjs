import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Lo marcado con @servidor no aplica a la muestra: ahí cada visitante tiene su propia tienda
const servidor = { tag: "@servidor" };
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
// La ventana de entrada se cambia desde el panel, y cada cambio la vuelve a mostrar
async function showWelcome(page, change) {
  const { ads } = await page.evaluate(async () =>
    (await fetch("/api/panel")).json(),
  );
  const ad = ads.find((a) => a.slot === "modal");
  expect((await post(page, "panel/ad", { ...ad, ...change })).status).toBe(200);
}
const toast = (page, text) =>
  expect(page.locator(".toast")).toContainText(text);

let bad = [];
test.beforeEach(async ({ page }) => {
  bad = [];
  await page.addInitScript(() => {
    // Ya la vio: solo tapa la portada en la prueba que la revisa
    sessionStorage.setItem("n360:modal:entrada:1", "1");
    // La muestra sale sin combos ni cuentas para vender, y las pruebas compran
    sessionStorage.setItem("n360:surtida", "1");
  });
  page.on("pageerror", (e) => bad.push(e.message));
  page.on("console", (m) => m.type() === "error" && bad.push(m.text()));
});
test.afterEach(() => expect(bad).toEqual([]));

test("Portada, bienvenida, búsqueda, orden y favoritos", async ({ page }) => {
  await openPanel(page, "/panel/anuncios");
  await showWelcome(page, { enabled: true });
  await page.goto("/");
  await expect(page).toHaveTitle("Digital Nova 360");
  const welcome = page.getByRole("dialog", { name: "Recarga y recibe más" });
  await expect(welcome).toBeVisible();
  // Los montos son los bonos que están en los ajustes
  await expect(
    welcome.getByRole("row", { name: "S/ 50 S/ 60", exact: true }),
  ).toBeVisible();
  await welcome.getByRole("button", { name: "Cerrar" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(welcome).toHaveCount(0);
  // En cada visita saluda una vez, y abrir el buscador no es otra visita
  await showWelcome(page, { repeat: "visita" });
  await page.reload();
  await welcome.getByRole("button", { name: "Cerrar" }).click();
  await page.keyboard.press("Control+k");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  // Sin una cuenta abierta la recarga pasa antes por ingresar
  await welcome.getByRole("button", { name: "Recargar ahora" }).click();
  await expect(page).toHaveURL(/\/ingresar\?volver=%2Fbilletera$/);
  await page.goBack();
  await showWelcome(page, { enabled: false, repeat: "sesion" });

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
  const first = page.locator("#catalogo .card h3").first();
  await expect(first).toHaveText("Netflix Premium 4K");
  await page.getByRole("button", { name: "Ordenar, Destacados" }).click();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  // Cada apartado se ordena por dentro y conserva su botón
  await expect(first).toHaveText("Crunchyroll");
  await expect(
    page.getByRole("link", { name: "Ver todas, plataformas" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Ordenar, Menor precio" }),
  ).toBeFocused();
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
  await page.getByRole("link", { name: "Ingresar para comprar" }).click();
  await page.getByRole("link", { name: "Crea tu cuenta" }).click();
  await expect(
    page.getByRole("heading", { name: "Crea tu cuenta" }),
  ).toBeVisible();
  await page.getByLabel("Nombre").fill("Prueba Nueva");
  await page.getByLabel("Correo").fill("nueva@prueba.pe");
  await page.getByLabel("Contraseña").fill("clave-larga-1");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page).toHaveURL(/producto\/crunchyroll/);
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

test("Ingresar es una página aparte y al volver nada se pierde", async ({
  page,
}) => {
  await visit(page, "/producto/netflix-personal-4k-premium");
  const total = page.locator(".total strong");
  await page.getByLabel("2 meses").check();
  await expect(total).toHaveText("S/ 25.00");
  await page.getByRole("link", { name: "Ingresar para comprar" }).click();
  await expect(page).toHaveURL(/\/ingresar\?volver=/);
  await expect(
    page.getByRole("img", { name: /^Digital Nova 360/ }),
  ).toBeVisible();
  await page.goBack();
  await expect(total).toHaveText("S/ 25.00");
  await expect(page).not.toHaveURL(/ingresar/);

  await visit(page, "/ingresar?volver=/billetera");
  await page.getByLabel("Correo").fill("cliente@demo.pe");
  await page.getByLabel("Contraseña").fill(demo);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(new URL("/billetera", page.url()).href);
  // Con la cuenta abierta sale sola, y nunca hacia otro sitio
  await page.goto("/ingresar?volver=//otro.sitio");
  await expect(page).toHaveURL(new URL("/", page.url()).href);
});

test.describe("Con movimiento", () => {
  test.use({ reducedMotion: "no-preference" });
  test("El robot actúa en el primer anuncio, se pausa y se le activa el sonido", async ({
    page,
  }) => {
    await page.goto("/");
    await page.keyboard.press("Escape");
    // El lienzo reemplaza a la imagen recién cuando el video tiene algo que mostrar
    await expect(page.locator(".estelar[data-listo] canvas")).toBeVisible({
      timeout: 15000,
    });
    const time = () =>
      page.locator(".estelar video").evaluate((v) => v.currentTime);
    const start = await time();
    await expect.poll(time).toBeGreaterThan(start);
    await page.getByRole("button", { name: "Activar el sonido" }).click();
    await expect(
      page.getByRole("button", { name: "Silenciar el anuncio" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Pausar el anuncio" }).click();
    await expect
      .poll(() => page.locator(".estelar video").evaluate((v) => v.paused))
      .toBe(true);
    await page.getByRole("button", { name: "Destacado siguiente" }).click();
    await expect(page.locator(".estelar")).toHaveCount(0);
  });
  test("El robot trae el formulario de ingreso y quien ya quiere escribir no lo espera", async ({
    page,
  }) => {
    const sube = page.locator(".actua");
    await page.goto("/ingresar");
    await expect(sube).toHaveCount(1);
    await expect(sube).toHaveCount(0, { timeout: 8000 });
    await expect(page.getByLabel("Correo")).toBeInViewport();
    // Al pasar a crear la cuenta el contenedor se queda y solo cambian los datos
    await page.getByRole("link", { name: "Crea tu cuenta" }).click();
    await expect(page.getByLabel("Nombre")).toBeVisible();
    await expect(sube).toHaveCount(0);
    await page.reload();
    await expect(sube).toHaveCount(1);
    await page.keyboard.press("Tab");
    await expect(sube).toHaveCount(0, { timeout: 600 });
    await expect(page.getByLabel("Contraseña")).toBeInViewport();
  });
  test("La entrada deja lista la tienda, se salta con una tecla y el robot trae las marcas", async ({
    page,
  }) => {
    const intro = page.locator(".intro");
    const base = () =>
      page.evaluate(
        () => getComputedStyle(document.documentElement).backgroundColor,
      );
    await page.goto("/");
    await expect(intro).toBeVisible();
    expect(await base()).toBe("rgb(255, 255, 255)");
    await expect(intro).toHaveCount(0, { timeout: 15000 });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // La franja espera a que se la vea, el robot la trae y recién ahí pasan los logos
    const strip = page.locator(".marcas");
    await expect(strip).toHaveAttribute("data-paso", "espera");
    await strip.scrollIntoViewIfNeeded();
    await expect(page.locator(".robot")).toBeVisible();
    await expect(strip).not.toHaveAttribute("data-paso", { timeout: 15000 });
    await expect(page.locator(".robot")).toHaveCount(0);
    const left = () =>
      page
        .locator(".marcas-tira")
        .evaluate((el) => el.getBoundingClientRect().left);
    const start = await left();
    await expect.poll(left).toBeLessThan(start);

    await page.reload();
    await expect(intro).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(intro).toHaveCount(0);
    await page.goto("/ingresar");
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(intro).toHaveCount(0);
  });
});

test("En el celular el menú cubre la pantalla, cambia el tema y suelta el foco al cerrar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(page);
  const bar = page.locator(".top .nav");
  const menu = page.getByRole("navigation", { name: "Todas las secciones" });
  const toggle = page.locator(".menu-boton");
  // El logo a la izquierda y al otro lado solo el buscador, el carrito y el menú
  await expect(bar.locator(".icon:visible")).toHaveCount(3);
  await bar.getByRole("button", { name: "Buscar productos" }).click();
  await expect(
    page.getByRole("combobox", { name: "Buscar productos" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(bar.locator(".signin")).toBeHidden();
  await expect(menu).toBeHidden();
  await toggle.click();
  await expect(menu).toBeVisible();
  await expect(toggle).toHaveAccessibleName("Cerrar menú");
  await expect(menu.getByRole("link", { name: "Tienda" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(await page.locator("main").evaluate((el) => el.inert)).toBe(true);
  await menu.getByRole("button", { name: "Modo oscuro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const { violations } = await new AxeBuilder({ page })
    .include(".top")
    .analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(toggle).toBeFocused();
  await toggle.click();
  await menu.getByRole("link", { name: "Comunidad" }).click();
  await expect(page).toHaveURL(/\/comunidad$/);
  await expect(menu).toBeHidden();
  expect(await page.locator("main").evaluate((el) => el.inert)).toBe(false);
  // Revender está en la barra de abajo y por eso el menú no lo repite
  const below = page.getByRole("navigation", { name: "Menú inferior" });
  const resell = below.getByRole("link", { name: "Revender" });
  await resell.click();
  await expect(page).toHaveURL(/\/revendedores$/);
  await expect(resell).toHaveAttribute("aria-current", "page");
  // Al bajar la barra de arriba se esconde y con subir un poco vuelve
  const top = page.locator(".top");
  await page.mouse.wheel(0, 500);
  await expect(top).not.toBeInViewport();
  await page.mouse.wheel(0, -60);
  await expect(top).toBeInViewport();
  // Sin una cuenta abierta, Perfil lleva de frente a ingresar y ahí no hay pie
  await below.getByRole("link", { name: "Perfil" }).click();
  await expect(page).toHaveURL(/\/ingresar\?volver=%2Fperfil$/);
  await expect(page.getByLabel("Correo")).toBeVisible();
  await expect(page.locator(".foot")).toBeHidden();
});

test(
  "El teléfono acredita pagos de Binance y PayPal",
  servidor,
  async ({ page, request }) => {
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
  },
);

test(
  "Cambiar la clave de una cuenta madre actualiza la compra del cliente",
  servidor,
  async ({ page, browser }) => {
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
  },
);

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

test(
  "El panel y los datos privados exigen acceso",
  servidor,
  async ({ page, request }) => {
    expect((await request.get("/api/panel")).status()).toBe(403);
    expect((await request.get("/api/panel/app")).status()).toBe(403);
    expect((await request.get("/api/reseller")).status()).toBe(401);
    expect((await request.post("/api/order", { data: {} })).status()).toBe(403);
    await visit(page, "/panel");
    await expect(page.getByLabel("Clave del panel")).toBeVisible();
    const store = await (await request.get("/api/store")).text();
    expect(store).not.toMatch(/correo\.demo|password|secret/);
  },
);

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

// El cliente pidió letra blanca sobre el lima del logo: es lo único que queda bajo el contraste de la norma
const porRevisar = (violations) =>
  violations
    .map((v) => ({
      ...v,
      nodes: v.nodes.filter((n) => {
        const { fgColor, bgColor } = n.any[0]?.data ?? {};
        return !(
          v.id === "color-contrast" &&
          fgColor === "#ffffff" &&
          bgColor === "#5fe00f"
        );
      }),
    }))
    .filter((v) => v.nodes.length);

for (const scheme of ["light", "dark"])
  test(`Accesibilidad y anchos en tema ${scheme === "dark" ? "oscuro" : "claro"}`, async ({
    page,
  }) => {
    test.setTimeout(180000);
    await page.addInitScript(
      (theme) => localStorage.setItem("n360:tema", theme),
      scheme,
    );
    const found = [];
    const review = async (path) => {
      await page.setViewportSize({ width: 1440, height: 950 });
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      found.push(
        ...porRevisar(violations).map(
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
    };
    // Con la cuenta abierta estas dos ya no se muestran
    for (const path of ["/ingresar", "/registro"]) await review(path);
    await visit(page, "/", "revendedor");
    await post(page, "account/panel", { key: panelKey });
    for (const path of [
      ...publicPages,
      ...memberPages,
      "/gestor",
      ...panelPages,
    ])
      await review(path);
    expect(found).toEqual([]);
  });
