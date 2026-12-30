import { useState } from "react";
import {
  categories,
  categoryName,
  cents,
  plainAmount,
  shortDate,
  soles,
} from "../lib/tienda";
import type { Coupon, PanelCombo, PanelProduct } from "../lib/tipos";
import { Artwork } from "../ui/marca";
import { Campo, Modal, Opcion, Tabla } from "../ui/piezas";
import { Encabezado, fromDay, toDay, usePanel } from "./base";
import { Pencil, Plus } from "../ui/iconos";

type Row = {
  id?: number;
  label: string;
  days: string;
  price: string;
  reseller: string;
  pool: string;
  enabled: boolean;
};
function Producto({ p, close }: { p: PanelProduct; close: () => void }) {
  const { act, busy, d } = usePanel();
  const [rows, setRows] = useState<Row[]>(() =>
    p.plans.map((v) => ({
      id: v.id,
      label: v.label,
      days: String(v.days),
      price: plainAmount(v.price),
      reseller: v.reseller === null ? "" : plainAmount(v.reseller),
      pool: v.pool,
      enabled: !!v.enabled,
    })),
  );
  const set = (i: number, v: Partial<Row>) =>
    setRows(rows.map((r, k) => (k === i ? { ...r, ...v } : r)));
  return (
    <Modal title={p.name} close={close} kind="wide">
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const ok = await act(
            "product",
            {
              id: p.id,
              name: f.get("name"),
              description: f.get("description"),
              ask: f.get("ask"),
              renew: f.has("renew"),
              enabled: f.has("enabled"),
              plans: rows.map((r) => ({
                ...(r.id && { id: r.id }),
                label: r.label,
                days: Number(r.days),
                price: cents(r.price),
                reseller: r.reseller ? cents(r.reseller) : null,
                pool: r.pool,
                enabled: r.enabled,
              })),
            },
            "Producto actualizado",
          );
          if (ok) close();
        }}
      >
        <div className="cols">
          <Campo label="Nombre">
            <input name="name" required maxLength={80} defaultValue={p.name} />
          </Campo>
          <Campo
            label="Dato que debe dejar el cliente"
            hint="Vacío si no necesitas nada"
          >
            <input name="ask" maxLength={80} defaultValue={p.ask} />
          </Campo>
        </div>
        <Campo label="Descripción">
          <textarea
            name="description"
            required
            rows={2}
            maxLength={300}
            defaultValue={p.description}
          />
        </Campo>
        <div className="row">
          <Opcion
            name="enabled"
            label="Visible en la tienda"
            defaultChecked={!!p.enabled}
          />
          <Opcion
            name="renew"
            label="Se puede renovar"
            defaultChecked={!!p.renew}
          />
        </div>
        <fieldset className="plans-edit">
          <legend>Planes y precios en soles</legend>
          {!rows.length && (
            <p className="muted">
              Sin planes el producto invita a consultar por WhatsApp
            </p>
          )}
          {rows.map((r, i) => (
            <div key={r.id ?? "n" + i}>
              <Campo label="Plan">
                <input
                  required
                  maxLength={60}
                  value={r.label}
                  onChange={(e) => set(i, { label: e.target.value })}
                />
              </Campo>
              <Campo label="Días">
                <input
                  type="number"
                  min={1}
                  max={3650}
                  required
                  value={r.days}
                  onChange={(e) => set(i, { days: e.target.value })}
                />
              </Campo>
              <Campo label="Precio">
                <input
                  inputMode="decimal"
                  required
                  value={r.price}
                  onChange={(e) => set(i, { price: e.target.value })}
                />
              </Campo>
              <Campo label="Revendedor">
                <input
                  inputMode="decimal"
                  placeholder={"- " + d.config.resellerDiscount + "%"}
                  value={r.reseller}
                  onChange={(e) => set(i, { reseller: e.target.value })}
                />
              </Campo>
              <Opcion
                label="Activo"
                checked={r.enabled}
                onChange={(e) => set(i, { enabled: e.target.checked })}
              />
            </div>
          ))}
          {rows.length < 12 && (
            <button
              type="button"
              className="link"
              onClick={() =>
                setRows([
                  ...rows,
                  {
                    label: "",
                    days: "30",
                    price: "",
                    reseller: "",
                    pool: rows[0]?.pool ?? "",
                    enabled: true,
                  },
                ])
              }
            >
              <Plus /> Agregar plan
            </button>
          )}
        </fieldset>
        <button className="btn main" disabled={busy}>
          Guardar
        </button>
      </form>
    </Modal>
  );
}

