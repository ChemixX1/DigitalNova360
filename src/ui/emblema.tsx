/**
 * Emblema de la entrada, redibujado en vector sobre la imagen del cliente.
 * Cada pieza va en su propio lienzo para moverla sin repintar las demás:
 * todas miden igual y el aro queda en el centro
 */
import { type CSSProperties, type ReactNode, useId } from "react";
import { campana, pasos, polar } from "./fondo";

const [X, Y, R] = [358, 222, 174];
type Medida = (grado: number) => number;

const rad = Math.PI / 180;
/** Puntos a lo largo del aro, separados de él lo que diga la medida */
const curva = (de: number, a: number, f: Medida) =>
  pasos(Math.ceil(Math.abs(a - de) / 3) + 1, (t) => {
    const grado = de + (a - de) * t;
    return polar(X, Y, R + f(grado), grado * rad)
      .map((n) => n.toFixed(1))
      .join(" ");
  }).join("L");
const linea = (de: number, a: number, f: Medida = () => 0) =>
  "M" + curva(de, a, f);

// El aro no es parejo: se ensancha arriba y abajo a la derecha
const fuera: Medida = (g) =>
  2.9 +
  4.7 * campana(g - 300, 13) +
  2.6 * campana(g - 411, 15) -
  1.5 * campana(g - 366, 18) +
  0.9 * campana(g - 480, 40);
const dentro: Medida = (g) =>
  -1.3 -
  9 * campana(g - 238, 15) -
  2.6 * campana(g - 279, 17) -
  6 * campana(g - 409, 25) +
  Math.max(0, g - 462) * 0.09;
const banda = `M${curva(220, 521, fuera)}L${curva(521, 225, dentro)}Z`;
/** Zonas al rojo blanco: separación del aro, ángulo, largo y grosor */
const luces = [
  [0.9, 244, 15, 2.3],
  [4, 306, 9, 2.1],
  [-0.6, 412, 15, 2.7],
];
const brillo = (k: number) =>
  luces
    .map(([sep, g0, largo, medio]) => {
      const [de, a] = [Math.max(223, g0 - largo * 2.6), g0 + largo * 2.6];
      const alto: Medida = (g) => medio * k * campana(g - g0, largo);
      return `M${curva(de, a, (g) => sep + alto(g))}L${curva(a, de, (g) => sep - alto(g))}Z`;
    })
    .join("");
const [resplandor, blanco] = [brillo(1.9), brillo(1)];
const finas: [string, number, number][] = [
  [
    linea(
      202,
      284,
      (g) => 6 + 5.2 * campana(g - 250, 26) - Math.max(0, g - 246) * 0.17,
    ),
    1.5,
    0.95,
  ],
  [linea(111, 148, () => 8.4), 1.2, 0.6],
  [linea(100, 121, () => -9.4), 1.3, 0.5],
  [linea(163, 202, (g) => 5.8 - 2.4 * campana(g - 180, 10)), 1, 0.45],
];
/** Los dos recorridos de la corriente, de la izquierda hasta juntarse a la derecha */
const mitades = [linea(202, 361), linea(163, -1)];

const letraD =
  "M240.6 121.6 231.6 131l17.6 23.6h60.4c10.2 0 18.4.4 25.2 3 8.4 3.4 12 9.8 11.2 18.2-.4 4.8-2.4 10.2-4.6 16.8L334 218c-6.2 17.6-15.2 32.2-36 33.8-9.6.8-26.6.6-40.4 2.4l24.2-84h-37L209 287h86.4c30.6 0 52-20 66.6-46.8 5.8-10.6 9.6-22.4 13.4-34l6.2-19.2c3.4-10.6 5-19.4 3.2-29.4-4.4-24.8-23.4-36.2-48.6-36.2Z";
const letraN =
  "M396.5 166.2 441 247l23.6-80.6H501L457.7 314.2h-25.3l-38.2-75.4-20.6 61h5.2L320.4 358.8 337.2 311h-9.4l12.4-29.2C352 270.4 366.4 255.6 374 241c5.6-11 10-26.4 14.4-40.6Z";
const grietas =
  "M362.4 217.6l5.6 9.6 1.6-.6-1.4 6.2-3.2-5.6-3.4-6.6ZM344.2 251.6l-2.6 10-4.6 7.4 3.2-9ZM270 287l-.4-8 10-2.4-1.6 5.2 2.2 5.2Z";

