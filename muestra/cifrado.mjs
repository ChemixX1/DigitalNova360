/** En lugar de server/cifrado.mjs: los datos son ficticios y no salen del navegador, no hay qué proteger */
export const random = (n = 32) =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
export const digest = (v) => String(v);
export const same = (a, b) => a === b;
export const hashOf = async (password, salt) => salt + password;
export const createVault = () => ({
  seal: (text) => String(text || ""),
  open: (text) => text || "",
});
