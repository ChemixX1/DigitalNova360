import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import type { Member, PanelAccount, PanelData } from "../lib/tipos";
import { Fondo, pantalla, type NombreFondo, type Tono } from "../ui/fondo";
import { Modal } from "../ui/piezas";

export type Question = {
  title: string;
  copy: string;
  action: string;
  danger?: boolean;
  run: () => Promise<unknown> | void;
};
type Panel = {
  d: PanelData;
  act: <T = object>(
    url: string,
    body: object,
    done?: string,
  ) => Promise<T | null>;
  ask: (q: Question) => void;
  busy: boolean;
  /** Trazos y color de la sección abierta */
  de: NombreFondo;
  tono: Tono;
};
export const PanelContext = createContext<Panel | null>(null);
export const usePanel = () => useContext(PanelContext)!;

/** Franja de la sección con su color y sus trazos, las acciones van a la derecha */
export function Encabezado({
  name,
  children,
}: {
  name: string;
  children?: ReactNode;
}) {
  const { de, tono } = usePanel();
  return (
    <header className={"strip " + pantalla(de, tono)}>
      <Fondo de={de} />
      <h1>{name}</h1>
      {children && <div className="row">{children}</div>}
    </header>
  );
}

export const appNames = { yape: "Yape", binance: "Binance", paypal: "PayPal" };
/** Fecha de calendario local para los campos de tipo fecha */
export const toDay = (t: number | null) => {
  if (!t) return "";
  const d = new Date(t);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
export const fromDay = (v: string) =>
  v ? new Date(v + "T23:59:00").getTime() : null;
export const freeOf = (a: PanelAccount) =>
  a.profiles.filter((f) => f.state === "libre").length;
export const takenOf = (a: PanelAccount) =>
  a.profiles.filter((f) => f.access).length;
export const memberText = (m: Member) => m.name + ", " + m.email;
/** Nombre de la variante de stock según los planes que la usan */
export function poolText(d: PanelData, product: string, pool: string) {
  const plans = d.products.find((p) => p.id === product)?.plans ?? [];
  if (new Set(plans.map((v) => v.pool)).size < 2) return "";
  return (
    plans
      .filter((v) => v.pool === pool)
      .map((v) => v.label)
      .join(", ") || pool
  );
}

export function Confirmar({ q, close }: { q: Question; close: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={q.title} close={close}>
      <p>{q.copy}</p>
      <div className="row">
        <button
          className={"btn " + (q.danger ? "danger" : "main")}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await q.run();
            close();
          }}
        >
          {q.action}
        </button>
        <button className="btn" onClick={close}>
          Volver
        </button>
      </div>
    </Modal>
  );
}

export function descargar(name: string, rows: (string | number)[][]) {
  // Una celda que empieza con un signo podría ejecutarse como fórmula en Excel
  const cell = (v: string | number) =>
    typeof v === "number"
      ? v
      : '"' + v.replace(/^[=+\-@\t]/, "'$&").replaceAll('"', '""') + '"';
  const url = URL.createObjectURL(
    new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(";")).join("\r\n")], {
      type: "text/csv",
    }),
  );
  const a = Object.assign(document.createElement("a"), {
    href: url,
    download: name,
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
