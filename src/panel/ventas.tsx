import { useState } from "react";
import { longDate, plural, soles, whatsapp } from "../lib/tienda";
import type { PanelAccess } from "../lib/tipos";
import { Artwork } from "../ui/marca";
import { Cifra } from "../ui/barras";
import { Campo, Enlace, Modal, Segmentos, Vacio, Tabla } from "../ui/piezas";
import { Encabezado, descargar, usePanel } from "./base";
import { WhatsApp } from "../ui/iconos";
import { Download, Ready, Undo } from "./iconos";

export function Entregas() {
  const { d, act, ask, busy } = usePanel();
  const [now, setNow] = useState<PanelAccess | null>(null);
  const list = d.accesses
    .filter((a) => a.state === "preparando" || a.todo)
    .sort((a, b) => a.created - b.created);
  return (
    <>
      <Encabezado name="Entregas" />
      {!list.length && (
        <Vacio icon="pedidos" title="No hay entregas pendientes" />
      )}
      <div className="lines">
        {list.map((a) => (
          <article className="line" key={a.id}>
            <Artwork id={a.product} name={a.name} />
            <div>
              <h2 className="h3">
                {a.name}, {a.label.toLowerCase()}
              </h2>
              <p>
                {a.member_name}
                {a.note && ", " + a.note}
              </p>
              <small className="muted">
                {a.state === "activo" ? "Renovación" : "Pedido nuevo"} del{" "}
                {longDate(a.created)}, {soles(a.price)}
              </small>
            </div>
            <div className="row">
              {a.phone && (
                <Enlace
                  className="icon"
                  aria-label={"Escribir a " + a.member_name}
                  href={whatsapp(
                    a.phone,
                    "Hola " +
                      a.member_name +
                      ", estamos activando tu " +
                      a.name,
                  )}
                >
                  <WhatsApp />
                </Enlace>
              )}
              {a.state === "preparando" && (
                <button
                  className="icon"
                  aria-label={"Anular pedido de " + a.member_name}
                  onClick={() =>
                    ask({
                      title: "Anular pedido",
                      copy:
                        "Devolvemos lo pagado a la billetera de " +
                        a.member_name,
                      action: "Anular y devolver",
                      danger: true,
                      run: () =>
                        act("access/cancel", { id: a.id }, "Pedido devuelto"),
                    })
                  }
                >
                  <Undo />
                </button>
              )}
              <button className="btn main" onClick={() => setNow(a)}>
                <Ready />
                {a.state === "activo" ? "Confirmar" : "Entregar"}
              </button>
            </div>
          </article>
        ))}
      </div>
      {now && (
        <Modal
          title={
            (now.state === "activo" ? "Renovación de " : "Entregar ") + now.name
          }
          close={() => setNow(null)}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await act(
                  "access/deliver",
                  {
                    id: now.id,
                    text: String(
                      new FormData(e.currentTarget).get("text"),
                    ).trim(),
                  },
                  "El cliente ya recibió el aviso",
                )
              )
                setNow(null);
            }}
          >
            {now.note && <p className="alert">Dato del cliente: {now.note}</p>}
            <Campo
              label="Datos para el cliente"
              hint={
                now.state === "activo"
                  ? "Déjalo vacío si no cambian"
                  : "Se guardan cifrados y solo los ve el cliente"
              }
            >
              <textarea
                name="text"
                rows={5}
                maxLength={1500}
                required={now.state !== "activo"}
              />
            </Campo>
            <button className="btn main" disabled={busy}>
              {now.state === "activo"
                ? "Confirmar renovación"
                : "Entregar pedido"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

export function Soporte() {
  const { d, act, busy } = usePanel();
  const [tab, setTab] = useState<"pendientes" | "respondidas">("pendientes");
  const list = d.tickets.filter((t) => !t.reply === (tab === "pendientes"));
  return (
    <>
      <Encabezado name="Soporte">
        <Segmentos
          label="Estado"
          value={tab}
          onChange={setTab}
          options={[
            [
              "pendientes",
              "Pendientes",
              d.tickets.filter((t) => !t.reply).length,
            ],
            ["respondidas", "Respondidas"],
          ]}
        />
      </Encabezado>
      {!list.length && (
        <Vacio
          icon="soporte"
          title={
            tab === "pendientes"
              ? "No hay consultas pendientes"
              : "Aún no respondes consultas"
          }
        />
      )}
      <div className="stack">
        {list.map((t) => (
          <article className="box" key={t.id}>
            <div className="row between">
              <h2 className="h3">{t.subject}</h2>
              {t.phone && (
                <Enlace
                  className="btn small"
                  href={whatsapp(
                    t.phone,
                    "Hola " +
                      t.member_name +
                      ", sobre tu consulta: " +
                      t.subject,
                  )}
                >
                  <WhatsApp />
                  WhatsApp
                </Enlace>
              )}
            </div>
            <small className="muted">
              {t.member_name}, {longDate(t.created)}
            </small>
            <p className="body">{t.body}</p>
            {t.reply ? (
              <div className="reply">
                <b>Tu respuesta</b>
                <p className="body">{t.reply}</p>
              </div>
            ) : (
              <form
                className="writer"
                onSubmit={(e) => {
                  e.preventDefault();
                  act(
                    "ticket",
                    {
                      id: t.id,
                      reply: String(new FormData(e.currentTarget).get("reply")),
                    },
                    "Respuesta enviada",
                  );
                }}
              >
                <textarea
                  name="reply"
                  aria-label={"Responder a " + t.member_name}
                  placeholder="Escribe la respuesta"
                  required
                  maxLength={1200}
                  rows={2}
                />
                <button className="btn main" disabled={busy}>
                  Responder
                </button>
              </form>
            )}
          </article>
        ))}
      </div>
    </>
  );
}

export function Ventas() {
  const { d } = usePanel();
  const [tab, setTab] = useState<"ventas" | "gastos">("ventas");
  const [query, setQuery] = useState("");
  const orders = d.orders.filter((o) =>
    [o.member_name, o.detail, o.coupon]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const expenses = d.expenses.filter((x) =>
    [x.detail, x.supplier_name]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const date = (t: number) => new Date(t).toLocaleString("sv-SE").slice(0, 16);
  return (
    <>
      <Encabezado name="Ventas y gastos">
        <Segmentos
          label="Ver"
          value={tab}
          onChange={setTab}
          options={[
            ["ventas", "Ventas"],
            ["gastos", "Gastos"],
          ]}
        />
      </Encabezado>
      <div className="stats fill">
        <Cifra
          label="Ventas del mes"
          value={soles(d.finance.sales)}
          note={plural(d.finance.orders, "operación", "operaciones")}
        />
        <Cifra label="Gastos del mes" value={soles(d.finance.costs)} />
        <Cifra
          label="Resultado"
          value={soles(d.finance.sales - d.finance.costs)}
        />
      </div>
      <div className="toolbar">
        <input
          type="search"
          aria-label="Buscar"
          placeholder={
            tab === "ventas"
              ? "Cliente, producto o cupón"
              : "Proveedor o detalle"
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          className="btn"
          onClick={() =>
            tab === "ventas"
              ? descargar("ventas.csv", [
                  [
                    "Pedido",
                    "Fecha",
                    "Cliente",
                    "Tipo",
                    "Detalle",
                    "Cupón",
                    "Descuento",
                    "Total",
                  ],
                  ...orders.map((o) => [
                    o.id,
                    date(o.created),
                    o.member_name,
                    o.kind,
                    o.detail,
                    o.coupon ?? "",
                    (o.discount / 100).toFixed(2),
                    (o.total / 100).toFixed(2),
                  ]),
                ])
              : descargar("gastos.csv", [
                  ["Fecha", "Proveedor", "Detalle", "Monto"],
                  ...expenses.map((x) => [
                    date(x.created),
                    x.supplier_name ?? "",
                    x.detail,
                    (x.amount / 100).toFixed(2),
                  ]),
                ])
          }
        >
          <Download />
          Descargar para Excel
        </button>
      </div>
      {tab === "ventas" ? (
        <Tabla
          head={["Pedido", "Cliente", "Detalle", ["Total", "num"]]}
          empty="Aún no hay ventas"
        >
          {orders.map((o) => (
            <tr key={o.id}>
              <td>
                {o.id}
                <small>{longDate(o.created)}</small>
              </td>
              <td>{o.member_name}</td>
              <td>
                {o.detail}
                {o.kind === "renovacion" && <small>Renovación</small>}
                {o.coupon && (
                  <small>
                    Cupón {o.coupon}, - {soles(o.discount)}
                  </small>
                )}
              </td>
              <td className="num">
                <b>{soles(o.total)}</b>
              </td>
            </tr>
          ))}
        </Tabla>
      ) : (
        <Tabla
          head={["Fecha", "Proveedor", "Detalle", ["Monto", "num"]]}
          empty="Aún no registras gastos"
        >
          {expenses.map((x) => (
            <tr key={x.id}>
              <td>{longDate(x.created)}</td>
              <td>{x.supplier_name ?? "Sin proveedor"}</td>
              <td>{x.detail}</td>
              <td className="num">
                <b>{soles(x.amount)}</b>
              </td>
            </tr>
          ))}
        </Tabla>
      )}
    </>
  );
}
