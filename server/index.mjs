/**
 * Arranca la tienda. Con --production sirve lo compilado y con --demo usa datos ficticios en memoria.
 *
 * PORT y HOST: dónde escucha
 * NOVA_HTTPS=1: cookies seguras y HSTS, hace falta al publicar con https
 * NOVA_PROXY: cuántos proxies tiene delante
 * NOVA_ADMIN_KEY y NOVA_SECRET_KEY: reemplazan a .data/panel.txt y a .data/cifrado.txt
 *
 * Respalda .data completa y en privado: sin cifrado.txt no se recuperan las contraseñas guardadas.
 */
import express from "express";
import helmet from "helmet";
import { randomBytes } from "node:crypto";
import { mkdirSync, existsSync, writeFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "node:http";
import { setupApi } from "./api.mjs";
import { seedDemo, demoKey } from "./demo.mjs";

const prod = process.argv.includes("--production");
const demo = process.argv.includes("--demo");
const port = Number(process.env.PORT || (demo ? 5362 : prod ? 5360 : 5361));
// La demostración nunca se publica: usa claves conocidas
const host = demo ? "127.0.0.1" : process.env.HOST || "127.0.0.1";
const dir = resolve(".data");

function savedKey(name, env) {
  if (process.env[env]) return process.env[env];
  mkdirSync(dir, { recursive: true });
  const file = resolve(dir, name);
  if (!existsSync(file))
    writeFileSync(file, randomBytes(22).toString("base64url"), {
      mode: 0o600,
      flag: "wx",
    });
  return readFileSync(file, "utf8").trim();
}

const { app: api, core } = setupApi(
  demo
    ? { demo, adminKey: process.env.NOVA_ADMIN_KEY || demoKey }
    : {
        path: resolve(dir, "nova360.sqlite"),
        adminKey: savedKey("panel.txt", "NOVA_ADMIN_KEY"),
        secret: savedKey("cifrado.txt", "NOVA_SECRET_KEY"),
        secure: process.env.NOVA_HTTPS === "1",
      },
);
if (demo) await seedDemo(core);

const sweep = () => {
  try {
    const done = core.sweep();
    if (done.released || done.renewed)
      console.log("Vencimientos  " + JSON.stringify(done));
  } catch (e) {
    console.error("No se pudieron revisar los vencimientos", e);
  }
};
sweep();
setInterval(sweep, 60000).unref();

const app = express();
const server = createServer(app);
app.disable("x-powered-by");
if (process.env.NOVA_PROXY)
  app.set("trust proxy", Number(process.env.NOVA_PROXY));
app.use(
  helmet({
    strictTransportSecurity: process.env.NOVA_HTTPS === "1",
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
server.listen(port, host, () => {
  console.log("Digital Nova360  http://" + host + ":" + port);
  if (demo)
    console.log(
      "Panel de demostración  clave " +
        (process.env.NOVA_ADMIN_KEY ? "definida por entorno" : demoKey),
    );
});
