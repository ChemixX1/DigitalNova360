/**
 * La API de la tienda con los datos de la demostración, dentro de la pestaña de quien la abre.
 * Nadie ve lo que hace otro, y al cerrar la pestaña todo vuelve al inicio
 */
import { setupApi } from "../server/api.mjs";
import { demoKey, seedDemo } from "../server/demo.mjs";

// El nombre de este archivo cambia en cada compilación, así no se abren datos de una anterior
const lugar = "n360:muestra:" + import.meta.url;
function recupera() {
  try {
    const { sesion, datos } = JSON.parse(sessionStorage.getItem(lugar));
    return {
      sesion,
      datos: Uint8Array.from(atob(datos), (c) => c.charCodeAt(0)),
    };
  } catch {
    return { sesion: "" };
  }
}
let { sesion, datos } = recupera();
const { app, core, db } = setupApi({
  path: datos,
  demo: true,
  adminKey: demoKey,
});
if (!datos) {
  await seedDemo(core);
  // Se ve como la tienda de hoy: sin combos y agotado lo que aún no tiene cuentas. Las pruebas la piden surtida
  if (!sessionStorage.getItem("n360:surtida"))
    db.exec(
      "UPDATE combos SET enabled=0; DELETE FROM profiles WHERE id NOT IN (SELECT profile FROM accesses WHERE profile IS NOT NULL)",
    );
}
core.sweep();

// Al volver a cargar la página se sigue donde se estaba
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  const bytes = db.copia();
  let texto = "";
  for (let i = 0; i < bytes.length; i += 8192)
    texto += String.fromCharCode(...bytes.subarray(i, i + 8192));
  try {
    sessionStorage.setItem(
      lugar,
      JSON.stringify({ sesion, datos: btoa(texto) }),
    );
  } catch {
    return;
  }
});

export const atiende = (url, { method = "GET", headers, body } = {}) =>
  new Promise((listo) => {
    const h = Object.fromEntries(new Headers(headers));
    const q = {
      method,
      path: url.pathname.slice(4),
      headers: { ...h, cookie: "nova=" + sesion },
      body: body && JSON.parse(body),
      is: (tipo) => h["content-type"] === tipo,
    };
    let estado = 200;
    const r = {
      setHeader() {},
      status: (n) => ((estado = n), r),
      json: (valor) =>
        listo(new Response(JSON.stringify(valor), { status: estado })),
      cookie: (_, valor) => (sesion = valor),
      clearCookie: () => (sesion = ""),
    };
    app(q, r);
  });
