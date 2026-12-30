import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomBytes } from "node:crypto";
const shot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "test-results/" + name + ".png",
    animations: "disabled",
  });
};
const button = (page, name) => page.getByRole("button", { name, exact: true });
for (const [name, width, height] of [
  ["desktop", 1440, 950],
  ["mobile", 390, 844],
  ["tablet", 820, 950],
  ["small", 320, 740],
]) {
  test("Entrada, catálogo y filtros / " + name, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const welcome = page.getByRole("dialog");
    await expect(welcome).toBeVisible();
    await expect(welcome).toContainText("Bienvenido");
    await shot(page, "entrada-" + name);
    await expect(
      welcome.getByRole("button", { name: "Seguir explorando" }),
    ).toBeInViewport();
    if (name === "desktop") await page.keyboard.press("Escape");
    else await button(page, "Cerrar").click();
    await expect(welcome).toBeHidden();
    await page.reload();
    await expect(page.getByRole("article")).toHaveCount(23);
    await expect(welcome).toBeHidden();
    await shot(page, "catalogo-" + name);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (name === "desktop") {
      await button(page, "Siguiente anuncio").click();
      await expect(page.locator("h1")).toContainText("Tu próxima idea");
      await button(page, "Anuncio anterior").click();
    }
    await button(page, "Plataformas").click();
    await expect(page.getByRole("article")).toHaveCount(8);
    await button(page, "Streaming").click();
    await expect(page.getByRole("article")).toHaveCount(6);
    await button(page, "Filtros").click();
    await page
      .getByRole("combobox", { name: "Entrega", exact: true })
      .selectOption("Inmediata");
    await page.getByRole("button", { name: /Ver productos/ }).click();
    await expect(page.getByRole("article")).toHaveCount(5);
    await page.getByRole("link", { name: "Netflix Premium 4K" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Netflix Premium 4K",
    );
    await expect(page.getByRole("button", { name: /60 días/ })).toBeDisabled();
    await shot(page, "detalle-" + name);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}
test("Accesibilidad de bienvenida y catálogo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("dialog")).toBeVisible();
  const scan = async () => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    return violations.map((v) => [
      v.id,
      v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary]),
    ]);
  };
  const before = await scan();
  await button(page, "Seguir explorando").click();
  const after = await scan();
  expect({ before, after }).toEqual({ before: [], after: [] });
});
test("Búsqueda, favoritos y compra con saldo de prueba", async ({ page }) => {
  await page.goto("/");
  await button(page, "Cerrar").click();
  await button(page, "Buscar productos").click();
  await page.getByRole("searchbox").fill("CapCut");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /CapCut Pro para móvil/ })
    .click();
  await button(page, "Guardar en favoritos CapCut Pro para móvil").click();
  await button(page, "Mis favoritos").click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("link", { name: "CapCut Pro para móvil" }).click();
  await button(page, "Ingresar para comprar").click();
  await button(page, "Crear una cuenta").click();
  await page.getByLabel("Nombre", { exact: true }).fill("Alex");
  await page.getByLabel("Correo electrónico").fill("alex@example.org");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill(randomBytes(18).toString("hex"));
  await button(page, "Crear cuenta").click();
  await button(page, "Recargar mi billetera").click();
  await page.getByRole("button", { name: /Simular recarga/ }).click();
  await button(page, "Revisar pedido").click();
  await page.getByRole("button", { name: /Confirmar prueba/ }).click();
  await expect(page.getByText("Completado", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Completado", { exact: true })).toBeVisible();
});
test("Modal, chat, administración y nueva publicación", async ({ page }) => {
  await page.goto("/");
  await button(page, "Unirme a la comunidad").click();
  await expect(
    page.getByRole("heading", { name: "Chat general" }),
  ).toBeVisible();
  await page.goto("/panel");
  await page.getByLabel("Clave del panel").fill(process.env.NOVA_TEST_KEY);
  await button(page, "Abrir panel").click();
  await button(page, "Crear anuncio").click();
  await page.getByLabel("Título", { exact: true }).fill("Aviso de prueba");
  await page
    .getByLabel("Mensaje", { exact: true })
    .fill("Novedades de esta semana");
  await button(page, "Vista previa").click();
  await expect(page.getByRole("dialog")).toContainText("Aviso de prueba");
  await button(page, "Cerrar").click();
  await button(page, "Guardar cambios").click();
  await expect(
    page.getByRole("heading", { name: "Aviso de prueba" }),
  ).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("dialog")).toContainText("Aviso de prueba");
});

