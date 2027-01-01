import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

// Todo lo que cifra o compara claves. La muestra lo cambia por muestra/cifrado.mjs
const derive = promisify(scrypt);
export const random = (n = 32) => randomBytes(n).toString("hex");
export const digest = (v) => createHash("sha256").update(v).digest("hex");
export const same = (a, b) => timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const hashOf = (password, salt) => derive(password, salt, 64);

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
