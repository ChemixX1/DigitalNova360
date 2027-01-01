import { useEffect, useRef, useState } from "react";
import { api, doorUrl, fields, longDate, plural, useShop } from "../lib/tienda";
import type { Post } from "../lib/tipos";
import {
  Avatar,
  Campo,
  Enlace,
  Modal,
  Segmentos,
  Titulo,
  Vacio,
} from "../ui/piezas";
import { ArrowLeft, Message, Plus, Send } from "../ui/iconos";

const boards = ["Todos", "General", "Ayuda y compras", "Novedades"] as const;
type Board = (typeof boards)[number];

export function Comunidad({ chat }: { chat: boolean }) {
  const { data, save, path, go, busy } = useShop();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [board, setBoard] = useState<Board>("Todos");
  const [query, setQuery] = useState("");
  const [thread, setThread] = useState<number | null>(null);
  const [compose, setCompose] = useState(false);
  const [turn, setTurn] = useState(0);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    const load = () =>
      api<Post[]>("posts").then(
        (list) => {
          if (!live) return;
          setPosts(list);
          setFailed(false);
        },
        () => live && setFailed(true),
      );
    load();
    const timer = setInterval(load, chat ? 4500 : 18000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [chat, turn]);
  const all = posts ?? [];
  const talk = all.filter((p) => p.channel === "Chat");
  useEffect(() => {
    log.current?.scrollTo(0, log.current.scrollHeight);
  }, [talk.length]);
  const subject = all.find((p) => p.id === thread);
  const topics = all
    .filter(
      (p) =>
        p.channel !== "Chat" &&
        !p.parent &&
        (board === "Todos" || p.channel === board) &&
        (p.subject + p.body).toLowerCase().includes(query.toLowerCase()),
    )
    .reverse();
  async function send(e: React.FormEvent<HTMLFormElement>, extra: object) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!(await save("posts", { ...fields(form), ...extra }))) return;
    form.reset();
    setCompose(false);
    setTurn((n) => n + 1);
  }
  const box = (extra: object, label: string) =>
    data.user ? (
      <form className="writer" onSubmit={(e) => send(e, extra)}>
        <textarea
          name="body"
          aria-label={label}
          placeholder={label}
          required
          maxLength={1200}
          rows={2}
        />
        <button className="btn main" disabled={busy}>
          <Send />
          Enviar
        </button>
      </form>
    ) : (
      <Enlace className="btn main" href={doorUrl("ingresar", path)}>
        Ingresar para participar
      </Enlace>
    );
  // Quien tiene el panel abierto también modera
  const remove = (p: Post) =>
    data.admin && (
      <button
        className="link"
        aria-label={"Eliminar mensaje de " + p.name}
        onClick={async () => {
          if (
            await save("panel/post/remove", { id: p.id }, "Mensaje eliminado")
          ) {
            if (p.id === thread) setThread(null);
            setTurn((n) => n + 1);
          }
        }}
      >
        Eliminar
      </button>
    );
  const message = (p: Post) => (
    <div className="bubble" key={p.id}>
      <Avatar name={p.name} />
      <div>
        <b>{p.name}</b>
        <small>{longDate(p.created)}</small>
        <p>{p.body}</p>
        {remove(p)}
      </div>
    </div>
  );
  const note = failed && (
    <p className="alert warn">
      No pudimos actualizar la comunidad, lo intentaremos otra vez
    </p>
  );
  if (chat)
    return (
      <>
        <Titulo name="Comunidad" fondo="comunidad" />
        {note}
        <div className="box talk">
          <div
            className="chat"
            ref={log}
            role="log"
            aria-label="Mensajes"
            tabIndex={0}
          >
            {posts && !talk.length && (
              <Vacio icon="comunidad" title="Inicia la conversación" />
            )}
            {talk.map(message)}
          </div>
          {box({ channel: "Chat" }, "Escribe un mensaje")}
        </div>
      </>
    );
  if (subject) {
    const replies = all.filter((p) => p.parent === subject.id);
    return (
      <>
        <button className="link back" onClick={() => setThread(null)}>
          <ArrowLeft />
          Volver a los temas
        </button>
        <Titulo
          name={subject.subject}
          fondo="foro"
          extra={<p>{subject.channel}</p>}
        />
        <div className="box thread">
          {message(subject)}
          <h2>{plural(replies.length, "respuesta")}</h2>
          {replies.map(message)}
          {box(
            { channel: subject.channel, parent: subject.id },
            "Escribe una respuesta",
          )}
        </div>
      </>
    );
  }
  return (
    <>
      <Titulo name="Foro" fondo="foro" />
      {note}
      <div className="toolbar">
        <Segmentos
          label="Categoría"
          value={board}
          options={boards.map((b) => [b, b] as const)}
          onChange={setBoard}
        />
        <input
          type="search"
          aria-label="Buscar temas"
          placeholder="Buscar temas"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          className="btn main"
          onClick={() =>
            data.user ? setCompose(true) : go(doorUrl("ingresar", path))
          }
        >
          <Plus />
          Crear tema
        </button>
      </div>
      {posts && !topics.length && (
        <Vacio
          icon="foro"
          title={query ? "Sin coincidencias" : "Aún no hay temas aquí"}
        />
      )}
      <div className="topics">
        {topics.map((p) => (
          <button key={p.id} onClick={() => setThread(p.id)}>
            <Avatar name={p.name} />
            <span>
              <b>{p.subject}</b>
              <small>
                {p.name} en {p.channel}, {longDate(p.created)}
              </small>
            </span>
            <i>
              <Message />
              {all.filter((v) => v.parent === p.id).length}
            </i>
          </button>
        ))}
      </div>
      {compose && (
        <Modal title="Crear un tema" close={() => setCompose(false)}>
          <form className="stack" onSubmit={(e) => send(e, {})}>
            <Campo label="Título">
              <input name="subject" maxLength={90} required />
            </Campo>
            <Campo label="Categoría">
              <select
                name="channel"
                defaultValue={board === "Todos" ? "General" : board}
              >
                {boards.slice(1).map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </Campo>
            <Campo label="Mensaje" hint="Sin enlaces, correos ni teléfonos">
              <textarea name="body" rows={5} maxLength={1200} required />
            </Campo>
            <button className="btn main" disabled={busy}>
              Publicar tema
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
