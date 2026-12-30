import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";
process.env.NOVA_TEST_KEY ||= randomBytes(24).toString("base64url");
const url = "http://127.0.0.1:15360";
export default defineConfig({
  testDir: "./e2e",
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
    command: "node server/index.mjs --production --test-store",
    url,
    timeout: 25000,
    env: { PORT: "15360", NOVA_ADMIN_KEY: process.env.NOVA_TEST_KEY },
  },
});
