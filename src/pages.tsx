import * as Accordion from "@radix-ui/react-accordion";
import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  ArrowUpRight,
  CheckCircle,
  Headphones,
  MessageCircle,
  MessagesSquare,
  Plus,
  Send,
  ShoppingBag,
  Wallet,
  ChevronRight,
  LogOut,
} from "lucide-react";
import {
  dateText,
  api,
  fields,
  productLink,
  useShop,
  whatsapp,
  type Post,
} from "./store";
import { SectionIcon } from "./icons";
import { Dialog, Empty, NeedLogin } from "./widgets";

export function Page({
  name,
  children,
  sub,
}: {
  name: string;
  children: ReactNode;
  sub?: string;
}) {
  const { go } = useShop();
  return (
    <section className="page">
      <div className="crumbs">
        <button onClick={() => go("/")}>Tienda</button>
        <ChevronRight size={15} />
        {name}
      </div>
      <div className="page-banner">
        <h1>{name}</h1>
        {sub && <p className="page-sub">{sub}</p>}
        <SectionIcon path={location.pathname} />
      </div>
      {children}
    </section>
  );
}
export function Account({ path }: { path: string }) {
  const { data, money, go, save, busy, unit } = useShop(),
    u = data.user;
  const [rating, setRating] = useState("");
  const params = new URLSearchParams(location.search);
  const dest = data.items.find((i) => i.id === params.get("volver"));
  const next = dest
    ? productLink(dest) +
      (params.get("renovar") ? "?renovar=" + Number(params.get("renovar")) : "")
    : "/mis-compras";
  const [amount, setAmount] = useState("10");
  const credits = Math.round((+amount * 100) / (unit === "PEN" ? 3.5 : 1));
  if (!u) return <NeedLogin />;
  if (path === "/perfil")
    return (
      <Page name="Mi cuenta">
        <div className="box stack">
          <h2>{u.name}</h2>
          <p>{u.email}</p>
          <div className="actions">
            <button className="btn black" onClick={() => go("/mis-compras")}>
              <ShoppingBag />
              Mis compras
            </button>
            <button className="pill" onClick={() => go("/billetera")}>
              <Wallet />
              {money(u.balance)}
            </button>
            <button
              className="pill"
              onClick={async () => {
                if (await save("exit", {}, "Sesión cerrada")) go("/");
              }}
            >
              <LogOut />
              Cerrar sesión
            </button>
          </div>
        </div>
      </Page>
    );
  if (path === "/billetera")
    return (
      <Page
        name="Billetera"
        sub="El saldo es de demostración y solo sirve para probar pedidos en esta tienda local"
      >
        <div className="wallet">
          <Wallet />
          <span>Saldo disponible</span>
          <h1>{money(u.balance)}</h1>
        </div>
        <form
          className="box stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              (await save(
                "deposit",
                { amount: credits },
                "Saldo de prueba añadido",
              )) &&
              dest
            )
              go(next);
          }}
        >
          <label>
            Monto en {unit}
            <input
              type="number"
              required
              step="0.01"
              min={unit === "PEN" ? 3.5 : 1}
              max={unit === "PEN" ? 700 : 200}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <div className="actions">
            {[5, 10, 25, 50].map((n) => (
              <button
                key={n}
                className="pill"
                type="button"
                aria-pressed={amount === String(n)}
                onClick={() => setAmount(String(n))}
              >
                {n} {unit}
              </button>
            ))}
          </div>
          <button
            className="btn black"
            disabled={busy || credits < 100 || credits > 20000}
          >
            <Plus />
            Simular recarga de {money(credits)}
          </button>
          {dest && (
            <button
              type="button"
              className="plain center"
              onClick={() => go(next)}
            >
              Volver a {dest.name}
            </button>
          )}
        </form>
        <h2>Movimientos</h2>
        <div className="box stack">
          {!data.deposits.length && <p>Aún no tienes movimientos</p>}
          {[
            ...data.deposits.map((d) => ({ ...d, label: "Recarga de prueba" })),
            ...data.orders.map((o) => ({
              created: o.created,
              amount: -o.price,
              label: data.items.find((p) => p.id === o.product)?.name,
            })),
          ]
            .sort((a, b) => b.created - a.created)
            .map((d, i) => (
              <div className="between" key={i}>
                <span>
                  {d.label}
                  <small>{dateText(d.created)}</small>
                </span>
                <b>{money(d.amount)}</b>
              </div>
            ))}
        </div>
      </Page>
    );
  return (
    <Page
      name="Mis compras"
      sub="Consulta tus pedidos y renovaciones de prueba sin credenciales ni licencias reales"
    >
      {!data.orders.length && (
        <Empty
          icon={ShoppingBag}
          title="Tu primera compra empieza aquí"
          copy="Elige un producto y vuelve para consultar su estado"
          action="Explorar tienda"
          onClick={() => go("/#catalogo")}
        />
      )}
      {data.orders.map((o) => {
        const p = data.items.find((p) => p.id === o.product)!;
        return (
          <article key={o.id} className="box stack">
            <div className="between">
              <small>
                #{o.id} <time>{dateText(o.created)}</time>
              </small>
              <span className="badge">{o.status}</span>
            </div>
            <div className="between">
              <h3>{p.name}</h3>
              <b>{money(o.price)}</b>
            </div>
            <p>
              {p.plans[o.variant].label}
              {o.renewal ? " / Renovación del pedido #" + o.renewal : ""}
            </p>
            <div className="actions">
              <button className="pill" onClick={() => go(productLink(p))}>
                Ver producto
              </button>
              {p.renew && o.status === "Completado" && (
                <button
                  className="pill"
                  onClick={() => go(productLink(p) + "?renovar=" + o.id)}
                >
                  Renovar
                </button>
              )}
              {o.status === "Completado" && (
                <button className="pill" onClick={() => setRating(p.id)}>
                  Opinar
                </button>
              )}
              <button className="plain" onClick={() => go("/soporte")}>
                Pedir ayuda
              </button>
            </div>
          </article>
        );
      })}
      {rating && (
        <Dialog title="Reseña de tu compra" close={() => setRating("")}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = fields(e.currentTarget);
              if (
                await save(
                  "review",
                  { ...f, rating: Number(f.rating), product: rating },
                  "Reseña guardada",
                )
              )
                setRating("");
            }}
          >
            <label>
              Calificación
              <select name="rating">
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} de 5
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tu experiencia
              <textarea name="body" required maxLength={600} />
            </label>
            <button className="btn black" disabled={busy}>
              Guardar reseña
            </button>
          </form>
        </Dialog>
      )}
    </Page>
  );
}
const boards = ["General", "Ayuda y compras", "Novedades"];
export function Community({ chat }: { chat: boolean }) {
  const { data, save, open, notify, busy } = useShop(),
    [posts, setPosts] = useState<Post[]>([]),
    [board, setBoard] = useState("Todos"),
    [compose, setCompose] = useState(false);
  const [thread, setThread] = useState<Post | null>(null),
    [query, setQuery] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const [refresh, update] = useState(0);
  useEffect(() => {
    let live = true;
    async function read() {
      try {
        const list = await api<Post[]>("posts");
        if (live) setPosts(list);
      } catch {
        if (live) notify("No se pudo actualizar la comunidad");
      }
    }
    read();
    const timer = setInterval(read, chat ? 4500 : 18000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [chat, refresh, notify]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [posts.length]);
  const list = posts.filter((p) =>
    chat
      ? p.channel === "Chat"
      : thread
        ? p.parent === thread.id
        : p.channel !== "Chat" &&
          !p.parent &&
          (board === "Todos" || board === p.channel) &&
          (p.subject + p.body).toLowerCase().includes(query.toLowerCase()),
  );
  const form = (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (
          await save("posts", {
            ...fields(form),
            channel: chat ? "Chat" : thread?.channel || fields(form).channel,
            parent: thread?.id,
          })
        ) {
          form.reset();
          setCompose(false);
          setBoard("Todos");
          setQuery("");
          update((x) => x + 1);
        }
      }}
    >
      {!chat && !thread && (
        <>
          <label>
            Tema
            <input name="subject" maxLength={90} required />
          </label>
          <label>
            Categoría
            <select
              name="channel"
              defaultValue={board === "Todos" ? "General" : board}
            >
              {boards.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </>
      )}
      <div className="inline">
        <textarea
          aria-label="Mensaje"
          name="body"
          required
          maxLength={1200}
          rows={chat || thread ? 2 : 5}
          placeholder="Escribe tu mensaje"
        />
        <button className="btn black" disabled={busy} aria-label="Publicar">
          <Send />
        </button>
      </div>
    </form>
  );
  const show = (p: Post) => (
    <div className="post" key={p.id}>
      <small>
        <b>{p.name}</b> <time>{dateText(p.created)}</time>
        {!chat && <span className="badge">{p.channel}</span>}
      </small>
      {p.subject && <h3>{p.subject}</h3>}
      <p>{p.body}</p>
    </div>
  );
  return (
    <Page
      name={chat ? "Comunidad" : "Foro"}
      sub="Comparte tus ideas y preguntas sin incluir publicidad ni datos personales"
    >
      {!chat && !thread && (
        <>
          <div className="actions">
            {["Todos", ...boards].map((n) => (
              <button
                key={n}
                className="pill"
                aria-pressed={board === n}
                onClick={() => setBoard(n)}
              >
                {n}
              </button>
            ))}
            <button
              className="btn black"
              onClick={() => (data.user ? setCompose(true) : open("login"))}
            >
              <Plus />
              Crear tema
            </button>
          </div>
          <input
            aria-label="Buscar temas"
            type="search"
            placeholder="Buscar temas"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </>
      )}
      {thread && (
        <>
          <button className="plain" onClick={() => setThread(null)}>
            ← Todos los temas
          </button>
          {show(thread)}
        </>
      )}
      {chat && <h2>Chat general</h2>}
      <div className={chat ? "box chat" : "stack"} ref={log} aria-live="polite">
        {!list.length && !thread && (
          <Empty
            icon={chat ? MessageCircle : MessagesSquare}
            title={
              chat
                ? "Inicia la conversación"
                : query
                  ? "Sin coincidencias"
                  : "Aún no hay temas"
            }
            copy={
              chat
                ? "Este espacio es para la comunidad de Digital Nova360"
                : "Comparte tus dudas o lo que aprendiste en la tienda"
            }
          />
        )}
        {chat || thread
          ? list.map(show)
          : list.reverse().map((p) => (
              <article key={p.id} className="box">
                {show(p)}
                <button className="plain" onClick={() => setThread(p)}>
                  Ver conversación (
                  {posts.filter((v) => v.parent === p.id).length}){" "}
                  <ChevronRight />
                </button>
              </article>
            ))}
      </div>
      {(chat || thread) &&
        (data.user ? (
          form
        ) : (
          <button className="btn black" onClick={() => open("login")}>
            Ingresar para participar
          </button>
        ))}
      {compose && (
        <Dialog title="Crear un tema" close={() => setCompose(false)}>
          {form}
        </Dialog>
      )}
    </Page>
  );
}
const help = [
  [
    "¿Cómo recargo mi saldo?",
    "Elige un monto en Billetera y confirma la recarga para verla en tus movimientos",
  ],
  [
    "¿Cómo compro?",
    "Selecciona tu plan y confirma el pedido con tu saldo disponible",
  ],
  [
    "¿Cuándo recibo el pedido?",
    "Los pedidos automáticos se completan al confirmar y las entregas manuales quedan en preparación hasta que el equipo las apruebe",
  ],
  [
    "¿Puedo renovar?",
    "En Mis compras selecciona Renovar en un pedido completado que admita esta opción",
  ],
  [
    "¿Dónde pido ayuda?",
    "Abre una solicitud en Soporte y revisa la respuesta en tu historial",
  ],
];
export function Info({ path }: { path: string }) {
  const { go, data, save, busy } = useShop();
  if (path === "/soporte")
    return (
      <Page
        name="Soporte"
        sub="Cuéntanos lo ocurrido sin incluir contraseñas ni códigos de acceso"
      >
        <a href={whatsapp} className="pill" target="_blank" rel="noreferrer">
          <Headphones />
          WhatsApp de la tienda original <ArrowUpRight />
        </a>
        {!data.user ? (
          <NeedLogin />
        ) : (
          <>
            <form
              className="box stack"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                if (
                  await save(
                    "tickets",
                    fields(f),
                    "Solicitud registrada localmente",
                  )
                )
                  f.reset();
              }}
            >
              <label>
                Asunto
                <input name="subject" required maxLength={100} />
              </label>
              <label>
                Mensaje
                <textarea name="body" required maxLength={1600} />
              </label>
              <button disabled={busy} className="btn black">
                Crear solicitud local
              </button>
            </form>
            {data.tickets.map((t) => (
              <div className="box stack" key={t.id}>
                <small>
                  #{t.id} <time>{dateText(t.created)}</time>
                </small>
                <h3>{t.subject}</h3>
                <p>{t.body}</p>
                <b>
                  {t.reply ? "Respuesta del equipo" : "Pendiente de respuesta"}
                </b>
                {t.reply && <p>{t.reply}</p>}
              </div>
            ))}
          </>
        )}
      </Page>
    );
  if (path === "/ayuda")
    return (
      <Page name="Centro de ayuda">
        <Accordion.Root className="faq" type="single" collapsible>
          {help.map(([q, a], i) => (
            <Accordion.Item value={"ayuda" + i} key={q}>
              <Accordion.Header>
                <Accordion.Trigger>
                  {q}
                  <Plus />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content>
                <p>{a}</p>
              </Accordion.Content>
            </Accordion.Item>
          ))}
        </Accordion.Root>
        <button className="btn black" onClick={() => go("/soporte")}>
          Contactar con soporte
        </button>
      </Page>
    );
  const privacy = path === "/privacidad";
  return (
    <Page name={privacy ? "Privacidad" : "Términos y condiciones"}>
      <div className="box stack">
        <CheckCircle />
        <h2>Versión local de prueba</h2>
        {privacy ? (
          <>
            <p>
              La tienda guarda localmente tu nombre, correo, un hash de tu
              contraseña, tus mensajes y pedidos
            </p>
            <p>
              Tu navegador recuerda la sesión, los favoritos, la moneda, el tema
              y los avisos cerrados
            </p>
            <p>
              La comunidad verá tu nombre al publicar y el equipo de soporte
              recibirá tus solicitudes
            </p>
          </>
        ) : (
          <>
            <p>
              Las compras y renovaciones son simulaciones con saldo sin valor
              monetario y sin activación de licencias
            </p>
            <p>
              Consulta los precios y la disponibilidad vigente en la tienda
              original
            </p>
          </>
        )}
        <a
          className="plain"
          target="_blank"
          rel="noreferrer"
          href={"https://digitalnova360.pro" + path}
        >
          Ver documento de la tienda original <ArrowUpRight />
        </a>
      </div>
    </Page>
  );
}
