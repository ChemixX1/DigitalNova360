import { useState } from "react";
import {
  adTitle,
  cents,
  fields,
  plainAmount,
  soles,
  whatsapp,
} from "../lib/tienda";
import type { Ad, Supplier } from "../lib/tipos";
import { Cartel, cartelDe, carteles, fotoDe, Franja } from "../ui/carteles";
import { Campo, Enlace, Modal, Opcion, Tabla } from "../ui/piezas";
import { Encabezado, fromDay, toDay, usePanel } from "./base";
import { Pencil, Plus, WhatsApp } from "../ui/iconos";

export function Proveedores() {
  const { d, act, busy } = usePanel();
  const [edit, setEdit] = useState<Partial<Supplier> | null>(null);
  return (
    <>
      <Encabezado name="Proveedores">
        <button className="btn main" onClick={() => setEdit({})}>
          <Plus />
          Proveedor
        </button>
      </Encabezado>
      <Tabla
        head={[
          "Proveedor",
          "WhatsApp",
          ["Cuentas", "num"],
          ["Pagado", "num"],
          "",
        ]}
        empty="Agrega a tu primer proveedor"
      >
        {d.suppliers.map((s) => (
          <tr key={s.id}>
            <td>
              <b>{s.name}</b>
              <small>{s.note}</small>
            </td>
            <td>{s.phone}</td>
            <td className="num">{s.accounts}</td>
            <td className="num">{soles(s.spent)}</td>
            <td className="acts">
              {s.phone && (
                <Enlace
                  className="icon"
                  aria-label={"Escribir a " + s.name}
                  href={whatsapp(s.phone, "Hola")}
                >
                  <WhatsApp />
                </Enlace>
              )}
              <button
                className="btn small"
                aria-label={"Editar " + s.name}
                onClick={() => setEdit(s)}
              >
                <Pencil />
                Editar
              </button>
            </td>
          </tr>
        ))}
      </Tabla>
      {edit && (
        <Modal
          title={edit.id ? "Editar proveedor" : "Nuevo proveedor"}
          close={() => setEdit(null)}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await act(
                  "supplier",
                  {
                    ...fields(e.currentTarget),
                    ...(edit.id && { id: edit.id }),
                  },
                  "Proveedor guardado",
                )
              )
                setEdit(null);
            }}
          >
            <Campo label="Nombre">
              <input
                name="name"
                required
                maxLength={60}
                defaultValue={edit.name}
              />
            </Campo>
            <Campo label="WhatsApp">
              <input
                name="phone"
                type="tel"
                maxLength={20}
                defaultValue={edit.phone}
              />
            </Campo>
            <Campo label="Nota">
              <textarea
                name="note"
                rows={3}
                maxLength={300}
                defaultValue={edit.note}
              />
            </Campo>
            <button className="btn main" disabled={busy}>
              Guardar
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

const slots = {
  portada: "Portada",
  modal: "Ventana de bienvenida",
  panel: "Franja inferior",
};
const blank: Ad = {
  id: "",
  slot: "portada",
  title: "",
  copy: "",
  cta: "",
  href: "/#catalogo",
  enabled: true,
  art: "nova",
  word: "",
  start: "",
  end: "",
  priority: 10,
  repeat: "sesion",
  revision: 0,
};
export function Anuncios() {
  const { d, act, ask, busy } = usePanel();
  const [edit, setEdit] = useState<Ad | null>(null);
  const [draft, setDraft] = useState(blank);
  const open = (ad: Ad) => {
    setEdit(ad);
    setDraft(ad);
  };
  return (
    <>
      <Encabezado name="Anuncios">
        <button className="btn main" onClick={() => open(blank)}>
          <Plus />
          Anuncio
        </button>
      </Encabezado>
      <Tabla
        head={["Anuncio", "Lugar", "Vigencia", "Estado", ""]}
        empty="Sin anuncios"
      >
        {d.ads.map((a) => (
          <tr key={a.id}>
            <td>
              <div className="ad-cell">
                <span className={"mini anuncio solo t-" + cartelDe(a).tono}>
                  <Cartel ad={a} />
                </span>
                <div>
                  <b>{adTitle(a)}</b>
                  <small>{a.copy}</small>
                </div>
              </div>
            </td>
            <td>{slots[a.slot]}</td>
            <td>
              {a.start || a.end
                ? [
                    a.start && "desde " + toDay(Date.parse(a.start)),
                    a.end && "hasta " + toDay(Date.parse(a.end)),
                  ]
                    .filter(Boolean)
                    .join(" ")
                : "Siempre"}
            </td>
            <td>
              <span className={"tag " + (a.enabled ? "acreditada" : "vencida")}>
                {a.enabled ? "Visible" : "Oculto"}
              </span>
            </td>
            <td className="acts">
              <button
                className="btn small"
                aria-label={"Editar " + adTitle(a)}
                onClick={() => open(a)}
              >
                <Pencil />
                Editar
              </button>
            </td>
          </tr>
        ))}
      </Tabla>
      {edit && (
        <Modal
          title={edit.id ? "Editar anuncio" : "Nuevo anuncio"}
          close={() => setEdit(null)}
          kind="wide"
        >
          <form
            className="stack"
            onChange={(e) =>
              setDraft({ ...edit, ...fields(e.currentTarget) } as Ad)
            }
            onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const f = fields(e.currentTarget);
              const iso = (v: string, end: boolean) =>
                v
                  ? new Date(end ? fromDay(v)! : v + "T00:00:00").toISOString()
                  : "";
              const ok = await act(
                "ad",
                {
                  ...edit,
                  id: edit.id || "a-" + Date.now().toString(36),
                  slot: f.slot,
                  art: f.art,
                  word: f.word ?? edit.word,
                  title: f.title,
                  copy: f.copy,
                  cta: f.cta,
                  href: f.href,
                  start: iso(f.start, false),
                  end: iso(f.end, true),
                  priority: Number(f.priority),
                  repeat: f.repeat,
                  enabled: form.has("enabled"),
                },
                "Anuncio guardado",
              );
              if (ok) setEdit(null);
            }}
          >
            <div
              className={"promo anuncio t-" + cartelDe(draft).tono}
              data-de={fotoDe(draft)}
              aria-hidden="true"
            >
              <Franja ad={draft} />
            </div>
            <Campo label="Título" hint="Usa | para pasar a la segunda línea">
              <input
                name="title"
                required
                maxLength={75}
                defaultValue={edit.title}
              />
            </Campo>
            <Campo label="Texto">
              <textarea
                name="copy"
                required
                maxLength={185}
                rows={2}
                defaultValue={edit.copy}
              />
            </Campo>
            <div className="cols">
              <Campo label="Botón">
                <input
                  name="cta"
                  required
                  maxLength={38}
                  defaultValue={edit.cta}
                />
              </Campo>
              <Campo
                label="Enlace"
                hint="Una página de la tienda, como /billetera"
              >
                <input
                  name="href"
                  required
                  maxLength={240}
                  defaultValue={edit.href}
                />
              </Campo>
              <Campo label="Lugar">
                <select name="slot" defaultValue={edit.slot}>
                  {Object.entries(slots).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo label="Cartel">
                <select name="art" defaultValue={edit.art}>
                  {Object.entries(carteles).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </Campo>
              {!fotoDe(draft) && (
                <Campo label="Palabra de fondo">
                  <input
                    name="word"
                    maxLength={14}
                    placeholder={cartelDe(draft).word}
                    defaultValue={edit.word}
                  />
                </Campo>
              )}
              <Campo label="Desde">
                <input
                  name="start"
                  type="date"
                  defaultValue={edit.start && toDay(Date.parse(edit.start))}
                />
              </Campo>
              <Campo label="Hasta">
                <input
                  name="end"
                  type="date"
                  defaultValue={edit.end && toDay(Date.parse(edit.end))}
                />
              </Campo>
              <Campo label="Orden">
                <input
                  name="priority"
                  type="number"
                  min={0}
                  max={999}
                  required
                  defaultValue={edit.priority}
                />
              </Campo>
              <Campo label="Ventana de bienvenida">
                <select name="repeat" defaultValue={edit.repeat}>
                  <option value="sesion">Una vez por sesión</option>
                  <option value="visita">En cada visita</option>
                </select>
              </Campo>
            </div>
            <Opcion
              name="enabled"
              label="Visible"
              defaultChecked={edit.enabled}
            />
            <div className="row">
              <button className="btn main" disabled={busy}>
                Guardar
              </button>
              {edit.id && (
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => {
                    setEdit(null);
                    ask({
                      title: "Eliminar anuncio",
                      copy: adTitle(edit) + " se quita de la tienda",
                      action: "Eliminar",
                      danger: true,
                      run: () =>
                        act("ad/remove", { id: edit.id }, "Anuncio eliminado"),
                    });
                  }}
                >
                  Eliminar
                </button>
              )}
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export function Ajustes() {
  const { d, act, busy } = usePanel();
  const c = d.config;
  const [packs, setPacks] = useState(() =>
    c.packs.map((p) => ({
      amount: plainAmount(p.amount),
      bonus: plainAmount(p.bonus),
    })),
  );
  const [mode, setMode] = useState(c.auto.yape.mode);
  const auto = [
    [
      "yape",
      "Yape",
      "Número de Yape",
      { inputMode: "numeric", pattern: "9\\d{8}", maxLength: 9 },
    ],
    ["binance", "Binance", "Binance ID o correo", { maxLength: 120 }],
    ["paypal", "PayPal", "Correo de PayPal", { type: "email", maxLength: 120 }],
  ] as const;
  return (
    <form
      className="config"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const v = (k: string) => String(f.get(k) ?? "").trim();
        const pay = (id: string) => ({
          on: f.has(id + "-on"),
          to: v(id + "-to"),
          holder: v(id + "-holder"),
        });
        act(
          "config",
          {
            whatsapp: v("whatsapp").replace(/\D/g, ""),
            group: v("group"),
            auto: {
              yape: { ...pay("yape"), mode },
              binance: pay("binance"),
              paypal: pay("paypal"),
            },
            methods: c.methods.map((m) => ({
              id: m.id,
              name: m.name,
              detail: v(m.id + "-detail"),
              on: f.has(m.id + "-on"),
            })),
            packs: packs.map((p) => ({
              amount: cents(p.amount),
              bonus: cents(p.bonus),
            })),
            minTopup: cents(v("minTopup")),
            maxTopup: cents(v("maxTopup")),
            rate: cents(v("rate")),
            graceHours: Number(v("graceHours")),
            remindDays: Number(v("remindDays")),
            supplierDays: Number(v("supplierDays")),
            resellerDiscount: Number(v("resellerDiscount")),
            resellerFee: cents(v("resellerFee") || "0"),
          },
          "Ajustes guardados",
        );
      }}
    >
      <Encabezado name="Ajustes" />
      <section className="box stack">
        <h2>Pagos automáticos</h2>
        <p className="muted">
          Los reconoce el teléfono conectado en{" "}
          <Enlace href="/panel/pagos">Pagos</Enlace>
        </p>
        {auto.map(([id, name, label, attrs]) => (
          <fieldset className="method" key={id}>
            <legend>{name}</legend>
            <Opcion
              name={id + "-on"}
              label="Activo"
              defaultChecked={c.auto[id].on}
            />
            <Campo label={label}>
              <input
                name={id + "-to"}
                defaultValue={c.auto[id].to}
                {...attrs}
              />
            </Campo>
            <Campo label="Titular que verá el cliente">
              <input
                name={id + "-holder"}
                maxLength={60}
                defaultValue={c.auto[id].holder}
              />
            </Campo>
            {id === "yape" && (
              <Campo
                label="Cómo se reconoce"
                hint={
                  mode === "codigo"
                    ? "El cliente escribe los 3 dígitos de su comprobante"
                    : "Cada recarga pide céntimos distintos, no hace falta código"
                }
              >
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as typeof mode)}
                >
                  <option value="codigo">Código de seguridad</option>
                  <option value="monto">Monto único</option>
                </select>
              </Campo>
            )}
          </fieldset>
        ))}
      </section>
      <section className="box stack">
        <h2>Pagos con revisión</h2>
        {c.methods.map((m) => (
          <fieldset className="method" key={m.id}>
            <legend>{m.name}</legend>
            <Opcion name={m.id + "-on"} label="Activo" defaultChecked={m.on} />
            <Campo label="Instrucciones para el cliente">
              <input
                name={m.id + "-detail"}
                maxLength={300}
                defaultValue={m.detail}
              />
            </Campo>
          </fieldset>
        ))}
      </section>
      <div className="two">
        <section className="box stack">
          <h2>Recargas</h2>
          <div className="cols">
            <Campo label="Mínimo en soles">
              <input
                name="minTopup"
                inputMode="decimal"
                required
                defaultValue={plainAmount(c.minTopup)}
              />
            </Campo>
            <Campo label="Máximo en soles">
              <input
                name="maxTopup"
                inputMode="decimal"
                required
                defaultValue={plainAmount(c.maxTopup)}
              />
            </Campo>
            <Campo label="Soles por dólar">
              <input
                name="rate"
                inputMode="decimal"
                required
                defaultValue={plainAmount(c.rate)}
              />
            </Campo>
          </div>
          <h3>Recarga y bono en soles</h3>
          {packs.map((p, i) => (
            <div className="row tight" key={i}>
              <input
                aria-label={"Recarga " + (i + 1)}
                inputMode="decimal"
                required
                value={p.amount}
                onChange={(e) =>
                  setPacks(
                    packs.map((x, k) =>
                      k === i ? { ...x, amount: e.target.value } : x,
                    ),
                  )
                }
              />
              <input
                aria-label={"Bono " + (i + 1)}
                inputMode="decimal"
                required
                value={p.bonus}
                onChange={(e) =>
                  setPacks(
                    packs.map((x, k) =>
                      k === i ? { ...x, bonus: e.target.value } : x,
                    ),
                  )
                }
              />
              <button
                type="button"
                className="link"
                onClick={() => setPacks(packs.filter((_, k) => k !== i))}
              >
                Quitar
              </button>
            </div>
          ))}
          {packs.length < 6 && (
            <button
              type="button"
              className="link"
              onClick={() => setPacks([...packs, { amount: "", bonus: "" }])}
            >
              <Plus /> Agregar bono
            </button>
          )}
        </section>
        <section className="box stack">
          <h2>Vencimientos</h2>
          <Campo
            label="Horas de espera sin renovar"
            hint="Después el perfil vuelve al stock"
          >
            <input
              name="graceHours"
              type="number"
              min={0}
              max={240}
              required
              defaultValue={c.graceHours}
            />
          </Campo>
          <Campo label="Días antes para avisar al cliente">
            <input
              name="remindDays"
              type="number"
              min={1}
              max={15}
              required
              defaultValue={c.remindDays}
            />
          </Campo>
          <Campo label="Días antes para renovar con el proveedor">
            <input
              name="supplierDays"
              type="number"
              min={1}
              max={30}
              required
              defaultValue={c.supplierDays}
            />
          </Campo>
        </section>
        <section className="box stack">
          <h2>Revendedores</h2>
          <Campo label="Descuento general en %">
            <input
              name="resellerDiscount"
              type="number"
              min={0}
              max={80}
              required
              defaultValue={c.resellerDiscount}
            />
          </Campo>
          <Campo
            label="Membresía cada 30 días en soles"
            hint="Con 0 basta con aprobar la cuenta"
          >
            <input
              name="resellerFee"
              inputMode="decimal"
              defaultValue={plainAmount(c.resellerFee)}
            />
          </Campo>
        </section>
        <section className="box stack">
          <h2>Contacto</h2>
          <Campo label="WhatsApp con código de país">
            <input
              name="whatsapp"
              type="tel"
              required
              defaultValue={c.whatsapp}
            />
          </Campo>
          <Campo label="Grupo de WhatsApp">
            <input
              name="group"
              type="url"
              maxLength={200}
              defaultValue={c.group}
            />
          </Campo>
        </section>
      </div>
      <div className="save-bar">
        <button className="btn main big" disabled={busy}>
          Guardar ajustes
        </button>
      </div>
    </form>
  );
}
