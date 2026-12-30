import { useState } from "react";
import {
  fields,
  leftText,
  longDate,
  productUrl,
  shortDate,
  useShop,
} from "../lib/tienda";
import type { Access, Renew } from "../lib/tipos";
import { Sugerencias } from "../tienda/tarjetas";
import { Artwork } from "../ui/marca";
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
} from "../ui/piezas";
import { Help, Opinion, Refresh } from "../ui/iconos";

export const renewOptions = [
  ["manual", "Avisarme"],
  ["auto", "Automática"],
  ["no", "No renovar"],
] as const satisfies readonly (readonly [Renew, string])[];

export function Renovacion({ a }: { a: Access }) {
  const { save, busy, money } = useShop();
  if (!a.renewable || a.state !== "activo" || !a.ends) return null;
  return (
    <div className="renew">
      <div className="row between">
        <Segmentos
          label={"Renovación de " + a.name}
          value={a.renew}
          disabled={busy}
          options={renewOptions}
          onChange={(mode) =>
            save(
              "access/mode",
              { id: a.id, mode },
              mode === "auto"
                ? "Se renovará con tu saldo"
                : mode === "no"
                  ? "No se renovará"
                  : "Te avisaremos antes de que venza",
            )
          }
        />
        <button
          className="btn main"
          disabled={busy}
          onClick={() =>
            save("access/renew", { id: a.id }, a.name + " renovado")
          }
        >
          <Refresh />
          Renovar por {money(a.renewPrice)}
        </button>
      </div>
      {a.renew !== "manual" && (
        <small className="muted">
          {a.renew === "auto"
            ? "Se descuenta de tu saldo el " + shortDate(a.ends)
            : "Termina el " + shortDate(a.ends) + " y vuelve a la tienda"}
        </small>
      )}
    </div>
  );
}

function Tarjeta({
  a,
  fresh,
  ask,
}: {
  a: Access;
  fresh: boolean;
  ask: (kind: "ayuda" | "opinion") => void;
}) {
  const c = a.credentials;
  return (
    <article className="access" id={"a" + a.id} data-fresh={fresh || undefined}>
      <header>
        <Artwork id={a.product} name={a.name} />
        <div>
          <h2>
            <Enlace href={productUrl(a.product)}>{a.name}</Enlace>
          </h2>
          <p>
            {a.label}
            {a.combo ? ", parte de un combo" : ""}
          </p>
        </div>
        {a.state === "activo" && a.ends && (
          <div className="access-left">
            <span>
              <b>{leftText(a.ends)}</b>
              <small>{longDate(a.ends)}</small>
            </span>
            <Anillo ends={a.ends} days={a.days} size={46} />
          </div>
        )}
      </header>
      {a.state === "preparando" && (
        <p className="alert">Estamos activando tu pedido</p>
      )}
      {a.todo && a.state === "activo" && (
        <p className="alert">Estamos extendiendo tu renovación</p>
      )}
      {c &&
        ("login" in c ? (
          <div className="data fill">
            <Dato label="Usuario" value={c.login} />
            <Dato label="Contraseña" value={c.password} secret />
            <Dato label="Perfil" value={c.profile} />
            <Dato label="PIN" value={c.pin} secret />
          </div>
        ) : (
          c.text && <pre className="delivery">{c.text}</pre>
        ))}
      {a.note && <small className="muted">Tu dato: {a.note}</small>}
      <Renovacion a={a} />
      <footer>
        <small className="muted">Pedido {a.order}</small>
        <button className="link" onClick={() => ask("ayuda")}>
          <Help /> Pedir ayuda
        </button>
        {a.starts && (
          <button className="link" onClick={() => ask("opinion")}>
            <Opinion /> Opinar
          </button>
        )}
      </footer>
    </article>
  );
}

