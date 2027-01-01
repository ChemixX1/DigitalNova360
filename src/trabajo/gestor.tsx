import { useCallback, useEffect, useState } from "react";
import {
  api,
  categoryName,
  cents,
  daysLeft,
  fields,
  leftText,
  plainAmount,
  plural,
  shortDate,
  soles,
  useShop,
  whatsapp,
} from "../lib/tienda";
import type { Access, Client, ResellerData } from "../lib/tipos";
import { Artwork } from "../ui/marca";
import { Cifra } from "../ui/barras";
import {
  Anillo,
  Campo,
  Dato,
  Enlace,
  Modal,
  PideCuenta,
  Segmentos,
  Titulo,
  Vacio,
  Tabla,
} from "../ui/piezas";
import { Renovacion } from "../cuenta/accesos";
import { Pencil, Plus, UserPlus, WhatsApp } from "../ui/iconos";

type Tab = "resumen" | "accesos" | "clientes" | "precios";
const reminder = (a: Access) =>
  `Hola ${a.clientName}, tu ${a.name} vence el ${shortDate(a.ends!)}, ¿lo renovamos?`;
/** Mensaje con los datos de acceso listo para enviar al cliente */
function delivery(a: Access) {
  const c = a.credentials;
  if (!c) return "";
  const lines =
    "login" in c
      ? [
          "Usuario: " + c.login,
          "Contraseña: " + c.password,
          "Perfil: " + c.profile,
          c.pin && "PIN: " + c.pin,
        ]
      : [c.text];
  return [
    "Hola " + a.clientName + ", aquí tienes tu " + a.name,
    ...lines,
    a.ends && "Vence el " + shortDate(a.ends),
  ]
    .filter(Boolean)
    .join("\n");
}

function Asignar({
  a,
  clients,
  close,
  done,
}: {
  a: Access;
  clients: Client[];
  close: () => void;
  done: () => void;
}) {
  const { save, busy } = useShop();
  const [client, setClient] = useState(
    a.client ? String(a.client) : clients[0] ? String(clients[0].id) : "nuevo",
  );
  return (
    <Modal title={"Cliente de " + a.name} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = fields(e.currentTarget);
          let id = Number(client) || null;
          if (client === "nuevo") {
            const made = await save<{ id: number }>("reseller/client", {
              name: f.name,
              phone: f.phone,
              note: "",
            });
            if (!made) return;
            id = made.id;
          }
          if (
            await save(
              "reseller/assign",
              {
                access: a.id,
                client: id,
                price: client === "ninguno" ? 0 : cents(f.price),
              },
              "Venta anotada",
            )
          ) {
            done();
            close();
          }
        }}
      >
        <Campo label="Cliente">
          <select value={client} onChange={(e) => setClient(e.target.value)}>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="nuevo">Cliente nuevo</option>
            {a.client && <option value="ninguno">Quitar cliente</option>}
          </select>
        </Campo>
        {client === "nuevo" && (
          <>
            <Campo label="Nombre">
              <input name="name" required maxLength={60} />
            </Campo>
            <Campo label="WhatsApp">
              <input name="phone" type="tel" maxLength={20} />
            </Campo>
          </>
        )}
        {client !== "ninguno" && (
          <Campo
            label="Precio de venta en soles"
            hint={"Te costó " + soles(a.price)}
          >
            <input
              name="price"
              inputMode="decimal"
              required
              defaultValue={plainAmount(
                a.resale ?? Math.round((a.price * 1.4) / 100) * 100,
              )}
            />
          </Campo>
        )}
        <button className="btn main" disabled={busy}>
          Guardar
        </button>
      </form>
    </Modal>
  );
}

