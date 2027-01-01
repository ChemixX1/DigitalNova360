import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cargaTraido } from "../cuenta/robot";
import { DAY, doorOf, doorUrl, leftText, useShop } from "../lib/tienda";
import { Fondo, pantalla, type NombreFondo, type Tono } from "./fondo";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  type IconName,
  Insignia,
  Minus,
  Plus,
  X,
} from "./iconos";

/** Enlace real: abre en otra pestaña con Ctrl y navega sin recargar con un toque */
export function Enlace({
  href,
  onClick,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const { go } = useShop();
  const outside = /^https?:/.test(href);
  return (
    <a
      {...rest}
      href={href}
      {...(outside && { target: "_blank", rel: "noreferrer" })}
      {...(doorOf(href) && { onPointerEnter: cargaTraido })}
      onClick={(e) => {
        onClick?.(e);
        if (
          outside ||
          e.defaultPrevented ||
          e.ctrlKey ||
          e.metaKey ||
          e.shiftKey
        )
          return;
        e.preventDefault();
        go(href);
      }}
    />
  );
}

export function Modal({
  title,
  close,
  children,
  kind = "",
  foto,
}: {
  title: ReactNode;
  close: () => void;
  children: ReactNode;
  kind?: "" | "wide" | "side" | "entrada";
  /** La que lleva de fondo, para tomar su color */
  foto?: string;
}) {
  const { error, clearError } = useShop();
  const ref = useRef<HTMLDialogElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    clearError();
    d.showModal();
    // Sin esto el foco cae en el botón de cerrar y se ve su borde
    (d.querySelector<HTMLElement>("[data-foco]") ?? head.current!).focus();
    // El anuncio en video espera detrás de cualquier ventana
    dispatchEvent(new Event("escena"));
    return () => {
      d.close();
      dispatchEvent(new Event("escena"));
    };
  }, [clearError]);
  return (
    <dialog
      ref={ref}
      className={"modal " + kind}
      data-de={foto}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onMouseDown={(e) => e.target === ref.current && close()}
    >
      <div className="modal-in">
        <div className="modal-head">
          <h2 id={id} ref={head} tabIndex={-1}>
            {title}
          </h2>
          <button
            type="button"
            className="icon"
            onClick={close}
            aria-label="Cerrar"
          >
            <X />
          </button>
        </div>
        {error && (
          <p className="alert bad" role="alert">
            {error}
          </p>
        )}
        {children}
      </div>
    </dialog>
  );
}

/** Anillo de vigencia: cuánto queda del periodo pagado */
export function Anillo({
  ends,
  days,
  size = 52,
}: {
  ends: number;
  days: number;
  size?: number;
}) {
  const left = Math.max(0, (ends - Date.now()) / DAY);
  const round = 2 * Math.PI * 20;
  const part = Math.min(1, left / Math.max(1, days));
  const tone = left <= 1 ? "bad" : left <= 3 ? "warn" : "";
  return (
    <span
      className={"ring " + tone}
      role="img"
      aria-label={leftText(ends)}
      style={{ width: size, height: size, fontSize: size * 0.31 }}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="20" />
        <circle
          cx="24"
          cy="24"
          r="20"
          strokeDasharray={part * round + " " + round}
          transform="rotate(-90 24 24)"
        />
      </svg>
      <b aria-hidden="true">
        {left > 0 && left < 1 ? Math.ceil(left * 24) + "h" : Math.ceil(left)}
      </b>
    </span>
  );
}

export function Vacio({
  icon,
  title,
  copy,
  action,
  href,
}: {
  icon: IconName;
  title: string;
  copy?: string;
  action?: string;
  href?: string;
}) {
  return (
    <div className="empty">
      <Insignia name={icon} />
      <div>
        <h2>{title}</h2>
        {copy && <p>{copy}</p>}
      </div>
      {action && href && (
        <Enlace className="btn" href={href}>
          {action}
        </Enlace>
      )}
    </div>
  );
}

/** Lo que ve quien aún no ingresa: la página con su color y las dos formas de entrar */
export function PideCuenta({
  name,
  fondo,
  why,
  children,
}: {
  name: string;
  fondo: NombreFondo;
  why: string;
  children?: ReactNode;
}) {
  const { path } = useShop();
  return (
    <header className={"banner tall " + pantalla(fondo)}>
      <Fondo de={fondo} />
      <h1>{name}</h1>
      <p>{why}</p>
      <div className="row">
        <Enlace className="btn white" href={doorUrl("ingresar", path)}>
          Ingresar
        </Enlace>
        <Enlace className="btn ghost" href={doorUrl("registro", path)}>
          Crear cuenta
        </Enlace>
        {children}
      </div>
    </header>
  );
}

export function Campo({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Opcion({
  label,
  ...rest
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="check">
      <input type="checkbox" {...rest} />
      <span>{label}</span>
    </label>
  );
}

export function Segmentos<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string, number?])[];
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {options.map(([key, name, count]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          disabled={disabled}
          onClick={() => value !== key && onChange(key)}
        >
          {name}
          {!!count && <i>{count}</i>}
        </button>
      ))}
    </div>
  );
}

