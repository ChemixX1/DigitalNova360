import {
  Fragment,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { quieto } from "../lib/movimiento";
import {
  adUrl,
  belongsTo,
  categoryName,
  departmentOf,
  departments,
  mainPlan,
  plural,
  useShop,
} from "../lib/tienda";
import type { Ad, Product } from "../lib/tipos";
import { Fondo, fondoDe, pantalla } from "../ui/fondo";
import {
  Cartel,
  cartelDe,
  carteles,
  fotoDe,
  Franja,
  Titular,
} from "../ui/carteles";
import { Anuncio } from "./anuncio";
import { Desplegable, Enlace, Titulo, Vacio } from "../ui/piezas";
import { Marcas } from "./marcas";
import { columnas, Sugerencias, Tarjeta, TarjetaCombo } from "./tarjetas";
import {
  ArrowRight,
  Baja,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Destaca,
  Insignia,
  Sube,
  Vendidos,
} from "../ui/iconos";

function Portada({ ads }: { ads: Ad[] }) {
  const { user } = useShop().data;
  const [index, setIndex] = useState(0);
  const start = useRef<number | null>(null);
  const at = index % ads.length;
  const ad = ads[at];
  const turn = (n: number) => setIndex((at + n + ads.length) % ads.length);
  return (
    <section
      className={"hero anuncio t-" + cartelDe(ad).tono}
      aria-label="Destacados"
      onTouchStart={(e) => (start.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = (start.current ?? 0) - e.changedTouches[0].clientX;
        if (start.current !== null && Math.abs(dx) > 65) turn(Math.sign(dx));
        start.current = null;
      }}
    >
      <Cartel ad={ad} />
      {cartelDe(ad) === carteles.nova && <Anuncio />}
      <div className="hero-copy" aria-live="polite">
        <div key={ad.id}>
          <h1 className="titular">
            <Titular ad={ad} />
          </h1>
          <p>{ad.copy}</p>
          <div className="row">
            <Enlace className="btn white" href={adUrl(ad, user)}>
              {ad.cta}
            </Enlace>
            <Enlace className="btn ghost" href="/ayuda">
              Cómo comprar
            </Enlace>
          </div>
        </div>
      </div>
      {ads.length > 1 && (
        <div className="slide-controls">
          <button
            className="icon"
            aria-label="Destacado anterior"
            onClick={() => turn(-1)}
          >
            <ChevronLeft />
          </button>
          <div className="bullets">
            {ads.map((a, i) => (
              <button
                key={a.id}
                aria-label={"Destacado " + (i + 1)}
                aria-current={i === at}
                onClick={() => setIndex(i)}
              >
                <i />
              </button>
            ))}
          </div>
          <button
            className="icon"
            aria-label="Destacado siguiente"
            onClick={() => turn(1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </section>
  );
}

function Franjas({ ads }: { ads: Ad[] }) {
  const { user } = useShop().data;
  return (
    <div className="two">
      {ads.map((a) => (
        <Enlace
          key={a.id}
          href={adUrl(a, user)}
          className={"promo anuncio t-" + cartelDe(a).tono}
          data-de={fotoDe(a)}
        >
          <Franja ad={a} />
        </Enlace>
      ))}
    </div>
  );
}

/** Un apartado en dos filas de hasta cuatro, con flechas solo si no entran en la pantalla */
function Bloque({
  d,
  list,
  filters,
}: {
  d: (typeof departments)[number];
  list: Product[];
  /** Va en el primer apartado, a la izquierda de Ver todas */
  filters?: ReactNode;
}) {
  const { name } = d;
  const shown = list.slice(0, 8);
  const two = shown.length > 3;
  const rail = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const update = () => {
      const start = el.scrollLeft < 2;
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
      setEdges((p) =>
        p.start === start && p.end === end ? p : { start, end },
      );
    };
    const watch = new ResizeObserver(update);
    watch.observe(el);
    el.addEventListener("scroll", update, { passive: true });
    return () => {
      watch.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, [shown.length]);
  // Al ordenar se vuelve a ver desde el primero
  const turno = shown.map((p) => p.id).join();
  useLayoutEffect(() => {
    rail.current!.scrollLeft = 0;
  }, [turno]);
  const turn = (n: number) =>
    rail.current!.scrollBy({
      left: n * rail.current!.clientWidth,
      behavior: quieto() ? "instant" : "smooth",
    });
  return (
    <section aria-label={name}>
      <div className="shop-title">
        <Insignia name={d.icon} />
        <h2>{name}</h2>
        <div className="block-actions">
          {filters}
          {list.length > 1 && (
            <Enlace
              className="btn main"
              href={"/?cat=" + name}
              aria-label={d.all + ", " + name.toLowerCase()}
            >
              {d.all}
              <ArrowRight />
            </Enlace>
          )}
          {!(edges.start && edges.end) && (
            <>
              <button
                className="icon"
                aria-label={"Retroceder en " + name}
                disabled={edges.start}
                onClick={() => turn(-1)}
              >
                <ChevronLeft />
              </button>
              <button
                className="icon"
                aria-label={"Avanzar en " + name}
                disabled={edges.end}
                onClick={() => turn(1)}
              >
                <ChevronRight />
              </button>
            </>
          )}
        </div>
      </div>
      <div
        ref={rail}
        className={two ? "product-rail" : "grid terna"}
        data-n={shown.length}
      >
        {shown.map((p) => (
          <Tarjeta key={p.id} p={p} />
        ))}
      </div>
    </section>
  );
}

const sorts = {
  tienda: ["Destacados", Destaca],
  ventas: ["Más vendidos", Vendidos],
  menor: ["Menor precio", Sube],
  mayor: ["Mayor precio", Baja],
} as const;
type Sort = keyof typeof sorts;
const cost = (p: Product, none: number) => mainPlan(p)?.price ?? none;
function order(list: Product[], by: Sort) {
  if (by === "tienda") return list;
  return [...list].sort((a, b) =>
    by === "ventas"
      ? b.sales - a.sales
      : by === "menor"
        ? cost(a, 1e9) - cost(b, 1e9)
        : cost(b, 0) - cost(a, 0),
  );
}

/** El menú para ordenar: cada forma con su ícono y la elegida marcada */
function Orden({ sort, pick }: { sort: Sort; pick: (s: Sort) => void }) {
  const [name, Icono] = sorts[sort];
  return (
    <Desplegable
      end
      className="btn orden"
      name={"Ordenar, " + name}
      trigger={
        <>
          <Icono className="insignia" />
          <span>{name}</span>
          <ChevronDown />
        </>
      }
    >
      <b className="floating-head">Ordenar por</b>
      {(Object.keys(sorts) as Sort[]).map((key) => {
        const [name, Icono] = sorts[key];
        return (
          <button
            key={key}
            type="button"
            aria-pressed={key === sort}
            onClick={() => pick(key)}
          >
            <Icono className="insignia" />
            {name}
          </button>
        );
      })}
    </Desplegable>
  );
}

export function Inicio() {
  const { data, path } = useShop();
  const cat = new URLSearchParams(path.split("?")[1]).get("cat") ?? "";
  const [sort, setSort] = useState<Sort>("tienda");
  const section = departmentOf(cat);
  const list = order(
    data.items.filter((p) => !section || belongsTo(p, cat)),
    sort,
  );
  const front = data.ads.filter((a) => a.slot === "portada");
  const strips = data.ads.filter((a) => a.slot === "panel");
  // Al ordenar cada apartado se queda en su sitio y se acomoda por dentro
  const blocks = departments
    .map((d) => ({ d, list: list.filter((p) => belongsTo(p, d.name)) }))
    .filter((b) => b.list.length);
  const filters = <Orden sort={sort} pick={setSort} />;
  return (
    <>
      {section ? (
        <Titulo
          name={section.name}
          fondo={fondoDe(path)}
          extra={
            section.of.length > 1 && (
              <nav className="chips" aria-label={"Tipos de " + section.name}>
                {[section.name, ...section.of].map((name) => (
                  <Enlace
                    key={name}
                    href={"/?cat=" + name}
                    aria-current={cat === name ? "true" : undefined}
                  >
                    {name === section.name ? "Todas" : categoryName(name)}
                  </Enlace>
                ))}
              </nav>
            )
          }
        />
      ) : (
        <>
          {front.length ? (
            <Portada ads={front} />
          ) : (
            <h1 className="sr">Digital Nova 360</h1>
          )}
          <nav className="tiles" aria-label="Secciones">
            {departments.map(({ name }) => {
              const href = "/?cat=" + name;
              const de = fondoDe(href);
              return (
                <Enlace key={name} href={href} className="tile" data-de={de}>
                  <img
                    className="foto"
                    src={`/secciones/${de}.webp`}
                    alt=""
                    width={960}
                    height={673}
                  />
                  <span className="rotulo">
                    <b>{name}</b>{" "}
                    <small>
                      {plural(
                        data.items.filter((p) => belongsTo(p, name)).length,
                        "producto",
                      )}
                    </small>
                  </span>
                </Enlace>
              );
            })}
          </nav>
          <Marcas />
        </>
      )}
      <section id="catalogo" aria-label="Catálogo">
        {section ? (
          <>
            <div className="shop-bar">
              <nav className="pills" aria-label="Secciones">
                {["Todo", ...departments.map((d) => d.name)].map((name) => (
                  <Enlace
                    key={name}
                    href={name === "Todo" ? "/" : "/?cat=" + name}
                    aria-current={section.name === name ? "true" : undefined}
                  >
                    {name}
                  </Enlace>
                ))}
              </nav>
              {filters}
            </div>
            {list.length ? (
              <>
                <h2 className="sr">Productos</h2>
                <div className="grid fill" style={columnas(list.length)}>
                  {list.map((p) => (
                    <Tarjeta key={p.id} p={p} />
                  ))}
                </div>
              </>
            ) : (
              <Vacio icon="tienda" title="Pronto habrá productos aquí" />
            )}
          </>
        ) : (
          <div className="catalog-blocks">
            {blocks.map(({ d, list }, i) => (
              <Fragment key={d.name}>
                <Bloque d={d} list={list} filters={i ? undefined : filters} />
                {i === 0 && data.combos.length > 0 && (
                  <section
                    className={"combos " + pantalla("combos")}
                    aria-label="Combos"
                  >
                    <Fondo de="combos" />
                    <h2>Combos</h2>
                    <p>Varias plataformas a mejor precio</p>
                    <div className="grid fill">
                      {data.combos.map((c) => (
                        <TarjetaCombo key={c.id} c={c} />
                      ))}
                    </div>
                  </section>
                )}
                {i === 0 && strips.length > 0 && <Franjas ads={strips} />}
              </Fragment>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export function Favoritos() {
  const { data, favs } = useShop();
  const list = data.items.filter((p) => favs.includes(p.id));
  return (
    <>
      <Titulo name="Favoritos" fondo="favoritos" />
      {list.length ? (
        <>
          <h2 className="sr">Productos guardados</h2>
          <div className="grid fill" style={columnas(list.length)}>
            {list.map((p) => (
              <Tarjeta key={p.id} p={p} />
            ))}
          </div>
        </>
      ) : (
        <>
          <Vacio
            icon="favoritos"
            title="Aún no guardas productos"
            action="Ver catálogo"
            href="/#catalogo"
          />
          <Sugerencias />
        </>
      )}
    </>
  );
}
