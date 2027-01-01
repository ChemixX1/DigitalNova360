/**
 * El rayo de la entrada, como cae uno de verdad: la guía baja a saltos y se abre en ramas,
 * al tocar la N la descarga enciende el camino entero, se repite más débil
 * y el canal se enfría por pedazos. Va a la par de los tiempos de intro.css
 */
import { useEffect, useRef } from "react";
import { pasos } from "./fondo";

// Milisegundos: cuándo asoma la guía, cuándo golpea y cuándo ya no queda nada
const [ASOMA, GOLPE, FIN] = [540, 955, 1750];
/**
 * Cuánto después del golpe llega cada descarga, con qué fuerza y qué tan rápido se apaga.
 * No pueden pasar de tres: con más destellos por segundo le haría daño a quien tiene epilepsia
 */
const descargas = [
  [0, 1, 66],
  [116, 0.82, 58],
  [238, 0.5, 120],
];
const [ULTIMA, FUERZA] = descargas[2];
/** La pata de la N ya tiene forma de rayo: entra por arriba y sale por la punta, en medidas del emblema */
const pata = [
  [393, 176],
  [381, 228],
  [358, 262],
  [337, 300],
  [345, 306],
  [321, 357],
];
/** Sobre el negro la luz se suma. Sobre el blanco no hay cómo: el canal queda blanco y lo dibuja el lima que lo rodea */
const tintas = {
  dark: {
    canal: "#ffffff",
    filo: "#d9ffab",
    cerca: "#8cff2e",
    lejos: "#4fc408",
    impacto: ["#ffffff", "#b4ff6acc", "#5fe00f44"],
    cielo: ["#d6ffa6", "#7dff2e80", "#4fdc0824"],
    chispas: ["#ffffff", "#d0ff86", "#6fe81a"],
  },
  light: {
    canal: "#ffffff",
    filo: "#2fb800",
    cerca: "#4fd60a",
    lejos: "#86ee38",
    impacto: ["#ffffff", "#7df02ecc", "#8dee4a44"],
    cielo: ["#d3ff9e", "#a9f76a80", "#8dee4a24"],
    chispas: ["#57d60c", "#3fbe00", "#2f9e00"],
  },
};

type Punto = [x: number, y: number];
/** Un camino, en qué momento de la bajada nace y termina, de 0 a 1, y su grosor en cada punta */
type Rama = { p: Punto[]; de: number; a: number; g0: number; g1: number };

/** Azar con semilla, para que caiga siempre igual */
const azar = (s: number) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** Distancia entre dos puntos */
const lejos = (a: Punto, b: Punto) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Quiebra una recta por mitades, y cada mitad otra vez, hasta que los tramos midan lo que diga el corte */
function quiebra(
  a: Punto,
  b: Punto,
  desvio: number,
  corte: number,
  r: () => number,
) {
  let p = [a, b];
  for (let largo = lejos(a, b); largo > corte; largo /= 2)
    p = p.flatMap((q, i): Punto[] => {
      const s = p[i + 1];
      if (!s) return [q];
      const k = (r() + r() + r() - 1.5) * desvio * (0.6 + r() * 1.3);
      const m = 0.38 + r() * 0.24;
      const [dx, dy] = [s[0] - q[0], s[1] - q[1]];
      return [q, [q[0] + dx * m - dy * k, q[1] + dy * m + dx * k]];
    });
  return p;
}

