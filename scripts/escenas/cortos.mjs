/**
 * Baja los cortos y la canción del anuncio y saca los cuadros que pide guion.json.
 * Todo tiene licencia Creative Commons Atribución y se acredita en la página de términos.
 */
import {
  createReadStream,
  existsSync,
  mkdirSync,
  rmSync,
  statSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { chromium } from "@playwright/test";

const commons = (ruta, nombre) =>
  `https://upload.wikimedia.org/wikipedia/commons/transcoded/${ruta}/${nombre}/${nombre}.480p.vp9.webm`;
const fuentes = {
  "charge.webm": commons("7/7a", "Charge_-_Blender_Open_Movie-full_movie.webm"),
  "spring.webm": commons("a/a5", "Spring_-_Blender_Open_Movie.webm"),
  "wing.webm": commons(
    "3/38",
    "WING_IT%21_-_Blender_Open_Movie-full_movie.webm",
  ),
  "sprite.webm": commons(
    "7/76",
    "Sprite_Fright_-_Blender_Open_Movie-full_movie.webm",
  ),
  "tos.webm": commons(
    "1/10",
    "Tears_of_Steel_in_4k_-_Official_Blender_Foundation_release.webm",
  ),
  "cancion.mp3":
    "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Latin%20Industries.mp3",
};
const guion = JSON.parse(
  readFileSync(new URL("guion.json", import.meta.url), "utf8"),
);
const base = decodeURIComponent(
  new URL(".trabajo/cine/", import.meta.url).pathname,
).replace(/^\/(\w:)/, "$1");
mkdirSync(base + "originales", { recursive: true });
for (const [nombre, url] of Object.entries(fuentes)) {
  if (existsSync(base + "originales/" + nombre)) continue;
  console.log("Bajando", nombre);
  const r = await fetch(url, { headers: { "User-Agent": "cortos/1.0" } });
  if (!r.ok) throw new Error(nombre + " respondió " + r.status);
  writeFileSync(
    base + "originales/" + nombre,
    Buffer.from(await r.arrayBuffer()),
  );
}

// El navegador lee los cortos por partes desde este equipo
const servidor = createServer((q, r) => {
  const ruta = base + "originales" + q.url;
  if (!existsSync(ruta) || q.url === "/") {
    r.writeHead(200, { "Content-Type": "text/html" });
    return r.end("<!doctype html><title>cortos</title>");
  }
  const total = statSync(ruta).size;
  const [, a, b] = /bytes=(\d+)-(\d*)/.exec(q.headers.range ?? "bytes=0-");
  const fin = b ? +b : total - 1;
  r.writeHead(206, {
    "Content-Type": "video/webm",
    "Accept-Ranges": "bytes",
    "Content-Length": fin - a + 1,
    "Content-Range": `bytes ${a}-${fin}/${total}`,
  });
  createReadStream(ruta, { start: +a, end: fin }).pipe(r);
});
await new Promise((listo) => servidor.listen(0, "127.0.0.1", listo));

const navegador = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
});
const pagina = await navegador.newPage();
await pagina.goto(`http://127.0.0.1:${servidor.address().port}/`);
/** Guarda los cuadros del corto en esos segundos */
async function saca(corto, segundos, carpeta, ancho) {
  mkdirSync(base + carpeta, { recursive: true });
  const cuadros = await pagina.evaluate(
    async ([corto, segundos, ancho]) => {
      window.cortos ??= {};
      let v = window.cortos[corto];
      if (!v) {
        v = window.cortos[corto] = document.createElement("video");
        v.muted = true;
        v.preload = "auto";
        v.src = "/" + corto + ".webm";
        await new Promise((ok, no) => {
          v.onloadeddata = ok;
          v.onerror = () => no(new Error("No se pudo abrir " + corto));
        });
      }
      const c = document.createElement("canvas");
      c.width = ancho;
      c.height = Math.round((ancho * v.videoHeight) / v.videoWidth);
      const g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      const sale = [];
      for (const s of segundos) {
        v.currentTime = s;
        await new Promise((ok) => (v.onseeked = ok));
        g.drawImage(v, 0, 0, c.width, c.height);
        sale.push(c.toDataURL("image/jpeg", 0.94).split(",")[1]);
      }
      return sale;
    },
    [corto, segundos, ancho],
  );
  cuadros.forEach((b, i) =>
    writeFileSync(
      `${base}${carpeta}/${String(i).padStart(3, "0")}.jpg`,
      Buffer.from(b, "base64"),
    ),
  );
}
const seguidos = (desde, n) =>
  Array.from({ length: n }, (_, i) => desde + (i + 0.5) / guion.fps);
rmSync(base + "cuadros", { recursive: true, force: true });
for (const [id, [corto, s]] of Object.entries(guion.mosaico))
  await saca(corto, [s], `cuadros/mosaico-${id}`, 900);
for (const app of guion.apps) {
  // La portada se mueve mientras se ve el inicio de la app
  await saca(
    app.portada[0],
    seguidos(app.portada[1], 32),
    `cuadros/${app.id}-portada`,
    1280,
  );
  for (const [i, [corto, desde, n]] of app.escenas.entries())
    await saca(corto, seguidos(desde, n), `cuadros/${app.id}-${i}`, 1280);
  for (const [i, [corto, s]] of (guion.afiches[app.id] ?? []).entries())
    await saca(corto, [s], `cuadros/${app.id}-afiche${i}`, 480);
  console.log("Listo", app.id);
}
await navegador.close();
servidor.close();
