/**
 * El robot trae la franja de marcas corriendo hacia la izquierda. Él, el cable,
 * el tirador y la franja viajan como una sola pieza, así nada se separa ni patina.
 * Los cuadros salen de scripts/escenas/robot.py y sus medidas de cuadros.py
 */
const [CUADROS, COLUMNAS, FILAS] = [24, 6, 4];
/** Lo que avanza cada vuelta de pasos, en partes del alto del cuadro, y cuánto dura */
const [AVANCE, VUELTA] = [0.7756, 420];
/** Al llegar, los logos siguen por inercia hasta tomar su paso de siempre */
const [FRENADA, CURVA] = [1500, [0.16, 0.5, 0.3, 1]] as const;

const ruta = () =>
  innerWidth * devicePixelRatio < 1100 ? "/robot-chico.avif" : "/robot.avif";

let hoja: Promise<string | null> | undefined;
/** Trae los cuadros una sola vez; si no se puede, la franja entra sin él */
export const cargaRobot = () =>
  (hoja ??= (() => {
    const img = new Image();
    img.fetchPriority = "low";
    img.src = ruta();
    return img.decode().then(
      () => img.src,
      () => null,
    );
  })());

/** Pone a correr el robot y avisa cuando la franja llega a su sitio */
export function trae(caja: HTMLElement, llega: () => void) {
  const robot = caja.querySelector<HTMLElement>(".robot")!;
  const { left, height } = robot.getBoundingClientRect();
  const inicio = document.documentElement.clientWidth - left;
  const rapidez = (AVANCE * height) / VUELTA;
  const duration = inicio / rapidez;
  const viaje = caja.animate(
    [{ transform: `translateX(${inicio}px)` }, { transform: "none" }],
    duration,
  );
  const [x, y] = CURVA;
  const animaciones = [
    viaje,
    robot.firstElementChild!.animate(
      Array.from({ length: CUADROS + 1 }, (_, i) => ({
        translate: `${(-100 / COLUMNAS) * (i % COLUMNAS)}% ${(-100 / FILAS) * (Math.floor(i / COLUMNAS) % FILAS)}%`,
        easing: "steps(1)",
      })),
      { duration: VUELTA, iterations: Infinity },
    ),
    caja
      .querySelector(".marcas-tira")!
      .animate(
        [
          { translate: `${(rapidez * FRENADA * x) / y}px` },
          { translate: "0px" },
        ],
        {
          delay: duration,
          duration: FRENADA,
          easing: `cubic-bezier(${CURVA})`,
          fill: "backwards",
        },
      ),
  ];
  viaje.onfinish = llega;
  return () => animaciones.forEach((a) => a.cancel());
}

export const Robot = ({ src }: { src: string }) => (
  <div className="tiro" aria-hidden="true">
    <i className="tirador" />
    <svg className="cable" viewBox="0 0 100 100" preserveAspectRatio="none">
      <path d="M0 0Q46 60 100 100" />
      <path d="M0 0Q46 60 100 100" />
    </svg>
    <div className="robot">
      <img src={src} alt="" />
    </div>
  </div>
);
