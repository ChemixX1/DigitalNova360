import { useEffect, useState } from "react";
import {
  api,
  cents,
  daysLeft,
  leftText,
  longDate,
  plainAmount,
  plural,
  shortDate,
  soles,
  useShop,
  whatsapp,
} from "../lib/tienda";
import type { PanelAccount } from "../lib/tipos";
import { Artwork } from "../ui/marca";
import {
  Anillo,
  Campo,
  Enlace,
  Modal,
  Segmentos,
  Vacio,
  Tabla,
} from "../ui/piezas";
import {
  Encabezado,
  freeOf,
  fromDay,
  poolText,
  takenOf,
  toDay,
  usePanel,
} from "./base";
import { Plus, Refresh, Trash, WhatsApp } from "../ui/iconos";
import { AlertFull, Key } from "./iconos";

type Holder = { id: number; name: string; phone: string; label: string };
type Row = { id?: number; label: string; pin: string; busy?: boolean };

/** Alta y edición. Lo que se guarda aquí es lo que ven los clientes en sus compras */
function Editor({
  a,
  close,
  told,
}: {
  a: PanelAccount | null;
  close: () => void;
  told: (name: string, list: Holder[]) => void;
}) {
  const { d, act, busy } = usePanel();
  const { notify } = useShop();
  const stock = d.products.filter((p) => p.delivery === "stock");
  const [product, setProduct] = useState(a?.product ?? stock[0]?.id ?? "");
  const [secret, setSecret] = useState<string | null>(a ? null : "");
  const [rows, setRows] = useState<Row[]>(
    a
      ? []
      : Array.from({ length: 5 }, (_, i) => ({
          label: "Perfil " + (i + 1),
          pin: "",
        })),
  );
  const pools = [
    ...new Set(
      stock.find((p) => p.id === product)?.plans.map((v) => v.pool) ?? [""],
    ),
  ];
  useEffect(() => {
    if (!a) return;
    api<{
      password: string;
      profiles: { id: number; label: string; pin: string; state: string }[];
    }>("panel/account/" + a.id).then(
      (r) => {
        setSecret(r.password);
        setRows(
          r.profiles.map((f) => ({
            id: f.id,
            label: f.label,
            pin: f.pin,
            busy: f.state === "ocupado",
          })),
        );
      },
      (e) => {
        notify((e as Error).message, true);
      },
    );
  }, [a, notify]);
  const set = (i: number, v: Partial<Row>) =>
    setRows(rows.map((r, k) => (k === i ? { ...r, ...v } : r)));
  const taken = a ? takenOf(a) : 0;
  return (
    <Modal
      title={a ? "Editar cuenta madre" : "Nueva cuenta madre"}
      close={close}
      kind="wide"
    >
      {secret === null ? (
        <p className="muted">Abriendo los datos</p>
      ) : (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const v = (k: string) => String(f.get(k) ?? "").trim();
            const r = await act<{ id: number; affected: Holder[] }>(
              "account",
              {
                ...(a && { id: a.id }),
                product,
                pool: v("pool"),
                supplier: Number(v("supplier")) || null,
                login: v("login"),
                password: v("password"),
                cost: cents(v("cost") || "0"),
                expires: fromDay(v("expires")),
                note: v("note"),
                profiles: rows.map(({ id, label, pin }) => ({
                  ...(id && { id }),
                  label: label.trim(),
                  pin: pin.trim(),
                })),
              },
              a ? "Cuenta actualizada" : "Cuenta agregada al stock",
            );
            if (!r) return;
            close();
            if (r.affected.length)
              told(
                d.products.find((p) => p.id === product)?.name ?? "",
                r.affected,
              );
          }}
        >
          {taken > 0 && (
            <p className="alert">
              Lo que cambies aquí se actualiza solo en las compras de{" "}
              {plural(taken, "cliente")}
            </p>
          )}
          <div className="cols">
            <Campo label="Plataforma">
              <select
                value={product}
                disabled={taken > 0}
                onChange={(e) => setProduct(e.target.value)}
              >
                {stock.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Campo>
            {pools.length > 1 ? (
              <Campo label="Para los planes">
                <select
                  name="pool"
                  defaultValue={a?.pool ?? pools[0]}
                  key={product}
                >
                  {pools.map((p) => (
                    <option key={p} value={p}>
                      {poolText(d, product, p)}
                    </option>
                  ))}
                </select>
              </Campo>
            ) : (
              <input type="hidden" name="pool" value={pools[0]} />
            )}
            <Campo label="Proveedor">
              <select name="supplier" defaultValue={a?.supplier ?? ""}>
                <option value="">Sin proveedor</option>
                {d.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo label="Correo o usuario">
              <input
                name="login"
                required
                maxLength={160}
                defaultValue={a?.login}
                autoComplete="off"
              />
            </Campo>
            <Campo label="Contraseña">
              <input
                name="password"
                required
                maxLength={160}
                defaultValue={secret}
                autoComplete="off"
                spellCheck={false}
              />
            </Campo>
            <Campo label="Costo en soles">
              <input
                name="cost"
                inputMode="decimal"
                defaultValue={a ? plainAmount(a.cost) : ""}
              />
            </Campo>
            <Campo label="Vence con el proveedor">
              <input
                name="expires"
                type="date"
                defaultValue={toDay(a ? a.expires : Date.now() + 30 * 864e5)}
              />
            </Campo>
          </div>
          <fieldset className="profiles-edit">
            <legend>Perfiles y PIN</legend>
            {rows.map((r, i) => (
              <div className="row" key={r.id ?? "n" + i}>
                <input
                  aria-label={"Nombre del perfil " + (i + 1)}
                  required
                  maxLength={40}
                  value={r.label}
                  onChange={(e) => set(i, { label: e.target.value })}
                />
                <input
                  aria-label={"PIN de " + r.label}
                  placeholder="PIN"
                  maxLength={20}
                  value={r.pin}
                  onChange={(e) => set(i, { pin: e.target.value })}
                />
                <button
                  type="button"
                  className="icon"
                  aria-label={"Quitar " + r.label}
                  disabled={r.busy || rows.length < 2}
                  onClick={() => setRows(rows.filter((_, k) => k !== i))}
                >
                  <Trash />
                </button>
              </div>
            ))}
            {rows.length < 12 && (
              <button
                type="button"
                className="link"
                onClick={() =>
                  setRows([
                    ...rows,
                    { label: "Perfil " + (rows.length + 1), pin: "" },
                  ])
                }
              >
                <Plus /> Agregar perfil
              </button>
            )}
          </fieldset>
          <Campo label="Nota interna">
            <textarea
              name="note"
              rows={2}
              maxLength={400}
              defaultValue={a?.note}
            />
          </Campo>
          <button className="btn main" disabled={busy}>
            {a ? "Guardar cambios" : "Agregar cuenta"}
          </button>
        </form>
      )}
    </Modal>
  );
}

