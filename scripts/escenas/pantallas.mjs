/**
 * Lo que se ve en la tablet del anuncio, cuadro por cuadro: el inicio con las apps,
 * cada una al abrirse y su corto a pantalla completa. Los tiempos salen de guion.json,
 * igual que en anuncio.py, y los cortos de cortos.mjs.
 * Con números solo saca esos cuadros, para probar: node scripts/escenas/pantallas.mjs 90 140
 */
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { chromium } from "@playwright/test";

const lee = (ruta) =>
  readFileSync(new URL("../../" + ruta, import.meta.url), "utf8");
const logos = JSON.parse(lee("src/ui/logos.json"));
const rotulos = JSON.parse(lee("src/ui/rotulos.json"));
const guion = JSON.parse(lee("scripts/escenas/guion.json"));
const letra = readFileSync(
  new URL(
    "../../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
    import.meta.url,
  ),
).toString("base64");
const ids = guion.apps.map((a) => a.id);
const total = guion.llega + guion.tramo * ids.length;
const [ANCHO, ALTO] = [1120, 677];

const logo = (id, alto, de = logos) => {
  const [w, h, body] = de[id];
  return `<svg class="logo" viewBox="0 0 ${w} ${h}" style="height:${alto}px;width:${(alto * w) / h}px">${body}</svg>`;
};
const play = `<svg viewBox="0 0 24 24"><path d="M7 4.6v14.8L19.4 12z"/></svg>`;
const marcas = {
  netflix: [logo("netflix", 34, rotulos), ["Inicio", "Series", "Películas"]],
  disney: [logo("disney", 66), ["Inicio", "Buscar", "Originales"]],
  spotify: [logo("spotify", 44, rotulos), ["Inicio", "Buscar", "Biblioteca"]],
  crunchyroll: [
    `<span class="cr">${logo("crunchyroll", 40)}crunchyroll</span>`,
    ["Inicio", "Simulcast", "Géneros"],
  ],
};
/** El inicio de cada app con su portada en movimiento y, encima, el corto cuando se reproduce */
const dentro = ({ id, tipo, titulo, autor, lista }) => {
  const [marca, menu] = marcas[id];
  return `<div class="todo"><img class="foto"><div class="velo"></div>
<header>${marca}<nav>${menu.map((x, i) => `<b${i ? "" : ' class="on"'}>${x}</b>`).join("")}</nav><u></u></header>
<section><small>${tipo}</small><h1>${titulo}</h1>${autor ? `<h3>${autor}</h3>` : ""}<p><button class="b">${play}${autor ? "Escuchar" : "Reproducir"}</button><button>${autor ? "Seguir" : "Mi lista"}</button></p></section>
${
  lista
    ? `<div class="abajo"><h2>${lista}</h2><div class="fila">${guion.afiches[id]
        .map(
          (_, i) => `<i><img src="http://cortos/${id}-afiche${i}/000.jpg"></i>`,
        )
        .join("")}</div></div>`
    : `<div class="abajo"><h2>Suena ahora</h2><div class="ondas quieta">${"<i></i>".repeat(56)}</div></div>`
}</div>
<div class="cine"><img><div class="sombra"></div>${autor ? `<div class="ondas viva">${"<i></i>".repeat(56)}</div>` : ""}<div class="datos"><b>${titulo}</b><span>${autor ?? tipo}</span></div><div class="avance"><i></i></div></div>`;
};
const mosaico = [
  "netflix",
  "prime",
  "hbo",
  "disney",
  "crunchyroll",
  "spotify",
  "youtube",
  "dgo",
];
/** Alto del logo en la portada chica, en la grande y al abrirse */
const altos = {
  netflix: [54, 84, 120],
  disney: [88, 128, 220],
  spotify: [58, 84, 120],
  crunchyroll: [84, 118, 240],
  prime: [104],
  hbo: [106],
  youtube: [48],
  dgo: [98],
};
/** Con el nombre escrito cuando lo hay */
const de = (id) =>
  ["netflix", "spotify", "youtube"].includes(id) ? rotulos : logos;
