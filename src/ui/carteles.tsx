/**
 * Carteles de los anuncios, dibujados con código: una palabra gigante de fondo,
 * un corte de color y un equipo flotando con la pantalla de lo que se vende.
 * Se miden con el alto de su contenedor, así sirven en la portada, las franjas y la ventana.
 * Las franjas de cursos y revendedores y la ventana de entrada llevan una foto, como los accesos a cada sección
 */
import type { CSSProperties, FC, ReactNode, SVGProps } from "react";
import { useShop } from "../lib/tienda";
import type { Ad } from "../lib/tipos";
import type { Tono } from "./fondo";
import { ArrowRight } from "./iconos";
import logos from "./logos.json";
import rotulos from "./rotulos.json";
import Bolt from "icono:bolt-bold";
import Chat from "icono:chat-round-dots-bold";
import Clip from "icono:videocamera-record-bold";
import Corazon from "icono:heart-bold";
import Enviar from "icono:plain-2-bold";
import Flecha from "icono:alt-arrow-right-linear";
import Fotos from "icono:gallery-bold";
import Gorro from "icono:square-academic-cap-bold";
import Musica from "icono:music-notes-bold";
import Pausa from "icono:pause-bold";
import Play from "icono:play-bold";
import Previa from "icono:skip-previous-bold";
import Proxima from "icono:skip-next-bold";
import Regalo from "icono:gift-bold";
import Sonrisa from "icono:smile-circle-bold";
import Texto from "icono:text-bold";
import Tijera from "icono:scissors-bold";
import Usuario from "icono:user-rounded-bold";
import Billetera from "icono:wallet-money-bold";
import Capas from "icono:layers-bold";

type Icono = FC<SVGProps<SVGSVGElement>>;
type Arte = Ad["art"];

/** Nombre en el panel, color, palabra de fondo y foto de cada cartel */
export const carteles: Record<
  Arte,
  { name: string; tono: Tono; word?: string; foto?: string }
> = {
  nova: { name: "Todo el catálogo", tono: "lima", word: "Nova 360" },
  musica: { name: "Música", tono: "rojo", word: "Música" },
  edicion: { name: "Edición y diseño", tono: "lima", word: "Edita" },
  cursos: {
    name: "Cursos",
    tono: "naranja",
    word: "Aprende",
    foto: "aprende",
  },
  saldo: { name: "Billetera", tono: "verde", word: "Saldo", foto: "recarga" },
  comunidad: { name: "Comunidad", tono: "rosa", word: "Chat" },
  revendedores: { name: "Revendedores", tono: "rosa", foto: "revende" },
  regalo: { name: "Regalo", tono: "ambar", word: "Regalo" },
};
export const cartelDe = (ad: Ad) => carteles[ad.art] ?? carteles.nova;
const rutaDe = (foto: string) => `/secciones/${foto}.webp`;
/** La portada va con su dibujo. En las franjas y la ventana, o si no lo tiene, va la foto */
export const fotoDe = (ad: Ad) =>
  ad.slot !== "portada" || !obras[ad.art] ? cartelDe(ad).foto : undefined;
/** Trae la foto antes de que haga falta */
export function Anticipo({ ad }: { ad: Ad }) {
  const foto = fotoDe(ad);
  return foto && <link rel="preload" as="image" href={rutaDe(foto)} />;
}

type Dibujo = [number, number, string];
type Marca = {
  id: keyof typeof logos;
  /** Solo cuando el logo es lo único que dice la marca */
  name?: string;
};
const Trazos = ({ de, name }: { de: Dibujo; name?: string }) => (
  <svg
    viewBox={`0 0 ${de[0]} ${de[1]}`}
    className="logo"
    {...(name && { role: "img", "aria-label": name })}
    dangerouslySetInnerHTML={{ __html: de[2] }}
  />
);
export const Logo = ({ id, name }: Marca) => (
  <Trazos de={logos[id] as Dibujo} name={name} />
);
/** El logo con su nombre escrito, en una sola tinta */
export function Rotulo({ id, name }: Marca) {
  const escrito = {
    chatgpt: "ChatGPT",
    crunchyroll: "crunchyroll",
    capcut: "CapCut",
  }[id as string];
  if (escrito)
    return (
      <span
        className="junto"
        {...(name && { role: "img", "aria-label": name })}
      >
        <Logo id={id} />
        <b aria-hidden="true">{escrito}</b>
      </span>
    );
  const de = (rotulos as Partial<Record<typeof id, unknown>>)[id];
  return <Trazos de={(de ?? logos[id]) as Dibujo} name={name} />;
}

/** Los renglones se corren uno a otro, como un estampado */
function Estampado({ word }: { word: string }) {
  return (
    <div className="estampado">
      {Array.from({ length: 11 }, (_, i) => (
        <i key={i} data-p={(word + " ").repeat(4)} />
      ))}
    </div>
  );
}

function Equipo({ kind, children }: { kind: string; children: ReactNode }) {
  return (
    <div className={"equipo " + kind}>
      <div className="vidrio">{children}</div>
    </div>
  );
}

