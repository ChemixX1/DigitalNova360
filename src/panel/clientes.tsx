import { useState } from "react";
import { cents, shortDate, soles, whatsapp } from "../lib/tienda";
import type { Member } from "../lib/tipos";
import { Campo, Dato, Enlace, Modal, Vacio, Tabla } from "../ui/piezas";
import { Encabezado, usePanel } from "./base";
import { WhatsApp } from "../ui/iconos";
import { Sliders } from "./iconos";

function Ficha({ id, close }: { id: number; close: () => void }) {
  const { d, act, busy } = usePanel();
  const [password, setPassword] = useState("");
  const [sign, setSign] = useState("1");
  const m = d.members.find((x) => x.id === id);
  if (!m) return null;
  const live = d.accesses.filter((a) => a.member === id);
  return (
    <Modal title={m.name} close={close} kind="wide">
      <p className="muted">
        {m.email}
        {m.phone && ", " + m.phone}, desde el {shortDate(m.created)}
      </p>
      <ul className="ledger">
        {live.map((a) => (
          <li key={a.id}>
            <span>
              {a.name}
              <small>{a.profile ?? a.label}</small>
            </span>
            <small>
              {a.ends ? "Vence el " + shortDate(a.ends) : "En preparación"}
            </small>
          </li>
        ))}
      </ul>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const f = new FormData(form);
          if (
            await act(
              "member/balance",
              {
                id,
                amount: cents(String(f.get("amount"))) * Number(sign),
                detail: f.get("detail"),
              },
              "Saldo ajustado",
            )
          )
            form.reset();
        }}
      >
        <h3>Ajustar saldo, hoy {soles(m.balance)}</h3>
        <div className="cols">
          <Campo label="Acción">
            <select value={sign} onChange={(e) => setSign(e.target.value)}>
              <option value="1">Sumar</option>
              <option value="-1">Restar</option>
            </select>
          </Campo>
          <Campo label="Monto en soles">
            <input name="amount" inputMode="decimal" required />
          </Campo>
          <Campo label="Motivo, lo ve el cliente">
            <input name="detail" required maxLength={100} />
          </Campo>
        </div>
        <button className="btn" disabled={busy}>
          Aplicar ajuste
        </button>
      </form>
      <h3>Cuenta</h3>
      {password && (
        <div className="data fill">
          <Dato label="Contraseña temporal" value={password} />
        </div>
      )}
      <div className="row">
        <button
          className="btn"
          disabled={busy}
          onClick={async () => {
            const r = await act<{ password: string }>("member/password", {
              id,
            });
            if (r) setPassword(r.password);
          }}
        >
          Generar contraseña temporal
        </button>
        <button
          className={"btn " + (m.blocked ? "" : "danger")}
          disabled={busy}
          onClick={() =>
            act(
              "member/block",
              { id, blocked: !m.blocked },
              m.blocked ? "Cuenta reactivada" : "Cuenta suspendida",
            )
          }
        >
          {m.blocked ? "Reactivar cuenta" : "Suspender cuenta"}
        </button>
      </div>
    </Modal>
  );
}

const write = (m: Member) =>
  m.phone && (
    <Enlace
      className="icon"
      aria-label={"Escribir a " + m.name}
      href={whatsapp(m.phone, "Hola " + m.name)}
    >
      <WhatsApp />
    </Enlace>
  );

export function Clientes() {
  const { d } = usePanel();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const list = d.members.filter((m) =>
    [m.name, m.email, m.phone]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <>
      <Encabezado name="Clientes" />
      <div className="toolbar">
        <input
          type="search"
          aria-label="Buscar cliente"
          placeholder="Nombre, correo o teléfono"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <Tabla
        head={[
          "Cliente",
          "WhatsApp",
          ["Saldo", "num"],
          ["Comprado", "num"],
          ["Activos", "num"],
          "",
        ]}
        empty="Ningún cliente coincide"
      >
        {list.slice(0, 200).map((m) => (
          <tr key={m.id}>
            <td>
              <b>{m.name}</b>
              <small>{m.email}</small>
              {!!m.blocked && <span className="tag rechazada">Suspendido</span>}
              {m.reseller === "activo" && (
                <span className="tag acreditada">Revendedor</span>
              )}
            </td>
            <td>{m.phone}</td>
            <td className="num">{soles(m.balance)}</td>
            <td className="num">{soles(m.spent)}</td>
            <td className="num">{m.active}</td>
            <td className="acts">
              {write(m)}
              <button
                className="btn small"
                onClick={() => setOpen(m.id)}
                aria-label={"Administrar " + m.name}
              >
                <Sliders />
                Administrar
              </button>
            </td>
          </tr>
        ))}
      </Tabla>
      {open && <Ficha id={open} close={() => setOpen(null)} />}
    </>
  );
}