/** Recorrido, nodo de salida, remate junto a la letra y si es de los más vivos */
const circuitos: [string, string?, string?, boolean?][] = [
  ["M72.8 164.8H131l16.4 17.6h58.8", "68 164.8 4.7", "211 182.2 4.6"],
  ["M101 180.8h25.8L145 201.2h50.2", "97 180.8 3.7", "200.6 202 5"],
  ["M47.4 206.2h66.8l12.4 12.8h67.6", "42.8 206.2 4.6"],
  ["M91.2 235.4h45.6L152.6 253h41.6", "84 235.6 7", "198 253 4", true],
  ["M157.4 234.6h41.6"],
  ["M111 252.6h22.6", "106.8 252.6 4.2"],
  ["M145 274.4h41", "138.4 274.6 6.2", undefined, true],
];
/** Trozos que saltan con el golpe: dónde salen, hacia dónde y cuánto giran */
const trozos: [string, number, number, number][] = [
  ["M361 214l7 5-4 5Z", 34, -58, 160],
  ["M352 232l6 2-5 6Z", -46, 38, -140],
  ["M334 262l5 3-7 4Z", -58, 62, 120],
  ["M382 196l5-3 1 6Z", 58, -34, -200],
  ["M326 340l6 1-5 6Z", -40, 46, 180],
  ["M340 330l5 4-6 2Z", 44, 52, -120],
  ["M372 246l6 2-4 4Z", 62, 40, 220],
];

const nodo = (d: string) => {
  const [cx, cy, r] = d.split(" ").map(Number);
  return { cx, cy, r };
};

function Lienzo({ name, children }: { name: string; children: ReactNode }) {
  return (
    <svg className={name} viewBox="38 -98 640 640">
      {children}
    </svg>
  );
}

export function Emblema() {
  return (
    <div className="emblema">
      <div className="halo" />
      <Lienzo name="aro">
        <linearGradient
          id="aro-banda"
          gradientUnits="userSpaceOnUse"
          x1="230"
          y1="60"
          x2="480"
          y2="390"
        >
          <stop stopColor="#7ff01a" />
          <stop offset=".45" stopColor="#6fdc22" />
          <stop offset="1" stopColor="#4fcf0c" />
        </linearGradient>
        <mask
          id="aro-traza"
          maskUnits="userSpaceOnUse"
          x="38"
          y="-98"
          width="640"
          height="640"
        >
          {mitades.map((d) => (
            <path key={d} className="traza" pathLength={1} d={d} />
          ))}
        </mask>
        <g mask="url(#aro-traza)">
          {finas.map(([d, width, opacity]) => (
            <path
              key={d}
              d={d}
              fill="none"
              stroke="var(--fina)"
              strokeWidth={width}
              opacity={opacity}
            />
          ))}
          <path d={banda} fill="url(#aro-banda)" />
          <path d={resplandor} fill="var(--brasa)" opacity=".7" />
          <path d={blanco} fill="var(--brasa-2)" />
        </g>
        {mitades.map((d) => (
          <path key={d} className="chispa" pathLength={1} d={d} />
        ))}
      </Lienzo>
      <Lienzo name="circuitos">
        {circuitos.map(([d, salida, remate, vivo], i) => (
          <g
            key={d}
            className={vivo ? "vivo" : undefined}
            style={{ "--i": i } as CSSProperties}
          >
            <path className="pista" pathLength={1} d={d} />
            <path className="pulso" pathLength={1} d={d} />
            {salida && <circle className="nodo" {...nodo(salida)} />}
            {remate && <circle className="remate" {...nodo(remate)} />}
          </g>
        ))}
        <g className="uniones">
          <circle cx="192.2" cy="151.8" r="5.8" />
          <circle cx="186" cy="274.4" r="5" />
        </g>
      </Lienzo>
      <div className="letras">
        <Lienzo name="de">
          <linearGradient id="letra-d" x2=".12" y2="1">
            <stop offset=".08" stopColor="var(--d-1)" />
            <stop offset=".56" stopColor="var(--d-2)" />
            <stop offset=".84" stopColor="var(--d-3)" />
            <stop offset="1" stopColor="var(--d-4)" />
          </linearGradient>
          <path
            d={letraD}
            fill="var(--d-canto)"
            transform="translate(1.6 1.8)"
          />
          <path d={letraD} fill="url(#letra-d)" />
          <path d="M224 121.4h11.2L227.4 129l1-5Z" fill="var(--d-2)" />
          <path className="grietas" d={grietas} />
        </Lienzo>
        <Lienzo name="ene">
          <linearGradient id="letra-n" x1=".3" x2=".1" y2="1">
            <stop stopColor="#83ee14" />
            <stop offset=".45" stopColor="#5bd90c" />
            <stop offset=".8" stopColor="#3cbc06" />
            <stop offset="1" stopColor="#45c90c" />
          </linearGradient>
          <path d={letraN} fill="#1f8a00" transform="translate(1.4 2)" />
          <path
            d={letraN}
            fill="url(#letra-n)"
            stroke="var(--n-filo)"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path className="candente" d={letraN} />
        </Lienzo>
        <Lienzo name="reflejo">
          <clipPath id="letras-forma">
            <path d={letraD} />
            <path d={letraN} />
          </clipPath>
          <linearGradient id="reflejo-luz">
            <stop stopColor="#fff" stopOpacity="0" />
            <stop offset=".5" stopColor="#fff" stopOpacity=".85" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <g clipPath="url(#letras-forma)">
            <path d="M120 100h70L110 380H40Z" fill="url(#reflejo-luz)" />
          </g>
        </Lienzo>
      </div>
      <Lienzo name="golpe">
        {trozos.map(([d, x, y, g]) => (
          <path
            key={d}
            className="trozo"
            d={d}
            style={
              {
                "--x": x + "px",
                "--y": y + "px",
                "--g": g + "deg",
              } as CSSProperties
            }
          />
        ))}
      </Lienzo>
    </div>
  );
}