export function Extender({ a, close }: { a: PanelAccount; close: () => void }) {
  const { act, busy } = usePanel();
  return (
    <Modal
      title={"Renovar con " + (a.supplier_name ?? "el proveedor")}
      close={close}
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (
            await act(
              "account/extend",
              {
                id: a.id,
                days: Number(f.get("days")),
                cost: cents(String(f.get("cost") || "0")),
              },
              "Cuenta renovada",
            )
          )
            close();
        }}
      >
        <p className="muted">
          {a.name}, {a.login}
        </p>
        <Campo label="Días que agregas">
          <input
            name="days"
            type="number"
            min={1}
            max={730}
            defaultValue={30}
            required
          />
        </Campo>
        <Campo label="Costo en soles" hint="Se suma a los gastos del mes">
          <input
            name="cost"
            inputMode="decimal"
            defaultValue={plainAmount(a.cost)}
            required
          />
        </Campo>
        <button className="btn main" disabled={busy}>
          Renovar
        </button>
      </form>
    </Modal>
  );
}

type Filter = "todas" | "libres" | "atencion";
export function Cuentas() {
  const { d, act, ask, busy } = usePanel();
  const [filter, setFilter] = useState<Filter>("todas");
  const [product, setProduct] = useState("");
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState<PanelAccount | "nueva" | null>(null);
  const [extend, setExtend] = useState<PanelAccount | null>(null);
  const [told, setTold] = useState<{
    title: string;
    name: string;
    list: Holder[];
    text: string;
  } | null>(null);
  const care = (a: PanelAccount) =>
    a.state === "caida" ||
    !!a.rotate ||
    (!!a.expires && daysLeft(a.expires) <= d.config.supplierDays);
  const list = d.accounts.filter(
    (a) =>
      (!product || a.product === product) &&
      (filter === "todas" ||
        (filter === "libres"
          ? a.state === "activa" && freeOf(a) > 0
          : care(a))) &&
      [
        a.name,
        a.login,
        a.supplier_name,
        a.note,
        ...a.profiles.map((f) => f.member),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const names = [...new Map(d.accounts.map((a) => [a.product, a.name]))];
  return (
    <>
      <Encabezado name="Cuentas madre">
        <button className="btn main" onClick={() => setEdit("nueva")}>
          <Plus />
          Agregar cuenta
        </button>
      </Encabezado>
      <div className="toolbar">
        <Segmentos
          label="Mostrar"
          value={filter}
          onChange={setFilter}
          options={[
            ["todas", "Todas"],
            ["libres", "Con espacio"],
            ["atencion", "Por atender", d.accounts.filter(care).length],
          ]}
        />
        <select
          aria-label="Plataforma"
          value={product}
          onChange={(e) => setProduct(e.target.value)}
        >
          <option value="">Todas las plataformas</option>
          {names.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Buscar cuenta"
          placeholder="Correo, proveedor o cliente"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {!list.length && (
        <Vacio icon="recursos" title="No hay cuentas con este filtro" />
      )}
      <div className="stack">
        {list.map((a) => (
          <details className="sale" key={a.id}>
            <summary>
              <Artwork id={a.product} name={a.name} />
              <span>
                <b>{a.name}</b>
                <small>
                  {a.login}
                  {poolText(d, a.product, a.pool) &&
                    ", " + poolText(d, a.product, a.pool)}
                </small>
              </span>
              <span
                className="slots"
                role="img"
                aria-label={
                  takenOf(a) + " de " + a.profiles.length + " perfiles en uso"
                }
              >
                {a.profiles.map((f) => (
                  <i
                    key={f.id}
                    className={
                      f.state === "libre" ? "" : f.access ? "on" : "held"
                    }
                    title={f.label + ", " + (f.member ?? "libre")}
                  />
                ))}
              </span>
              <span className="tags">
                {a.state === "caida" && (
                  <span className="tag rechazada">Caída</span>
                )}
                {!!a.rotate && (
                  <span className="tag revision">Cambiar clave</span>
                )}
                <small>{a.supplier_name ?? "Sin proveedor"}</small>
              </span>
              {a.expires ? (
                <Anillo ends={a.expires} days={30} size={44} />
              ) : (
                <span className="ring-empty" />
              )}
            </summary>
            {!!a.rotate && (
              <p className="alert warn row between">
                <span>
                  {plural(a.rotate, "cliente dejó", "clientes dejaron")} su
                  perfil, cambia la clave o el PIN en la plataforma y guárdalo
                  aquí
                </span>
                <button
                  className="link"
                  onClick={() =>
                    act(
                      "account/rotated",
                      { id: a.id },
                      "Marcada como revisada",
                    )
                  }
                >
                  Ya no hace falta
                </button>
              </p>
            )}
            <Tabla
              head={["Perfil", "Cliente", "Vence", "Renovación", ""]}
              plain
            >
              {a.profiles.map((f) => (
                <tr key={f.id}>
                  <td>{f.label}</td>
                  <td>{f.member ?? "Libre"}</td>
                  <td>{f.ends ? shortDate(f.ends) : ""}</td>
                  <td>
                    {f.renew === "auto"
                      ? "Automática"
                      : f.renew === "no"
                        ? "No renueva"
                        : f.renew
                          ? "Manual"
                          : ""}
                  </td>
                  <td className="acts">
                    {f.phone && (
                      <Enlace
                        className="icon"
                        aria-label={"Escribir a " + f.member}
                        href={whatsapp(
                          f.phone,
                          "Hola " +
                            f.member +
                            ", te escribimos por tu " +
                            a.name,
                        )}
                      >
                        <WhatsApp />
                      </Enlace>
                    )}
                  </td>
                </tr>
              ))}
            </Tabla>
            <p className="muted">
              Costo {soles(a.cost)},{" "}
              {a.expires
                ? leftText(a.expires).toLowerCase() + " con el proveedor"
                : "sin vencimiento"}
              , actualizada el {longDate(a.updated)}
              {a.note && ", " + a.note}
            </p>
            <div className="row">
              <button className="btn small main" onClick={() => setEdit(a)}>
                <Key />
                Editar clave y perfiles
              </button>
              <button className="btn small" onClick={() => setExtend(a)}>
                <Refresh />
                Renovar con proveedor
              </button>
              {a.supplier_phone && (
                <Enlace
                  className="btn small"
                  href={whatsapp(
                    a.supplier_phone,
                    `Hola, quiero renovar mi cuenta de ${a.name}, ${a.login}`,
                  )}
                >
                  <WhatsApp />
                  Proveedor
                </Enlace>
              )}
              {a.state === "activa" && (
                <button
                  className="btn small"
                  disabled={busy}
                  onClick={() =>
                    ask({
                      title: "Reportar cuenta caída",
                      copy: takenOf(a)
                        ? "Movemos a " +
                          plural(takenOf(a), "cliente") +
                          " a perfiles libres de otras cuentas y les avisamos"
                        : "La cuenta sale del stock hasta que la renueves",
                      action: "Marcar como caída",
                      danger: true,
                      run: async () => {
                        const r = await act<{
                          moved: number;
                          pending: Holder[];
                        }>(
                          "account/fail",
                          { id: a.id },
                          "Cuenta fuera de servicio",
                        );
                        if (r?.pending.length)
                          setTold({
                            title:
                              "Faltan perfiles para " +
                              plural(r.pending.length, "cliente"),
                            name: a.name,
                            list: r.pending,
                            text:
                              "estamos cambiando tu cuenta de " +
                              a.name +
                              ", en breve verás los datos nuevos en Mis compras",
                          });
                      },
                    })
                  }
                >
                  <AlertFull />
                  Se cayó
                </button>
              )}
              {!takenOf(a) && (
                <button
                  className="btn small danger"
                  onClick={() =>
                    ask({
                      title: "Cerrar cuenta",
                      copy: a.login + " sale del stock y ya no se podrá vender",
                      action: "Cerrar cuenta",
                      danger: true,
                      run: () =>
                        act("account/close", { id: a.id }, "Cuenta cerrada"),
                    })
                  }
                >
                  <Trash />
                  Cerrar
                </button>
              )}
            </div>
          </details>
        ))}
      </div>
      {edit && (
        <Editor
          a={edit === "nueva" ? null : edit}
          close={() => setEdit(null)}
          told={(name, l) =>
            setTold({
              title:
                plural(l.length, "cliente ya ve", "clientes ya ven") +
                " los datos nuevos",
              name,
              list: l,
              text:
                "cambiaron los datos de tu " +
                name +
                ", ya puedes verlos en Mis compras",
            })
          }
        />
      )}
      {extend && <Extender a={extend} close={() => setExtend(null)} />}
      {told && (
        <Modal title={told.title} close={() => setTold(null)}>
          <p>Ya recibieron un aviso en la tienda, también puedes escribirles</p>
          <ul className="soon">
            {told.list.map((h) => (
              <li key={h.id}>
                <span>
                  <b>{h.name}</b>
                  <small>{h.label}</small>
                </span>
                {h.phone && (
                  <Enlace
                    className="btn small"
                    href={whatsapp(
                      h.phone,
                      "Hola " + h.name + ", " + told.text,
                    )}
                  >
                    <WhatsApp />
                    Avisar
                  </Enlace>
                )}
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </>
  );
}
