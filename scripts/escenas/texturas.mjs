// Lo que se ve en las pantallas, la claqueta, la foto, los libros y la caja de las escenas
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const lee = (ruta) =>
  readFileSync(new URL("../../" + ruta, import.meta.url), "utf8");
const logos = JSON.parse(lee("src/ui/logos.json"));
const nova = lee("public/nova.svg");
const salida = new URL(".trabajo/", import.meta.url);
const logo = (id, alto, color = "#fff") => {
  const [w, h, body] = logos[id];
  return `<svg viewBox="0 0 ${w} ${h}" style="height:${alto}px;width:${(alto * w) / h}px;color:${color}">${body}</svg>`;
};
const t = (fondo, dentro, extra = "") =>
  `<div style="display:grid;place-items:center;border-radius:26px;background:${fondo};${extra}">${dentro}</div>`;
const montes = (cielo, sol, m1, m2, m3) =>
  `<svg viewBox="0 0 600 460" width="600" height="460"><defs><linearGradient id="g${sol.slice(1)}" x1="0" y1="0" x2="0" y2="1">${cielo.map((c, i) => `<stop offset="${i / (cielo.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient></defs><rect width="600" height="460" fill="url(#g${sol.slice(1)})"/><circle cx="410" cy="190" r="62" fill="${sol}"/><path d="M0 330 130 200l90 84 110-140 120 150 70-50 80 76v190H0z" fill="${m1}"/><path d="M0 380 90 300l120 90 130-110 130 100 130-70v150H0z" fill="${m2}"/><path d="M0 430q150-60 300-20t300-20v70H0z" fill="${m3}"/></svg>`;
const html = `<!doctype html><meta charset="utf8"><style>
*{box-sizing:border-box;margin:0}body{font-family:"Segoe UI",Arial;font-weight:700}
.p{overflow:hidden;position:relative;margin:10px}
</style>
<div class="p" id="tv" style="width:1280px;height:740px;background:#05060d;color:#fff">
 <svg viewBox="0 0 1280 740" width="1280" height="740" style="position:absolute;inset:0">
  <defs>
   <radialGradient id="cielo" cx=".66" cy=".3" r=".9"><stop offset="0" stop-color="#5b2bd0"/><stop offset=".38" stop-color="#1c1a7a"/><stop offset="1" stop-color="#050617"/></radialGradient>
   <radialGradient id="planeta" cx=".32" cy=".24" r=".86"><stop offset="0" stop-color="#ffe3a8"/><stop offset=".3" stop-color="#ff8a4a"/><stop offset=".62" stop-color="#b3246e"/><stop offset="1" stop-color="#1a0b38"/></radialGradient>
   <linearGradient id="aro"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".95"/><stop offset="1" stop-color="#8fd8ff" stop-opacity=".75"/></linearGradient>
   <filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="34"/></filter>
  </defs>
  <rect width="1280" height="740" fill="url(#cielo)"/>
  ${Array.from({ length: 120 }, (_, i) => `<circle cx="${(i * 397) % 1280}" cy="${(i * 211) % 560}" r="${1 + (i % 4) * 0.7}" fill="#fff" opacity="${0.35 + (i % 5) * 0.13}"/>`).join("")}
  <circle cx="900" cy="250" r="190" fill="#ff7a4a" opacity=".55" filter="url(#b)"/>
  <circle cx="900" cy="250" r="172" fill="url(#planeta)"/>
  <path d="M640 330c-28 40 60 52 220 16s330-116 300-156c-12-16-54-18-104-10 40 2 58 10 52 24-14 32-118 78-236 106s-190 30-194 14c-2-8 8-20 26-34-34 14-54 28-64 40z" fill="url(#aro)"/>
 </svg>
 <div style="position:absolute;left:64px;top:92px"><b style="display:block;font:900 150px/1 'Arial Black';letter-spacing:-6px">NOVA</b>
  <span style="display:flex;gap:18px;margin-top:34px"><i style="display:grid;place-items:center;width:250px;height:78px;border-radius:14px;background:#fff"><svg viewBox="0 0 24 24" width="50"><path d="M7 4.5v15l12-7.5z" fill="#10131a"/></svg></i><i style="width:150px;height:78px;border-radius:14px;background:#ffffff3d"></i></span></div>
 <div style="position:absolute;left:44px;right:44px;bottom:38px;height:210px;display:grid;grid-template-columns:repeat(5,1fr);gap:18px">
 ${t("radial-gradient(circle at 30% 20%,#7d0b14,#1c0205 85%)", logo("netflix", 146))}
 ${t("linear-gradient(145deg,#1b9fe0,#06406e)", logo("prime", 150))}
 ${t("linear-gradient(145deg,#1551e0,#04103f)", logo("disney", 104))}
 ${t("linear-gradient(145deg,#7a35ff,#1d0a5c)", logo("hbo", 160))}
 ${t("linear-gradient(145deg,#ff9a3c,#e85d00)", logo("crunchyroll", 130))}
 </div>
</div>
<div class="p" id="movil" style="width:720px;height:1500px;background:#0b0c11;padding:70px 34px 40px;display:flex;flex-direction:column;gap:30px;color:#fff">
 <div style="display:flex;align-items:center;justify-content:space-between">${logo("capcut", 70)}<b style="background:#12d4e6;color:#03222a;border-radius:16px;padding:14px 34px;font-size:32px">Exportar</b></div>
 <div style="flex:1;border-radius:30px;overflow:hidden;position:relative">${montes(["#17224d", "#a03a7c", "#ff8e53"], "#ffe2a0", "#43285f", "#291b47", "#130d29").replace('width="600" height="460"', 'width="100%" height="100%" preserveAspectRatio="xMidYMid slice"')}<svg viewBox="0 0 24 24" width="190" style="position:absolute;inset:0;margin:auto;color:#fff"><circle cx="12" cy="12" r="11" fill="#0009"/><path d="M9.5 7.6v8.8l7-4.4z" fill="#fff"/></svg></div>
 <div style="position:relative;display:grid;gap:18px;height:470px;grid-template-rows:1.5fr 1fr 1fr 1fr">
  <div style="display:grid;grid-template-columns:2fr 1.3fr 1.7fr;gap:8px">${["#ff8e53,#a03a7c", "#2aa7ff,#17224d", "#ffc247,#e85d00"].map((g) => `<i style="border-radius:16px;background:linear-gradient(120deg,${g})"></i>`).join("")}</div>
  <div style="margin-left:12%;margin-right:30%;border-radius:14px;background:#18c7d8"></div>
  <div style="margin-left:34%;margin-right:4%;border-radius:14px;background:#a259ff"></div>
  <div style="margin-right:14%;border-radius:14px;background:#1fcf6d"></div>
  <i style="position:absolute;left:48%;top:-16px;bottom:-10px;width:8px;border-radius:9px;background:#fff"></i>
 </div>
</div>
<div class="p" id="pizarra" style="width:1200px;height:800px;background:#14161b;color:#f2f2ee;padding:44px 54px;font-size:58px;letter-spacing:2px">
 <div style="border-bottom:7px solid #e9e9e4;padding-bottom:26px;display:flex;justify-content:space-between"><span>NOVA360</span><span style="font-size:44px;opacity:.8">2026</span></div>
 <div style="display:grid;grid-template-columns:1fr 1fr 1fr;border-bottom:7px solid #e9e9e4;text-align:center">${[
   ["ESCENA", "12"],
   ["TOMA", "3"],
   ["ROLLO", "A"],
 ]
   .map(
     ([a, b], i) =>
       `<div style="padding:20px 0 26px;${i ? "border-left:7px solid #e9e9e4" : ""}"><small style="font-size:32px;opacity:.75">${a}</small><br><b style="font-size:150px;line-height:1.05">${b}</b></div>`,
   )
   .join("")}</div>
 <div style="padding-top:28px;font-size:44px;opacity:.85">DIRECTOR<i style="display:block;height:6px;background:#e9e9e4;margin-top:80px;opacity:.6"></i></div>