const html = `<!doctype html><meta charset="utf8"><style>
@font-face{font-family:DM;src:url(data:font/woff2;base64,${letra});font-weight:100 1000}
${lee("src/estilos/color.css")}
*{box-sizing:border-box;margin:0}
body{width:${ANCHO}px;height:${ALTO}px;overflow:hidden;background:#000;color:#fff;font-family:DM}
#inicio,.app,.todo,.cine,.cine>img,.sombra{position:absolute;inset:0;overflow:hidden}
#inicio{background:radial-gradient(70% 90% at 12% 0,#20360f,#0000),radial-gradient(60% 80% at 100% 100%,#0d2b16,#0000),#080a08}
.techo{position:absolute;inset:0 0 auto;display:flex;align-items:center;gap:14px;height:76px;padding:0 30px;font-size:30px;font-weight:900;letter-spacing:-.03em}
.techo svg{width:50px;height:50px}.techo em{font-style:normal;color:#8dff1a}
.techo u{margin-left:auto;width:44px;height:44px;border-radius:50%;background:linear-gradient(140deg,#c8ff4a,#5fe00f);box-shadow:0 0 0 4px #ffffff26}
/* Portada de cada app: escena, tinte de la marca, brillo arriba y canto de vidrio */
.ficha{position:absolute;overflow:hidden;border-radius:26px;color:#fff;box-shadow:0 16px 34px -14px color-mix(in srgb,var(--m) 78%,#000)}
.ficha>img,.ficha::before,.ficha::after{position:absolute;inset:0;content:""}
.ficha::before{z-index:1;background:linear-gradient(180deg,color-mix(in srgb,var(--m) 12%,#0000),color-mix(in srgb,var(--m) 46%,#0000) 42%,color-mix(in srgb,var(--m) 88%,#000) 100%)}
.ficha::after{z-index:3;border-radius:inherit;background:linear-gradient(158deg,#ffffff3d,#fff0 34%);box-shadow:inset 0 0 0 2.5px #ffffff38,inset 0 3px 0 #ffffff66}
.ficha>span{position:absolute;z-index:2;left:0;right:0;display:grid;place-items:center;filter:drop-shadow(0 4px 12px #000a)}
.chico{inset:0}
.gran{bottom:34px;padding-left:36px;justify-items:start}
.gran small{margin-top:12px;font-size:27px;font-weight:700;opacity:.92}
.ficha.netflix{--m:#c4000f}.ficha.disney{--m:#0f43d8}.ficha.spotify{--m:#0b9c3f}.ficha.crunchyroll{--m:#f26200}
.ficha.prime{--m:#0089d6}.ficha.hbo{--m:#5a22c8}.ficha.youtube{--m:#e00026}.ficha.dgo{--m:#0a62e0}
.toque{position:absolute;width:190px;height:190px;border-radius:50%;border:10px solid #fff;background:#ffffff59;translate:-50% -50%}
img{display:block;width:100%;height:100%;object-fit:cover}
.todo{transform-origin:50% 40%}
.foto{position:absolute;inset:0 0 auto;height:560px;object-position:58% 30%}
.velo{position:absolute;inset:0;background:linear-gradient(90deg,#000000e0,#0000 60%),linear-gradient(#000a,#0000 22%,#0000 48%,var(--pie) 80%)}
header{position:absolute;inset:0 0 auto;display:flex;align-items:center;gap:44px;height:96px;padding:0 44px}
header nav{display:flex;gap:34px;font-size:25px}
header b{font-weight:600;opacity:.75}header b.on{opacity:1;font-weight:800}
header u{margin-left:auto;width:46px;height:46px;border-radius:12px;background:linear-gradient(140deg,#c8ff4a,#5fe00f)}
.netflix header .logo{color:#e50914}.spotify header .logo{color:#1ed760}
.cr{display:flex;align-items:center;gap:12px;font-size:36px;font-weight:800;letter-spacing:-.04em;color:#ff7a1a}
section{position:absolute;left:44px;bottom:236px;width:800px}
section small{display:block;margin-bottom:6px;font-size:27px;font-weight:700;color:var(--marca)}
h1{font-size:112px;font-weight:1000;line-height:.95;letter-spacing:-.05em}
.spotify h1{font-size:92px}
h3{margin-top:8px;font-size:32px;font-weight:600;opacity:.8}
section p{display:flex;gap:16px;margin-top:22px}
button{display:flex;align-items:center;gap:10px;height:70px;padding:0 32px;border:0;border-radius:14px;background:#ffffff38;color:#fff;font:700 29px DM}
button svg{width:32px;height:32px;fill:currentColor}
button.b{background:var(--boton);color:var(--tinta-boton)}
.abajo{position:absolute;left:44px;right:44px;bottom:26px}
.abajo h2{margin-bottom:12px;font-size:28px;font-weight:700}
.fila{display:flex;gap:18px}
.fila i{flex:none;width:236px;height:134px;border-radius:14px;overflow:hidden}
.ondas{display:flex;align-items:center;gap:7px;height:110px}
.ondas i{flex:1;border-radius:9px;background:#1ed760}
.quieta i{opacity:.5}
.cine{background:#000}
.cine>img{object-position:50% 40%}
.sombra{background:linear-gradient(#0000 62%,#000000d9)}
.viva{position:absolute;inset:auto 44px 118px;height:230px;align-items:flex-end}
.datos{position:absolute;left:44px;bottom:56px;display:flex;align-items:baseline;gap:18px}
.datos b{font-size:44px;font-weight:900;letter-spacing:-.03em}.datos span{font-size:27px;font-weight:600;opacity:.8}
.avance{position:absolute;inset:auto 44px 30px;height:9px;border-radius:9px;background:#ffffff4d}
.avance i{display:block;height:100%;border-radius:9px;background:var(--marca)}
.hola{position:absolute;inset:0;display:grid;place-items:center}
.hola>*{grid-area:1/1}.hola>img{position:absolute;inset:0;opacity:.8;mix-blend-mode:luminosity;filter:blur(3px) brightness(1.15)}.hola>span{z-index:1;filter:drop-shadow(0 6px 22px #000b)}
</style>
<div id="inicio"><div class="techo">${lee("public/icono.svg")}<span>Digital <em>Nova</em>360</span><u></u></div>${mosaico
  .map((id) => {
    const app = guion.apps.find((a) => a.id === id);
    return `<div class="ficha ${id}" data-id="${id}"><img src="http://cortos/mosaico-${id}/000.jpg"><span class="chico">${logo(id, altos[id][0], de(id))}</span>${app ? `<span class="gran">${logo(id, altos[id][1], de(id))}<small>${app.autor ? "Escucha" : "Mira"} ${app.titulo}</small></span>` : ""}</div>`;
  })
  .join("")}</div>
${guion.apps
  .map(
    (a) =>
      `<div class="app ${a.id}" data-app="${a.id}">${dentro(a)}<div class="hola"><img><span>${logo(a.id, altos[a.id][2], de(a.id))}</span></div></div>`,
  )
  .join("")}
<div class="toque"></div>`;

