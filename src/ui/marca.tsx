import { useEffect, useRef, useState } from "react";
import { quieto } from "../lib/movimiento";
import { Lema, Nombre, Signo } from "./emblema";
import type { Tono } from "./fondo";

/** Logo del cliente con su nombre y, menos en la barra, su lema */
export const Brand = ({ lema = true }: { lema?: boolean }) => (
  <span className="brand" role="img" aria-label="Digital Nova 360">
    <Signo />
    <span>
      <Nombre />
      {lema && <Lema />}
    </span>
  </span>
);

/**
 * Color original de cada producto y si tiene video. Sus archivos están en public/productos:
 * <id>.webp de 1240 × 800 y <id>-m.webp de 620 × 400. El que no figure aquí muestra su nombre.
 */
const productos: Record<string, { tono: Tono; video?: true }> = {
  "netflix-personal-4k-premium": { tono: "netflix", video: true },
  "disney-7espn": { tono: "disney", video: true },
  "prime-video": { tono: "prime" },
  "hbo-max": { tono: "hbo", video: true },
  crunchyroll: { tono: "crunchyroll", video: true },
  "dgo-tv": { tono: "dgo" },
  spotify: { tono: "spotify" },
  "youtube-premiun": { tono: "youtube" },
  "chat-gpt-plus": { tono: "chatgpt", video: true },
  "cap-cup-1-celular": { tono: "capcut" },
  "cap-cut-pro-pc-o-laptop": { tono: "capcut-pc" },
  "cap-cut-pro-cuenta-personal": { tono: "capcut-pro" },
  "canva-pro": { tono: "canva" },
  "edita-como-un-pro": { tono: "lima" },
  "curso-de-edicion-de-video-pro-con-capcut-carles-trujillo": {
    tono: "capcut",
  },
  "curso-de-edicion-de-video-en-capcut-pc-david-osorio": { tono: "turquesa" },
  "curso-de-canva-diseno-creatividad-e-inteligencia-artificial": {
    tono: "canva",
  },
  "crea-tu-primera-tienda-online-desde-cero": { tono: "verde" },
  "descubre-el-mundo-de-los-productos-digitales-con-hotmart-e-ia": {
    tono: "naranja",
  },
  "meta-ads-claude-publicidad-con-ai": { tono: "lima" },
  "crea-tu-propio-influencer-digital-con-inteligencia-artificial": {
    tono: "capcut-pro",
  },
  "aprende-a-monetizar-tus-redes-sociales-con-inteligencia-artificial": {
    tono: "ambar",
  },
  "mega-pack-de-recursos-para-edicion-de-video": { tono: "turquesa" },
};
export const tonoDe = (id: string): Tono => productos[id]?.tono ?? "lima";

/** Se reproduce una vez al pasar el cursor o enfocar la tarjeta, y vuelve a la imagen */
function Clip({ src, start }: { src: string; start: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const video = ref.current;
    const area = video?.closest("article") ?? video?.parentElement;
    if (!video || !area || quieto()) return;
    const stop = () => {
      video.pause();
      setOn(false);
    };
    const play = () => {
      video.currentTime = 0;
      video.play().catch(() => setOn(false));
    };
    const enter = (e: Event) => {
      if ((e as PointerEvent).pointerType === "mouse") play();
    };
    const focus = (e: Event) => {
      if ((e.target as Element).matches(":focus-visible")) play();
    };
    area.addEventListener("pointerenter", enter);
    area.addEventListener("pointerleave", stop);
    area.addEventListener("focusin", focus);
    area.addEventListener("focusout", stop);
    if (start) play();
    return () => {
      area.removeEventListener("pointerenter", enter);
      area.removeEventListener("pointerleave", stop);
      area.removeEventListener("focusin", focus);
      area.removeEventListener("focusout", stop);
      video.pause();
    };
  }, [start]);
  return (
    <video
      ref={ref}
      src={src}
      data-on={on || undefined}
      muted
      playsInline
      disablePictureInPicture
      preload="none"
      tabIndex={-1}
      onPlaying={() => setOn(true)}
      onEnded={() => setOn(false)}
    />
  );
}

export function Artwork({
  id,
  name,
  clip,
}: {
  /** El del producto */
  id: string;
  name: string;
  /** Muestra el video si tiene: al pasar el cursor o también al abrir la ficha */
  clip?: "hover" | "start";
}) {
  const own = productos[id];
  const file = "/productos/" + id;
  const main = clip === "start";
  return (
    <div className={"art t-" + tonoDe(id)} aria-hidden="true">
      {own ? (
        <img
          key={id}
          src={file + "-m.webp"}
          srcSet={file + "-m.webp 620w, " + file + ".webp 1240w"}
          sizes={main ? "(max-width: 760px) 84vw, 690px" : "300px"}
          alt=""
          width="1240"
          height="800"
          loading={main ? "eager" : "lazy"}
          fetchPriority={main ? "high" : "auto"}
          decoding="async"
        />
      ) : (
        <b>{name}</b>
      )}
      {clip && own?.video && (
        <Clip key={id + "-v"} src={file + ".mp4"} start={main} />
      )}
    </div>
  );
}