export function Catalogo() {
  const { d } = usePanel();
  const [edit, setEdit] = useState<PanelProduct | null>(null);
  return (
    <>
      <Encabezado name="Productos" />
      <div className="catalog">
        {categories.map((c) => (
          <section key={c}>
            <h2 className="section-title">{categoryName(c)}</h2>
            <Tabla
              head={["Producto", "Entrega", "Planes", "Stock", ""]}
              empty="Sin productos"
            >
              {d.products
                .filter((p) => p.category === c)
                .map((p) => (
                  <tr key={p.id}>
                    <td>
                      <span className="with-ring">
                        <Artwork id={p.id} name={p.name} />
                        <span>
                          <b>{p.name}</b>
                          {!p.enabled && (
                            <span className="tag vencida">Oculto</span>
                          )}
                        </span>
                      </span>
                    </td>
                    <td>
                      {p.delivery === "stock" ? "Automática" : "Del equipo"}
                    </td>
                    <td>
                      {p.plans.map((v) => (
                        <small key={v.id}>
                          {v.label}, {soles(v.price)}
                          {v.enabled ? "" : ", inactivo"}
                        </small>
                      ))}
                      {!p.plans.length && (
                        <span className="tag revision">Falta precio</span>
                      )}
                    </td>
                    <td>
                      {p.delivery === "stock"
                        ? [
                            ...new Map(
                              p.plans.map((v) => [v.pool, v.stock]),
                            ).values(),
                          ].reduce<number>((t, n) => t + (n ?? 0), 0)
                        : "A pedido"}
                    </td>
                    <td className="acts">
                      <button
                        className="btn small"
                        aria-label={"Editar " + p.name}
                        onClick={() => setEdit(p)}
                      >
                        <Pencil />
                        Editar
                      </button>
                    </td>
                  </tr>
                ))}
            </Tabla>
          </section>
        ))}
      </div>
      {edit && <Producto p={edit} close={() => setEdit(null)} />}
    </>
  );
}

function EditorCombo({
  c,
  close,
}: {
  c: PanelCombo | null;
  close: () => void;
}) {
  const { d, act, busy } = usePanel();
  const [plans, setPlans] = useState<number[]>(c?.plans ?? []);
  const options = d.products
    .filter((p) => p.enabled)
    .flatMap((p) =>
      p.plans
        .filter((v) => v.enabled)
        .map((v) => ({
          id: v.id,
          name: p.name + ", " + v.label.toLowerCase(),
          price: v.price,
        })),
    );
  const sum = options
    .filter((o) => plans.includes(o.id))
    .reduce((t, o) => t + o.price, 0);
  const [price, setPrice] = useState(c ? plainAmount(c.price) : "");
  return (
    <Modal title={c ? "Editar combo" : "Nuevo combo"} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (
            await act(
              "combo",
              {
                ...(c && { id: c.id }),
                name: f.get("name"),
                description: f.get("description"),
                price: cents(price),
                enabled: f.has("enabled"),
                plans,
              },
              "Combo guardado",
            )
          )
            close();
        }}
      >
        <Campo label="Nombre">
          <input name="name" required maxLength={60} defaultValue={c?.name} />
        </Campo>
        <Campo label="Descripción">
          <input
            name="description"
            maxLength={160}
            defaultValue={c?.description}
          />
        </Campo>
        <fieldset className="stack">
          <legend>Plataformas, de 2 a 6</legend>
          {plans.map((id) => (
            <div className="row between" key={id}>
              <span>
                {options.find((o) => o.id === id)?.name ?? "Plan inactivo"}
              </span>
              <button
                type="button"
                className="link"
                onClick={() => setPlans(plans.filter((p) => p !== id))}
              >
                Quitar
              </button>
            </div>
          ))}
          {plans.length < 6 && (
            <select
              aria-label="Agregar plataforma"
              value=""
              onChange={(e) => setPlans([...plans, Number(e.target.value)])}
            >
              <option value="">Agregar plataforma</option>
              {options
                .filter((o) => !plans.includes(o.id))
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}, {soles(o.price)}
                  </option>
                ))}
            </select>
          )}
        </fieldset>
        <Campo
          label="Precio del combo en soles"
          hint={sum ? "Por separado cuestan " + soles(sum) : undefined}
        >
          <input
            inputMode="decimal"
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </Campo>
        <Opcion
          name="enabled"
          label="Visible en la tienda"
          defaultChecked={c ? !!c.enabled : true}
        />
        <button className="btn main" disabled={busy || plans.length < 2}>
          Guardar combo
        </button>
      </form>
    </Modal>
  );
}

