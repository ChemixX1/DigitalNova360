import js from "@eslint/js";
import ts from "typescript-eslint";
import globals from "globals";
export default ts.config(
  {
    ignores: [
      "dist/**",
      "muestra/dist/**",
      "node_modules/**",
      ".data/**",
      "movil/.herramientas/**",
      "movil/.trabajo/**",
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ["**/*.mjs"], languageOptions: { globals: globals.node } },
  {
    files: ["src/**/*.{ts,tsx}", "muestra/**/*.mjs"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["e2e/**/*.mjs", "scripts/**/*.mjs"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
);
