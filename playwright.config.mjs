import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";
// Con npm run test:muestra se prueba la versión sin servidor que va a Vercel
const muestra = process.env.npm_lifecycle_event === "test:muestra";
process.env.NOVA_TEST_KEY ||= muestra
  ? "demo-nova360"
  : randomBytes(24).toString("base64url");
const url = "http://127.0.0.1:15360";
export default defineConfig({
  testDir: "./e2e",
  grepInvert: muestra ? /@servidor/ : undefined,
  workers: 1,
  timeout: 30000,
  reporter: "list",
  outputDir: "./test-results",
  use: {
    baseURL: url,
    browserName: "chromium",
    viewport: { width: 1440, height: 950 },
    reducedMotion: "reduce",
    locale: "es-PE",
  },
  webServer: {
    command: muestra
      ? "npx vite preview --mode muestra --host 127.0.0.1 --port 15360 --strictPort"
      : "node server/index.mjs --production --demo",
    url,
    timeout: 25000,
    env: { PORT: "15360", NOVA_ADMIN_KEY: process.env.NOVA_TEST_KEY },
  },
});
