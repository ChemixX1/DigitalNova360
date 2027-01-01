import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Convierte cada ícono usado de Iconify en un componente. Sin juego sale de Solar
 * y con él del que se pida: "icono:bell-linear", "icono:ph/popcorn-fill".
 * Queda dentro de la compilación, así la tienda no le pide nada a otro servidor
 */
function iconos() {
  const juegos = {};
  return {
    name: "iconos",
    resolveId: (id) => (id.startsWith("icono:") ? "\0" + id : null),
    load(id) {
      if (!id.startsWith("\0icono:")) return null;
      const [name, set = "solar"] = id.slice(7).split("/").reverse();
      const juego = (juegos[set] ??= JSON.parse(
        readFileSync(
          fileURLToPath(import.meta.resolve(`@iconify-json/${set}/icons.json`)),
          "utf8",
        ),
      ));
      const icon =
        juego.icons[name] ?? juego.icons[juego.aliases?.[name]?.parent];
      if (!icon) this.error(`El juego ${set} no tiene el ícono ${name}`);
      const { width = 24, height = 24 } = juego;
      return `import { jsx } from "react/jsx-runtime";
const dibujo = { __html: ${JSON.stringify(icon.body)} };
export default (props) => jsx("svg", { viewBox: "0 0 ${width} ${height}", "aria-hidden": true, ...props, dangerouslySetInnerHTML: dibujo });`;
    },
  };
}

/** La muestra es la tienda completa sin servidor: cambia lo que solo existe en Node y responde en el navegador */
function muestra() {
  const en = (archivo) =>
    fileURLToPath(new URL("muestra/" + archivo, import.meta.url));
  return {
    name: "muestra",
    config: () => ({
      build: { outDir: "muestra/dist" },
      resolve: {
        alias: {
          express: en("express.mjs"),
          "node:fs": en("archivos.mjs"),
          "node:sqlite": en("sqlite.mjs"),
          "./cifrado.mjs": en("cifrado.mjs"),
        },
      },
    }),
    transformIndexHtml: {
      order: "pre",
      handler: () => [
        { tag: "script", attrs: { type: "module", src: "/muestra/red.mjs" } },
      ],
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "vercel.json",
        source: readFileSync(en("vercel.json")),
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [iconos(), react(), mode === "muestra" && muestra()],
  server: {
    fs: {
      deny: [
        "**/.data/**",
        "**/.env*",
        "**/.git/**",
        "**/server/**",
        "**/*.sqlite*",
        "**/*.log",
      ],
    },
  },
}));