test("Menús, ayuda, precios y textos de la tienda", async ({ page }) => {
  await page.goto("/");
  await button(page, "Cerrar").click();
  await button(page, "Más").click();
  await page.getByRole("menuitem", { name: "Centro de ayuda" }).click();
  await button(page, "¿Cómo compro?").click();
  await expect(page.getByText(/Selecciona tu plan/)).toBeVisible();
  await page.goto("/");
  await page.getByRole("button", { name: /Ordenar productos por/ }).click();
  await page.getByRole("menuitemradio", { name: "Más vendidos" }).click();
  await expect(page.locator("article h3").first()).toContainText(
    "CapCut Pro para móvil",
  );
  const content = await page.locator("body").innerText();
  expect(content).not.toMatch(/[·…]|\.(?:\s|$)/);
  expect(content).toContain("US$ 4,28");
});

test("Iconos de categorías, menú móvil y ventanas de ayuda", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await button(page, "Cerrar").click();
  const icons = page.locator(".categories .nova-icon");
  await expect(icons).toHaveCount(5);
  const checkArt = async () => {
    await expect
      .poll(() =>
        page
          .locator("img.nova-icon")
          .evaluateAll((images) =>
            images.every((img) => img.naturalWidth > 0 && img.complete),
          ),
      )
      .toBe(true);
  };
  await checkArt();
  await button(page, "Abrir menú").click();
  await expect(page.locator("dialog .menu-list img")).toHaveCount(9);
  await checkArt();
  await shot(page, "menu-mobile");
  await button(page, "Soporte").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Soporte");
  await expect(page.locator(".page-banner img")).toHaveAttribute(
    "src",
    "/iconos/soporte.svg",
  );
  await checkArt();
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto("/");
  await button(page, "Más").click();
  await expect(page.locator('[role="menuitem"] img')).toHaveCount(5);
  await checkArt();
  await shot(page, "menu-desktop");
  await page.keyboard.press("Escape");
  await expect(button(page, "Más")).toBeFocused();
  await page.locator(".promos").scrollIntoViewIfNeeded();
  await shot(page, "paneles-desktop");
});

for (const width of [1440, 390, 320]) {
  test("Bloques, desplazamiento y categorías a " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width > 900 ? 950 : 844 });
    await page.goto("/#catalogo");
    await expect(page.locator(".catalog-block")).toHaveCount(4);
    const allLinks = await page
      .locator(".catalog-block article h3 a")
      .evaluateAll((links) => links.map((a) => a.href));
    expect(new Set(allLinks).size).toBe(23);
    if (width === 1440) {
      await page.evaluate(async () => {
        await document.fonts.ready;
        window.scrollTo(0, 0);
      });
      await page.screenshot({
        fullPage: true,
        animations: "disabled",
        path: "test-results/catalogo-bloques.png",
      });
    }
    for (const [name, count] of [
      ["Plataformas", 8],
      ["Cursos", 9],
      ["Herramientas", 5],
      ["Recursos", 1],
    ]) {
      const section = page.getByRole("region", { name, exact: true });
      await expect(section.getByRole("article")).toHaveCount(count);
      await expect(section.locator("h2")).toContainText(name);
      if (count === 1) continue;
      const next = button(page, "Avanzar en " + name);
      const prev = button(page, "Retroceder en " + name);
      await expect(prev).toBeDisabled();
      await next.click();
      await expect(prev).toBeEnabled();
      await prev.click();
      await expect(prev).toBeDisabled();
    }
    await page.locator("#herramientas").scrollIntoViewIfNeeded();
    await page
      .locator("#herramientas")
      .evaluate((el) => el.scrollIntoView({ block: "start" }));
    await shot(page, "bloques-" + width);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await button(page, "Ver todos los cursos").click();
    await expect(page.getByRole("article")).toHaveCount(9);
    await expect(
      page.getByRole("link", { name: "Recursos para edición de video" }),
    ).toHaveCount(0);
    await button(page, "Herramientas").click();
    await expect(page.getByRole("article")).toHaveCount(5);
    await button(page, "Inteligencia artificial").click();
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(page.locator("article h3")).toHaveText("ChatGPT Plus");
    await shot(page, "ia-" + width);
    await button(page, "Edición y diseño").click();
    await expect(page.getByRole("article")).toHaveCount(4);
    await button(page, "Recursos").click();
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(page.locator("article h3")).toHaveText(
      "Recursos para edición de video",
    );
    await button(page, "Todos").click();
    await expect(page.locator(".catalog-block")).toHaveCount(4);
  });
}
