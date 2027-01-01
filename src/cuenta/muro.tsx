import { type CSSProperties, useEffect, useRef } from "react";
import { quieto } from "../lib/movimiento";
import { useShop } from "../lib/tienda";
import { marcasDe } from "../tienda/marcas";

/** Segundos que tarda en pasar una portada, por columna */
const ritmo = [6.2, 3.9, 5.1, 7.5, 4.4, 5.7];

/** Portadas de las plataformas en columnas inclinadas que suben y bajan sin fin, detrás del formulario */
export function Muro() {
  const list = marcasDe(useShop().data.items);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (quieto()) return;
    // El muro se inclina apenas hacia el cursor
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const style = ref.current!.style;
      style.setProperty("--x", (e.clientX / innerWidth - 0.5) * 9 + "deg");
      style.setProperty("--y", (0.5 - e.clientY / innerHeight) * 9 + "deg");
    };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, []);
  if (!list.length) return null;
  return (
    <div className="muro" ref={ref} aria-hidden="true">
      <div>
        {ritmo.map((s, c) => {
          // Se reparten de a dos entre las columnas pares y las impares, así dos portadas iguales nunca quedan juntas
          const suyas =
            list.length < 8
              ? list
              : list.filter((_, i) => (i >> 1) % 2 === c % 2);
          const n = suyas.length;
          // Ocho cubren el alto de cualquier pantalla y una tanda más tapa lo que se va corriendo
          const veces = Math.ceil(8 / n) + 1;
          return (
            <ul
              key={c}
              style={
                {
                  "--i": c,
                  "--corre": -100 / veces + "%",
                  "--dura": s * n + "s",
                } as CSSProperties
              }
            >
              {Array.from({ length: n * veces }, (_, f) => {
                const id = suyas[(f + (c >> 1) * 2) % n];
                return (
                  <li key={f}>
                    <img
                      className={"t-" + id}
                      src={"/portadas/" + id + ".avif"}
                      alt=""
                      width={720}
                      height={474}
                    />
                  </li>
                );
              })}
            </ul>
          );
        })}
      </div>
    </div>
  );
}