/** El aro con las letras para tamaños chicos, con menos detalle y trazos más firmes */
export function Signo() {
  const id = useId();
  return (
    <svg className="signo" viewBox="170 34 376 376">
      <linearGradient id={id + "aro"} x1=".08" y1=".1" x2=".9" y2=".92">
        <stop stopColor="var(--nova-2)" />
        <stop offset=".5" stopColor="var(--nova)" />
        <stop offset="1" stopColor="var(--nova-2)" />
      </linearGradient>
      <linearGradient id={id + "ene"} x2="0" y2="1">
        <stop stopColor="var(--nova-2)" />
        <stop offset=".7" stopColor="var(--nova)" />
      </linearGradient>
      <g fill="none" stroke={`url(#${id}aro)`} strokeWidth="3.4">
        <path d={linea(161, 220)} />
        <path d={banda} fill={`url(#${id}aro)`} />
      </g>
      <path d={letraD} fill="currentColor" />
      <path d={letraN} fill={`url(#${id}ene)`} />
    </svg>
  );
}

/** Nombre con la letra del logo: trazos parejos y rectos que se inclinan juntos */
export function Nombre() {
  return (
    <svg className="nombre" viewBox="304 878 612 80">
      <NombreTrazos />
    </svg>
  );
}
export const NombreTrazos = () => (
  <g transform="matrix(1 0 -.15 1 141 0)" fill="none" strokeWidth="10.2">
    <path
      stroke="currentColor"
      d="M311.5 889.8H344q8.3 0 8.3 8.3V927.3q0 8.3-8.3 8.3H316.7V900M371.7 883v9.4m0 6.2v41.9M419.8 903.3H398q-8 0-8 8V925.6q0 8 8 8h21.8m0-35.1v43.6q0 8.2-8.2 8.2H387.6M438.8 883v9.4m0 6.2v41.9M461.4 887v40.6q0 8 8 8h8.8M449.8 903.2h27.6M485.6 903.3h22q8 0 8 8v29.2m0-21.5H496q-8 0-8 8v.6q0 8 8 8h19.6M534.1 883v44.6q0 8 8 8h5.5"
    />
    <g stroke="var(--nova)">
      <path d="M625 903.3h15q8 0 8 8v16.3q0 8-8 8h-15q-8 0-8-8v-16.3q0-8 8-8ZM703.8 903.3h22q8 0 8 8v29.2m0-21.5h-19.6q-8 0-8 8v.6q0 8 8 8h19.6" />
      <path
        fill="var(--nova)"
        stroke="none"
        d="M554.6 940.5v-55.6h10.8l28 37.6v-37.6h10.7v55.6h-10.8l-28-37.2v37.2ZM654.3 898.7h11.2l12.2 30 11-30h11.1l-15.5 41.8H671.2Z"
      />
    </g>
    <path
      stroke="currentColor"
      d="M750.6 890.3H783.6q8 0 8 8v6.4q0 8-8 8H761.5m22.1 0q8 0 8 8v6.9q0 8-8 8H751.2M848.6 890.3H817q-8.2 0-8.2 8.2v28.9q0 8.2 8.2 8.2h18.5q8 0 8-8v-7.4q0-8-8-8H808.8M870.2 890.3h20.4q8.2 0 8.2 8.2v28.9q0 8.2-8.2 8.2H870.2q-8.2 0-8.2-8.2V898.5q0-8.2 8.2-8.2Z"
    />
  </g>
);
/** El lema va bajo el nombre y ocupa su mismo ancho */
export const Lema = () => (
  <svg className="lema" viewBox="304 958 612 32">
    <path d="M306 974h26M886 974h26" stroke="var(--nova)" strokeWidth="3" />
    <text
      x="609"
      y="984"
      textAnchor="middle"
      fontSize="29"
      fontWeight="700"
      textLength="530"
      fill="currentColor"
    >
      TU MUNDO DIGITAL, <tspan fill="var(--nova)">EN UN SOLO LUGAR</tspan>
    </text>
  </svg>
);
