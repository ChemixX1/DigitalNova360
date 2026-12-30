import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

export const HOUR = 36e5;
export const DAY = 24 * HOUR;
export const random = (n = 32) => randomBytes(n).toString("hex");
export const digest = (v) => createHash("sha256").update(v).digest("hex");
export const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { codeHttp: status });
};

// Perú no cambia de hora, así que los cortes de día y de mes usan UTC-5 fijo
const LIMA = -5 * HOUR;
export const dayStart = (t) => Math.floor((t + LIMA) / DAY) * DAY - LIMA;
export const monthStart = (t) => {
  const d = new Date(t + LIMA);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - LIMA;
};

// Claves, PIN y entregas se guardan cifrados con AES-256-GCM
export function createVault(secret) {
  const key = createHash("sha256").update(secret).digest();
  return {
    seal(text) {
      if (!text) return "";
      const iv = randomBytes(12);
      const c = createCipheriv("aes-256-gcm", key, iv);
      const body = Buffer.concat([c.update(String(text), "utf8"), c.final()]);
      return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
    },
    open(blob) {
      if (!blob) return "";
      const raw = Buffer.from(blob, "base64");
      const d = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
      d.setAuthTag(raw.subarray(12, 28));
      return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString(
        "utf8",
      );
    },
  };
}

// Apps que puede reenviar el teléfono. El paquete lo informa Android, no el texto del aviso
export const paymentApps = {
  yape: {
    name: "Yape",
    currency: "PEN",
    packages: ["com.bcp.innovacxion.yapeapp"],
    money: /S\/\.?\s*(\d[\d.,]*)/gi,
  },
  binance: {
    name: "Binance",
    currency: "USDT",
    packages: ["com.binance.dev"],
    money: /(\d[\d.,]*)\s*USDT/gi,
  },
  paypal: {
    name: "PayPal",
    currency: "USD",
    packages: ["com.paypal.android.p2pmobile", "com.paypal.merchant.client"],
    money: /(?:US)?\$\s*(\d[\d.,]*)|(\d[\d.,]*)\s*(?:USD|US\$)/gi,
  },
};
export const appOf = (value) =>
  Object.keys(paymentApps).find(
    (id) => id === value || paymentApps[id].packages.includes(value),
  );

// Devuelve centavos exactos, o null si el número es ambiguo
export function readMoney(raw) {
  let s = raw.replace(/[.,]+$/, "");
  const comma = s.lastIndexOf(","),
    dot = s.lastIndexOf(".");
  if (comma >= 0 && dot >= 0)
    s =
      comma > dot
        ? s.replaceAll(".", "").replace(",", ".")
        : s.replaceAll(",", "");
  else if (comma >= 0)
    s = /^\d+,\d{1,2}$/.test(s)
      ? s.replace(",", ".")
      : /^\d{1,3}(,\d{3})+$/.test(s)
        ? s.replaceAll(",", "")
        : "";
  else if (/\.\d{3}$/.test(s)) s = "";
  const n = Number(s) * 100;
  if (!s || !Number.isFinite(n) || n <= 0 || Math.abs(n - Math.round(n)) > 1e-6)
    return null;
  return Math.round(n);
}

const incoming =
  /te\s+(?:ha\s+)?(?:envi|yape)|recibi|recibido|receiv|sent you|acredita/i;
const outgoing =
  /yapeaste|enviaste|has enviado|pagaste|you (?:sent|paid)|retir|withdraw/i;
const hidden =
  /(?:sensitive|sensible|confidencial).*(?:hidden|ocult)|(?:hidden|ocult).*(?:sensitive|sensible)/i;

// Yape: «Yape! ANA PEREZ te envió un pago por S/ 35. El cód. de seguridad es: 123»
export function readPayment(app, text) {
  const clean = String(text).replace(/\s+/g, " ").trim();
  const result = { amount: null, code: null, payer: "", state: "ilegible" };
  if (!clean || hidden.test(clean)) return { ...result, state: "oculto" };
  const sums = [...clean.matchAll(paymentApps[app].money)].map(
    (m) => m[1] ?? m[2],
  );
  if (!sums.length) return { ...result, state: "ignorado" };
  if (outgoing.test(clean) && !incoming.test(clean))
    return { ...result, state: "ignorado" };
  const payer =
    clean.match(
      /(?:yape!?\s+)?([^!:$\d]{2,60}?)\s+(?:te\s+(?:ha\s+)?(?:envi|yape)|sent you)/i,
    ) || clean.match(/\s(?:de|from)\s+([^.,:$\d]{2,60})/i);
  result.payer = payer?.[1].trim() ?? "";
  if (app === "yape")
    result.code =
      clean.match(
        /c[oó]d(?:igo|\.)?\s*(?:de\s*)?seguridad\D{0,8}(\d{3})(?!\d)/i,
      )?.[1] ?? null;
  // Dos montos distintos en un mismo aviso los revisa una persona
  const amounts = new Set(sums.map(readMoney));
  if (amounts.size !== 1 || amounts.has(null) || !incoming.test(clean))
    return result;
  return { ...result, amount: [...amounts][0], state: "libre" };
}
