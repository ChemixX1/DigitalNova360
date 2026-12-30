/** Íconos del juego Solar de Iconify, los prepara vite.config.js */
declare module "icono:*" {
  import type { FC, SVGProps } from "react";
  const Icono: FC<SVGProps<SVGSVGElement>>;
  export default Icono;
}
