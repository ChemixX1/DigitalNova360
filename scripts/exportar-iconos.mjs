// Exporta los íconos de la tienda a la carpeta exportacion, en SVG y en PNG de 512 px
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const dest = "exportacion";
for (const dir of ["SVG", "PNG"])
  await mkdir(join(dest, dir), { recursive: true });

const vite = await createServer({
  server: { middlewareMode: true, watch: null },
  appType: "custom",
});
const { apartados, Insignia } = await vite.ssrLoadModule("/src/ui/iconos.tsx");
const names = Object.keys(apartados);
const icons = names
  .map((name) => renderToStaticMarkup(createElement(Insignia, { name })))
  .join("");
await vite.close();

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 760, height: 460 },
    deviceScaleFactor: 8,
  });
  await page.setContent(
    `<!doctype html><html lang="es"><meta charset="utf-8"><body>${icons}</body></html>`,
  );
  await page.addStyleTag({ path: "src/estilos/color.css" });
  await page.addStyleTag({
    content: `* { box-sizing: border-box }
      body { display: grid; grid-template-columns: repeat(6, 64px); gap: 40px; margin: 0; padding: 40px; background: transparent }
      .insignia { width: 64px; height: 64px; border-radius: 19px }`,
  });
  // Cada SVG lleva sus colores ya resueltos, así se abre igual en cualquier programa
  const files = await page.evaluate(() => {
    const canvas = document.createElement("canvas").getContext("2d");
    const hex = (color) => {
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      const rgb = [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3);
      return "#" + rgb.map((n) => n.toString(16).padStart(2, "0")).join("");
    };
    return [...document.querySelectorAll(".insignia")].map((tile) => {
      const drawing = tile
        .querySelector("svg")
        .innerHTML.replaceAll("currentColor", "#fff");
      const css = getComputedStyle(tile);
      const [a, b, c] = ["--a", "--b", "--c"].map((key) =>
        hex(css.getPropertyValue(key)),
      );
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="0.7" y2="1"><stop offset="0" stop-color="${hex(`color-mix(in srgb, ${c} 48%, ${b})`)}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${hex(`color-mix(in srgb, ${a} 52%, ${b})`)}"/></linearGradient></defs><rect width="64" height="64" rx="19" fill="url(#g)"/><g transform="translate(12.2 12.2) scale(1.65)">${drawing}</g></svg>`;
    });
  });
  for (const [i, name] of names.entries()) {
    await writeFile(join(dest, "SVG", name + ".svg"), files[i] + "\n");
    await page
      .locator(".insignia")
      .nth(i)
      .screenshot({
        path: join(dest, "PNG", name + ".png"),
        omitBackground: true,
      });
  }
} finally {
  await browser.close();
}
console.log(names.length + " íconos en " + dest);