type Tab = "activo" | "preparando" | "terminado";
export function Accesos() {
  const { data, path, save, busy } = useShop();
  const [tab, setTab] = useState<Tab | "">("");
  const [ask, setAsk] = useState<{
    a: Access;
    kind: "ayuda" | "opinion";
  } | null>(null);
  if (!data.mine)
    return (
      <PideCuenta
        name="Mis compras"
        fondo="compras"
        why="Aquí verás tus usuarios, claves y vencimientos"
      />
    );
  const all = data.mine.accesses;
  const of = (s: Tab) => all.filter((a) => a.state === s);
  const order = Number(new URLSearchParams(path.split("?")[1]).get("pedido"));
  // Al comprar algo que activa el equipo se abre esa pestaña
  const fresh = all.find((a) => a.order === order);
  const now =
    tab ||
    fresh?.state ||
    (of("activo").length || !of("preparando").length ? "activo" : "preparando");
  const list = of(now);
  return (
    <>
      <Titulo name="Mis compras" fondo="compras">
        <Segmentos
          label="Estado"
          value={now}
          onChange={setTab}
          options={[
            ["activo", "Activos", of("activo").length],
            ["preparando", "En preparación", of("preparando").length],
            ["terminado", "Terminados"],
          ]}
        />
      </Titulo>
      {!list.length && (
        <>
          <Vacio
            icon="pedidos"
            title={
              now === "activo"
                ? "No tienes accesos activos"
                : now === "preparando"
                  ? "No hay pedidos en preparación"
                  : "Aún no termina ningún acceso"
            }
            action="Ver catálogo"
            href="/#catalogo"
          />
          <Sugerencias />
        </>
      )}
      <div className={now === "terminado" ? "lines" : "accesses fill"}>
        {list.map((a) =>
          a.state === "terminado" ? (
            <article className="line" key={a.id}>
              <Artwork id={a.product} name={a.name} />
              <div>
                <h3>{a.name}</h3>
                <p>{a.label}</p>
                <small className="muted">
                  {a.ends
                    ? "Terminó el " + shortDate(a.ends)
                    : "Pedido anulado y devuelto"}
                </small>
              </div>
              <Enlace className="btn" href={productUrl(a.product)}>
                Comprar otra vez
              </Enlace>
            </article>
          ) : (
            <Tarjeta
              key={a.id}
              a={a}
              fresh={a.order === order}
              ask={(kind) => setAsk({ a, kind })}
            />
          ),
        )}
      </div>
      {ask && (
        <Modal
          title={
            ask.kind === "ayuda"
              ? "Problema con " + ask.a.name
              : "Tu opinión de " + ask.a.name
          }
          close={() => setAsk(null)}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = fields(e.currentTarget);
              const ok =
                ask.kind === "ayuda"
                  ? await save(
                      "tickets",
                      {
                        subject: ask.a.name + ", " + f.subject,
                        body: f.body,
                        access: ask.a.id,
                      },
                      "El equipo ya recibió tu consulta",
                    )
                  : await save(
                      "review",
                      {
                        product: ask.a.product,
                        rating: Number(f.rating),
                        body: f.body,
                      },
                      "Gracias por tu reseña",
                    );
              if (ok) setAsk(null);
            }}
          >
            {ask.kind === "ayuda" ? (
              <Campo label="Qué pasa">
                <select name="subject">
                  <option>la clave no funciona</option>
                  <option>el perfil está ocupado</option>
                  <option>pide un código</option>
                  <option>otro problema</option>
                </select>
              </Campo>
            ) : (
              <Campo label="Calificación">
                <select name="rating">
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} de 5
                    </option>
                  ))}
                </select>
              </Campo>
            )}
            <Campo
              label={ask.kind === "ayuda" ? "Cuéntanos más" : "Tu experiencia"}
            >
              <textarea name="body" required maxLength={600} rows={4} />
            </Campo>
            <button className="btn main" disabled={busy}>
              {ask.kind === "ayuda" ? "Enviar al equipo" : "Publicar reseña"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
