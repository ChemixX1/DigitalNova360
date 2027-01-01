/**
 * El anuncio de la portada: el robot agarra la tablet, entra a las apps y reacciona a cada corto.
 * El video trae el color arriba y la transparencia abajo, y el lienzo los une: así el robot queda
 * sobre el fondo del anuncio en cualquier navegador. Se arma con scripts/escenas/anuncio.py
 */
import { useEffect, useRef, useState } from "react";
import { conexionLenta, quieto } from "../lib/movimiento";
import { useShop } from "../lib/tienda";
import { Pausa, Sigue, SinSonido, Sonido } from "../ui/iconos";

/** La llegada pasa una vez y lo demás se repite. Van con scripts/escenas/guion.json */
const [LLEGA, VUELTA, CUADRO] = [2, 24, 1 / 24];
const FIN = LLEGA + VUELTA;

/** Une las dos mitades del video en el lienzo; sin WebGL devuelve nada */
function pintor(lienzo: HTMLCanvasElement) {
  const gl = lienzo.getContext("webgl", {
    antialias: false,
    depth: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const programa = gl.createProgram();
  for (const [tipo, codigo] of [
    [
      gl.VERTEX_SHADER,
      "attribute vec2 v; varying vec2 p; void main() { p = v * .5 + .5; gl_Position = vec4(v, 0, 1); }",
    ],
    [
      gl.FRAGMENT_SHADER,
      // El margen evita que una mitad se cuele en la otra, y el recorte limpia lo que ensucia la compresión
      `precision mediump float; varying vec2 p; uniform sampler2D t;
      void main() {
        float y = clamp(p.y, .002, .998) * .5;
        vec3 c = texture2D(t, vec2(p.x, y + .5)).rgb;
        float a = texture2D(t, vec2(p.x, y)).g;
        a = clamp((a - .03) / .94, 0., 1.);
        gl_FragColor = vec4(min(c, vec3(a)), a);
      }`,
    ],
  ] as const) {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, codigo);
    gl.compileShader(s);
    gl.attachShader(programa, s);
  }
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) return null;
  gl.useProgram(programa);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const v = gl.getAttribLocation(programa, "v");
  gl.enableVertexAttribArray(v);
  gl.vertexAttribPointer(v, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, x] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, x);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const une = (video: HTMLVideoElement) => {
    const [w, h] = [video.videoWidth, video.videoHeight / 2];
    if (lienzo.width !== w || lienzo.height !== h) {
      lienzo.width = w;
      lienzo.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  // El navegador abre pocos lienzos de estos a la vez
  const suelta = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
  return { une, suelta };
}

/** La canción y los cortos suenan aparte, así el audio solo se baja si alguien lo pide */
class Parlante {
  private ctx = new AudioContext();
  private fuente?: AudioBufferSourceNode;
  private volumen?: GainNode;
  private inicio = 0;
  private pista?: AudioBuffer;
  readonly lista = fetch("/anuncio.mp3")
    .then((r) => r.arrayBuffer())
    .then((b) => this.ctx.decodeAudioData(b))
    .then((b) => (this.pista = b));
  /** Suena desde ese momento del video. Entra y sale en un instante, no de golpe */
  desde(t: number) {
    this.calla();
    this.ctx.resume();
    const ahora = this.ctx.currentTime;
    const v = (this.volumen = this.ctx.createGain());
    v.gain.setValueAtTime(0, ahora);
    v.gain.linearRampToValueAtTime(1, ahora + 0.12);
    const f = (this.fuente = this.ctx.createBufferSource());
    f.buffer = this.pista!;
    f.loop = true;
    f.loopStart = LLEGA;
    f.loopEnd = FIN;
    f.connect(v).connect(this.ctx.destination);
    f.start(ahora, t);
    this.inicio = ahora - t;
  }
  /** Por dónde va lo que ya se escucha */
  get va() {
    if (!this.fuente || this.ctx.state !== "running") return null;
    const t =
      this.ctx.currentTime - this.inicio - (this.ctx.outputLatency || 0);
    return t < LLEGA ? t : LLEGA + ((t - LLEGA) % VUELTA);
  }
  calla() {
    const ahora = this.ctx.currentTime;
    this.volumen?.gain.setTargetAtTime(0, ahora, 0.03);
    this.fuente?.stop(ahora + 0.2);
    this.fuente = undefined;
  }
  cierra() {
    this.calla();
    setTimeout(() => this.ctx.close(), 250);
  }
}

/** El oído nota el desfase antes que el ojo: el video apura o afloja el paso para ir con el audio */
function acompaña(v: HTMLVideoElement, va: number | null | undefined) {
  let paso = 1;
  if (va != null) {
    let d = va - v.currentTime;
    if (Math.abs(d) > VUELTA / 2) d -= Math.sign(d) * VUELTA;
    if (Math.abs(d) > 0.3) v.currentTime = va;
    else if (Math.abs(d) > (v.playbackRate === 1 ? 0.05 : 0.015))
      paso = d > 0 ? 1.08 : 0.92;
  }
  if (v.playbackRate !== paso) v.playbackRate = paso;
}

export function Anuncio() {
  const { intro } = useShop();
  const lienzo = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const pinta = useRef<ReturnType<typeof pintor>>(null);
  const parlante = useRef<Parlante>(null);
  const [vivo] = useState(() => !quieto() && !conexionLenta());
  const [chico] = useState(() =>
    matchMedia("(max-width: 760px)").matches ? "-chico" : "",
  );
  const [listo, setListo] = useState(false);
  const [falla, setFalla] = useState(false);
  const [pausa, setPausa] = useState(false);
  const [suena, setSuena] = useState(false);
  const [visible, setVisible] = useState(true);
  const mueve = vivo && !falla;

  // Anda solo mientras se lo ve: ni en otra pestaña, ni fuera de la pantalla, ni detrás de una ventana.
  // Y si el robot viene trayendo la franja, recién después sube a agarrar la tablet
  useEffect(() => {
    if (!mueve) return;
    let enPantalla = true;
    const mira = () =>
      setVisible(
        enPantalla &&
          !document.hidden &&
          !document.querySelector("dialog[open], .top[data-menu]") &&
          !(
            video.current!.currentTime < 0.4 &&
            document.querySelector('.marcas[data-paso="viene"]')
          ),
      );
    const o = new IntersectionObserver(([e]) => {
      enPantalla = e.isIntersecting;
      mira();
    });
    const l = lienzo.current!;
    const pierde = () => setFalla(true);
    o.observe(l);
    l.addEventListener("webglcontextlost", pierde);
    document.addEventListener("visibilitychange", mira);
    addEventListener("escena", mira);
    return () => {
      o.disconnect();
      l.removeEventListener("webglcontextlost", pierde);
      document.removeEventListener("visibilitychange", mira);
      removeEventListener("escena", mira);
    };
  }, [mueve]);

  const anda = mueve && !intro && !pausa && visible;
  useEffect(() => {
    if (!anda) return;
    const v = video.current!;
    const p = (pinta.current ??= pintor(lienzo.current!));
    if (!p) return setFalla(true);
    // Un dibujo por cuadro del video donde se puede, que es menos trabajo que uno por refresco
    const porCuadro = "requestVideoFrameCallback" in v;
    let pedido = 0;
    let ultimo = -1;
    const pide = () => {
      pedido = porCuadro
        ? v.requestVideoFrameCallback(cuadro)
        : requestAnimationFrame(cuadro);
    };
    const cuadro = () => {
      pide();
      if (v.readyState < 2 || v.seeking || v.currentTime === ultimo) return;
      if (ultimo < 0) setListo(true);
      ultimo = v.currentTime;
      p.une(v);
      if (ultimo >= FIN - CUADRO * 1.4) repite();
      else acompaña(v, parlante.current?.va);
    };
    // El último cuadro empalma con el primero de la vuelta
    const repite = () => {
      v.currentTime = LLEGA + 0.001;
      if (v.paused) v.play().catch(() => {});
    };
    v.addEventListener("ended", repite);
    v.play().catch((e: Error) => e.name !== "AbortError" && setFalla(true));
    pide();
    return () => {
      if (porCuadro) v.cancelVideoFrameCallback(pedido);
      else cancelAnimationFrame(pedido);
      v.removeEventListener("ended", repite);
      v.pause();
    };
  }, [anda]);

  // El sonido arranca donde va el video y calla con él
  useEffect(() => {
    const p = parlante.current;
    if (!anda || !suena || !p) return;
    let sigue = true;
    p.lista.then(
      () => sigue && p.desde(video.current!.currentTime),
      () => {
        parlante.current = null;
        setSuena(false);
      },
    );
    return () => {
      sigue = false;
      p.calla();
    };
  }, [anda, suena]);
  useEffect(() => {
    const l = lienzo.current;
    return () => {
      parlante.current?.cierra();
      parlante.current = null;
      if (!l?.isConnected) pinta.current?.suelta();
    };
  }, []);
  const sonido = () => {
    // El navegador solo deja sonar lo que se abre con un toque
    parlante.current ??= new Parlante();
    setSuena(!suena);
    if (!suena) setPausa(false);
  };

  return (
    <>
      <div className="estelar" data-listo={(mueve && listo) || undefined}>
        {/* Antes del video se ve la tablet sola, que es como empieza */}
        <img
          src={mueve ? "/anuncio-inicio.avif" : "/anuncio.avif"}
          alt=""
          width="816"
          height="704"
          fetchPriority="high"
        />
        {mueve && (
          <>
            <video
              ref={video}
              muted
              playsInline
              aria-hidden="true"
              preload="auto"
              onError={() => setFalla(true)}
            >
              <source
                src={`/anuncio${chico}.webm`}
                type='video/webm; codecs="av01.0.08M.08"'
              />
              <source
                src={`/anuncio${chico}.mp4`}
                type="video/mp4"
                onError={() => setFalla(true)}
              />
            </video>
            <canvas ref={lienzo} width="816" height="704" aria-hidden="true" />
          </>
        )}
      </div>
      {mueve && (
        <div className="mandos" role="group" aria-label="Anuncio en video">
          <button
            type="button"
            className="icon"
            aria-label={pausa ? "Seguir el anuncio" : "Pausar el anuncio"}
            onClick={() => setPausa(!pausa)}
          >
            {pausa ? <Sigue /> : <Pausa />}
          </button>
          <button
            type="button"
            className="icon"
            aria-label={suena ? "Silenciar el anuncio" : "Activar el sonido"}
            onClick={sonido}
          >
            {suena ? <Sonido /> : <SinSonido />}
          </button>
        </div>
      )}
    </>
  );
}
