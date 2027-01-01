// La película del rollo de las portadas y las insignias del robot
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const lee = (ruta) =>
  readFileSync(new URL("../../" + ruta, import.meta.url), "utf8");
// Las letras salen del emblema de la entrada, así el robot lleva el mismo logo
const emblema = lee("src/ui/emblema.tsx");
const letra = (nombre) =>
  emblema.match(new RegExp(`const ${nombre} =\\s*"([^"]+)"`))[1];
const salida = new URL(".trabajo/", import.meta.url);
/** Disco con las letras; `ancho` es cuánto del logo entra de lado a lado */
const insignia = (id, ancho) => {
  const x = 355 - ancho / 2;
  const y = 233 - ancho / 2;
  return `<div class="p" id="${id}" style="width:1024px;height:1024px"><svg viewBox="${x} ${y} ${ancho} ${ancho}" width="1024" height="1024"><defs><radialGradient id="f${id}"><stop offset="0" stop-color="#0b1a10"/><stop offset="1" stop-color="#020403"/></radialGradient><linearGradient id="d${id}" x2=".12" y2="1"><stop offset=".1" stop-color="#fff"/><stop offset="1" stop-color="#cfd6d2"/></linearGradient><linearGradient id="n${id}" x2="0" y2="1"><stop stop-color="#9bff2a"/><stop offset="1" stop-color="#3fd400"/></linearGradient></defs><rect x="${x}" y="${y}" width="${ancho}" height="${ancho}" fill="url(#f${id})"/><path d="${letra("letraD")}" fill="url(#d${id})"/><path d="${letra("letraN")}" fill="url(#n${id})"/></svg></div>`;
};
const html = `<!doctype html><meta charset="utf8"><style>
*{box-sizing:border-box;margin:0}
.p{overflow:hidden;position:relative;margin:10px}
</style>
<div class="p" id="tira" style="width:1600px;height:180px"><svg viewBox="0 0 1600 180" width="1600" height="180"><mask id="calado"><rect width="1600" height="180" fill="#fff"/>${Array.from({ length: 80 }, (_, i) => `<rect x="${(i % 40) * 40 + 10}" y="${i < 40 ? 9 : 153}" width="20" height="18" rx="4"/>`).join("")}</mask><g mask="url(#calado)"><rect width="1600" height="180" fill="#1c120d"/>${["#d6783c", "#3c8caa", "#c8463c", "#5aa06e", "#e1aa50", "#505ab4", "#be5a82", "#78aabe"].map((c, i) => `<g transform="translate(${i * 200 + 12} 36)"><rect width="176" height="108" rx="8" fill="${c}"/><path d="M0 108 58 50l40 44 30-30 48 44z" fill="#0007"/></g>`).join("")}</g></svg></div>
${insignia("pecho", 404)}${insignia("oreja", 420)}
`;
mkdirSync(salida, { recursive: true });
const navegador = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
});
const pagina = await navegador.newPage({
  viewport: { width: 1400, height: 1000 },
});
await pagina.setContent(html);
for (const pieza of await pagina.locator(".p").all())
  await pieza.screenshot({
    path:
      decodeURIComponent(salida.pathname).replace(/^\/(\w:)/, "$1") +
      (await pieza.getAttribute("id")) +
      ".png",
    omitBackground: true,
  });
await navegador.close();