/** El canal y sus ramas, que se abren siempre hacia abajo y se afinan hasta perderse */
function forma(cielo: Punto, fin: Punto[], corte: number) {
  const r = azar(11);
  const p = quiebra(cielo, fin[0], 0.3, corte, r);
  const alto = p.length - 1;
  fin
    .slice(1)
    .forEach((b, i) => p.push(...quiebra(fin[i], b, 0.16, corte, r).slice(1)));
  const ramas: Rama[] = [{ p, de: 0, a: 1, g0: 1, g1: 1 }];
  const total = lejos(cielo, fin[0]);
  const rumbo =
    (Math.atan2(fin[0][1] - cielo[1], fin[0][0] - cielo[0]) + Math.PI / 2) / 2;
  const abre = (
    [x, y]: Punto,
    de: number,
    giro: number,
    largo: number,
    g: number,
    nivel = 1,
  ) => {
    const hasta: Punto = [
      x + Math.cos(rumbo + giro) * largo,
      y + Math.sin(rumbo + giro) * largo,
    ];
    const q = quiebra([x, y], hasta, 0.25, corte, r);
    const a = de + (q.length / p.length) * 1.1;
    ramas.push({ p: q, de, a, g0: g, g1: g * 0.1 });
    if (largo < corte * 6) return;
    for (let k = nivel; k < 4; k++) {
      const u = 0.15 + r() * 0.65;
      abre(
        q[Math.floor(u * (q.length - 1))],
        de + (a - de) * u,
        giro * 0.6 + (r() < 0.5 ? -1 : 1) * (0.28 + r() * 0.5),
        largo * (0.22 + r() * 0.34),
        g * (1 - u * 0.7) * 0.6,
        nivel + 1,
      );
    }
  };
  for (let k = 0; k < 8; k++) {
    const i = Math.floor(alto * (0.06 + ((k + r()) / 8) * 0.8));
    abre(
      p[i],
      i / p.length,
      (k % 2 ? -1 : 1) * (0.4 + r() * 0.5),
      // Un par de ramas largas y el resto cortas
      total * (k % 3 === 1 ? 0.3 + r() * 0.16 : 0.07 + r() * 0.13),
      0.3 + r() * 0.24,
    );
  }
  return ramas;
}

