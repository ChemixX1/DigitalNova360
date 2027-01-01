import { useState } from "react";
import { api, doorUrl, ready, useShop, whatsapp } from "../lib/tienda";
import type { Line, Product } from "../lib/tipos";
import { Campo, Cantidad, Enlace } from "../ui/piezas";
import { ShoppingCart, Tag, WhatsApp } from "../ui/iconos";

type Quote = { subtotal: number; discount: number; total: number };

/** Suma una línea al carrito, juntando las que son iguales */
export function useAdd() {
  const { cart, setCart, notify } = useShop();
  return (line: Line) => {
    const same = cart.findIndex((l) =>
      "plan" in line && "plan" in l
        ? l.plan === line.plan && (l.note ?? "") === (line.note ?? "")
        : "combo" in line && "combo" in l && l.combo === line.combo,
    );
    if (same < 0 && cart.length >= 12)
      return notify("El carrito admite 12 productos distintos", true);
    setCart(
      same < 0
        ? [...cart, line]
        : cart.map((l, i) =>
            i === same && "plan" in l && "plan" in line
              ? { ...l, qty: Math.min(10, l.qty + line.qty) }
              : l,
          ),
    );
    notify("Agregado al carrito");
  };
}

/** Cupón, total y pago con saldo, igual en la página del producto y en el carrito */
export function Pagar({
  lines,
  total,
  blocked,
  done,
  children,
}: {
  lines: Line[];
  total: number;
  blocked?: string;
  done?: () => void;
  children?: React.ReactNode;
}) {
  const { data, money, path, go, save, busy, notify } = useShop();
  const [typing, setTyping] = useState(false);
  const [code, setCode] = useState("");
  const key = JSON.stringify(lines);
  const [applied, setApplied] = useState<{
    code: string;
    key: string;
    quote: Quote;
  } | null>(null);
  // Si cambia la compra, el descuento se vuelve a calcular
  const coupon = applied?.key === key ? applied : null;
  const pay = coupon ? coupon.quote.total : total;
  const missing = data.user ? pay - data.user.balance : 0;
  async function apply() {
    try {
      setApplied({
        code,
        key,
        quote: await api<Quote>("quote", { lines, coupon: code }),
      });
      setTyping(false);
    } catch (e) {
      notify((e as Error).message, true);
    }
  }
  return (
    <div className="pay">
      {coupon ? (
        <div className="row between coupon-on">
          <span>
            <Tag /> {coupon.code.toUpperCase()}
          </span>
          <b>- {money(coupon.quote.discount)}</b>
          <button
            type="button"
            className="link"
            onClick={() => setApplied(null)}
          >
            Quitar
          </button>
        </div>
      ) : typing ? (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            apply();
          }}
        >
          <input
            aria-label="Código de cupón"
            autoFocus
            value={code}
            maxLength={24}
            onChange={(e) => setCode(e.target.value)}
          />
          <button
            className="btn"
            disabled={code.trim().length < 3 || !!blocked}
          >
            Aplicar
          </button>
        </form>
      ) : (
        <button type="button" className="link" onClick={() => setTyping(true)}>
          <Tag /> {applied ? "Volver a aplicar el cupón" : "Tengo un cupón"}
        </button>
      )}
      <div className="total">
        <span>Total</span>
        <strong>{money(pay)}</strong>
      </div>
      {!data.user ? (
        <Enlace className="btn main big" href={doorUrl("ingresar", path)}>
          Ingresar para comprar
        </Enlace>
      ) : missing > 0 ? (
        <>
          <p className="alert warn">Te faltan {money(missing)} de saldo</p>
          <Enlace
            className="btn main big"
            href={"/billetera?monto=" + Math.max(missing, data.config.minTopup)}
          >
            Recargar billetera
          </Enlace>
        </>
      ) : (
        <button
          className="btn main big"
          disabled={busy || !!blocked}
          onClick={async () => {
            const r = await save<{ order: number }>(
              "order",
              { lines, coupon: coupon?.code ?? "" },
              "Compra lista",
            );
            if (!r) return;
            done?.();
            go("/mis-compras?pedido=" + r.order);
          }}
        >
          {blocked || "Comprar ahora"}
        </button>
      )}
      {children}
    </div>
  );
}

export function Compra({ product: p }: { product: Product }) {
  const { money, data } = useShop();
  const add = useAdd();
  const [plan, setPlan] = useState(
    () =>
      (
        p.plans.find((v) => ready(v) && v.days >= 25) ??
        p.plans.find(ready) ??
        p.plans[0]
      )?.id,
  );
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const v = p.plans.find((x) => x.id === plan);
  if (!v)
    return (
      <div className="stack">
        <p className="muted">Precio por confirmar</p>
        <Enlace
          className="btn main big"
          href={whatsapp(
            data.config.whatsapp,
            "Hola, quiero saber el precio de " + p.name,
          )}
        >
          <WhatsApp />
          Consultar por WhatsApp
        </Enlace>
      </div>
    );
  const line = { plan: v.id, qty, note: note.trim() };
  const blocked = !ready(v)
    ? "Agotado"
    : p.ask && !note.trim()
      ? "Completa el dato que falta"
      : undefined;
  const max = Math.min(10, v.stock ?? 10);
  return (
    <div className="stack">
      <fieldset className="plans">
        <legend>Elige una opción</legend>
        {p.plans.map((x) => (
          <label key={x.id} data-off={!ready(x) || undefined}>
            <input
              type="radio"
              name="plan"
              checked={x.id === plan}
              onChange={() => {
                setPlan(x.id);
                setQty(1);
              }}
            />
            <span>
              <b>{x.label}</b>
              {x.stock !== null && x.stock <= 3 && (
                <small>{x.stock ? "Quedan " + x.stock : "Agotado"}</small>
              )}
            </span>
            <span className="price">
              {x.price < x.list && <s>{money(x.list)}</s>}
              <b>{money(x.price)}</b>
            </span>
          </label>
        ))}
      </fieldset>
      {p.ask && (
        <Campo label={p.ask}>
          <input
            value={note}
            maxLength={120}
            onChange={(e) => setNote(e.target.value)}
            required
          />
        </Campo>
      )}
      {max > 1 && (
        <div className="row between">
          <span>Cantidad</span>
          <Cantidad name={p.name} value={qty} max={max} onChange={setQty} />
        </div>
      )}
      <Pagar lines={[line]} total={v.price * qty} blocked={blocked}>
        <button className="btn" disabled={!!blocked} onClick={() => add(line)}>
          <ShoppingCart />
          Agregar al carrito
        </button>
      </Pagar>
    </div>
  );
}
