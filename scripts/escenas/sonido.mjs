/**
 * La mezcla del anuncio: la canción lleva todo el video, baja cuando suena un corto
 * y sube a tope cuando el robot la pone en Spotify. Deja .trabajo/anuncio.wav con la
 * llegada, la vuelta completa y medio segundo más, para que al repetirse no se note el corte.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { chromium } from "@playwright/test";

const guion = JSON.parse(
  readFileSync(new URL("guion.json", import.meta.url), "utf8"),
);
const trabajo = decodeURIComponent(
  new URL(".trabajo/", import.meta.url).pathname,
).replace(/^\/(\w:)/, "$1");
const servidor = createServer((q, r) => {
  const ruta = trabajo + "cine/originales" + q.url;
  if (q.url === "/" || !existsSync(ruta)) {
    r.writeHead(200, { "Content-Type": "text/html" });
    return r.end("<!doctype html><title>sonido</title>");
  }
  r.writeHead(200);
  r.end(readFileSync(ruta));
});
await new Promise((listo) => servidor.listen(0, "127.0.0.1", listo));
const navegador = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
});
const pagina = await navegador.newPage();
await pagina.goto(`http://127.0.0.1:${servidor.address().port}/`);
const { wav, datos } = await pagina.evaluate(async (guion) => {
  const RATE = 48000;
  const { fps, llega, tramo, toca, abre, play, cierra, apps, cancion } = guion;
  const seg = (f) => f / fps;
  const vuelta = seg(tramo * apps.length);
  const [entrada, cola] = [seg(llega), 0.5];
  const largo = entrada + vuelta + cola;
  const ctx = new OfflineAudioContext(2, Math.round(largo * RATE), RATE);
  const lee = async (nombre) =>
    ctx.decodeAudioData(await (await fetch("/" + nombre)).arrayBuffer());
  const salida = ctx.createDynamicsCompressor();
  salida.threshold.value = -9;
  salida.ratio.value = 6;
  salida.attack.value = 0.004;
  salida.release.value = 0.16;
  salida.connect(ctx.destination);

  /** Volumen medio de un trozo, para que todos los cortos suenen parejos */
  const media = (b, desde, dura) => {
    const x = b.getChannelData(0);
    let q = 0;
    let n = 0;
    for (let i = Math.floor(desde * RATE); i < (desde + dura) * RATE; i += 3) {
      q += (x[i] ?? 0) ** 2;
      n++;
    }
    return Math.sqrt(q / n) || 1e-4;
  };
  const trozo = (b, donde, desde, dura, fuerza, borde = 0.03) => {
    const n = ctx.createBufferSource();
    n.buffer = b;
    const g = ctx.createGain();
    const nivel = Math.min(6, 0.17 / media(b, desde, dura)) * fuerza;
    g.gain.setValueAtTime(0, donde);
    g.gain.linearRampToValueAtTime(nivel, donde + borde);
    g.gain.setValueAtTime(nivel, donde + dura - borde);
    g.gain.linearRampToValueAtTime(0, donde + dura);
    n.connect(g).connect(salida);
    n.start(donde, desde, dura);
  };

  // La canción va a 120 golpes por minuto justos: uno cada 12 cuadros
  const tema = await lee("cancion.mp3");
  const compas = 240 / cancion.ppm;
  const desde = cancion.primero + cancion.compas * compas;
  const paso = cancion.ppm / 120;
  const volumen = ctx.createGain();
  const filtro = ctx.createBiquadFilter();
  filtro.type = "lowpass";
  filtro.Q.value = 0.8;
  filtro.connect(volumen).connect(salida);
  const pon = (donde, d, dura, entra) => {
    const n = ctx.createBufferSource();
    n.buffer = tema;
    n.playbackRate.value = 1 / paso;
    const g = ctx.createGain();
    g.gain.setValueAtTime(entra ? 0 : 1, donde);
    if (entra) g.gain.linearRampToValueAtTime(1, donde + 0.02);
    g.gain.setValueAtTime(1, donde + dura - 0.02);
    g.gain.linearRampToValueAtTime(0, donde + dura);
    n.connect(g).connect(filtro);
    n.start(donde, d, dura / paso);
  };
  pon(0, desde, entrada + vuelta, false);
  // La cola repite el comienzo de la vuelta
  pon(
    entrada + vuelta - 0.02,
    desde + (entrada - 0.02) / paso,
    cola + 0.02,
    true,
  );
  const nivel = (t, v, d = 0.12) => volumen.gain.setTargetAtTime(v, t, d);
  const brillo = (t, v, d = 0.05) => filtro.frequency.setTargetAtTime(v, t, d);
  volumen.gain.setValueAtTime(0.62, 0);
  filtro.frequency.setValueAtTime(20000, 0);

  // Toque de cristal y aire al abrir
  const toque = (t) => {
    for (const [hz, v, cae] of [
      [1760, 0.13, 0.035],
      [2640, 0.07, 0.025],
      [170, 0.2, 0.05],
    ]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = hz;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.003 + cae * 5);
      o.connect(g).connect(salida);
      o.start(t);
      o.stop(t + 0.4);
    }
  };
  const ruido = ctx.createBuffer(1, RATE, RATE);
  const r = ruido.getChannelData(0);
  let semilla = 7;
  for (let i = 0; i < r.length; i++)
    r[i] = ((semilla = (semilla * 16807) % 2147483647) / 1073741824 - 1) * 0.6;
  const aire = (t, dura, de, a, v) => {
    const n = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    n.buffer = ruido;
    f.type = "bandpass";
    f.Q.value = 1.1;
    f.frequency.setValueAtTime(de, t);
    f.frequency.exponentialRampToValueAtTime(a, t + dura);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + dura * 0.45);
    g.gain.linearRampToValueAtTime(0.0001, t + dura);
    n.connect(f).connect(g).connect(salida);
    n.start(t, 0, dura);
  };
  aire(seg(5), 0.7, 300, 2400, 0.16);
  toque(seg(30));

  const cortos = {};
  for (const c of new Set(apps.flatMap((a) => a.escenas.map((e) => e[0]))))
    if (c !== "sprite") cortos[c] = await lee(c + ".webm");
  for (const [k, app] of apps.entries()) {
    const t0 = entrada + seg(k * tramo);
    const en = (s) => t0 + seg(s);
    toque(en(toca));
    aire(en(toca), 0.45, 500, 3800, 0.13);
    toque(en(play));
    aire(en(cierra), 0.4, 3200, 420, 0.1);
    if (app.id === "spotify") {
      // Suena lejos hasta que le da a escuchar
      brillo(en(abre), 420);
      nivel(en(abre), 0.5);
      brillo(en(play), 20000, 0.02);
      nivel(en(play), 1.05, 0.02);
      nivel(en(cierra + 6), 0.62);
      continue;
    }
    nivel(en(abre), 0.34);
    nivel(en(play), 0.2, 0.05);
    nivel(en(cierra), 0.62);
    let s = play + 2;
    for (const [corto, d, n] of app.escenas) {
      trozo(cortos[corto], en(s), d, seg(n) + 0.03, 1);
      s += n;
    }
  }
  const b = await ctx.startRendering();

  // Parejo y sin pasarse
  const canales = [b.getChannelData(0), b.getChannelData(1)];
  let tope = 0;
  let suma = 0;
  for (const c of canales)
    for (const v of c) {
      tope = Math.max(tope, Math.abs(v));
      suma += v * v;
    }
  const sube = Math.min(0.94 / tope, 0.2 / Math.sqrt(suma / (2 * b.length)));
  const n = b.length;
  const dv = new DataView(new ArrayBuffer(44 + n * 4));
  const texto = (p, t) =>
    [...t].forEach((x, i) => dv.setUint8(p + i, x.charCodeAt(0)));
  texto(0, "RIFF");
  dv.setUint32(4, 36 + n * 4, true);
  texto(8, "WAVEfmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 2, true);
  dv.setUint32(24, RATE, true);
  dv.setUint32(28, RATE * 4, true);
  dv.setUint16(32, 4, true);
  dv.setUint16(34, 16, true);
  texto(36, "data");
  dv.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++)
    for (const c of [0, 1])
      dv.setInt16(
        44 + i * 4 + c * 2,
        Math.max(-1, Math.min(1, canales[c][i] * sube)) * 32767,
        true,
      );
  const trozos = [];
  const bytes = new Uint8Array(dv.buffer);
  for (let i = 0; i < bytes.length; i += 32768)
    trozos.push(String.fromCharCode(...bytes.subarray(i, i + 32768)));
  // Volumen de cada segundo, para revisar la mezcla sin escucharla
  const volumenes = [];
  for (let t = 0; t + 0.5 <= largo; t += 0.5) {
    let q = 0;
    for (let i = Math.floor(t * RATE); i < (t + 0.5) * RATE; i++)
      q += (canales[0][i] * sube) ** 2;
    volumenes.push(
      Math.round(20 * Math.log10(Math.sqrt(q / RATE / 0.5) + 1e-5)),
    );
  }
  return {
    wav: btoa(trozos.join("")),
    datos: { largo, tope, sube, volumenes },
  };
}, guion);
writeFileSync(trabajo + "anuncio.wav", Buffer.from(wav, "base64"));
console.log(
  `Dura ${datos.largo} s, sube ×${datos.sube.toFixed(2)}. Decibeles cada medio segundo:\n${datos.volumenes.join(" ")}`,
);
await navegador.close();
servidor.close();
