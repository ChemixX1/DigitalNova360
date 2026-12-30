import { Fragment, useEffect, useRef, useState } from "react";
import {
  belongsTo,
  categoryName,
  departmentOf,
  departments,
  mainPlan,
  plural,
  ready,
  useShop,
} from "../lib/tienda";
import type { Ad, Product } from "../lib/tipos";
import { Fondo, fondoDe, pantalla, tonos } from "../ui/fondo";
import { Cartel, cartelDe, Franja, Titular } from "../ui/carteles";
import { Enlace, Opcion, Titulo, Vacio } from "../ui/piezas";
import { columnas, Sugerencias, Tarjeta, TarjetaCombo } from "./tarjetas";
import { ChevronLeft, ChevronRight, Insignia } from "../ui/iconos";

function Portada({ ads }: { ads: Ad[] }) {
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
      <div className="hero-copy" aria-live="polite">
        <div key={ad.id}>
          <h1 className="titular">
            <Titular ad={ad} />
          </h1>
          <p>{ad.copy}</p>
          <div className="row">
            <Enlace className="btn white" href={ad.href}>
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
  return (
    <div className="two">
      {ads.map((a) => (
        <Enlace
          key={a.id}
          href={a.href}
          className={"promo anuncio t-" + cartelDe(a).tono}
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
}: {
  d: (typeof departments)[number];
  list: Product[];
}) {
  const { name } = d;
  const shown = list.slice(0, 8);
  const two = shown.length > 3;
  const rail = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const el = rail.current!;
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
  const turn = (n: number) =>
    rail.current!.scrollBy({
      left: n * rail.current!.clientWidth,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  return (
    <section aria-label={name}>
      <div className="shop-title">
        <Insignia name={d.icon} />
        <h2>{name}</h2>
        <div className="block-actions">
          {list.length > 1 && (
            <Enlace
              className="link"
              href={"/?cat=" + name}
              aria-label={d.all + ", " + name.toLowerCase()}
            >
              {d.all}
            </Enlace>
          )}
          {!(edges.start && edges.end) && (
            <>
              <button
                className="round"
                aria-label={"Retroceder en " + name}
                disabled={edges.start}
                onClick={() => turn(-1)}
              >
                <ChevronLeft />
              </button>
              <button
                className="round"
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
        className={two ? "product-rail" : "grid fill"}
        data-n={shown.length}
        style={two ? undefined : columnas(shown.length)}
      >
        {shown.map((p) => (
          <Tarjeta key={p.id} p={p} />
        ))}
      </div>
    </section>
  );
}

const sorts = {
  tienda: "Destacados",
  ventas: "Más vendidos",
  menor: "Menor precio",
  mayor: "Mayor precio",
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

export function Inicio() {
  const { data, path } = useShop();
  const cat = new URLSearchParams(path.split("?")[1]).get("cat") ?? "";
  const [sort, setSort] = useState<Sort>("tienda");
  const [now, setNow] = useState(false);
  const section = departmentOf(cat);
  const list = order(
    data.items.filter(
      (p) =>
        (!section || belongsTo(p, cat)) &&
        (!now || (p.instant && p.plans.some(ready))),
    ),
    sort,
  );
  const front = data.ads.filter((a) => a.slot === "portada");
  const strips = data.ads.filter((a) => a.slot === "panel");
  const blocks =
    section || now || sort !== "tienda"
      ? []
      : departments
          .map((d) => ({ d, list: list.filter((p) => belongsTo(p, d.name)) }))
          .filter((b) => b.list.length);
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
            <h1 className="sr">Digital Nova360</h1>
          )}
          <nav className="tiles" aria-label="Secciones">
            {departments.map(({ name }) => {
              const href = "/?cat=" + name;
              const de = fondoDe(href);
              return (
                <Enlace
                  key={name}
                  href={href}
                  className={"tile t-" + tonos[de]}
                >
                  <img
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
        </>
      )}
      <section id="catalogo" aria-label="Catálogo">
        <div className="shop-bar">
          {section ? (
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
          ) : (
            <p className="muted">{plural(list.length, "producto")}</p>
          )}
          <div className="filters">
            <Opcion
              label="Solo entrega inmediata"
              checked={now}
              onChange={(e) => setNow(e.target.checked)}
            />
            <select
              aria-label="Ordenar"
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
            >
              {Object.entries(sorts).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>
        {blocks.length ? (
          <div className="catalog-blocks">
            {blocks.map(({ d, list }, i) => (
              <Fragment key={d.name}>
                <Bloque d={d} list={list} />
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
        ) : list.length ? (
          <>
            <h2 className="sr">Productos</h2>
            <div className="grid fill" style={columnas(list.length)}>
              {list.map((p) => (
                <Tarjeta key={p.id} p={p} />
              ))}
            </div>
          </>
        ) : (
          <Vacio icon="tienda" title="Nada disponible con este filtro" />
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
