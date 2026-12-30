import { useState } from "react";
import { shortDate, soles } from "../lib/tienda";

/** Barras por día, cada una dice su monto al pasar el cursor o enfocarla, y la tabla repite los datos */
export function Barras({
  title,
  days,
}: {
  title: string;
  days: { day: number; total: number }[];
}) {
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(100, ...days.map((d) => d.total));
  // El eje termina en un número redondo de soles
  const unit = 10 ** Math.floor(Math.log10(top));
  const max = [1, 2, 2.5, 5, 10].map((n) => n * unit).find((n) => n >= top)!;
  return (
    <figure className="chart">
      <figcaption>
        <h2>{title}</h2>
        <span>
          Total <b>{soles(days.reduce((t, d) => t + d.total, 0))}</b>
        </span>
      </figcaption>
      <div className="bars" onMouseLeave={() => setAt(null)}>
        <span className="axis" style={{ bottom: "100%" }}>
          <span>{soles(max)}</span>
        </span>
        <span className="axis" style={{ bottom: "50%" }}>
          <span>{soles(max / 2)}</span>
        </span>
        {days.map((d, i) => (
          <button
            key={d.day}
            type="button"
            aria-label={shortDate(d.day) + ", " + soles(d.total)}
            data-on={at === i || undefined}
            onMouseEnter={() => setAt(i)}
            onFocus={() => setAt(i)}
            onBlur={() => setAt(null)}
          >
            <i style={{ height: (d.total / max) * 100 + "%" }} />
          </button>
        ))}
      </div>
      <div className="bars-x" aria-hidden="true">
        <span>{shortDate(days[0].day)}</span>
        <span>Hoy</span>
      </div>
      <details>
        <summary>Ver como tabla</summary>
        <table>
          <thead>
            <tr>
              <th>Día</th>
              <th className="num">Ventas</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.day}>
                <td>{shortDate(d.day)}</td>
                <td className="num">{soles(d.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export function Cifra({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: string;
  note?: string;
  tone?: "warn" | "bad";
}) {
  return (
    <div className={"stat " + (tone ?? "")}>
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </div>
  );
}
