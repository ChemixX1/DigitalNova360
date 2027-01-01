import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { quieto } from "../lib/movimiento";
import { useShop } from "../lib/tienda";
import type { Product } from "../lib/tipos";
import { Rotulo } from "../ui/carteles";
import { tonoDe } from "../ui/marca";
import { cargaRobot, Robot, trae } from "./robot";

const nombres = {
  netflix: "Netflix",
  disney: "Disney+",
  spotify: "Spotify",
  hbo: "HBO Max",
  crunchyroll: "Crunchyroll",
  chatgpt: "ChatGPT",
  youtube: "YouTube",
  prime: "Prime Video",
  canva: "Canva",
  dgo: "DGO",
  capcut: "CapCut",
} as const;
type Marca = keyof typeof nombres;
const ids = Object.keys(nombres) as Marca[];
/** Las que se venden en la tienda */
export const marcasDe = (items: Product[]) =>
  ids.filter((id) => items.some((p) => tonoDe(p.id) === id));

/** El robot trae la franja una vez por visita, en cuanto se la ve */
let vino = quieto();

/** Las marcas pasan sin fin, en blanco sobre una franja negra que cruza la pantalla */
export function Marcas() {
  const { data, intro } = useShop();
  const caja = useRef<HTMLDivElement>(null);
  /** Los cuadros del robot mientras viene */
  const [src, setSrc] = useState("");
  const [lista, setLista] = useState(vino);
  const list = marcasDe(data.items);
  const hay = list.length > 3;
  useEffect(() => {
    if (vino || !hay) return;
    const cuadros = cargaRobot();
    if (intro) return;
    let sigue = true;
    const mira = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        mira.disconnect();
        vino = true;
        const tarda = new Promise<null>((ya) => setTimeout(ya, 2500, null));
        Promise.race([cuadros, tarda]).then((src) => {
          if (sigue && src) setSrc(src);
          else setLista(true);
        });
      },
      { threshold: 0.6 },
    );
    mira.observe(caja.current!.parentElement!);
    return () => {
      sigue = false;
      mira.disconnect();
    };
  }, [intro, hay]);
  useLayoutEffect(() => {
    if (!src) return;
    return trae(caja.current!, () => {
      setLista(true);
      setSrc("");
    });
  }, [src]);
  // El anuncio de la portada espera a que el robot termine aquí
  useEffect(() => {
    dispatchEvent(new Event("escena"));
  }, [src]);
  if (!hay) return null;
  // Tantos grupos iguales como hagan falta: al correrse uno entero, vuelve a empezar sin notarse
  const veces = Math.ceil(16 / list.length) + 1;
  return (
    <section
      className="marcas"
      aria-label="Marcas"
      data-paso={lista ? undefined : src ? "viene" : "espera"}
    >
      <div className="marcas-caja" ref={caja}>
        {src && <Robot src={src} />}
        <div className="marcas-vista" tabIndex={quieto() ? 0 : undefined}>
          <div
            className="marcas-tira"
            style={
              {
                "--corre": -100 / veces + "%",
                "--dura": list.length * 3 + "s",
              } as CSSProperties
            }
          >
            {Array.from({ length: veces }, (_, copy) => (
              <ul key={copy} aria-hidden={copy > 0 || undefined}>
                {list.map((id) => (
                  <li key={id} className={id}>
                    <Rotulo id={id} name={copy ? undefined : nombres[id]} />
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