/** Prepara el rayo a la medida de la pantalla y devuelve cómo se ve en cada milisegundo */
function tormenta(lienzo: HTMLCanvasElement) {
  const caja = lienzo.getBoundingClientRect();
  const e = lienzo.parentElement!.querySelector(".emblema")!;
  const { left, top, width } = e.getBoundingClientRect();
  const [W, H] = [caja.width, caja.height];
  const ctx = lienzo.getContext("2d");
  if (!ctx || !W || !H) return () => {};
  const k = Math.min(devicePixelRatio, 1.5, Math.sqrt(2.2e6 / (W * H)));
  lienzo.width = W * k;
  lienzo.height = H * k;
  const oscuro = document.documentElement.dataset.theme === "dark";
  const tinta = tintas[oscuro ? "dark" : "light"];
  const modo = oscuro ? "screen" : "source-over";

  const fin = pata.map(([x, y]): Punto => [
    left - caja.left + ((x - 38) / 640) * width,
    top - caja.top + ((y + 98) / 640) * width,
  ]);
  const punta = fin.at(-1)!;
  const cielo: Punto = [
    Math.min(W * 0.96, fin[0][0] + fin[0][1] * 0.5),
    H * -0.04,
  ];
  const ramas = forma(cielo, fin, Math.max(5, H * 0.008));
  /** Tamaño de todo lo que brilla, según la pantalla */
  const g = Math.max(0.72, Math.min(1.25, Math.min(W, H) / 820));

  const capa = (escala: number) => {
    const c = document.createElement("canvas");
    c.width = Math.ceil(W * k * escala);
    c.height = Math.ceil(H * k * escala);
    const x = c.getContext("2d")!;
    x.lineCap = x.lineJoin = "round";
    return [c, x, k * escala] as const;
  };
  const luz = (
    x: CanvasRenderingContext2D,
    [a, b]: Punto,
    radio: number,
    colores: string[],
    fuerza: number,
  ) => {
    if (fuerza < 0.02) return;
    const d = x.createRadialGradient(a, b, 0, a, b, radio);
    colores.forEach((c, i) => d.addColorStop([0, 0.17, 0.46][i], c));
    d.addColorStop(1, colores[2].slice(0, 7) + "00");
    x.globalAlpha = Math.min(1, fuerza);
    x.fillStyle = d;
    x.fillRect(a - radio, b - radio, radio * 2, radio * 2);
  };
  /**
   * La luz alrededor de los trazos, en chico porque es pura bruma.
   * Es solo su sombra, el único desenfoque que entienden todos los navegadores
   */
  const bruma = (que: Rama[], ancho: number, alrededor = 0) => {
    const [c, x, s] = capa(1 / 4);
    x.globalCompositeOperation = modo;
    luz(
      x,
      [(left - caja.left + width / 2) * s, (top - caja.top + width / 2) * s],
      Math.max(W, H) * 0.62 * s,
      tinta.cielo,
      alrededor,
    );
    x.globalAlpha = 1;
    x.shadowOffsetX = c.width * 2;
    x.beginPath();
    for (const { p } of que)
      p.forEach(([a, b], i) =>
        x[i ? "lineTo" : "moveTo"](a * s - c.width * 2, b * s),
      );
    for (const [color, grueso, radio, veces] of [
      [tinta.lejos, 18, 170, 3],
      [tinta.cerca, 8, 44, 3],
      [tinta.cerca, 5.4, 13, 2],
    ] as const) {
      x.shadowColor = color;
      x.shadowBlur = radio * g * s;
      x.lineWidth = grueso * ancho * g * s;
      for (let n = 0; n < veces; n++) x.stroke();
    }
    return c;
  };
  const [tronco, copa] = [ramas.slice(0, 1), ramas.slice(1)];
  const [luzTronco, luzCopa] = [bruma(tronco, 1), bruma(copa, 0.36, 0.6)];
  /** Las ramas ya trazadas: un filo de color y adentro lo que está al blanco */
  const [filigrana, x, s] = capa(1);
  for (const [color, grueso, minimo] of [
    [tinta.filo, 5.6, 1],
    [tinta.canal, 2.9, 0.5],
  ] as const) {
    x.strokeStyle = color;
    for (const { p, g0, g1 } of copa)
      for (let i = 1; i < p.length; i++) {
        const v = (g0 + ((g1 - g0) * i) / p.length) * grueso * g;
        x.lineWidth = Math.max(minimo, v) * s;
        x.beginPath();
        x.moveTo(p[i - 1][0] * s, p[i - 1][1] * s);
        x.lineTo(p[i][0] * s, p[i][1] * s);
        x.stroke();
      }
  }

  const r = azar(5);
  /** El tronco va en pedazos, cada uno con su grosor y lo que tarda en enfriarse */
  const pedazos = pasos(Math.ceil(ramas[0].p.length / 5), (_, i) => {
    const via = new Path2D();
    for (const [a, b] of ramas[0].p.slice(i * 5, i * 5 + 6)) via.lineTo(a, b);
    return { via, grueso: 0.8 + r() * 0.45, tarda: 40 + r() * 150 };
  });
  // Chispas del golpe: salen disparadas, el aire las frena y caen
  const chispas = pasos(48, () => {
    const giro = -Math.PI * (0.02 + r() * 0.96);
    const v = (120 + r() ** 1.7 * 640) * g;
    return {
      vx: Math.cos(giro) * v,
      vy: Math.sin(giro) * v * 0.8,
      sale: (r() < 0.7 ? 0 : descargas[1][0]) + r() * 20,
      vida: 220 + r() * 520,
      g: (0.7 + r() * 1.3) * g,
    };
  });

  const pinta = (c: HTMLCanvasElement, fuerza: number) => {
    if (fuerza < 0.01) return;
    ctx.globalAlpha = Math.min(1, fuerza);
    ctx.drawImage(c, 0, 0, W, H);
  };
  const raya = ([a, b]: Punto, [c, d]: Punto) => {
    ctx.beginPath();
    ctx.moveTo(a, b);
    ctx.lineTo(c, d);
    ctx.stroke();
  };

  /** Corre, se detiene y vuelve a correr, siempre con más luz en las puntas que crecen */
  const guia = (t: number) => {
    const n = t * 12;
    const va = (Math.floor(n) + Math.min(1, (n % 1) * 2.4)) / 12;
    ctx.lineCap = "butt";
    for (const { p, de, a, g0, g1 } of ramas)
      for (let i = 1; i < p.length; i++) {
        const nace = de + ((a - de) * i) / p.length;
        if (nace > va) break;
        const vivo = Math.exp((nace - va) * 16);
        ctx.strokeStyle = vivo > 0.5 ? tinta.filo : tinta.cerca;
        ctx.globalAlpha = (0.36 + 0.64 * vivo) * (0.5 + g0 * 0.5);
        ctx.lineWidth = Math.max(
          0.7,
          (g0 + ((g1 - g0) * i) / p.length) * (1.5 + vivo) * g,
        );
        raya(p[i - 1], p[i]);
      }
    const { p } = ramas[0];
    const cabeza = p[Math.min(p.length - 1, Math.floor(va * p.length))];
    luz(ctx, cabeza, 34 * g, tinta.impacto, 0.5);
  };

  const descarga = (s: number) => {
    let brilla = 0;
    for (const [llega, fuerza, apaga] of descargas)
      if (s >= llega)
        brilla = Math.max(brilla, fuerza * Math.exp((llega - s) / apaga));
    // La primera recorre las ramas; las otras bajan por el canal que ya quedó abierto
    const abierta = Math.max(Math.exp(-s / 78), brilla * 0.14);
    pinta(luzCopa, abierta);
    pinta(luzTronco, brilla * 1.1);
    pinta(filigrana, abierta ** 2 * 1.3);
    ctx.lineCap = ctx.lineJoin = "round";
    // Al enfriarse se afina y pasa del blanco al lima
    for (const adentro of [false, true])
      for (const { via, grueso, tarda } of pedazos) {
        const v = s < ULTIMA ? brilla : FUERZA * Math.exp((ULTIMA - s) / tarda);
        if (v < 0.02) continue;
        ctx.globalAlpha = Math.min(1, adentro ? v * v * 3 : v * 1.8);
        ctx.strokeStyle = tinta[adentro ? "canal" : v > 0.6 ? "filo" : "cerca"];
        ctx.lineWidth = (adentro ? 2.9 : 5.6) * (0.35 + 0.65 * v) * grueso * g;
        ctx.stroke(via);
      }
    luz(
      ctx,
      punta,
      130 * g * (0.4 + brilla),
      tinta.impacto,
      brilla + 0.3 * Math.exp(-s / 260),
    );
    for (const { vx, vy, sale, vida, g: grueso } of chispas) {
      const [v, edad] = [s - sale, (s - sale) / vida];
      if (v < 12 || edad > 1) continue;
      const donde = (seg: number): Punto => {
        const freno = (1 - Math.exp(-3.4 * seg)) / 3.4;
        return [
          punta[0] + vx * freno,
          punta[1] + vy * freno + 760 * g * seg * seg,
        ];
      };
      ctx.globalAlpha = Math.min(1, (1 - edad) * 1.6);
      ctx.strokeStyle = tinta.chispas[edad < 0.22 ? 0 : edad < 0.55 ? 1 : 2];
      ctx.lineWidth = grueso * (1.7 - edad);
      raya(donde(Math.max(0, v - 24) / 1000), donde(v / 1000));
    }
  };

  return (ms: number) => {
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = modo;
    if (ms >= FIN) return;
    if (ms >= GOLPE) descarga(ms - GOLPE);
    else guia((ms - ASOMA) / (GOLPE - ASOMA));
  };
}

export function Rayo() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = lienzo.current!;
    // Una animación vacía hace de reloj y corre junto con las de la hoja de estilos
    const reloj = c.animate(null, { duration: FIN, fill: "forwards" });
    const dibuja = tormenta(c);
    let cuadro = 0;
    const pasa = () => {
      const ms = Number(reloj.currentTime);
      if (ms > ASOMA) dibuja(ms);
      if (ms < FIN) cuadro = requestAnimationFrame(pasa);
    };
    pasa();
    return () => {
      cancelAnimationFrame(cuadro);
      reloj.cancel();
    };
  }, []);
  return <canvas className="tormenta" ref={lienzo} />;
}
