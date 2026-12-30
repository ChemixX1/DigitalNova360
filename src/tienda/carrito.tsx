import { productUrl, ready, useShop } from "../lib/tienda";
import type { Line } from "../lib/tipos";
import { Artwork } from "../ui/marca";
import { Campo, Cantidad, Enlace, Titulo, Vacio } from "../ui/piezas";
import { Pagar } from "./compra";
import { Sugerencias } from "./tarjetas";
import { ArrowLeft, Trash } from "../ui/iconos";

export function Carrito() {
  const { data, cart, setCart, money } = useShop();
  const rows = cart.map((line) => {
    if ("combo" in line) {
      const c = data.combos.find((x) => x.id === line.combo);
      return {
        line,
        name: c?.name ?? "Combo",
        label: c?.items.map((i) => i.name).join(", ") ?? "",
        product: c?.items[0].product ?? "",
        href: "/",
        price: c?.price ?? 0,
        ask: c?.ask ?? "",
        ok: !!c?.ready,
        max: 1,
      };
    }
    const p = data.items.find((x) => x.plans.some((v) => v.id === line.plan));
    const v = p?.plans.find((x) => x.id === line.plan);
    return {
      line,
      name: p?.name ?? "Producto",
      label: v?.label ?? "",
      product: p?.id ?? "",
      href: p ? productUrl(p.id) : "/",
      price: (v?.price ?? 0) * line.qty,
      ask: p?.ask ?? "",
      ok: !!v && ready(v) && (v.stock === null || v.stock >= line.qty),
      max: Math.min(10, v?.stock ?? 10),
    };
  });
  const change = (i: number, next: Line | null) =>
    setCart(cart.flatMap((l, k) => (k !== i ? [l] : next ? [next] : [])));
  const out = rows.some((r) => !r.ok);
  const ask = rows.some((r) => r.ask && !r.line.note?.trim());
  if (!rows.length)
    return (
      <>
        <Titulo name="Carrito" fondo="carrito" />
        <Vacio
          icon="tienda"
          title="Tu carrito está vacío"
          action="Ver catálogo"
          href="/#catalogo"
        />
        <Sugerencias />
      </>
    );
  return (
    <>
      <Titulo name="Carrito" fondo="carrito" />
      <div className="checkout">
        <div className="box cart">
          {rows.map((r, i) => (
            <article className="line" key={i}>
              <Artwork id={r.product} name={r.name} />
              <div>
                <h2 className="h3">
                  <Enlace href={r.href}>{r.name}</Enlace>
                </h2>
                <p>{r.label}</p>
                {!r.ok && (
                  <small className="state off">Sin stock suficiente</small>
                )}
              </div>
              {"plan" in r.line && r.max > 1 && (
                <Cantidad
                  name={r.name}
                  value={r.line.qty}
                  max={r.max}
                  onChange={(qty) => change(i, { ...r.line, qty } as Line)}
                />
              )}
              <b className="price">{money(r.price)}</b>
              <button
                className="icon"
                aria-label={"Quitar " + r.name}
                onClick={() => change(i, null)}
              >
                <Trash />
              </button>
              {r.ask && (
                <Campo label={r.ask}>
                  <input
                    maxLength={120}
                    value={r.line.note ?? ""}
                    onChange={(e) =>
                      change(i, { ...r.line, note: e.target.value })
                    }
                  />
                </Campo>
              )}
            </article>
          ))}
          <Enlace className="link" href="/#catalogo">
            <ArrowLeft />
            Seguir comprando
          </Enlace>
        </div>
        <aside className="box stack" aria-label="Resumen">
          <h2>Resumen</h2>
          <Pagar
            lines={cart.map((l) => ({ ...l, note: l.note?.trim() ?? "" }))}
            total={rows.reduce((t, r) => t + r.price, 0)}
            blocked={
              out
                ? "Quita lo que no tiene stock"
                : ask
                  ? "Completa los datos que faltan"
                  : undefined
            }
            done={() => setCart([])}
          />
        </aside>
      </div>
    </>
  );
}