export function Cantidad({
  value,
  max = 10,
  onChange,
  name,
}: {
  value: number;
  max?: number;
  onChange: (n: number) => void;
  name: string;
}) {
  return (
    <div className="stepper" role="group" aria-label={"Cantidad de " + name}>
      <button
        type="button"
        aria-label="Quitar uno"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Minus />
      </button>
      <output>{value}</output>
      <button
        type="button"
        aria-label="Agregar uno"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus />
      </button>
    </div>
  );
}

/** Dato que se puede copiar y, si es secreto, mostrar u ocultar */
export function Dato({
  label,
  value,
  secret,
  big,
}: {
  label: string;
  value: string;
  secret?: boolean;
  big?: boolean;
}) {
  const { notify } = useShop();
  const [shown, show] = useState(!secret);
  const [done, setDone] = useState(false);
  if (!value) return null;
  return (
    <div className={"datum" + (big ? " big" : "")}>
      <span>{label}</span>
      <b>{shown ? value : "••••••••"}</b>
      {secret && (
        <button
          type="button"
          className="icon"
          aria-label={(shown ? "Ocultar " : "Mostrar ") + label.toLowerCase()}
          onClick={() => show(!shown)}
        >
          {shown ? <EyeOff /> : <Eye />}
        </button>
      )}
      <button
        type="button"
        className="icon"
        aria-label={"Copiar " + label.toLowerCase()}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setDone(true);
            setTimeout(() => setDone(false), 1600);
          } catch {
            show(true);
            notify("Mantén presionado el dato para copiarlo", true);
          }
        }}
      >
        {done ? <Check /> : <Copy />}
      </button>
    </div>
  );
}

const personas: Tono[] = [
  "lima",
  "rosa",
  "verde",
  "naranja",
  "acero",
  "rojo",
  "turquesa",
  "ambar",
];
/** Inicial de una persona, siempre con el mismo color para el mismo nombre */
export function Avatar({ name }: { name: string }) {
  const sum = [...name].reduce((t, c) => (t * 31 + c.codePointAt(0)!) % 997, 7);
  return (
    <span
      className={"avatar t-" + personas[sum % personas.length]}
      aria-hidden="true"
    >
      {name[0]?.toUpperCase()}
    </span>
  );
}

/** Calificación de 1 a 5 en barras */
export function Nota({ value }: { value: number }) {
  return (
    <span className="score" role="img" aria-label={value + " de 5"}>
      {[1, 2, 3, 4, 5].map((n) => (
        <i key={n} className={n <= value ? "on" : ""} />
      ))}
    </span>
  );
}

/** Franja de color que abre cada página */
export function Titulo({
  name,
  fondo,
  extra,
  children,
}: {
  name: string;
  fondo: NombreFondo;
  /** Va dentro de la franja, debajo del título */
  extra?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      <header className={"banner " + pantalla(fondo)}>
        <Fondo de={fondo} />
        <h1>{name}</h1>
        {extra}
      </header>
      {children && <div className="page-tools">{children}</div>}
    </>
  );
}

/** Botón que abre una lista flotante, se cierra al elegir, con Escape o al tocar fuera */
export function Desplegable({
  name,
  trigger,
  className,
  end,
  children,
}: {
  name?: string;
  trigger: ReactNode;
  className?: string;
  end?: boolean;
  children: ReactNode;
}) {
  const [on, setOn] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on) return;
    const away = (e: Event) =>
      !box.current?.contains(e.target as Node) && setOn(false);
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOn(false);
        box.current?.querySelector("button")?.focus();
      }
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const all = [
        ...box.current!.querySelectorAll<HTMLElement>(
          ".floating :is(a, button)",
        ),
      ];
      const at = all.indexOf(document.activeElement as HTMLElement);
      all.at(at < 0 && step < 0 ? -1 : (at + step) % all.length)?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    document.addEventListener("keydown", keys);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
      document.removeEventListener("keydown", keys);
    };
  }, [on]);
  return (
    <div className="drop" ref={box}>
      <button
        type="button"
        className={className}
        aria-label={name}
        title={name}
        aria-expanded={on}
        onClick={() => setOn(!on)}
      >
        {trigger}
      </button>
      {on && (
        <div
          className={"floating" + (end ? " end" : "")}
          onClick={(e) => {
            const picked = (e.target as Element).closest("a, button");
            if (!picked) return;
            setOn(false);
            // Lo elegido desaparece con el menú: el foco vuelve a quien lo abrió
            if (picked.matches("button"))
              box.current?.querySelector("button")?.focus();
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

/** Tabla que en pantallas chicas se lee como fichas, con el título junto a cada dato */
export function Tabla({
  head,
  children,
  empty = "",
  plain,
}: {
  head: (string | [string, "num"])[];
  children: ReactNode[];
  empty?: string;
  plain?: boolean;
}) {
  const body = useRef<HTMLTableSectionElement>(null);
  useLayoutEffect(() => {
    for (const row of body.current?.rows ?? [])
      [...row.cells].forEach((cell, i) => {
        const h = head[i] ?? "";
        cell.dataset.label = typeof h === "string" ? h : h[0];
      });
  });
  if (!children.length) return <p className="muted box">{empty}</p>;
  return (
    <div className={"table-wrap" + (plain ? "" : " box")}>
      <table className="sheet">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} className={typeof h === "string" ? undefined : h[1]}>
                {typeof h === "string"
                  ? h || <span className="sr">Acciones</span>
                  : h[0]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody ref={body}>{children}</tbody>
      </table>
    </div>
  );
}
