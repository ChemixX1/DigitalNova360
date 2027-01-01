import { useEffect, useRef } from "react";
import { departmentOf } from "../lib/tienda";

type Punto = [x: number, y: number];
/** Lienzo de un motivo: medidas, centro a la derecha y un trazo con su brillo de 0 a 1 */
type Lienzo = {
  w: number;
  h: number;
  x: number;
  y: number;
  trazo: (puntos: Punto[], luz: number, grosor?: number) => void;
  marca: (x: number, y: number, r: number, luz: number) => void;
  /** Borra lo que queda detrás de una forma, para que los planos se tapen */
  tapa: (puntos: Punto[]) => void;
};

const { sin, cos, PI, abs, exp, sqrt } = Math;
const vuelta = PI * 2;
/** Lista de n pasos, con el avance de 0 a 1 */
export const pasos = <T,>(n: number, f: (t: number, i: number) => T) =>
  Array.from({ length: n }, (_, i) => f(n > 1 ? i / (n - 1) : 0, i));
/** Campana centrada en cero */
export const campana = (v: number, ancho: number) =>
  exp(-(v * v) / (2 * ancho * ancho));
export const polar = (x: number, y: number, r: number, a: number): Punto => [
  x + r * cos(a),
  y + r * sin(a),
];
const circulo = (
  x: number,
  y: number,
  r: number,
  onda: (a: number) => number = () => 0,
) => pasos(181, (t) => polar(x, y, r + onda(t * vuelta), t * vuelta));
/** Curva suave entre dos puntos, con salida y llegada horizontales */
const lazo = ([ax, ay]: Punto, [bx, by]: Punto) =>
  pasos(41, (t): Punto => [
    ax + (bx - ax) * t,
    ay + (by - ay) * (t * t * (3 - 2 * t)),
  ]);

