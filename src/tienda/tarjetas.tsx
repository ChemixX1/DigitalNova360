import type { CSSProperties } from "react";
import {
  categoryName,
  mainPlan,
  productUrl,
  ready,
  useShop,
  whatsapp,
} from "../lib/tienda";
import type { Combo, Product } from "../lib/tipos";
import { Artwork, tonoDe } from "../ui/marca";
import { Enlace } from "../ui/piezas";
import { useAdd } from "./compra";
import {
  BoltFull,
  CartPlus,
  ClockFull,
  Heart,
  HeartFull,
  WhatsApp,
} from "../ui/iconos";

export function Gusta({ p }: { p: Product }) {
  const { favs, favorite } = useShop();
  const on = favs.includes(p.id);
  return (
    <button
      className="icon like"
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

/** El precio con lo que incluye y a su lado el botón para llevarlo, para preguntar o la etiqueta si no queda */
function Pie({
  price,
  list,
  copy,
  add,
  ask,
  name,
}: {
  price?: number;
  list?: number;
  copy: string;
  /** Sin esto no se puede agregar */
  add?: () => void;
  /** A dónde se pregunta el precio cuando no lo tiene */
  ask?: string;
  name: string;
}) {
  const { money } = useShop();
  return (
    <div className="price-row">
      <p className="price">
        <strong>{price === undefined ? "Consultar" : money(price)}</strong>
        {price !== undefined && list! > price && <s>{money(list!)}</s>}
        <small>{copy}</small>
      </p>
      {add ? (
        <button className="btn main t-lima" aria-label={name} onClick={add}>
          <CartPlus />
          <span>Agregar</span>
        </button>
      ) : ask ? (
        <Enlace className="btn main t-lima" aria-label={name} href={ask}>
          <WhatsApp />
          <span>Escribir</span>
        </Enlace>
      ) : (
        <span className="agotado">Agotado</span>
      )}
    </div>
  );
}

export function Tarjeta({ p }: { p: Product }) {
  const { data } = useShop();
  const add = useAdd();
  const plan = mainPlan(p);
  const on = plan && ready(plan);
  return (
    <article className={"card t-" + tonoDe(p.id)}>
      <div className="cover">
        <Artwork id={p.id} name={p.name} clip="hover" />
        <Gusta p={p} />
      </div>
      <div className="card-body">
        <h3>
          <Enlace href={productUrl(p.id)}>{p.name}</Enlace>
        </h3>
        <Pie
          price={plan?.price}
          list={plan?.list}
          copy={plan?.label ?? categoryName(p.category)}
          name={
            plan
              ? "Agregar " + p.name + " al carrito"
              : "Escribir por WhatsApp para saber el precio de " + p.name
          }
          add={on ? () => add({ plan: plan.id, qty: 1, note: "" }) : undefined}
          ask={
            plan
              ? undefined
              : whatsapp(
                  data.config.whatsapp,
                  "Hola, quiero saber el precio de " + p.name,
                )
          }
        />
      </div>
    </article>
  );
}

export function TarjetaCombo({ c }: { c: Combo }) {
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
        <p className="card-copy">{c.items.map((i) => i.name).join(" + ")}</p>
        <Pie
          price={c.price}
          list={c.list}
          copy={c.items.length + " plataformas"}
          name={"Agregar combo " + c.name}
          add={c.ready ? () => add({ combo: c.id, note: "" }) : undefined}
        />
      </div>
    </article>
  );
}
