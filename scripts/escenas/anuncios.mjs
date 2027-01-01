/**
 * Lo que se ve en las fotos de los dos anuncios del inicio, hecho solo para ellas:
 * una clase en marcha, una venta que entra y las tarjetas de los servicios.
 * Después de paisaje.py, que dibuja lo que se ve en la clase: node scripts/escenas/anuncios.mjs
 */
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "@playwright/test";

const { icons } = createRequire(import.meta.url)("@iconify-json/ph/icons.json");
const archivo = (ruta) => new URL("../../" + ruta, import.meta.url);
const lee = (ruta) => readFileSync(archivo(ruta), "utf8");
const en64 = (ruta) => readFileSync(archivo(ruta)).toString("base64");
const logos = JSON.parse(lee("src/ui/logos.json"));
const letra = (familia) =>
  en64(
    `node_modules/@fontsource-variable/${familia}/files/${familia}-latin-wght-normal.woff2`,
  );
const salida = new URL(".trabajo/recortes/", import.meta.url);
mkdirSync(salida, { recursive: true });

const icono = (nombre, talla) =>
  `<svg viewBox="0 0 256 256" width="${talla}" height="${talla}">${icons[nombre].body}</svg>`;
const logo = (id, alto) => {
  const [w, h, cuerpo] = logos[id];
  return `<svg viewBox="0 0 ${w} ${h}" height="${alto}" width="${(alto * w) / h}">${cuerpo}</svg>`;
};
const emblema = lee("public/icono.svg");

const clases = [
  ["Cortes", "scissors-fill", "#ff5a3c,#c81e3a"],
  ["Sonido", "waveform-bold", "#19c8ff,#1463ff"],
  ["Textos", "text-aa-bold", "#ffc21a,#ff7a1a"],
  ["Color", "palette-fill"],
  ["Efectos", "magic-wand-fill", "#ff3d8b,#a3123f"],
];
const clase = `<div class="p" id="clase"><div class="video"><img src="data:image/png;base64,${en64("scripts/escenas/.trabajo/recortes/paisaje.png")}">
<h1>Color de cine</h1><span class="play">${icono("play-fill", 112)}</span><div class="avance"><i></i></div></div>
<ol>${clases
  .map(
    ([nombre, dibujo, tono], i) =>
      `<li${tono ? "" : ' class="va"'}><i style="${tono ? `background:linear-gradient(135deg,${tono})` : ""}">${icono(dibujo, 62)}</i><b>${nombre}</b>${i < 3 ? `<u>${icono("check-bold", 26)}</u>` : ""}</li>`,
  )
  .join("")}</ol></div>`;

const ventas = [
  ["netflix", "Netflix", "#141414", 62],
  ["spotify", "Spotify", "#0f1f14", 66],
  ["disney", "Disney+", "#1238b8", 42],
];
const venta = `<div class="p" id="venta"><div class="hora">9:41<span>${icono("cell-signal-full-fill", 34)}${icono("wifi-high-fill", 34)}${icono("battery-full-fill", 42)}</span></div>
<div class="listo"><span>${icono("check-bold", 150)}</span><h1>Venta<br>confirmada</h1></div>
<div class="hoja">${ventas
  .map(
    ([id, nombre, tono, alto]) =>
      `<p><i style="background:${tono}">${logo(id, alto)}</i><b>${nombre}</b><u>${icono("check-bold", 26)}</u></p>`,
  )
  .join("")}<div class="barras">${[34, 48, 42, 62, 70, 86, 100]
  .map((x) => `<i style="height:${x}%"></i>`)
  .join("")}</div></div><div class="gesto"></div></div>`;

const cartas = {
  netflix: ["#2a0508,#8d0b14", 330],
  spotify: ["#1ed760,#0a7a34", 300],
  disney: ["#2a63ff,#0a1c78", 226],
  crunchyroll: ["#ff7a1a,#d8440a", 300],
};

