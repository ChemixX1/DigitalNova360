import { useState } from "react";
import {
  daysLeft,
  leftText,
  longDate,
  plural,
  shortDate,
  soles,
  useShop,
  whatsapp,
} from "../lib/tienda";
import type { PanelAccount } from "../lib/tipos";
import { Anillo, Enlace, Segmentos, Tabla } from "../ui/piezas";
import { renewOptions } from "../cuenta/accesos";
import { Encabezado, takenOf, usePanel } from "./base";
import { Extender } from "./cuentas";
import { Refresh, WhatsApp } from "../ui/iconos";
import { Undo } from "./iconos";

type Range = "1" | "3" | "7" | "todos";
export function Vencimientos() {
  const { d, act, ask, busy } = usePanel();
  const { path } = useShop();
  const [who, setWho] = useState<"clientes" | "proveedor">(() =>
    path.includes("ver=proveedor") ? "proveedor" : "clientes",
  );
  const [range, setRange] = useState<Range>("7");
  const [query, setQuery] = useState("");
  const [extend, setExtend] = useState<PanelAccount | null>(null);
  const inside = (t: number | null) =>
    !!t && (range === "todos" || daysLeft(t) <= Number(range));
  const match = (...v: (string | null)[]) =>
    v.join(" ").toLowerCase().includes(query.toLowerCase());
  const list = d.accesses.filter(
    (a) =>
      a.state === "activo" &&
      inside(a.ends) &&
      match(a.member_name, a.name, a.phone),
  );
  const accounts = d.accounts.filter(
    (a) => inside(a.expires) && match(a.name, a.login, a.supplier_name),
  );
  return (
    <>
      <Encabezado name="Vencimientos">
        <Segmentos
          label="De quién"
          value={who}
          onChange={setWho}
          options={[
            ["clientes", "De clientes"],
            ["proveedor", "Con proveedores"],
          ]}
        />
      </Encabezado>
      <div className="toolbar">
        <Segmentos
          label="Periodo"
          value={range}
          onChange={setRange}
          options={[
            ["1", "Hoy"],
            ["3", "3 días"],
            ["7", "7 días"],
            ["todos", "Todos"],
          ]}
        />
        <input
          type="search"
          aria-label="Buscar"
          placeholder="Cliente, plataforma o teléfono"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {who === "clientes" ? (
        <Tabla
          head={[
            "Vence",
            "Cliente",
            "Acceso",
            ["Precio", "num"],
            "Renovación",
            "",
          ]}
          empty="Nada por vencer en este periodo"
        >
          {list.map((a) => (
            <tr key={a.id}>
              <td>
                <span className="with-ring">
                  <Anillo ends={a.ends!} days={30} size={40} />
                  <small>{longDate(a.ends!)}</small>
                </span>
              </td>
              <td>
                <b>{a.member_name}</b>
                <small>{a.phone}</small>
              </td>
              <td>
                {a.name}
                <small>
                  {a.profile ?? a.label}
                  {a.combo ? ", combo" : ""}
                </small>
              </td>
              <td className="num">{soles(a.price)}</td>
              <td>
                <Segmentos
                  label={"Renovación de " + a.member_name}
                  value={a.renew}
                  disabled={busy}
                  options={renewOptions.map(
                    ([k, n]) => [k, k === "manual" ? "Manual" : n] as const,
                  )}
                  onChange={(mode) =>
                    act(
                      "access/mode",
                      { id: a.id, mode },
                      mode === "no"
                        ? "Volverá al stock al vencer"
                        : "Renovación actualizada",
                    )
                  }
                />
              </td>
              <td className="acts">
                {a.phone && (
                  <Enlace
                    className="icon"
                    aria-label={"Recordar a " + a.member_name}
                    href={whatsapp(
                      a.phone,
                      `Hola ${a.member_name}, tu ${a.name} vence el ${shortDate(a.ends!)}, ¿lo renovamos?`,
                    )}
                  >
                    <WhatsApp />
                  </Enlace>
                )}
                <button
                  className="icon"
                  aria-label={"Liberar perfil de " + a.member_name}
                  onClick={() =>
                    ask({
                      title: "Liberar " + a.name,
                      copy:
                        a.member_name +
                        " pierde el acceso ahora y el perfil vuelve al stock, " +
                        leftText(a.ends!).toLowerCase(),
                      action: "Liberar ahora",
                      danger: true,
                      run: () =>
                        act(
                          "access/release",
                          { id: a.id },
                          "Perfil de vuelta en el stock",
                        ),
                    })
                  }
                >
                  <Undo />
                </button>
              </td>
            </tr>
          ))}
        </Tabla>
      ) : (
        <Tabla
          head={[
            "Vence",
            "Cuenta",
            "Proveedor",
            ["Costo", "num"],
            "En uso",
            "",
          ]}
          empty="Ninguna cuenta vence en este periodo"
        >
          {accounts.map((a) => (
            <tr key={a.id}>
              <td>
                <span className="with-ring">
                  <Anillo ends={a.expires!} days={30} size={40} />
                  <small>{shortDate(a.expires!)}</small>
                </span>
              </td>
              <td>
                <b>{a.name}</b>
                <small>{a.login}</small>
              </td>
              <td>{a.supplier_name ?? "Sin proveedor"}</td>
              <td className="num">{soles(a.cost)}</td>
              <td>{plural(takenOf(a), "cliente")}</td>
              <td className="acts">
                {a.supplier_phone && (
                  <Enlace
                    className="icon"
                    aria-label={"Escribir a " + a.supplier_name}
                    href={whatsapp(
                      a.supplier_phone,
                      `Hola, quiero renovar mi cuenta de ${a.name}, ${a.login}`,
                    )}
                  >
                    <WhatsApp />
                  </Enlace>
                )}
                <button className="btn small" onClick={() => setExtend(a)}>
                  <Refresh />
                  Renovar
                </button>
              </td>
            </tr>
          ))}
        </Tabla>
      )}
      {extend && <Extender a={extend} close={() => setExtend(null)} />}
    </>
  );
}