const motivos = {
  /** Ondas de sonido que salen de los audífonos */
  portada: ({ w, h, x, y, trazo }) =>
    pasos(30, (t) => {
      const r = h * 0.16 + t * w * 0.62;
      trazo(
        circulo(
          x,
          y,
          r,
          (a) =>
            h *
            0.03 *
            sin(a * 34) *
            campana(sin((a - 3.5 - t) / 2), 0.16) *
            (1 - t),
        ),
        0.62 * (1 - t) ** 1.3 + 0.05,
      );
    }),
  /** Ecualizador de barras finas, con menos barras si hay poco ancho */
  plataformas: ({ w, h, x, y, trazo }) =>
    pasos(Math.min(110, Math.round(w / 4)), (t) => {
      const at = x < w * 0.6 ? w * t : w * (0.34 + t * 0.7);
      const alto =
        h *
        0.42 *
        (0.12 +
          0.88 *
            abs(sin(t * 7.2 + 0.6) * cos(t * 2.7 - 0.4) + 0.24 * sin(t * 31)));
      trazo(
        [
          [at, y - alto],
          [at, y + alto],
        ],
        0.16 + 0.6 * campana(t - 0.62, 0.22),
      );
    }),
  /** Arcos y radios de un trazado geométrico */
  cursos: ({ w, h, trazo, marca }) => {
    const [x, y] = [w - h * 0.12, h * 1.06];
    pasos(13, (t) => {
      const r = h * (0.24 + t * 1.15);
      trazo(
        pasos(121, (k) => polar(x, y, r, PI * (1 + k))),
        0.14 + 0.5 * (1 - t),
      );
      marca(...polar(x, y, r, PI * (1.02 + 0.44 * t)), 2.1, 0.95);
    });
    pasos(49, (t, i) =>
      trazo(
        [
          polar(x, y, h * 0.24, PI * (1 + t)),
          polar(x, y, h * (i % 6 ? 1.02 : 1.42), PI * (1 + t)),
        ],
        i % 6 ? 0.07 : 0.24,
      ),
    );
  },
  /** Curvas de velocidad de una línea de tiempo */
  herramientas: ({ w, h, x, trazo, marca }) => {
    const [a, b] = [w * (x < w * 0.6 ? 0.04 : 0.5), w * 0.97];
    pasos(Math.min(23, Math.round(h / 16)), (t) => {
      const fuerza = 0.6 + t * 9;
      trazo(
        pasos(81, (k): Punto => {
          const s = (v: number) => 1 / (1 + exp(-fuerza * (v - 0.5)));
          return [
            a + (b - a) * k,
            h * 0.9 - h * 0.8 * ((s(k) - s(0)) / (s(1) - s(0))),
          ];
        }),
        0.1 + 0.6 * campana(t - 0.55, 0.24),
      );
    });
    pasos(9, (t) =>
      trazo(
        [
          [a + (b - a) * t, h * 0.06],
          [a + (b - a) * t, h * 0.94],
        ],
        0.07,
      ),
    );
    marca(a, h * 0.9, 3, 1);
    marca(b, h * 0.1, 3, 1);
  },
  /** Hojas apiladas */
  recursos: ({ h, x, trazo, tapa }) =>
    pasos(17, (t) => {
      const y = h * (1.12 - t * 0.92);
      const [a, b] = [h * 0.86, h * 0.36];
      const hoja: Punto[] = [
        [x - a, y],
        [x, y - b],
        [x + a, y],
        [x, y + b],
        [x - a, y],
      ];
      tapa(hoja);
      trazo(hoja, 0.1 + 0.62 * t * t);
    }),
  /** Tres servicios que se cruzan */
  combos: ({ h, x, y, trazo }) =>
    pasos(3, (_, i) => {
      const [a, b] = polar(
        x,
        y + h * 0.06,
        h * 0.27,
        -PI / 2 + (i * vuelta) / 3,
      );
      pasos(17, (t) =>
        trazo(circulo(a, b, h * (0.05 + t * 0.62)), 0.42 * (1 - t) + 0.09),
      );
    }),
  /** Órbitas alrededor de lo guardado */
  favoritos: ({ h, x, y, trazo }) =>
    pasos(38, (t) => {
      const g = t * PI;
      trazo(
        pasos(121, (k): Punto => {
          const [a, b] = [
            h * 0.66 * cos(k * vuelta),
            h * 0.25 * sin(k * vuelta),
          ];
          return [x + a * cos(g) - b * sin(g), y + a * sin(g) + b * cos(g)];
        }),
        0.1 + 0.5 * campana(sin(g - 0.7), 0.34),
      );
    }),
  /** Marcos que giran hacia el fondo */
  carrito: ({ h, x, y, trazo }) =>
    pasos(26, (t) => {
      const [r, g] = [h * (0.98 - t * 0.9), t * 1.15 + 0.12];
      trazo(
        pasos(121, (k): Punto => {
          const a = k * vuelta;
          // Cuadrado de esquinas redondas
          const s = (abs(cos(a)) ** 7 + abs(sin(a)) ** 7) ** (-1 / 7);
          return polar(x, y, r * 0.62 * s, a + g);
        }),
        0.08 + 0.6 * t * (1.25 - t),
      );
    }),
  /** Esfera de reloj: lo que queda de cada acceso */
  compras: ({ h, x, y, trazo }) =>
    [
      [0.27, 60, 0.05, 0.62],
      [0.39, 90, 0.075, 0.3],
      [0.55, 120, 0.05, 0.8],
      [0.69, 180, 0.1, 0.46],
      [0.88, 240, 0.045, 0.7],
    ].forEach(([r, n, largo, lleno], i) => {
      pasos(n, (_, k) => {
        const t = k / n;
        const a = t * vuelta - PI / 2 + i * 0.35;
        const mayor = k % 5 === 0;
        trazo(
          [
            polar(x, y, h * r, a),
            polar(x, y, h * (r + largo * (mayor ? 1.35 : 1)), a),
          ],
          t < lleno ? (mayor ? 0.9 : 0.46) : 0.13,
        );
      });
      trazo(circulo(x, y, h * (r - 0.018)), 0.13);
    }),
  /** Grabado de seguridad de un billete */
  billetera: ({ h, x, y, trazo }) =>
    (
      [
        [0.17, 0.07, 20, 5, 0.34],
        [0.43, 0.13, 18, 6, 0.4],
        [0.7, 0.15, 30, 7, 0.3],
        [0.98, 0.12, 48, 6, 0.2],
      ] as const
    ).forEach(([r, onda, ondas, n, luz]) =>
      pasos(n, (_, i) =>
        trazo(
          pasos(721, (t) => {
            const a = t * vuelta;
            return polar(
              x,
              y,
              h * (r + onda * 0.8 * sin(a * ondas + (i / n) * vuelta)),
              a,
            );
          }),
          luz,
          0.75,
        ),
      ),
    ),
  /** Huella */
  perfil: ({ h, x, y, trazo }) =>
    pasos(27, (t, i) => {
      const r = h * (0.03 + t * 0.78);
      trazo(
        circulo(
          x,
          y,
          r,
          (a) =>
            r *
            (0.2 * cos(2 * a + 0.4) +
              0.07 * sin(3 * a + i * 0.13) +
              0.035 * cos(5 * a - i * 0.21)),
        ),
        0.46 * (1 - t) + 0.12,
        1.3,
      );
    }),
  /** Un tema que se abre en hilos */
  foro: ({ w, h, trazo, marca }) => {
    const raiz: Punto = [w * 0.42, h * 0.5];
    pasos(5, (g) => {
      const rama: Punto = [w * 0.64, h * (0.1 + g * 0.8)];
      pasos(3, () => trazo(lazo(raiz, rama), 0.3));
      marca(...rama, 2.4, 1);
      pasos(9, (k, i) => {
        const hoja: Punto = [w * 0.97, h * (-0.12 + g * 1.02 + k * 0.22)];
        trazo(lazo(rama, hoja), 0.13 + (i % 3 ? 0 : 0.3));
        marca(...hoja, 1.4, 0.6);
      });
    });
    marca(...raiz, 3.4, 1);
  },
  /** Cada punto se une con otro y juntos forman una sola figura */
  comunidad: ({ h, x, y, trazo, marca }) => {
    const r = h * 0.82;
    pasos(150, (_, i) => {
      const a = (i / 150) * vuelta;
      const [p, q] = [polar(x, y, r, a), polar(x, y, r, a * 2)];
      trazo([p, q], 0.1 + 0.2 * campana(sin(a / 2), 0.7));
      if (i % 3 === 0) marca(...p, 1.5, 0.75);
    });
  },
  /** Onda de voz */
  soporte: ({ w, h: alto, x, y, trazo }) => {
    // En un contenedor angosto la onda guarda su proporción
    const h = Math.min(alto, w * 0.62);
    pasos(31, (t) => {
      const s = t * 2 - 1;
      trazo(
        pasos(161, (k): Punto => {
          const u = (k * w * 1.1 - x) / (h * 1.15);
          return [
            k * w * 1.1,
            y +
              h *
                0.46 *
                campana(u, 0.55) *
                (s * sin(u * 6.4 + 0.5) + 0.32 * sin(u * 13 + s * 1.7)),
          ];
        }),
        0.1 + 0.62 * campana(abs(s) - 1, 0.24),
      );
    });
  },
  /** Haz de un faro */
  ayuda: ({ w, h, trazo, marca }) => {
    const [x, y] = [w - h * 0.42, h * 0.24];
    pasos(150, (t) => {
      const a = t * vuelta;
      const luz = campana(sin((a - 2.62) / 1), 0.2);
      trazo(
        [polar(x, y, h * 0.1, a), polar(x, y, h * (0.3 + 2.1 * luz), a)],
        0.12 + 0.44 * luz,
      );
    });
    pasos(7, (t) =>
      trazo(circulo(x, y, h * (0.1 + t * 0.62)), 0.34 * (1 - t) + 0.05),
    );
    marca(x, y, 4, 1);
  },
  /** Curvas de crecimiento */
  revendedores: ({ w, h, trazo, marca }) => {
    const [a, b] = [w * 0.36, w * 1.02];
    pasos(24, (t) =>
      trazo(
        pasos(81, (k): Punto => [
          a + (b - a) * k,
          h * 0.94 - h * (0.1 + 0.86 * t) * k ** (3.1 - t * 1.25),
        ]),
        0.1 + 0.56 * t ** 3,
      ),
    );
    pasos(6, (_, i) => {
      const k = 0.34 + i * 0.12;
      marca(a + (b - a) * k, h * 0.94 - h * 0.96 * k ** 1.85, 2.6, 1);
      trazo(
        [
          [a + (b - a) * k, h * 0.94 - h * 0.96 * k ** 1.85],
          [a + (b - a) * k, h * 0.94],
        ],
        0.16,
      );
    });
  },
  /** Calendario de vencimientos, un trazo por día */
  gestor: ({ w, h, trazo }) =>
    pasos(9, (f, j) =>
      pasos(64, (t, i) => {
        const at = w * (0.4 + t * 0.6);
        const peso =
          0.5 + 0.5 * sin(i * 0.31 + j * 1.7) * cos(i * 0.13 - j * 0.9);
        const y = h * (0.09 + f * 0.82);
        trazo(
          [
            [at, y - h * 0.034],
            [at, y + h * 0.034],
          ],
          peso > 0.8 ? 0.95 : 0.12 + 0.34 * peso ** 2,
          peso > 0.8 ? 1.6 : 1,
        );
      }),
    ),
  /** Sello: el mismo rayado cambia de sentido dentro del círculo */
  legal: ({ w, h, x, y, trazo }) => {
    const r = h * 0.4;
    pasos(40, (t) => {
      const at = h * (t * 1.04 - 0.02);
      const corte = sqrt(Math.max(0, r * r - (at - y) ** 2));
      trazo(
        [
          [w * 0.3, at],
          [x - corte, at],
        ],
        0.17,
      );
      trazo(
        [
          [x + corte, at],
          [w, at],
        ],
        0.17,
      );
    });
    pasos(33, (t) => {
      const d = r * (t * 2 - 1) * 0.985;
      const largo = sqrt(r * r - d * d);
      const [c, s] = [cos(-0.85), sin(-0.85)];
      trazo(
        [
          [x + d * -s - largo * c, y + d * c - largo * s],
          [x + d * -s + largo * c, y + d * c + largo * s],
        ],
        0.55,
      );
    });
    trazo(circulo(x, y, r * 1.05), 0.42);
  },
  /** Registros de actividad, uno delante de otro */
  panel: ({ w, h, x, trazo, tapa }) => {
    const ini = x < w * 0.6 ? -0.02 : 0.3;
    pasos(25, (t, i) => {
      const base = h * (0.24 + t * 0.78);
      const linea = pasos(171, (k): Punto => {
        const u = k * 2 - 1;
        const ruido =
          abs(sin(k * 23 + i * 1.9) * sin(k * 9 - i * 0.7)) * 0.62 +
          abs(sin(k * 47 + i * 3.1)) * 0.2;
        return [
          w * (ini + k * (1.06 - ini)),
          base - h * 0.3 * ruido * campana(u - 0.05, 0.34),
        ];
      });
      tapa([...linea, [w * 1.06, h * 1.4], [w * ini, h * 1.4]]);
      trazo(linea, 0.2 + 0.4 * (1 - abs(t - 0.45)));
    });
  },
} satisfies Record<string, (l: Lienzo) => unknown>;

