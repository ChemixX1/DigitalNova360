/**
 * El robot sube el formulario cargándolo por detrás y se queda asomado. Los dos viajan como una sola
 * pieza: el camino va aquí y la actuación, en los cuadros de scripts/escenas/ingreso.py
 */
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { conexionLenta, quieto } from "../lib/movimiento";

const [CUADROS, COLUMNAS, FILAS, DURA] = [54, 9, 6, 2250];
/** Lo que se espera a los cuadros antes de subir con la imagen fija */
const PACIENCIA = 1200;

const [CALMA, TIRON] = ["ease-in-out", "cubic-bezier(.45, 0, .25, 1)"];
/**
 * Cada paso del camino: el cuadro, qué parte falta desde el pie de la pantalla, cuánto se corre en altos
 * del robot, cuánto se ladea y cómo sigue. Los dos tirones van con los de la actuación
 */
const CAMINO: [number, number, number, number, string][] = [
  [0, 1, 0.42, 0, "cubic-bezier(.2, .75, .3, 1)"],
  [8, 1, -0.3, -1.2, CALMA],
  [17, 1, -0.26, 0.4, TIRON],
  [25, 0.42, 0, 1.8, CALMA],
  [33, 0.45, 0, 0.8, TIRON],
  [41, 0, -0.04, -1.2, CALMA],
  [46, 0, 0.02, 0.4, CALMA],
  [50, 0, 0, 0, CALMA],
  [CUADROS, 0, 0, 0, CALMA],
];

const seMueve = () => !quieto() && !conexionLenta();
const cuadros = () =>
  innerWidth < 760 ? "/robot-trae-chico.avif" : "/robot-trae.avif";
let pedidos: HTMLImageElement | undefined;
/** Los va pidiendo apenas se apunta a un enlace para ingresar */
export function cargaTraido() {
  if (pedidos || !seMueve()) return;
  pedidos = new Image();
  pedidos.src = cuadros();
}

function sube(caja: HTMLElement, hoja: HTMLElement) {
  const falta = innerHeight - caja.getBoundingClientRect().top;
  const alto = hoja.parentElement!.offsetHeight;
  return [
    caja.animate(
      CAMINO.map(([cuadro, parte, altos, ladeo, easing]) => ({
        offset: cuadro / CUADROS,
        transform: `translateY(${falta * parte + alto * altos}px) rotate(${ladeo}deg)`,
        opacity: 1,
        easing,
      })),
      { duration: DURA, fill: "forwards" },
    ),
    hoja.animate(
      Array.from({ length: CUADROS + 1 }, (_, i) => {
        const c = Math.min(i, CUADROS - 1);
        return {
          translate: `${(-100 / COLUMNAS) * (c % COLUMNAS)}% ${(-100 / FILAS) * Math.floor(c / COLUMNAS)}%`,
          easing: "steps(1)",
        };
      }),
      { duration: DURA, fill: "forwards" },
    ),
  ];
}

/** Las imágenes recién puestas traban la página un momento: avisa cuando lleva un rato pintando seguido */
function alRitmo(sigue: () => void) {
  const limite = performance.now() + 900;
  let [antes, desde] = [0, 0];
  let turno = requestAnimationFrame(function mira(ahora) {
    if (ahora - antes > 40) desde = ahora;
    antes = ahora;
    if (ahora - desde > 120 || ahora > limite) sigue();
    else turno = requestAnimationFrame(mira);
  });
  return () => cancelAnimationFrame(turno);
}

export function Traido({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [viene, ponViene] = useState(seMueve);
  useLayoutEffect(() => {
    if (!viene) return;
    const caja = ref.current!;
    const hoja = caja.querySelector<HTMLImageElement>(".actua > img")!;
    let animaciones: Animation[] = [];
    let deja = () => {};
    let pendiente = true;
    const llega = () => ponViene(false);
    const arranca = (lista?: boolean) => {
      if (!pendiente) return;
      pendiente = false;
      if (lista) hoja.parentElement!.dataset.lista = "";
      // Espera al pie de la pantalla, ya pintado, y sube cuando nada lo va a trabar
      animaciones = sube(caja, hoja);
      animaciones[0].onfinish = llega;
      animaciones.forEach((a) => a.pause());
      deja = alRitmo(() => animaciones.forEach((a) => a.play()));
    };
    const plazo = setTimeout(arranca, PACIENCIA);
    hoja.decode().then(
      () => arranca(true),
      () => arranca(),
    );
    // Quien ya quiere escribir no espera: con el primer toque o tecla todo queda en su sitio
    addEventListener("pointerdown", llega);
    addEventListener("keydown", llega);
    caja.addEventListener("focusin", llega);
    return () => {
      pendiente = false;
      clearTimeout(plazo);
      deja();
      animaciones.forEach((a) => a.cancel());
      removeEventListener("pointerdown", llega);
      removeEventListener("keydown", llega);
      caja.removeEventListener("focusin", llega);
    };
  }, [viene]);
  return (
    <div className="traido" ref={ref} data-viene={viene || undefined}>
      {viene && (
        <div className="asomado actua">
          <img src={cuadros()} alt="" />
        </div>
      )}
      <div className="asomado">
        <img src="/robot-asoma.avif" alt="" />
      </div>
      {children}
      {/* Los dedos van por delante del borde */}
      <div className="asomado dedos">
        <img src="/robot-asoma.avif" alt="" />
      </div>
    </div>
  );
}