</div>
<div class="p" id="barra" style="width:1200px;height:130px;background:repeating-linear-gradient(115deg,#f4f3ee 0 100px,#101116 100px 200px)"></div>
<div class="p" id="foto1" style="width:660px;height:560px;background:#f6f4ee;padding:30px">${montes(["#0f2d5e", "#e0607e", "#ffc46b"], "#fff0c2", "#54336b", "#31224f", "#171232")}</div>
<div class="p" id="tapa1" style="width:700px;height:960px;background:#10343d;color:#e9c46a;padding:80px 70px"><b style="display:block;font-size:96px;line-height:1">Diseño</b><i style="display:block;height:12px;width:200px;background:#e9c46a;margin:40px 0"></i><svg viewBox="0 0 100 80" width="560"><g fill="none" stroke="#e9c46a" stroke-width="2.4"><circle cx="38" cy="42" r="27"/><circle cx="62" cy="42" r="27"/></g></svg></div>
<div class="p" id="tapa2" style="width:700px;height:960px;background:#6d1520;color:#f3dcc0;padding:80px 70px"><b style="display:block;font-size:96px;line-height:1">Video</b><i style="display:block;height:12px;width:200px;background:#f3dcc0;margin:40px 0"></i><svg viewBox="0 0 100 80" width="560"><path d="M28 10v60l52-30z" fill="none" stroke="#f3dcc0" stroke-width="3" stroke-linejoin="round"/></svg></div>
<div class="p" id="tapa3" style="width:700px;height:960px;background:#d9d3c5;color:#1b1d22;padding:80px 70px"><b style="display:block;font-size:92px;line-height:1">Ventas</b><i style="display:block;height:12px;width:200px;background:#cf4a12;margin:40px 0"></i><svg viewBox="0 0 100 80" width="560"><path d="M8 66 34 42l16 12 38-40" fill="none" stroke="#cf4a12" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
<div class="p" id="lado" style="width:1000px;height:760px;background:#b98a5c;display:grid;place-items:center"><div style="width:330px;filter:brightness(1)">${nova.replace("<svg", '<svg style="width:330px;height:330px"')}</div></div>
<div class="p" id="tira" style="width:1600px;height:180px"><svg viewBox="0 0 1600 180" width="1600" height="180"><mask id="calado"><rect width="1600" height="180" fill="#fff"/>${Array.from({ length: 80 }, (_, i) => `<rect x="${(i % 40) * 40 + 10}" y="${i < 40 ? 9 : 153}" width="20" height="18" rx="4"/>`).join("")}</mask><g mask="url(#calado)"><rect width="1600" height="180" fill="#1c120d"/>${["#d6783c", "#3c8caa", "#c8463c", "#5aa06e", "#e1aa50", "#505ab4", "#be5a82", "#78aabe"].map((c, i) => `<g transform="translate(${i * 200 + 12} 36)"><rect width="176" height="108" rx="8" fill="${c}"/><path d="M0 108 58 50l40 44 30-30 48 44z" fill="#0007"/></g>`).join("")}</g></svg></div>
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