/** Ícono o logo suelto que flota cerca del equipo */
function Ficha({
  at,
  tono,
  children,
}: {
  /** izquierda, arriba, tamaño y giro */
  at: [number, number, number, number];
  tono: Tono;
  children: ReactNode;
}) {
  const [x, y, size, turn] = at;
  return (
    <span
      className={"ficha t-" + tono}
      style={
        {
          left: x + "%",
          top: y + "%",
          fontSize: size + "em",
          rotate: turn + "deg",
        } as CSSProperties
      }
    >
      {children}
    </span>
  );
}

const foto = (id: string, big?: boolean) =>
  `/productos/${id}${big ? "" : "-m"}.webp`;
const Portada = ({ id, big }: { id: string; big?: boolean }) => (
  <img src={foto(id, big)} alt="" width="620" height="400" />
);
/** Ondas de sonido, siempre las mismas */
const ondas = Array.from(
  { length: 48 },
  (_, i) =>
    0.24 +
    0.76 *
      Math.abs(
        Math.sin(i * 0.9) * Math.cos(i * 0.37 + 1) + Math.sin(i * 2.3) / 3,
      ),
);
function Ondas({ n = 48 }: { n?: number }) {
  return (
    <span className="ondas">
      {ondas.slice(0, n).map((h, i) => (
        <i key={i} style={{ height: Math.min(1, h) * 100 + "%" }} />
      ))}
    </span>
  );
}

/** Cuánto ocupa una palabra a tamaño 1, para que cada columna llene el alto */
const largo = (word: string) =>
  [...word].reduce(
    (n, c) =>
      n +
      (/[iíjl1]/i.test(c)
        ? 0.4
        : /[mwq]/i.test(c)
          ? 0.95
          : /\d/.test(c)
            ? 0.65
            : 0.76),
    0.08,
  );
function Nova({ word }: { word: string }) {
  return (
    <>
      <div className="vertical">
        {word.split(" ").map((w) => (
          <i
            key={w}
            data-p={w}
            style={{ fontSize: Math.min(50, 98 / largo(w)) + "em" }}
          />
        ))}
      </div>
      {/* En la portada lo reemplaza el video de src/tienda/anuncio.tsx */}
      <img
        className="robot-fijo"
        src="/anuncio.avif"
        alt=""
        width="816"
        height="704"
        loading="lazy"
      />
    </>
  );
}

function Oyente() {
  return (
    <>
      <img
        className="persona"
        src="/nova.webp"
        alt=""
        width="1280"
        height="720"
        fetchPriority="high"
      />
      <div className="reproductor">
        <span className="t-spotify">
          <Logo id="spotify" />
        </span>
        <div>
          <Ondas />
          <span>
            <Previa />
            <Pausa />
            <Proxima />
          </span>
        </div>
      </div>
      <span className="ficha youtube">
        <Logo id="youtube" />
      </span>
    </>
  );
}

function Video({ children }: { children?: ReactNode }) {
  return (
    <div className="video">
      <img src="/nova.webp" alt="" width="1280" height="720" />
      {children}
    </div>
  );
}
function Editor() {
  return (
    <>
      <div className="portatil">
        <Equipo kind="tapa">
          <div className="editor">
            <aside>
              {[Clip, Musica, Texto, Capas, Fotos].map((Icon, i) => (
                <Icon key={i} />
              ))}
            </aside>
            <Video />
            <div className="medios">
              {[
                "curso-de-edicion-de-video-en-capcut-pc-david-osorio",
                "cap-cut-pro-pc-o-laptop",
                "canva-pro",
                "mega-pack-de-recursos-para-edicion-de-video",
                "cap-cup-1-celular",
                "edita-como-un-pro",
                "cap-cut-pro-cuenta-personal",
                "curso-de-canva-diseno-creatividad-e-inteligencia-artificial",
              ].map((id) => (
                <Portada key={id} id={id} />
              ))}
            </div>
            <div className="pistas">
              <b>
                <i />
                <i />
                <i />
              </b>
              <b>
                <i />
                <i />
              </b>
              <b>
                <Ondas />
              </b>
            </div>
          </div>
        </Equipo>
        <div className="base">
          <div className="teclas" />
          <i />
        </div>
      </div>
      <Equipo kind="celular">
        <Video>
          <div>
            <Ondas n={30} />
            <Tijera />
            <Musica />
            <Texto />
            <Capas />
          </div>
        </Video>
      </Equipo>
      <Ficha at={[8, 7, 13, -12]} tono="capcut">
        <Logo id="capcut" />
      </Ficha>
      <Ficha at={[85, 66, 15, 9]} tono="canva">
        <Logo id="canva" />
      </Ficha>
    </>
  );
}