const navegador = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
});
const pagina = await navegador.newPage({
  viewport: { width: ANCHO, height: ALTO },
});
const cuadros = new URL(".trabajo/cine/cuadros/", import.meta.url);
await pagina.route("http://cortos/**", (ruta) => {
  const archivo = new URL(
    "." + new URL(ruta.request().url()).pathname,
    cuadros,
  );
  return existsSync(archivo)
    ? ruta.fulfill({ body: readFileSync(archivo), contentType: "image/jpeg" })
    : ruta.abort();
});
await pagina.setContent(html);
await pagina.evaluate(
  async ({ guion, mosaico, ANCHO, ALTO, total }) => {
    const { llega, tramo, toca, abre, play, cierra, pulso } = guion;
    const ids = guion.apps.map((a) => a.id);
    const $ = (s, e = document) => e.querySelector(s);
    const suave = (t, a, b) => {
      t = Math.min(Math.max((t - a) / (b - a), 0), 1);
      return t * t * (3 - 2 * t);
    };
    const sale = (t, a, b) =>
      1 - (1 - Math.min(Math.max((t - a) / (b - a), 0), 1)) ** 3;
    const mez = (a, b, t) => a + (b - a) * t;
    const estilo = {
      netflix: ["#ff2b39", "#fff", "#0a0a0b", "#0a0a0b"],
      disney: ["#8fd0ff", "#fff", "#06133a", "#050e2b"],
      spotify: ["#1ed760", "#1ed760", "#04170b", "#07100b"],
      crunchyroll: ["#ff8a2a", "#ff7a1a", "#140700", "#0b0b0d"],
    };
    for (const [id, [marca, b, t, pie]] of Object.entries(estilo)) {
      const e = $(`[data-app=${id}]`);
      e.style.cssText = `--marca:${marca};--boton:${b};--tinta-boton:${t};--pie:${pie};background:${pie}`;
      $(".hola", e).style.background = {
        netflix: "#a8000d",
        disney: "#0b2fa8",
        spotify: "#08863a",
        crunchyroll: "#e65a00",
      }[id];
    }
    // Los cuadros de los cortos se cargan antes, así ninguno llega tarde
    const cargados = {};
    const trae = async (carpeta, n) => {
      cargados[carpeta] = await Promise.all(
        Array.from({ length: n }, async (_, i) => {
          const im = new Image();
          im.src = `http://cortos/${carpeta}/${String(i).padStart(3, "0")}.jpg`;
          await im.decode();
          return im.src;
        }),
      );
    };
    for (const a of guion.apps) {
      await trae(a.id + "-portada", 32);
      for (const [i, [, , n]] of a.escenas.entries())
        await trae(`${a.id}-${i}`, n);
    }
    /** Qué cuadro del corto toca `t` cuadros después de darle a reproducir */
    const escena = (app, t) => {
      let resto = Math.max(0, Math.floor(t));
      for (const [i, [, , n]] of app.escenas.entries()) {
        // Un solo corto que no alcanza va y vuelve
        if (app.escenas.length === 1) {
          const k = resto % (2 * n - 2);
          return cargados[`${app.id}-0`][k < n ? k : 2 * n - 2 - k];
        }
        if (resto < n || i === app.escenas.length - 1)
          return cargados[`${app.id}-${i}`][Math.min(resto, n - 1)];
        resto -= n;
      }
    };

    // Lugares del inicio: el grande, dos chicos, el ancho y los cuatro de abajo
    const [M, H, TECHO] = [24, 18, 78];
    const cw = (ANCHO - 2 * M - 3 * H) / 4;
    const ch = (ALTO - TECHO - M - 2 * H) / 3;
    const sitio = (c, f, w = 1, h = 1) => [
      M + c * (cw + H),
      TECHO + f * (ch + H),
      w * cw + (w - 1) * H,
      h * ch + (h - 1) * H,
    ];
    const S = [
      sitio(0, 0, 2, 2),
      sitio(2, 0),
      sitio(3, 0),
      sitio(2, 1, 2),
      sitio(0, 2),
      sitio(1, 2),
      sitio(2, 2),
      sitio(3, 2),
    ];
    // En cada vuelta la app que sigue cambia su lugar con la grande, y al final todo vuelve al orden de partida
    const orden = [Object.fromEntries(mosaico.map((id, i) => [id, i]))];
    for (let k = 1; k < ids.length; k++) {
      const o = { ...orden[k - 1] };
      [o[ids[k - 1]], o[ids[k]]] = [o[ids[k]], o[ids[k - 1]]];
      orden.push(o);
    }
    orden.push(orden[0]);
    const barras = (e, t, fuerza) =>
      e.querySelectorAll("i").forEach((o, i) => {
        const cae = 1 - ((((t % pulso) + pulso) % pulso) / pulso) * 0.62;
        const forma =
          0.3 +
          0.7 *
            Math.abs(
              Math.sin(i * 0.7 + t * 0.11) * Math.cos(i * 0.31 - t * 0.07),
            );
        const h =
          7 + 93 * fuerza * forma * cae * (0.75 + 0.25 * Math.sin(i * 2.1 + t));
        o.style.height = Math.max(6, Math.min(100, h)) + "%";
      });

    window.pinta = async (f) => {
      const g = f - llega;
      const k = g < 0 ? 0 : Math.floor(g / tramo) % ids.length;
      const s = g < 0 ? -1 : g % tramo;
      const app = guion.apps[k];
      const cambio = suave(s, cierra + 5, tramo - 1);
      const abierto =
        g < 0
          ? 0
          : sale(s, toca + 1, abre - 1) *
            (1 - suave(s, cierra - 1, cierra + 8));
      for (const e of document.querySelectorAll(".ficha")) {
        const id = e.dataset.id;
        const [a, b] = [S[orden[k][id]], S[orden[k + 1][id]]];
        const [x, y, w, h] = a.map((v, i) => mez(v, b[i], cambio));
        const crece = Math.min(1, (w * h) / (S[0][2] * S[0][3]));
        let escala = 1;
        if (id === app.id && s >= 0)
          escala =
            1 - 0.07 * (suave(s, toca - 2, toca) - suave(s, toca, toca + 4));
        // Al llegar el robot las apps se asoman una tras otra
        const turno = 29 + orden[0][id];
        if (f < llega)
          escala *= 1 + 0.05 * Math.sin(Math.PI * suave(f, turno, turno + 8));
        e.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;scale:${escala};z-index:${a === b ? 0 : id === ids[(k + 1) % ids.length] ? 2 : 1}`;
        const gran = $(".gran", e);
        const ver = gran ? suave(crece, 0.6, 0.95) : 0;
        if (gran) gran.style.opacity = ver;
        $(".chico", e).style.opacity = 1 - ver;
        // La escena se acerca despacio, como un cartel vivo
        const vaiven =
          (Math.sin((f / total) * Math.PI * 6 + orden[0][id]) + 1) / 2;
        e.firstElementChild.style.scale = 1.04 + 0.09 * vaiven;
      }
      const inicio = $("#inicio");
      inicio.style.scale = 1 - 0.08 * abierto;
      inicio.style.filter =
        abierto > 0.02 ? `brightness(${1 - 0.6 * abierto})` : "";

      const esperas = [];
      const pon = (img, src) => {
        if (img.src === src) return;
        img.src = src;
        esperas.push(img.decode());
      };
      for (const e of document.querySelectorAll(".app")) {
        const suya = e.dataset.app === app.id && abierto > 0.004;
        e.style.visibility = suya ? "visible" : "hidden";
        if (!suya) continue;
        const [x, y, w, h] = S[0];
        const v = 1 - abierto;
        e.style.clipPath = `inset(${y * v}px ${(ANCHO - x - w) * v}px ${(ALTO - y - h) * v}px ${x * v}px round ${mez(4, 26, v)}px)`;
        // La bienvenida con el logo dura poco y da paso al inicio de la app
        const hola = $(".hola", e);
        hola.style.opacity =
          1 - suave(s, abre, abre + 4) * (1 - suave(s, cierra, cierra + 4));
        pon(hola.firstElementChild, `http://cortos/mosaico-${app.id}/000.jpg`);
        const lema = hola.lastElementChild;
        lema.style.translate = `${(x + w / 2 - ANCHO / 2) * v}px ${(y + h / 2 - ALTO / 2) * v}px`;
        lema.style.scale =
          mez(0.56, 1, abierto) + 0.05 * suave(s, abre - 3, abre + 5);
        const t = s - abre;
        $(".todo", e).style.scale = 1.06 - 0.06 * sale(t, 0, 10);
        pon(
          $(".foto", e),
          cargados[app.id + "-portada"][Math.min(31, Math.max(0, t))],
        );
        const texto = $("section", e);
        texto.style.translate = `${-46 * (1 - sale(t, 1, 9))}px`;
        texto.style.opacity = suave(t, 1, 6);
        const abajo = $(".abajo", e);
        abajo.style.opacity = suave(t, 2, 8);
        const fila = $(".fila", e);
        if (fila) fila.style.translate = `${150 * (1 - sale(t, 2, 13))}px`;
        else barras($(".quieta", e), 0, 0.5);
        $(".b", e).style.scale =
          1 - 0.1 * (suave(s, play - 2, play) - suave(s, play, play + 4));

        // El corto crece desde el botón hasta llenar la pantalla
        const cine = $(".cine", e);
        const lleno = sale(s, play, play + 6);
        cine.style.visibility = s >= play ? "inherit" : "hidden";
        if (s < play) continue;
        const cx = ANCHO * (0.5 + guion.botonPlay[0]);
        const cy = ALTO * (0.5 - guion.botonPlay[1]);
        cine.style.clipPath = `circle(${mez(4, 115, lleno)}% at ${cx}px ${cy}px)`;
        const c = s - play - 2;
        const img = $("img", cine);
        pon(img, escena(app, c));
        const golpe =
          app.id === "spotify"
            ? 0.035 * (1 - (((c % pulso) + pulso) % pulso) / pulso)
            : 0;
        img.style.scale = 1.03 + 0.0006 * c + golpe;
        $(".avance i", cine).style.width = 24 + c * 0.5 + "%";
        $(".datos", cine).style.opacity = suave(c, 2, 8);
        const viva = $(".viva", cine);
        if (viva) barras(viva, c, suave(c, 0, 6));
      }
      // La onda del dedo, en la app y después en el botón de reproducir
      const [desde, donde] =
        s >= play ? [play, guion.botonPlay] : [toca, guion.boton];
      const onda = (s - desde) / 11;
      $(".toque").style.cssText =
        `visibility:${s >= desde && onda < 1 ? "visible" : "hidden"};left:${ANCHO * (0.5 + donde[0])}px;top:${ALTO * (0.5 - donde[1])}px;scale:${mez(0.25, 1.35, onda)};opacity:${1 - onda}`;
      await Promise.all(esperas);
    };
  },
  { guion, mosaico, ANCHO, ALTO, total },
);
await pagina.evaluate(() => document.fonts.ready);
const salida = decodeURIComponent(
  new URL(".trabajo/ui/", import.meta.url).pathname,
).replace(/^\/(\w:)/, "$1");
const pedidos = process.argv.slice(2).map(Number);
if (!pedidos.length) rmSync(salida, { recursive: true, force: true });
mkdirSync(salida, { recursive: true });
for (const f of pedidos.length
  ? pedidos
  : Array.from({ length: total + 1 }, (_, i) => i)) {
  await pagina.evaluate((f) => window.pinta(f), f);
  await pagina.screenshot({
    path: salida + String(f).padStart(4, "0") + ".png",
  });
}
await navegador.close();
