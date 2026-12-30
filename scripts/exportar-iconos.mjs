import { chromium } from "playwright";
import { readFile, mkdir, writeFile, copyFile } from "node:fs/promises";
import { join } from "node:path";

const files = [
  ["tienda", "Tienda"],
  ["streaming", "Streaming"],
  ["musica", "Música"],
  ["inteligencia-artificial", "IA"],
  ["edicion", "Edición"],
  ["cursos", "Cursos"],
  ["recursos", "Recursos"],
  ["favoritos", "Favoritos"],
  ["billetera", "Billetera"],
  ["pedidos", "Pedidos"],
  ["comunidad", "Comunidad"],
  ["foro", "Foro"],
  ["avisos", "Avisos"],
  ["soporte", "Soporte"],
  ["ayuda", "Ayuda"],
];
const dest = "exportacion";
for (const dir of ["SVG", "PNG"])
  await mkdir(join(dest, dir), { recursive: true });

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 840, height: 510 },
  });
  await page.setContent(`<!doctype html><html lang="es"><meta charset="utf-8"><style>
    * { box-sizing:border-box }
    body { margin:0; padding:25px 35px; font-family:"Segoe UI",sans-serif; color:#171521; background:#faf9ff }
    header { display:flex; align-items:center; justify-content:space-between; padding-bottom:17px }
    strong { font-size:24px; letter-spacing:-1px } strong span {color:#6747f9}
    small { font-size:14px; font-weight:600; color:#625b77 }
    main { display:grid; grid-template-columns:repeat(5,1fr); gap:10px }
    figure { display:grid; place-items:center; gap:6px; background:white; padding:15px 0; border:1px solid #e8e5f3; border-radius:19px; margin:0 }
    figcaption { font-size:14px; font-weight:600 }
  </style><header><strong>Digital Nova<span>360</span></strong><small>Catálogo y servicios</small></header><main></main></html>`);
  for (const [file, label] of files) {
    const path = join("public", "iconos", file + ".svg");
    const svg = await readFile(path, "base64");
    await copyFile(path, join(dest, "SVG", file + ".svg"));
    const image = await page.evaluate(
      async ({ svg, label }) => {
        const el = document.createElement("figure");
        const img = new Image(68, 68);
        img.src = "data:image/svg+xml;base64," + svg;
        await img.decode();
        const caption = document.createElement("figcaption");
        caption.textContent = label;
        el.append(img, caption);
        document.querySelector("main").append(el);
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 512;
        canvas.getContext("2d").drawImage(img, 0, 0, 512, 512);
        return canvas.toDataURL("image/png").split(",")[1];
      },
      { svg, label },
    );
    await writeFile(
      join(dest, "PNG", file + ".png"),
      Buffer.from(image, "base64"),
    );
  }
  await page.screenshot({ path: join(dest, "Vista.png"), fullPage: true });
} finally {
  await browser.close();
}
