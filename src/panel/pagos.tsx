import { useState } from "react";
import { cents, longDate, payText, soles, useShop } from "../lib/tienda";
import type { PanelData } from "../lib/tipos";
import { Campo, Dato, Enlace, Modal, Tabla } from "../ui/piezas";
import { Encabezado, appNames, memberText, usePanel } from "./base";
import { phoneState, tones } from "./resumen";
import { Check, X } from "../ui/iconos";
import { Download, Key, PhoneDuo, TestTube } from "./iconos";

type Payment = PanelData["payments"][number];
type Read = {
  amount: number | null;
  code: string | null;
  payer: string;
  state: string;
  currency: Payment["currency"];
};
const states: Record<string, [string, string]> = {
  libre: ["Sin cliente", "revision"],
  ilegible: ["Sin monto", "rechazada"],
  usado: ["Acreditado", "acreditada"],
  repetido: ["Repetido", "vencida"],
  descartado: ["Descartado", "vencida"],
};

function Telefono() {
  const { d, act, ask, busy } = usePanel();
  const { notify } = useShop();
  const [key, setKey] = useState("");
  const [testing, setTesting] = useState(false);
  const { hook } = d;
  const [tone, text] = phoneState(d);
  const make = async () => {
    const r = await act<{ key: string }>("hook/key", {});
    if (r) setKey(r.key);
  };
  return (
    <section className="box stack" aria-label="Teléfono de pagos">
      <div className="phone">
        <PhoneDuo className={"insignia " + tones[tone]} />
        <div>
          <h2>{text}</h2>
          {hook.ready && hook.seen && (
            <small className="muted">
              {hook.device || "Teléfono"}, última señal {longDate(hook.seen)}
              {hook.pending ? ", " + hook.pending + " avisos por enviar" : ""}
            </small>
          )}
        </div>
        <div className="row">
          <a
            className="btn"
            href="/api/panel/app"
            download
            onClick={(e) => {
              if (import.meta.env.MODE !== "muestra") return;
              e.preventDefault();
              notify("La app se descarga desde la tienda real");
            }}
          >
            <Download />
            Descargar APK
          </a>
          <button className="btn" onClick={() => setTesting(true)}>
            <TestTube />
            Probar un aviso
          </button>
          <button
            className={"btn " + (hook.ready ? "" : "main")}
            disabled={busy}
            onClick={() =>
              hook.ready
                ? ask({
                    title: "Generar otra clave",
                    copy: "El teléfono actual deja de enviar pagos hasta que escribas la clave nueva",
                    action: "Generar clave",
                    run: make,
                  })
                : make()
            }
          >
            <Key />
            {hook.ready ? "Cambiar clave" : "Generar clave"}
          </button>
        </div>
      </div>
      {!!hook.hidden && (
        <p className="alert bad">
          Ejecuta movil/instalar.ps1 con el teléfono conectado por cable, o
          desactiva Notificaciones mejoradas en Ajustes, Notificaciones
        </p>
      )}
      {testing && <Prueba close={() => setTesting(false)} />}
      {key && (
        <Modal title="Conecta el teléfono" close={() => setKey("")}>
          <p className="alert warn">
            Copia la clave ahora, no se vuelve a mostrar
          </p>
          <div className="data fill">
            <Dato label="Dirección" value={location.origin} />
            <Dato label="Clave" value={key} />
          </div>
          <ul className="steps plain">
            <li>
              <b>Por cable, deja todos los permisos listos</b>
              <span>En la computadora, conecta el teléfono y ejecuta</span>
              <Dato
                label="Comando"
                value={`powershell -ExecutionPolicy Bypass -File movil\\instalar.ps1 -Url ${location.origin} -Clave ${key}`}
              />
            </li>
            <li>
              <b>Sin cable</b>
              <span>
                Instala el APK en el teléfono, abre este panel desde ahí y toca
                el botón
              </span>
              <a
                className="btn"
                href={
                  "nova360://conectar?url=" +
                  encodeURIComponent(location.origin) +
                  "&clave=" +
                  key
                }
              >
                Abrir en Nova Pagos
              </a>
            </li>
          </ul>
        </Modal>
      )}
    </section>
  );
}

function Prueba({ close }: { close: () => void }) {
  const { act, busy } = usePanel();
  const [out, setOut] = useState<Read | null>(null);
  return (
    <Modal title="Probar un aviso" close={close}>
      <p className="muted">
        Pega el texto de una notificación real, no acredita saldo
      </p>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setOut(
            await act<Read>("hook/read", {
              app: f.get("app"),
              text: f.get("text"),
            }),
          );
        }}
      >
        <Campo label="App">
          <select name="app">
            {Object.entries(appNames).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Campo>
        <Campo label="Texto del aviso">
          <textarea name="text" rows={2} required maxLength={1000} />
        </Campo>
        <button className="btn" disabled={busy}>
          Leer aviso
        </button>
      </form>
      {out && (
        <p
          className={"alert " + (out.state === "libre" ? "" : "warn")}
          role="status"
        >
          {out.state === "libre"
            ? payText(out.amount!, out.currency) +
              (out.payer ? " de " + out.payer : "") +
              (out.code ? ", código " + out.code : "")
            : out.state === "ignorado"
              ? "No es un pago recibido, se ignora"
              : out.state === "oculto"
                ? "Android ocultó el contenido"
                : "No encontramos el monto, irá a revisión"}
        </p>
      )}
    </Modal>
  );
}