export function Revendedores() {
  const { d, act, busy, ask } = usePanel();
  const wait = d.members.filter((m) => m.reseller === "pendiente");
  const list = d.members.filter((m) =>
    ["aprobado", "activo"].includes(m.reseller),
  );
  const discountOf = (form: HTMLFormElement) => {
    const v = String(new FormData(form).get("discount"));
    return v === "" ? null : Number(v);
  };
  const form = (m: Member, label: string, done: string) => (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        act(
          "member/reseller",
          {
            id: m.id,
            state: "aprobado",
            discount: discountOf(e.currentTarget),
          },
          done,
        );
      }}
    >
      <input
        className="short"
        name="discount"
        type="number"
        min={0}
        max={80}
        aria-label={"Descuento de " + m.name + " en porcentaje"}
        placeholder={d.config.resellerDiscount + "%"}
        defaultValue={m.discount ?? ""}
      />
      <button className="btn small main" disabled={busy}>
        {label}
      </button>
    </form>
  );
  return (
    <>
      <Encabezado name="Revendedores">
        <Enlace className="btn" href="/panel/ajustes">
          Cambiar condiciones
        </Enlace>
      </Encabezado>
      {wait.length > 0 && <h2 className="section-title">Solicitudes</h2>}
      <div className="lines">
        {wait.map((m) => (
          <article className="line" key={m.id}>
            <div>
              <h3>{m.name}</h3>
              <p>{m.reseller_note || "Sin mensaje"}</p>
              <small className="muted">
                {m.phone}, compró {soles(m.spent)}
              </small>
            </div>
            <div className="row">
              {write(m)}
              <button
                className="btn small"
                disabled={busy}
                onClick={() =>
                  act(
                    "member/reseller",
                    { id: m.id, state: "", discount: null },
                    "Solicitud descartada",
                  )
                }
              >
                Descartar
              </button>
              {form(m, "Aprobar", "Revendedor aprobado")}
            </div>
          </article>
        ))}
      </div>
      <h2 className="section-title">Equipo de ventas</h2>
      {!list.length && !wait.length && (
        <Vacio
          icon="revender"
          title="Aún no tienes revendedores"
          action="Ver la página"
          href="/revendedores"
        />
      )}
      <Tabla
        head={[
          "Revendedor",
          ["Activos", "num"],
          ["Comprado", "num"],
          "Membresía",
          "Descuento propio",
          "",
        ]}
        empty="Sin revendedores activos"
      >
        {list.map((m) => (
          <tr key={m.id}>
            <td>
              <b>{m.name}</b>
              <small>{m.phone}</small>
            </td>
            <td className="num">{m.active}</td>
            <td className="num">{soles(m.spent)}</td>
            <td>
              {m.reseller === "aprobado"
                ? "Falta activar"
                : m.reseller_until
                  ? "Hasta el " + shortDate(m.reseller_until)
                  : "Sin vencimiento"}
            </td>
            <td>{form(m, "Guardar", "Descuento actualizado")}</td>
            <td className="acts">
              {write(m)}
              <button
                className="btn small danger"
                onClick={() =>
                  ask({
                    title: "Quitar revendedor",
                    copy: m.name + " vuelve a comprar con precio de cliente",
                    action: "Quitar",
                    danger: true,
                    run: () =>
                      act(
                        "member/reseller",
                        { id: m.id, state: "", discount: null },
                        "Revendedor retirado",
                      ),
                  })
                }
              >
                Quitar
              </button>
            </td>
          </tr>
        ))}
      </Tabla>
    </>
  );
}