const audiences = {
  todos: "Todos",
  clientes: "Solo clientes",
  revendedores: "Solo revendedores",
};
function EditorCupon({ c, close }: { c: Coupon | null; close: () => void }) {
  const { act, busy } = usePanel();
  const [kind, setKind] = useState(c?.kind ?? "porcentaje");
  return (
    <Modal title={c ? "Editar cupón" : "Nuevo cupón"} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const v = (k: string) => String(f.get(k) ?? "");
          const ok = await act(
            "coupon",
            {
              ...(c && { id: c.id }),
              code: v("code"),
              kind,
              value: kind === "monto" ? cents(v("value")) : Number(v("value")),
              minimum: cents(v("minimum") || "0"),
              max_uses: Number(v("max") || 0),
              audience: v("audience"),
              ends: fromDay(v("ends")),
              enabled: f.has("enabled"),
            },
            "Cupón guardado",
          );
          if (ok) close();
        }}
      >
        <Campo label="Código" hint="Letras, números y guiones">
          <input
            name="code"
            required
            minLength={3}
            maxLength={24}
            pattern="[A-Za-z0-9\-]+"
            defaultValue={c?.code}
          />
        </Campo>
        <div className="cols">
          <Campo label="Tipo">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as Coupon["kind"])}
            >
              <option value="porcentaje">Porcentaje</option>
              <option value="monto">Monto en soles</option>
            </select>
          </Campo>
          <Campo
            label={kind === "monto" ? "Descuento en soles" : "Descuento en %"}
          >
            <input
              name="value"
              inputMode="decimal"
              required
              defaultValue={
                c ? (c.kind === "monto" ? plainAmount(c.value) : c.value) : ""
              }
            />
          </Campo>
          <Campo label="Compra mínima en soles">
            <input
              name="minimum"
              inputMode="decimal"
              defaultValue={c ? plainAmount(c.minimum) : ""}
            />
          </Campo>
          <Campo label="Usos máximos" hint="0 para ilimitado, uno por cliente">
            <input
              name="max"
              type="number"
              min={0}
              max={100000}
              defaultValue={c?.max_uses ?? 0}
            />
          </Campo>
          <Campo label="Para quién">
            <select name="audience" defaultValue={c?.audience ?? "todos"}>
              {Object.entries(audiences).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Campo>
          <Campo label="Último día">
            <input
              name="ends"
              type="date"
              defaultValue={toDay(c?.ends ?? null)}
            />
          </Campo>
        </div>
        <Opcion
          name="enabled"
          label="Activo"
          defaultChecked={c ? !!c.enabled : true}
        />
        <button className="btn main" disabled={busy}>
          Guardar cupón
        </button>
      </form>
    </Modal>
  );
}

export function Ofertas() {
  const { d } = usePanel();
  const [combo, setCombo] = useState<PanelCombo | "nuevo" | null>(null);
  const [coupon, setCoupon] = useState<Coupon | "nuevo" | null>(null);
  const planName = (id: number) =>
    d.products.find((p) => p.plans.some((v) => v.id === id))?.name ?? "";
  return (
    <>
      <Encabezado name="Combos y cupones">
        <button className="btn" onClick={() => setCoupon("nuevo")}>
          <Plus />
          Cupón
        </button>
        <button className="btn main" onClick={() => setCombo("nuevo")}>
          <Plus />
          Combo
        </button>
      </Encabezado>
      <h2 className="section-title">Combos</h2>
      <Tabla
        head={["Combo", "Incluye", ["Precio", "num"], "Estado", ""]}
        empty="Junta dos o tres plataformas con un precio especial"
      >
        {d.combos.map((c) => (
          <tr key={c.id}>
            <td>
              <b>{c.name}</b>
              <small>{c.description}</small>
            </td>
            <td>{c.plans.map(planName).join(", ")}</td>
            <td className="num">{soles(c.price)}</td>
            <td>
              <span className={"tag " + (c.enabled ? "acreditada" : "vencida")}>
                {c.enabled ? "Visible" : "Oculto"}
              </span>
            </td>
            <td className="acts">
              <button
                className="btn small"
                aria-label={"Editar " + c.name}
                onClick={() => setCombo(c)}
              >
                <Pencil />
                Editar
              </button>
            </td>
          </tr>
        ))}
      </Tabla>
      <h2 className="section-title">Cupones</h2>
      <Tabla
        head={["Código", "Descuento", "Para", "Usos", "Vigencia", ""]}
        empty="Crea un cupón para tu próxima campaña"
      >
        {d.coupons.map((c) => (
          <tr key={c.id}>
            <td>
              <b>{c.code}</b>
              {!c.enabled && <span className="tag vencida">Inactivo</span>}
            </td>
            <td>
              {c.kind === "porcentaje" ? c.value + "%" : soles(c.value)}
              {!!c.minimum && <small>Desde {soles(c.minimum)}</small>}
            </td>
            <td>{audiences[c.audience]}</td>
            <td>{c.used + (c.max_uses ? " de " + c.max_uses : "")}</td>
            <td>{c.ends ? "Hasta el " + shortDate(c.ends) : "Sin límite"}</td>
            <td className="acts">
              <button
                className="btn small"
                aria-label={"Editar " + c.code}
                onClick={() => setCoupon(c)}
              >
                <Pencil />
                Editar
              </button>
            </td>
          </tr>
        ))}
      </Tabla>
      {combo && (
        <EditorCombo
          c={combo === "nuevo" ? null : combo}
          close={() => setCombo(null)}
        />
      )}
      {coupon && (
        <EditorCupon
          c={coupon === "nuevo" ? null : coupon}
          close={() => setCoupon(null)}
        />
      )}
    </>
  );
}
