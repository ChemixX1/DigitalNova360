/** Responde en el navegador lo que la tienda le pide a /api. Va antes que ella, ver vite.config.js */
const servidor = import("./servidor.mjs");
const pide = window.fetch;

window.fetch = async (pedido, opciones) => {
  const url = new URL(pedido, location.href);
  if (url.origin !== location.origin || !url.pathname.startsWith("/api/"))
    return pide(pedido, opciones);
  return (await servidor).atiende(url, opciones);
};