function Aula() {
  return (
    <>
      <Equipo kind="tableta">
        <div className="clase">
          <Portada
            id="curso-de-edicion-de-video-pro-con-capcut-carles-trujillo"
            big
          />
          <span className="play">
            <Play />
          </span>
          <i />
        </div>
      </Equipo>
      <div className="lecciones">
        {[100, 46, 0].map((v, i) => (
          <span key={i} data-on={i === 1 || undefined}>
            <Play />
            <i style={{ "--v": v + "%" } as CSSProperties} />
          </span>
        ))}
      </div>
      <Ficha at={[12, 5, 14, -12]} tono="naranja">
        <Gorro />
      </Ficha>
    </>
  );
}

function Monedero() {
  const { config } = useShop().data;
  const pack = config.packs.at(-1);
  const soles = (n: number) => "S/ " + (n / 100).toFixed(2);
  const rows: [Icono, string, number][] = pack
    ? [
        [Bolt, "Recarga", pack.amount],
        [Regalo, "Bono", pack.bonus],
      ]
    : [];
  return (
    <>
      <div className="aviso">
        <span>
          <Bolt />
        </span>
        <div>
          <b>Pago recibido</b>
          {soles(pack?.amount ?? 5000)}
        </div>
      </div>
      <Equipo kind="celular">
        <div className="monedero">
          <div className="barra">
            <Billetera />
            Billetera
          </div>
          <div className="saldo-total">
            Saldo
            <b className="monto">
              {soles(pack ? pack.amount + pack.bonus : 5000)}
            </b>
          </div>
          {rows.map(([Icon, name, n]) => (
            <div key={name} className="movimiento">
              <Icon />
              {name}
              <b>+{(n / 100).toFixed(2)}</b>
            </div>
          ))}
          <div className="boton">
            Recargar
            <Flecha />
          </div>
        </div>
      </Equipo>
      <Ficha at={[78, 10, 13, 12]} tono="verde">
        <Regalo />
      </Ficha>
    </>
  );
}

function Charla() {
  const talk: [Tono, number, boolean?][] = [
    ["lima", 24],
    ["ambar", 18],
    ["rosa", 21, true],
    ["verde", 26],
    ["rosa", 15, true],
    ["lima", 20],
  ];
  return (
    <>
      <Equipo kind="celular">
        <div className="charla">
          <div className="barra">
            <Chat />
            Comunidad
          </div>
          {talk.map(([tono, w, own], i) => (
            <div key={i} className={"globo t-" + tono} data-propio={own}>
              {!own && (
                <span>
                  <Usuario />
                </span>
              )}
              <i style={{ width: w + "em" }} />
            </div>
          ))}
          <div className="escribir">
            <Enviar />
          </div>
        </div>
      </Equipo>
      <Ficha at={[14, 14, 16, -10]} tono="rosa">
        <Chat />
      </Ficha>
      <Ficha at={[76, 18, 12, 12]} tono="rojo">
        <Corazon />
      </Ficha>
      <Ficha at={[73, 64, 14, -8]} tono="ambar">
        <Sonrisa />
      </Ficha>
    </>
  );
}

function Entrega() {
  return (
    <img
      className="manos"
      src="/bienvenida.webp"
      alt=""
      width="1280"
      height="512"
    />
  );
}

const obras: Partial<Record<Arte, FC<{ word: string }>>> = {
  nova: Nova,
  musica: Oyente,
  edicion: Editor,
  cursos: Aula,
  saldo: Monedero,
  comunidad: Charla,
  regalo: Entrega,
};

export function Cartel({ ad }: { ad: Ad }) {
  const foto = fotoDe(ad);
  if (foto)
    return <img className="foto" src={rutaDe(foto)} alt="" loading="lazy" />;
  const art = obras[ad.art] ? ad.art : "nova";
  const word = ad.word || carteles[art].word || "";
  const Obra = obras[art]!;
  return (
    <div className={"cartel " + art} aria-hidden="true">
      {art === "nova" ? (
        <svg
          className="facetas"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <path d="M0 0h34L16 46Z M52 0h30L60 38Z M100 22v58L74 56Z M30 100h40L46 62Z M0 58l24 42H0Z" />
          <path d="M34 0h18l8 38-44 8Z M100 0v22L60 38 82 0Z M16 46l30 16-16 38H24L0 58V46Z M74 56l26 24v20H70Z" />
        </svg>
      ) : (
        <>
          <Estampado word={word} />
          <div className="corte">
            <Estampado word={word} />
          </div>
        </>
      )}
      <div className="obra" key={ad.id}>
        <Obra word={word} />
      </div>
    </div>
  );
}

/** Un renglón por cada parte del título */
export const Titular = ({ ad }: { ad: Ad }) =>
  ad.title.split("|").map((line, i) => <span key={i}>{line} </span>);

/** Lo que lleva una franja, también es la vista previa del panel */
export const Franja = ({ ad }: { ad: Ad }) => (
  <>
    <Cartel ad={ad} />
    <span className="rotulo">
      <b>
        <Titular ad={ad} />
      </b>
      <small>{ad.copy}</small>
    </span>
    <span className="btn white small">
      <span>{ad.cta}</span>
      <ArrowRight />
    </span>
  </>
);
