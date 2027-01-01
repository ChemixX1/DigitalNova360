import { useEffect, useState } from "react";
import { quieto } from "../lib/movimiento";
import { read, write } from "../lib/tienda";
import { Emblema, Nombre } from "./emblema";
import { Rayo } from "./rayo";

// Milisegundos: dibujo del emblema, final de la barra y salida, como en intro.css
const [DIBUJO, BARRA, SALIDA] = [1950, 280, 740];

/**
 * La entrada se ve al abrir la tienda y una vez por visita en las demás páginas.
 * Nunca en el panel, al ingresar ni si el equipo pide menos movimiento
 */
export const conIntro = () =>
  !/^\/(panel|ingresar|registro)\b/.test(location.pathname) &&
  !quieto() &&
  (location.pathname === "/" || read("intro", "", true) !== "1");

/** Se queda hasta que la tienda esté lista y se salta con un toque o una tecla */
export function Intro({ ready, done }: { ready: boolean; done: () => void }) {
  const [step, setStep] = useState<"dibuja" | "lista" | "abre">("dibuja");
  const full = ready && step === "lista";
  const open = ready && step === "abre";
  useEffect(() => {
    write("intro", "1", true);
    const timer = setTimeout(
      () => setStep((s) => (s === "dibuja" ? "lista" : s)),
      DIBUJO,
    );
    const skip = () => setStep("abre");
    const events = ["pointerdown", "keydown", "wheel"];
    events.forEach((e) => addEventListener(e, skip, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((e) => removeEventListener(e, skip));
    };
  }, []);
  useEffect(() => {
    if (!full) return;
    const timer = setTimeout(() => setStep("abre"), BARRA);
    return () => clearTimeout(timer);
  }, [full]);
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(done, SALIDA);
    return () => clearTimeout(timer);
  }, [open, done]);
  return (
    <div
      className={"intro" + (open ? " lista abre" : full ? " lista" : "")}
      aria-hidden="true"
    >
      <div className="telon" />
      <Emblema />
      <Rayo />
      <div className="firma">
        <Nombre />
        <div className="avance">
          <i />
        </div>
      </div>
    </div>
  );
}