export type NombreFondo = keyof typeof motivos;
export type Tono =
  | "lima"
  | "rojo"
  | "naranja"
  | "ambar"
  | "verde"
  | "turquesa"
  | "rosa"
  | "acero"
  | Marca;
/** Aplicaciones que se muestran con su color original */
type Marca =
  | "netflix"
  | "disney"
  | "prime"
  | "hbo"
  | "crunchyroll"
  | "dgo"
  | "spotify"
  | "youtube"
  | "chatgpt"
  | "capcut"
  | "capcut-pc"
  | "capcut-pro"
  | "canva";
/** Color vivo de cada apartado, los degradados están en estilos/color.css */
export const tonos: Record<NombreFondo, Tono> = {
  portada: "lima",
  plataformas: "rojo",
  cursos: "naranja",
  herramientas: "lima",
  recursos: "verde",
  combos: "ambar",
  favoritos: "rosa",
  carrito: "lima",
  compras: "lima",
  billetera: "verde",
  perfil: "lima",
  foro: "lima",
  comunidad: "rosa",
  soporte: "turquesa",
  ayuda: "ambar",
  revendedores: "naranja",
  gestor: "naranja",
  legal: "acero",
  panel: "lima",
};
/** Clases del contenedor que lleva un fondo */
export const pantalla = (de: NombreFondo, tono: Tono = tonos[de]) =>
  "pantalla t-" + tono;