function Asignar({ p, close }: { p: Payment; close: () => void }) {
  const { d, act, busy } = usePanel();
  const [who, setWho] = useState("");
  const member = d.members.find((m) => memberText(m) === who);
  return (
    <Modal title="Asignar pago" close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const typed = String(
            new FormData(e.currentTarget).get("amount") ?? "",
          );
          if (
            member &&
            (await act(
              "payment/assign",
              {
                id: p.id,
                member: member.id,
                amount: p.amount === null ? cents(typed) : null,
              },
              "Saldo acreditado",
            ))
          )
            close();
        }}
      >
        <p className="alert">{p.raw}</p>
        <Campo label="Cliente">
          <input
            list="clientes"
            required
            value={who}
            onChange={(e) => setWho(e.target.value)}
            placeholder="Nombre o correo"
          />
        </Campo>
        <datalist id="clientes">
          {d.members.map((m) => (
            <option key={m.id} value={memberText(m)} />
          ))}
        </datalist>
        {p.amount === null && (
          <Campo
            label={"Monto en " + (p.currency === "PEN" ? "soles" : p.currency)}
          >
            <input name="amount" inputMode="decimal" required />
          </Campo>
        )}
        <button className="btn main" disabled={busy || !member}>
          {p.amount === null
            ? "Acreditar"
            : "Acreditar " + payText(p.amount, p.currency)}
        </button>
      </form>
    </Modal>
  );
}

export function Pagos() {
  const { d, act, ask, busy } = usePanel();
  const [assign, setAssign] = useState<Payment | null>(null);
  const waiting = d.topups.filter((t) =>
    ["revision", "esperando"].includes(t.state),
  );
  const none = !Object.values(d.config.auto).some((a) => a.on);
  return (
    <>
      <Encabezado name="Pagos" />
      {none && (
        <p className="alert warn">
          Aún no activas ningún método automático, configúralos en{" "}
          <Enlace href="/panel/ajustes">Ajustes</Enlace>
        </p>
      )}
      <Telefono />
      <h2 className="section-title">Recargas abiertas</h2>
      <Tabla
        head={[
          "Cliente",
          "Método",
          ["Paga", "num"],
          ["Recibe", "num"],
          "Código",
          "Estado",
          "",
        ]}
        empty="No hay recargas abiertas"
      >
        {waiting.map((t) => (
          <tr key={t.id}>
            <td>
              <b>{t.member_name}</b>
              <small>{longDate(t.created)}</small>
            </td>
            <td>
              {appNames[t.method as keyof typeof appNames] ??
                d.config.methods.find((m) => m.id === t.method)?.name ??
                t.method}
            </td>
            <td className="num">{payText(t.pay, t.currency)}</td>
            <td className="num">{soles(t.amount + t.bonus)}</td>
            <td>{t.code}</td>
            <td>
              <span className={"tag " + t.state}>
                {t.state === "revision" ? "Por revisar" : "Esperando"}
              </span>
            </td>
            <td className="acts">
              <button
                className="btn small"
                disabled={busy}
                onClick={() =>
                  ask({
                    title: "Acreditar recarga",
                    copy:
                      "Confirma que ya recibiste " +
                      payText(t.pay, t.currency) +
                      " de " +
                      t.member_name,
                    action: "Acreditar " + soles(t.amount + t.bonus),
                    run: () =>
                      act("topup/approve", { id: t.id }, "Saldo acreditado"),
                  })
                }
              >
                <Check />
                Acreditar
              </button>
              <button
                className="icon"
                aria-label={"Rechazar recarga de " + t.member_name}
                onClick={() =>
                  ask({
                    title: "Rechazar recarga",
                    copy: t.member_name + " recibirá un aviso para escribirte",
                    action: "Rechazar",
                    danger: true,
                    run: () =>
                      act("topup/reject", { id: t.id }, "Recarga rechazada"),
                  })
                }
              >
                <X />
              </button>
            </td>
          </tr>
        ))}
      </Tabla>
      <h2 className="section-title">Avisos recibidos</h2>
      <Tabla
        head={[
          "Recibido",
          "App",
          "De",
          ["Monto", "num"],
          "Código",
          "Estado",
          "",
        ]}
        empty="Aquí aparecen los pagos que lee el teléfono"
      >
        {d.payments.map((p) => (
          <tr key={p.id}>
            <td>{longDate(p.received)}</td>
            <td>{appNames[p.app]}</td>
            <td>{p.payer || "Sin nombre"}</td>
            <td className="num">
              {p.amount === null ? "" : payText(p.amount, p.currency)}
            </td>
            <td>{p.code}</td>
            <td>
              <span className={"tag " + (states[p.state]?.[1] ?? "")}>
                {states[p.state]?.[0] ?? p.state}
              </span>
            </td>
            <td className="acts">
              {["libre", "ilegible", "repetido"].includes(p.state) && (
                <>
                  <button className="btn small" onClick={() => setAssign(p)}>
                    Asignar
                  </button>
                  <button
                    className="icon"
                    aria-label={
                      "Descartar aviso de " + (p.payer || appNames[p.app])
                    }
                    onClick={() =>
                      act("payment/discard", { id: p.id }, "Aviso descartado")
                    }
                  >
                    <X />
                  </button>
                </>
              )}
            </td>
          </tr>
        ))}
      </Tabla>
      {assign && <Asignar p={assign} close={() => setAssign(null)} />}
    </>
  );
}
