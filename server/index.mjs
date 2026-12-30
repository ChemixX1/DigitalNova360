import { setupApi } from "./api.mjs";
import express from "express";
import helmet from "helmet";
import { randomBytes } from "node:crypto";
import { mkdirSync, existsSync, writeFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "node:http";

const prod = process.argv.includes("--production");
const isolated = process.argv.includes("--test-store");
const port = Number(process.env.PORT || (prod ? 5360 : 5361));
const dir = resolve(".data");
mkdirSync(dir, { recursive: true });
const keyFile = resolve(dir, "panel.txt");
if (!process.env.NOVA_ADMIN_KEY && !existsSync(keyFile))
  writeFileSync(keyFile, randomBytes(22).toString("base64url"), {
    mode: 0o600,
    flag: "wx",
  });
const { app: api } = setupApi({
  path: isolated ? ":memory:" : resolve(dir, "nova.sqlite"),
  adminKey: process.env.NOVA_ADMIN_KEY || readFileSync(keyFile, "utf8").trim(),
  secure: process.env.NOVA_HTTPS === "1",
});
const app = express(),
  server = createServer(app);
app.disable("x-powered-by");
app.use(
  helmet({
    strictTransportSecurity: false,
    contentSecurityPolicy: prod
      ? { directives: { "upgrade-insecure-requests": null } }
      : false,
  }),
);
app.use("/api", api);
if (prod) {
  app.use(express.static("dist", { index: false }));
  app.get(/.*/, (_, r) => r.sendFile(resolve("dist/index.html")));
} else {
  const { createServer: createVite } = await import("vite");
  const vite = await createVite({
    server: { middlewareMode: true, ws: { server } },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
server.listen(port, "127.0.0.1", () =>
  console.log("Digital Nova360  http://127.0.0.1:" + port),
);