const navegador = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
});
const pagina = await navegador.newPage({
  viewport: { width: 1700, height: 1500 },
});
await pagina.setContent(`<!doctype html><meta charset="utf8"><style>
@font-face{font-family:DM;src:url(data:font/woff2;base64,${letra("dm-sans")});font-weight:100 1000}
@font-face{font-family:Mont;src:url(data:font/woff2;base64,${letra("montserrat")});font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0;font-style:normal;text-decoration:none;list-style:none}
body{display:flex;flex-wrap:wrap;align-items:start;gap:20px;background:#444;color:#fff;font-family:DM}
svg{display:block;flex:none}
.p{position:relative;flex:none;overflow:hidden;background:#07090c}
u{display:grid;place-items:center;width:46px;height:46px;margin-left:auto;border-radius:50%;background:#5fe00f}
#clase{display:grid;grid-template-columns:1fr 408px;gap:30px;width:1600px;height:900px;padding:34px}
.video{position:relative;overflow:hidden;border-radius:26px}
.video img{width:100%;height:100%;object-fit:cover;filter:contrast(1.16) saturate(1.5) brightness(1.06)}
.video::after{content:"";position:absolute;inset:0;background:linear-gradient(#0006,#0000 26% 66%,#000a)}
.video>:not(img){position:absolute;z-index:1}
.video h1{top:36px;left:44px;font:800 76px/1 Mont;letter-spacing:-.03em}
.play{top:50%;left:50%;display:grid;place-items:center;width:216px;height:216px;border-radius:50%;background:#5fe00f;box-shadow:0 18px 60px #0008;translate:-50% -50%}
.play svg{translate:7px 0}
.avance{right:44px;bottom:44px;left:44px;height:16px;border-radius:9px;background:#fff6}
.avance i{position:absolute;inset:0 42% 0 0;border-radius:9px;background:#5fe00f}
.avance i::after{content:"";position:absolute;top:50%;right:-20px;width:40px;height:40px;border-radius:50%;background:#fff;translate:0 -50%}
#clase ol{display:grid;gap:18px}
#clase li{display:flex;align-items:center;gap:22px;padding:0 20px 0 16px;border-radius:24px;background:#14181e;color:#d5dae2}
#clase li i{display:grid;place-items:center;width:112px;height:112px;border-radius:18px;color:#fff}
#clase li b{font-size:42px;letter-spacing:-.02em}
#clase .va{background:#5fe00f;color:#fff}
#clase .va i{background:#0b1205}
#venta{width:640px;height:1329px;background:linear-gradient(168deg,#8df022,#5fe00f 34%,#38b800 58%)}
.hora{display:flex;align-items:center;justify-content:space-between;padding:34px 50px 0 62px;font-size:34px;font-weight:700}
.hora span{display:flex;align-items:center;gap:8px}
.listo{display:grid;justify-items:center;gap:34px;padding-top:62px;text-align:center}
.listo span{display:grid;place-items:center;width:236px;height:236px;border-radius:50%;background:#fff;color:#45c400;box-shadow:0 22px 50px #1a5c0066}
.listo h1{font:800 78px/1 Mont;letter-spacing:-.035em}
.hoja{position:absolute;inset:618px 0 0;padding:26px 34px 0;border-radius:56px 56px 0 0;background:#0a0c0b}
.hoja p{display:flex;align-items:center;gap:26px;height:128px;border-bottom:2px solid #ffffff14}
.hoja p i{display:grid;place-items:center;width:92px;height:92px;border-radius:24px}
.hoja b{font-size:44px;letter-spacing:-.02em}
.barras{display:flex;align-items:end;gap:18px;height:232px;margin-top:34px}
.barras i{flex:1;border-radius:12px 12px 0 0;background:#2b3230}
.barras i:last-child{background:linear-gradient(#9bf52b,#4fce06)}
.gesto{position:absolute;bottom:14px;left:50%;width:220px;height:9px;border-radius:9px;background:#fff;translate:-50%}
.carta{width:640px;height:1010px}
.carta::before{content:"";position:absolute;inset:0;background:linear-gradient(126deg,#ffffff38,#fff0 42%)}
.carta svg{position:absolute;top:232px;left:50%;translate:-50% -50%}
#bolsa svg{width:760px;height:760px}
#bolsa{background:none}
</style>${clase}${venta}${Object.entries(cartas)
  .map(
    ([id, [tono, alto]]) =>
      `<div class="p carta" id="carta-${id}" style="background:linear-gradient(150deg,${tono})">${logo(id, alto)}</div>`,
  )
  .join("")}<div class="p" id="bolsa">${emblema}</div>`);
await pagina.evaluate(() => {
  document.body.style.background = "none";
  return document.fonts.ready;
});
for (const pieza of await pagina.locator(".p").all())
  await pieza.screenshot({
    path:
      decodeURIComponent(salida.pathname).replace(/^\/(\w:)/, "$1") +
      (await pieza.getAttribute("id")) +
      ".png",
    omitBackground: true,
  });
await navegador.close();