/** Apartado al que lleva un enlace, así un anuncio toma su color y sus trazos */
export function fondoDe(href: string): NombreFondo {
  const url = new URL(href, location.origin);
  const page = url.pathname.slice(1);
  const name =
    departmentOf(url.searchParams.get("cat") ?? "")?.name.toLowerCase() ??
    { "mis-compras": "compras", terminos: "legal", privacidad: "legal" }[
      page
    ] ??
    page;
  return name in tonos ? (name as NombreFondo) : "portada";
}

/**
 * Trazos finos de cada apartado, dibujados con código sobre el color de su contenedor.
 * El centro va a la derecha, o donde digan --fx y --fy en partes del ancho y del alto.
 */
export function Fondo({ de }: { de: NombreFondo }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const lienzo = ref.current!;
    const dibujar = () => {
      const { clientWidth: w, clientHeight: h } = lienzo;
      const ctx = lienzo.getContext("2d");
      if (!w || !h || !ctx) return;
      const escala = Math.min(2, devicePixelRatio || 1);
      lienzo.width = w * escala;
      lienzo.height = h * escala;
      ctx.scale(escala, escala);
      ctx.lineJoin = "round";
      const camino = (puntos: Punto[]) => {
        ctx.beginPath();
        puntos.forEach(([x, y], i) =>
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y),
        );
      };
      const color = (luz: number) => `rgb(255 255 255 / ${Math.min(1, luz)})`;
      const css = getComputedStyle(lienzo);
      const centro = (eje: string) => Number(css.getPropertyValue(eje));
      motivos[de]({
        w,
        h,
        x: centro("--fx") * w || w - Math.min(h * 0.92, w * 0.3),
        y: (centro("--fy") || 0.5) * h,
        trazo: (puntos, luz, grosor = 1) => {
          camino(puntos);
          // Los trazos más claros llevan un halo tenue
          if (luz > 0.5) {
            ctx.strokeStyle = color((luz - 0.4) * 0.16);
            ctx.lineWidth = 6;
            ctx.stroke();
          }
          ctx.strokeStyle = color(luz);
          ctx.lineWidth = grosor;
          ctx.stroke();
        },
        marca: (x, y, r, luz) => {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, vuelta);
          ctx.fillStyle = color(luz);
          ctx.fill();
        },
        tapa: (puntos) => {
          ctx.globalCompositeOperation = "destination-out";
          camino(puntos);
          ctx.fill();
          ctx.globalCompositeOperation = "source-over";
        },
      });
    };
    const medir = new ResizeObserver(dibujar);
    medir.observe(lienzo);
    return () => medir.disconnect();
  }, [de]);
  return <canvas ref={ref} className="fondo" aria-hidden="true" />;
}
