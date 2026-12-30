import { useState, useEffect } from "react";
import { Eye, Pencil, Plus, Trash2, LogOut, Check } from "lucide-react";
import {
  api,
  formatAd,
  useShop,
  fields,
  titleOf,
  type PanelData,
  type Ad,
} from "./store";
import { Page } from "./pages";
import { Banners } from "./market";
import { Dialog, Welcome } from "./widgets";
const localTime = (iso: string) =>
  iso
    ? new Date(Date.parse(iso) - new Date(iso).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : "";
const utc = (local: string) => (local ? new Date(local).toISOString() : "");
export function Panel() {
  const { data, save, busy, notify } = useShop();
  const [panel, setPanel] = useState<PanelData>(),
    [edit, set] = useState<Ad | null>(null),
    [ask, confirm] = useState<Ad | null>(null);
  const [preview, show] = useState<Ad | null>(null),
    [tab, switchTab] = useState("Anuncios");
  const [version, refresh] = useState(0);
  useEffect(() => {
    if (data.admin)
      api<PanelData>("panel")
        .then((p) => setPanel({ ...p, ads: p.ads.map(formatAd) }))
        .catch((e) => notify(e.message));
  }, [data.admin, version, notify]);
  async function send(route: string, body: object) {
    if (await save("panel/" + route, body, "Cambios guardados")) {
      refresh((v) => v + 1);
      set(null);
      confirm(null);
    }
  }
  if (!data.admin)
    return (
      <Page
        name="Panel de administración"
        sub="Acceso privado para gestionar los avisos de la tienda"
      >
        <form
          className="box stack"
          onSubmit={async (e) => {
            e.preventDefault();
            await save("account/panel", fields(e.currentTarget));
          }}
        >
          <label>
            Clave del panel
            <input
              type="password"
              autoComplete="current-password"
              name="key"
              required
            />
          </label>
          <button className="btn black" disabled={busy}>
            Abrir panel
          </button>
        </form>
      </Page>
    );
  if (!panel) return <Page name="Panel">Cargando</Page>;
  const patch = (d: Partial<Ad>) => set(edit && { ...edit, ...d });
  return (
    <Page name="Panel de administración">
      <div className="actions">
        {["Anuncios", "Pedidos manuales", "Soporte"].map((t) => (
          <button
            className="pill"
            aria-pressed={tab === t}
            onClick={() => {
              switchTab(t);
              set(null);
            }}
            key={t}
          >
            {t}
          </button>
        ))}
        <button className="plain" onClick={() => save("exit", {})}>
          <LogOut />
          Salir
        </button>
      </div>
      {tab === "Anuncios" &&
        (edit ? (
          <form
            className="box stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (edit.end && edit.start && edit.end <= edit.start) {
                notify("La fecha de fin debe ser posterior al inicio");
                return;
              }
              send("ad", formatAd(edit));
            }}
          >
            <h2>{edit.revision ? "Editar anuncio" : "Nuevo anuncio"}</h2>
            <div className="pair">
              <label>
                Ubicación
                <select
                  value={edit.slot}
                  onChange={(e) =>
                    patch({ slot: e.target.value as Ad["slot"] })
                  }
                >
                  <option value="modal">Modal de entrada</option>
                  <option value="portada">Carrusel de portada</option>
                  <option value="panel">Panel entre productos</option>
                </select>
              </label>
              <label>
                Imagen
                <select
                  value={edit.art}
                  onChange={(e) => patch({ art: e.target.value as Ad["art"] })}
                >
                  <option value="regalo">Regalo</option>
                  <option value="nova">Música</option>
                  <option value="arte">Ilustración</option>
                </select>
              </label>
            </div>
            <label>
              Título
              <input
                required
                maxLength={75}
                value={edit.title}
                onChange={(e) => patch({ title: e.target.value })}
              />
            </label>
            <label>
              Mensaje
              <textarea
                required
                maxLength={185}
                value={edit.copy}
                onChange={(e) => patch({ copy: e.target.value })}
              />
            </label>
            <div className="pair">
              <label>
                Texto del botón
                <input
                  required
                  maxLength={38}
                  value={edit.cta}
                  onChange={(e) => patch({ cta: e.target.value })}
                />
              </label>
              <label>
                Destino
                <input
                  required
                  placeholder="/comunidad"
                  value={edit.href}
                  onChange={(e) => patch({ href: e.target.value })}
                />
              </label>
            </div>
            <small>
              Usa una ruta de la tienda o un enlace a Digital Nova360, WhatsApp
              o Telegram
            </small>
            <small>
              En la portada puedes separar las líneas del título con |
            </small>
            <div className="pair">
              <label>
                Inicio local
                <input
                  type="datetime-local"
                  value={localTime(edit.start)}
                  onChange={(e) => patch({ start: utc(e.target.value) })}
                />
              </label>
              <label>
                Fin local
                <input
                  type="datetime-local"
                  value={localTime(edit.end)}
                  onChange={(e) => patch({ end: utc(e.target.value) })}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                Prioridad (0 primero)
                <input
                  type="number"
                  required
                  min="0"
                  max="999"
                  value={edit.priority}
                  onChange={(e) => patch({ priority: Number(e.target.value) })}
                />
              </label>
              {edit.slot === "modal" && (
                <label>
                  Frecuencia
                  <select
                    value={edit.repeat}
                    onChange={(e) =>
                      patch({ repeat: e.target.value as Ad["repeat"] })
                    }
                  >
                    <option value="sesion">Una vez por sesión</option>
                    <option value="visita">Cada carga de la tienda</option>
                  </select>
                </label>
              )}
            </div>
            <label className="inline">
              <input
                type="checkbox"
                checked={edit.enabled}
                onChange={(e) => patch({ enabled: e.target.checked })}
              />
              Habilitado
            </label>
            <div className="actions">
              <button disabled={busy} className="btn black">
                Guardar cambios
              </button>
              <button type="button" className="pill" onClick={() => show(edit)}>
                <Eye />
                Vista previa
              </button>
              <button type="button" className="plain" onClick={() => set(null)}>
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="between">
              <h2>Anuncios</h2>
              <button
                className="btn black"
                onClick={() =>
                  set({
                    id: crypto.randomUUID(),
                    slot: "modal",
                    title: "",
                    copy: "",
                    cta: "Ver más",
                    href: "/comunidad",
                    start: "",
                    end: "",
                    art: "regalo",
                    priority: 0,
                    enabled: true,
                    repeat: "sesion",
                    revision: 0,
                  })
                }
              >
                <Plus />
                Crear anuncio
              </button>
            </div>
            <p className="minor">
              Aparece el modal activo con menor número de prioridad y cada nueva
              edición vuelve a mostrarse al entrar
            </p>
            {panel.ads.map((a) => (
              <article className="box stack" key={a.id}>
                <div className="between">
                  <span className="badge">
                    {a.slot} <span>Prioridad {a.priority}</span>
                  </span>
                  <small>
                    {!a.enabled
                      ? "Pausado"
                      : a.start && Date.parse(a.start) > Date.now()
                        ? "Programado"
                        : a.end && Date.parse(a.end) <= Date.now()
                          ? "Finalizado"
                          : "Activo"}
                  </small>
                </div>
                <h3>{titleOf(a)}</h3>
                <p>{a.copy}</p>
                <div className="actions">
                  <button className="pill" onClick={() => set(a)}>
                    <Pencil />
                    Editar
                  </button>
                  <button className="pill" onClick={() => show(a)}>
                    <Eye />
                    Vista previa
                  </button>
                  <button
                    className="plain"
                    disabled={busy}
                    onClick={() => send("ad", { ...a, enabled: !a.enabled })}
                  >
                    {a.enabled ? "Pausar" : "Activar"}
                  </button>
                  <button
                    className="plain"
                    aria-label={"Eliminar " + titleOf(a)}
                    onClick={() => confirm(a)}
                  >
                    <Trash2 />
                  </button>
                </div>
              </article>
            ))}
          </>
        ))}
      {tab === "Pedidos manuales" &&
        (panel.orders.length ? (
          panel.orders.map((o) => (
            <div className="box stack" key={o.id}>
              <b>
                Pedido #{o.id}
                {" / "}
                {data.items.find((p) => p.id === o.product)?.name}
              </b>
              <button
                disabled={busy}
                className="pill"
                onClick={() => send("complete", { id: o.id })}
              >
                <Check />
                Completar entrega de prueba
              </button>
            </div>
          ))
        ) : (
          <p>Sin pedidos pendientes</p>
        ))}
      {tab === "Soporte" &&
        (panel.tickets.length ? (
          panel.tickets.map((t) => (
            <form
              className="box stack"
              key={t.id}
              onSubmit={(e) => {
                e.preventDefault();
                send("answer", { id: t.id, ...fields(e.currentTarget) });
              }}
            >
              <h3>
                #{t.id} / {t.subject}
              </h3>
              <p>{t.body}</p>
              <label>
                Respuesta
                <textarea required maxLength={1200} name="reply" />
              </label>
              <button className="btn black" disabled={busy}>
                Responder
              </button>
            </form>
          ))
        ) : (
          <p>Sin solicitudes pendientes</p>
        ))}
      {ask && (
        <Dialog title="Eliminar anuncio" close={() => confirm(null)}>
          <div className="stack">
            <p>Se eliminará «{titleOf(ask)}»</p>
            <button
              disabled={busy}
              className="btn black"
              onClick={() => send("remove", { id: ask.id })}
            >
              Eliminar
            </button>
          </div>
        </Dialog>
      )}
      {preview &&
        (preview.slot === "modal" ? (
          <Welcome ad={preview} preview close={() => show(null)} />
        ) : (
          <Dialog title="Vista previa del contenido" close={() => show(null)}>
            <Banners ads={[preview]} />
          </Dialog>
        ))}
    </Page>
  );
}
