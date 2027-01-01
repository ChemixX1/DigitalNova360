/** Lo justo de Express para correr server/api.mjs en el navegador */
function Router() {
  const capas = [];
  const agrega =
    (metodo) =>
    (ruta, ...pasos) => {
      if (typeof ruta !== "string") {
        pasos.unshift(ruta);
        ruta = "";
      }
      const claves = [];
      const forma = ruta.replace(/:(\w+)/g, (_, clave) => {
        claves.push(clave);
        return "([^/]+)";
      });
      const patron = new RegExp("^" + forma + (metodo ? "/?$" : "(?=/|$)"));
      for (const paso of pasos) capas.push({ metodo, claves, patron, paso });
    };
  const router = (q, r, sale) => {
    let i = 0;
    const { path } = q;
    const sigue = (error) => {
      q.path = path;
      if (i === capas.length) return sale(error);
      const { metodo, claves, patron, paso } = capas[i++];
      const hallado = (!metodo || metodo === q.method) && patron.exec(path);
      // Los pasos de cuatro parámetros son los que reciben errores
      if (!hallado || (paso.length === 4) !== !!error) return sigue(error);
      q.params = Object.fromEntries(claves.map((c, n) => [c, hallado[n + 1]]));
      if (!metodo) q.path = path.slice(hallado[0].length) || "/";
      const pasa = async () =>
        error ? paso(error, q, r, sigue) : paso(q, r, sigue);
      pasa().catch(sigue);
    };
    sigue();
  };
  return Object.assign(router, {
    use: agrega(),
    get: agrega("GET"),
    post: agrega("POST"),
  });
}
// Los datos ya llegan leídos
const lee = () => (q, r, sigue) => sigue();
export default { Router, json: lee, urlencoded: lee };
