import { daysLeft, longDate, plural, soles } from "../lib/tienda";
import type { PanelData } from "../lib/tipos";
import { Barras, Cifra } from "../ui/barras";
import { Enlace, Titulo } from "../ui/piezas";
import { takenOf, usePanel } from "./base";
import { ChevronRight, ClockFull } from "../ui/iconos";
import { AlertFull } from "./iconos";

/** Minutos sin señal del teléfono a partir de los que se avisa, reporta cada 15 */
export const phoneLate = 40;
/** Color del ícono según su urgencia */
export const tones = { ok: "t-verde", warn: "t-ambar", bad: "t-rojo" };
export function phoneState(d: PanelData): [keyof typeof tones, string] {
  const { hook } = d;
  if (!hook.ready) return ["warn", "Conecta el teléfono que recibe los pagos"];
  if (!hook.seen) return ["warn", "El teléfono aún no se conecta"];
  if (!hook.access)
    return ["bad", "El teléfono perdió el acceso a las notificaciones"];
  if (hook.hidden) return ["bad", "Android está ocultando los avisos de pago"];
  if (d.now - hook.seen > phoneLate * 60000)
    return ["bad", "El teléfono no responde desde el " + longDate(hook.seen)];
  return ["ok", "Teléfono conectado"];
}

function pending(d: PanelData) {
  const list: { tone: "bad" | "warn"; text: string; to: string }[] = [];
  const add = (
    n: number,
    tone: "bad" | "warn",
    one: string,
    many: string,
    to: string,
  ) =>
    n > 0 &&
    list.push({
      tone,
      text: n === 1 ? one : n + " " + many,
      to: "/panel/" + to,
    });
  const uses = Object.values(d.config.auto).some((a) => a.on);
  const [tone, text] = phoneState(d);
  if (uses && tone !== "ok") list.push({ tone, text, to: "/panel/pagos" });
  add(
    d.accounts.filter((a) => a.state === "caida" && takenOf(a)).length,
    "bad",
    "Una cuenta caída tiene clientes sin reubicar",
    "cuentas caídas tienen clientes sin reubicar",
    "cuentas",
  );
  add(
    d.payments.filter((p) => ["libre", "ilegible"].includes(p.state)).length,
    "bad",
    "Un pago recibido no tiene cliente",
    "pagos recibidos no tienen cliente",
    "pagos",
  );
  add(
    d.topups.filter((t) => t.state === "revision").length,
    "bad",
    "Una recarga espera revisión",
    "recargas esperan revisión",
    "pagos",
  );
  add(
    d.accesses.filter((a) => a.todo || a.state === "preparando").length,
    "bad",
    "Un pedido espera entrega",
    "pedidos esperan entrega",
    "entregas",
  );
  add(
    d.tickets.filter((t) => !t.reply).length,
    "warn",
    "Una consulta sin responder",
    "consultas sin responder",
    "soporte",
  );
  add(
    d.accounts.filter(
      (a) =>
        a.expires &&
        a.state === "activa" &&
        daysLeft(a.expires) <= d.config.supplierDays,
    ).length,
    "warn",
    "Una cuenta vence pronto con el proveedor",
    "cuentas vencen pronto con el proveedor",
    "vencimientos?ver=proveedor",
  );
  add(
    d.accounts.filter((a) => a.rotate).length,
    "warn",
    "Cambia la clave de una cuenta, alguien dejó su perfil",
    "cuentas necesitan clave nueva, alguien dejó su perfil",
    "cuentas",
  );
  add(
    d.members.filter((m) => m.reseller === "pendiente").length,
    "warn",
    "Una solicitud de revendedor",
    "solicitudes de revendedor",
    "revendedores",
  );
  const out = d.products.filter(
    (p) =>
      p.enabled &&
      p.delivery === "stock" &&
      p.plans.some((v) => v.enabled && v.stock === 0),
  );
  if (out.length)
    list.push({
      tone: "warn",
      text: "Planes sin stock en " + out.map((p) => p.name).join(", "),
      to: "/panel/cuentas",
    });
  return list;
}

export function Resumen() {
  const { d } = usePanel();
  const todo = pending(d);
  const f = d.finance;
  const stock = d.products
    .filter((p) => p.delivery === "stock")
    .map((p) => {
      const accounts = d.accounts.filter(
        (a) => a.product === p.id && a.state === "activa",
      );
      return {
        p,
        all: accounts.reduce((t, a) => t + a.profiles.length, 0),
        used: accounts.reduce((t, a) => t + takenOf(a), 0),
      };
    });
  return (
    <>
      <Titulo
        name="Resumen"
        fondo="panel"
        extra={
          <div className="stats fill">
            <Cifra
              label="Ventas del mes"
              value={soles(f.sales)}
              note={plural(f.orders, "operación", "operaciones")}
            />
            <Cifra
              label="Resultado del mes"
              value={soles(f.sales - f.costs)}
              note={soles(f.costs) + " en gastos"}
              tone={f.sales < f.costs ? "warn" : undefined}
            />
            <Cifra
              label="Accesos activos"
              value={String(
                d.accesses.filter((a) => a.state === "activo").length,
              )}
              note={plural(d.members.length, "cliente")}
            />
          </div>
        }
      />
      <div className="two">
        <section className="box attention" aria-label="Pendientes">
          <h2>Pendientes</h2>
          {!todo.length && <p className="muted">Todo al día</p>}
          <ul>
            {todo.map((t) => (
              <li key={t.text}>
                <Enlace href={t.to}>
                  {t.tone === "bad" ? (
                    <>
                      <AlertFull className={"insignia " + tones.bad} />
                      <span className="sr">Urgente</span>
                    </>
                  ) : (
                    <ClockFull className={"insignia " + tones.warn} />
                  )}
                  <span>{t.text}</span>
                  <ChevronRight />
                </Enlace>
              </li>
            ))}
          </ul>
        </section>
        <section className="box">
          <Barras title="Ventas de 14 días" days={f.days} />
        </section>
        <section className="box">
          <h2>Perfiles en uso</h2>
          <ul className="meters">
            {stock.map(({ p, all, used }) => (
              <li key={p.id}>
                <span>{p.name}</span>
                <span className="meter" aria-hidden="true">
                  <i style={{ width: (all ? used / all : 0) * 100 + "%" }} />
                </span>
                <small>{all ? used + " de " + all : "Sin cuentas"}</small>
              </li>
            ))}
          </ul>
        </section>
        <section className="box">
          <h2>Actividad reciente</h2>
          <ul className="ledger">
            {d.events.slice(0, 7).map((e) => (
              <li key={e.id}>
                <span>{e.detail.replaceAll("S/ ", "S/\u00a0")}</span>
                <small>{longDate(e.created)}</small>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
