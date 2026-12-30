import type { CSSProperties } from "react";
import {
  categoryName,
  mainPlan,
  productUrl,
  ready,
  useShop,
} from "../lib/tienda";
import type { Combo, Product } from "../lib/tipos";
import { Artwork, tonoDe } from "../ui/marca";
import { Enlace } from "../ui/piezas";
import { useAdd } from "./compra";
import { BoltFull, ClockFull, Heart, HeartFull, Plus } from "../ui/iconos";

export function Gusta({ p }: { p: Product }) {
  const { favs, favorite } = useShop();
  const on = favs.includes(p.id);
  return (
    <button
      className="round like"
      aria-pressed={on}
      aria-label={
        (on ? "Quitar de favoritos " : "Guardar en favoritos ") + p.name
      }
      onClick={() => favorite(p.id)}
    >
      {on ? <HeartFull /> : <Heart />}
    </button>
  );
}

export function Entrega({ p }: { p: Product }) {
  if (!p.plans.some(ready)) return null;
  return p.instant ? (
    <span className="fast now">
      <BoltFull /> Inmediata
    </span>
  ) : (
    <span className="fast">
      <ClockFull /> A pedido
    </span>
  );
}

/** Productos para seguir mirando, por defecto los de entrega inmediata */
export function Sugerencias({
  title = "Te puede interesar",
  list,
}: {
  title?: string;
  list?: Product[];
}) {
  const { data } = useShop();
  const shown = (
    list ?? data.items.filter((p) => p.instant && p.plans.some(ready))
  ).slice(0, 4);
  if (!shown.length) return null;
  return (
    <section aria-label={title}>
      <h2 className="section-title">{title}</h2>
      <div className="grid fill" style={columnas(shown.length)}>
        {shown.map((p) => (
          <Tarjeta key={p.id} p={p} />
        ))}
      </div>
    </section>
  );
}

/** Columnas de una rejilla para que la última fila no deje huecos */
export const columnas = (n: number) =>
  ({
    "--cols": n % 4 && (n % 3 === 0 || n % 4 === 1) ? 3 : 4,
  }) as CSSProperties;

export function Tarjeta({ p }: { p: Product }) {
  const { money } = useShop();
  const add = useAdd();
  const plan = mainPlan(p);
  const on = plan && ready(plan);
  return (
    <article
      className={"card t-" + tonoDe(p.id)}
      data-off={(plan && !on) || undefined}
    >
      <div className="cover">
        <Artwork id={p.id} name={p.name} clip="hover" />
      </div>
      <div className="card-body">
        <h3>
          <Enlace href={productUrl(p.id)}>{p.name}</Enlace>
        </h3>
        <div className="meta">
          <span>{plan?.label ?? categoryName(p.category)}</span>
          <Entrega p={p} />
        </div>
        {/* Solo cuando la tarjeta ocupa todo el ancho */}
        <p className="card-copy">{p.description}</p>
        <div className="price-row">
          <span className="price">
            <strong>
              {!plan ? "Consultar" : on ? money(plan.price) : "Agotado"}
            </strong>
            {on && plan.price < plan.list && <s>{money(plan.list)}</s>}
          </span>
          <Gusta p={p} />
          {on && (
            <button
              className="round add"
              aria-label={"Agregar " + p.name + " al carrito"}
              onClick={() => add({ plan: plan.id, qty: 1, note: "" })}
            >
              <Plus />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function TarjetaCombo({ c }: { c: Combo }) {
  const { money } = useShop();
  const add = useAdd();
  return (
    <article className="card combo">
      <div className="cover">
        {c.items.map((i) => (
          <Artwork key={i.product + i.label} id={i.product} name={i.name} />
        ))}
      </div>
      <div className="card-body">
        <h3>{c.name}</h3>
        <p className="meta">{c.items.map((i) => i.name).join(" + ")}</p>
        <div className="price-row">
          <span className="price">
            <strong>{c.ready ? money(c.price) : "Agotado"}</strong>
            {c.ready && c.price < c.list && <s>{money(c.list)}</s>}
          </span>
          {c.ready && (
            <button
              className="round add"
              aria-label={"Agregar combo " + c.name}
              onClick={() => add({ combo: c.id, note: "" })}
            >
              <Plus />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