export default function Gestor() {
  const { data, save, busy, money } = useShop();
  const [info, setInfo] = useState<ResellerData | null>(null);
  const [failed, setFailed] = useState("");
  const [tab, setTab] = useState<Tab>("resumen");
  const [assign, setAssign] = useState<Access | null>(null);
  const [edit, setEdit] = useState<Partial<Client> | null>(null);
  const [query, setQuery] = useState("");
  const active = data.user?.active;
  const load = useCallback(
    () =>
      api<ResellerData>("reseller").then(
        (r) => {
          setInfo(r);
          setFailed("");
        },
        (e) => setFailed((e as Error).message),
      ),
    [],
  );
  // Cada compra o renovación recarga la tienda, así el gestor queda al día
  useEffect(() => {
    if (active) load();
  }, [active, load, data]);
  if (!data.mine)
    return (
      <PideCuenta
        name="Mi gestor"
        fondo="gestor"
        why="Tu gestor está en tu cuenta de revendedor"
      />
    );
  if (!active)
    return (
      <Titulo
        name="Mi gestor"
        fondo="gestor"
        extra={
          <>
            <p>Tu cuenta aún no es de revendedor</p>
            <Enlace className="btn white" href="/revendedores">
              Ver cómo funciona
            </Enlace>
          </>
        }
      />
    );
  if (!info) return <p className="muted">{failed || "Abriendo tu gestor"}</p>;

  const live = data.mine.accesses.filter((a) => a.state !== "terminado");
  const start = new Date(
    new Date().getFullYear(),
    new Date().getMonth(),
    1,
  ).getTime();
  const month = info.resales.filter((r) => r.created >= start);
  const sold = month.reduce((t, r) => t + r.price, 0);
  const cost = month.reduce((t, r) => t + r.cost, 0);
  const free = live.filter((a) => !a.client);
  const soon = live.filter((a) => a.client && a.ends && daysLeft(a.ends) <= 7);
  const match = (...v: (string | null)[]) =>
    v.join(" ").toLowerCase().includes(query.toLowerCase());
  const chat = (a: Access, text: string, label: string) =>
    a.clientPhone && (
      <Enlace className="btn small" href={whatsapp(a.clientPhone, text)}>
        <WhatsApp />
        {label}
      </Enlace>
    );
  const row = (a: Access, action: React.ReactNode) => (
    <li key={a.id}>
      {a.ends ? (
        <Anillo ends={a.ends} days={a.days} size={44} />
      ) : (
        <span className="ring-empty" />
      )}
      <span>
        <b>{a.clientName ?? "Sin cliente"}</b>
        <small>
          {a.name}, {a.ends ? leftText(a.ends).toLowerCase() : "en preparación"}
        </small>
      </span>
      {action}
    </li>
  );
  return (
    <>
      <Titulo
        name="Mi gestor"
        fondo="gestor"
        extra={
          <div className="stats fill">
            <Cifra
              label="Ganancia del mes"
              value={soles(sold - cost)}
              note={plural(month.length, "venta")}
            />
            <Cifra label="Vendido" value={soles(sold)} />
            <Cifra label="Costo" value={soles(cost)} />
            <Cifra
              label="Saldo"
              value={money(data.user!.balance)}
              note={
                data.user!.resellerUntil
                  ? "Membresía hasta el " + shortDate(data.user!.resellerUntil)
                  : undefined
              }
            />
          </div>
        }
      >
        <Segmentos
          label="Sección"
          value={tab}
          onChange={(t) => {
            setTab(t);
            setQuery("");
          }}
          options={[
            ["resumen", "Resumen"],
            ["accesos", "Accesos", live.length],
            ["clientes", "Clientes", info.clients.length],
            ["precios", "Precios"],
          ]}
        />
      </Titulo>
      {tab === "resumen" && (
        <div className="two">
          <section className="box">
            <h2>Vencen en 7 días</h2>
            {!soon.length && (
              <p className="muted">Nada por vencer esta semana</p>
            )}
            <ul className="soon">
              {soon.map((a) => row(a, chat(a, reminder(a), "Avisar")))}
            </ul>
          </section>
          <section className="box">
            <h2>Sin cliente asignado</h2>
            {!free.length && (
              <p className="muted">Todos tus accesos tienen cliente</p>
            )}
            <ul className="soon">
              {free.slice(0, 8).map((a) =>
                row(
                  a,
                  <button className="btn small" onClick={() => setAssign(a)}>
                    <UserPlus />
                    Asignar
                  </button>,
                ),
              )}
            </ul>
          </section>
        </div>
      )}
      {(tab === "accesos" || tab === "clientes") && (
        <div className="toolbar">
          <input
            type="search"
            aria-label="Buscar"
            placeholder="Cliente, plataforma o teléfono"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {tab === "clientes" ? (
            <button className="btn main" onClick={() => setEdit({})}>
              <Plus />
              Cliente
            </button>
          ) : (
            <Enlace className="btn main" href="/#catalogo">
              <Plus />
              Comprar
            </Enlace>
          )}
        </div>
      )}
      {tab === "accesos" && (
        <div className="stack">
          {!live.length && (
            <Vacio
              icon="pedidos"
              title="Aún no compras accesos"
              action="Ver catálogo"
              href="/#catalogo"
            />
          )}
          {live
            .filter((a) => match(a.name, a.clientName, a.clientPhone))
            .map((a) => (
              <details className="sale" key={a.id}>
                <summary>
                  <Artwork id={a.product} name={a.name} />
                  <span>
                    <b>{a.clientName ?? "Sin cliente"}</b>
                    <small>
                      {a.name}, {a.label.toLowerCase()}
                    </small>
                  </span>
                  <span className="price">
                    <b>{a.resale !== null ? soles(a.resale) : "Sin precio"}</b>
                    <small>Costo {soles(a.price)}</small>
                  </span>
                  {a.ends ? (
                    <Anillo ends={a.ends} days={a.days} size={44} />
                  ) : (
                    <span className="tag esperando">En preparación</span>
                  )}
                </summary>
                {a.credentials && "login" in a.credentials && (
                  <div className="data fill">
                    <Dato label="Usuario" value={a.credentials.login} />
                    <Dato
                      label="Contraseña"
                      value={a.credentials.password}
                      secret
                    />
                    <Dato label="Perfil" value={a.credentials.profile} />
                    <Dato label="PIN" value={a.credentials.pin} secret />
                  </div>
                )}
                {a.credentials && "text" in a.credentials && (
                  <pre className="delivery">{a.credentials.text}</pre>
                )}
                <Renovacion a={a} />
                <div className="row">
                  <button className="btn small" onClick={() => setAssign(a)}>
                    <UserPlus />
                    {a.client ? "Cambiar cliente o precio" : "Asignar cliente"}
                  </button>
                  {a.client &&
                    a.credentials &&
                    chat(a, delivery(a), "Enviar datos")}
                  {a.client &&
                    a.ends &&
                    chat(a, reminder(a), "Avisar vencimiento")}
                </div>
              </details>
            ))}
        </div>
      )}
      {tab === "clientes" &&
        (info.clients.length ? (
          <Tabla
            head={["Cliente", "WhatsApp", "Accesos", ["Ganancia", "num"], ""]}
          >
            {info.clients
              .filter((c) => match(c.name, c.phone, c.note))
              .map((c) => (
                <tr key={c.id}>
                  <td>
                    <b>{c.name}</b>
                    {c.note && <small>{c.note}</small>}
                  </td>
                  <td>{c.phone || "Sin número"}</td>
                  <td>
                    {live
                      .filter((a) => a.client === c.id)
                      .map((a) => a.name)
                      .join(", ") || "Ninguno"}
                  </td>
                  <td className="num">
                    {soles(
                      info.resales
                        .filter((r) => r.client === c.id)
                        .reduce((t, r) => t + r.price - r.cost, 0),
                    )}
                  </td>
                  <td className="acts">
                    {c.phone && (
                      <Enlace
                        className="icon"
                        href={whatsapp(c.phone, "Hola " + c.name)}
                        aria-label={"Escribir a " + c.name}
                      >
                        <WhatsApp />
                      </Enlace>
                    )}
                    <button
                      className="icon"
                      aria-label={"Editar " + c.name}
                      onClick={() => setEdit(c)}
                    >
                      <Pencil />
                    </button>
                  </td>
                </tr>
              ))}
          </Tabla>
        ) : (
          <Vacio icon="comunidad" title="Agrega a tu primer cliente" />
        ))}
      {tab === "precios" && (
        <Tabla
          head={[
            "Producto",
            "Plan",
            ["Público", "num"],
            ["Tu precio", "num"],
            ["Margen", "num"],
            "Stock",
          ]}
        >
          {data.items.flatMap((p) =>
            p.plans.map((v) => (
              <tr key={v.id}>
                <td>
                  <b>{p.name}</b>
                  <small>{categoryName(p.category)}</small>
                </td>
                <td>{v.label}</td>
                <td className="num">{soles(v.list)}</td>
                <td className="num">
                  <b>{soles(v.price)}</b>
                </td>
                <td className="num">{soles(v.list - v.price)}</td>
                <td>{v.stock === null ? "A pedido" : v.stock || "Agotado"}</td>
              </tr>
            )),
          )}
        </Tabla>
      )}
      {assign && (
        <Asignar
          a={assign}
          clients={info.clients}
          close={() => setAssign(null)}
          done={load}
        />
      )}
      {edit && (
        <Modal
          title={edit.id ? "Editar cliente" : "Cliente nuevo"}
          close={() => setEdit(null)}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await save(
                  "reseller/client",
                  {
                    ...fields(e.currentTarget),
                    ...(edit.id && { id: edit.id }),
                  },
                  "Cliente guardado",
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
