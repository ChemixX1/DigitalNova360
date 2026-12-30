import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Convierte cada ícono usado del juego Solar de Iconify en un componente:
 * import Bell from "icono:bell-linear". Queda dentro de la compilación,
 * así la tienda no le pide nada a otro servidor
 */
function iconos() {
  let juego;
  return {
    name: "iconos",
    resolveId: (id) => (id.startsWith("icono:") ? "\0" + id : null),
    load(id) {
      if (!id.startsWith("\0icono:")) return null;
      juego ??= JSON.parse(
        readFileSync(
          fileURLToPath(import.meta.resolve("@iconify-json/solar/icons.json")),
          "utf8",
        ),
      );
      const name = id.slice(7);
      const icon =
        juego.icons[name] ?? juego.icons[juego.aliases?.[name]?.parent];
      if (!icon) this.error("El juego Solar no tiene el ícono " + name);
      return `import { jsx } from "react/jsx-runtime";
const dibujo = { __html: ${JSON.stringify(icon.body)} };
export default (props) => jsx("svg", { viewBox: "0 0 24 24", "aria-hidden": true, ...props, dangerouslySetInnerHTML: dibujo });`;
    },
  };
}

export default defineConfig({
  plugins: [iconos(), react()],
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
});
