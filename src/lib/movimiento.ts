type Red = { saveData?: boolean; effectiveType?: string };

/** Quien pide menos movimiento ve todo en su sitio desde el principio */
export const quieto = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Con una conexión lenta o en ahorro de datos quedan las imágenes fijas */
export function conexionLenta() {
  const red = (navigator as { connection?: Red }).connection;
  return red?.saveData || /[23]g/.test(red?.effectiveType ?? "");
}
