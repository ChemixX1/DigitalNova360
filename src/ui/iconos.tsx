/**
 * Íconos de Iconify, juego Solar de 480 Design con licencia CC BY 4.0.
 * Los nombres disponibles están en https://icon-sets.iconify.design/solar
 */
import type { Tono } from "./fondo";
import Tienda from "icono:bag-smile-bold-duotone";
import Streaming from "icono:tv-bold-duotone";
import Musica from "icono:music-notes-bold-duotone";
import Cursos from "icono:square-academic-cap-bold-duotone";
import Edicion from "icono:clapperboard-edit-bold-duotone";
import Inteligencia from "icono:cpu-bolt-bold-duotone";
import Recursos from "icono:folder-with-files-bold-duotone";
import Billetera from "icono:wallet-money-bold-duotone";
import Pedidos from "icono:box-bold-duotone";
import Combos from "icono:layers-bold-duotone";
import Favoritos from "icono:heart-bold-duotone";
import Comunidad from "icono:chat-round-dots-bold-duotone";
import Foro from "icono:chat-square-like-bold-duotone";
import Soporte from "icono:headphones-round-sound-bold-duotone";
import Ayuda from "icono:question-circle-bold-duotone";
import Avisos from "icono:bell-bing-bold-duotone";
import Cuenta from "icono:user-rounded-bold-duotone";
import Revender from "icono:shop-2-bold-duotone";

// Acciones
export { default as ArrowLeft } from "icono:arrow-left-linear";
export { default as ArrowRight } from "icono:arrow-right-linear";
export { default as Bell } from "icono:bell-linear";
export { default as Check } from "icono:check-linear";
export { default as ChevronDown } from "icono:alt-arrow-down-linear";
export { default as ChevronLeft } from "icono:alt-arrow-left-linear";
export { default as ChevronRight } from "icono:alt-arrow-right-linear";
export { default as Copy } from "icono:copy-linear";
export { default as Eye } from "icono:eye-linear";
export { default as EyeOff } from "icono:eye-closed-linear";
export { default as Heart } from "icono:heart-linear";
export { default as Help } from "icono:question-circle-linear";
export { default as LogOut } from "icono:logout-2-linear";
export { default as Menu } from "icono:hamburger-menu-linear";
export { default as Message } from "icono:chat-round-line-linear";
export { default as Minus } from "icono:minus-linear";
export { default as Moon } from "icono:moon-linear";
export { default as Opinion } from "icono:chat-round-like-linear";
export { default as Pencil } from "icono:pen-2-linear";
export { default as Plus } from "icono:add-linear";
export { default as Refresh } from "icono:refresh-linear";
export { default as Search } from "icono:magnifer-linear";
export { default as Send } from "icono:plain-2-linear";
export { default as ShoppingCart } from "icono:cart-large-2-linear";
export { default as Store } from "icono:shop-2-linear";
export { default as Bag } from "icono:bag-smile-linear";
export { default as Sun } from "icono:sun-2-linear";
export { default as Tag } from "icono:ticket-sale-linear";
export { default as Trash } from "icono:trash-bin-minimalistic-linear";
export { default as User } from "icono:user-rounded-linear";
export { default as UserPlus } from "icono:user-plus-rounded-linear";
export { default as Wallet } from "icono:wallet-money-linear";
export { default as X } from "icono:close-linear";

// Llenos: lo que está activo o merece atención
export { default as BagFull } from "icono:bag-smile-bold";
export { default as BoltFull } from "icono:bolt-bold";
export { default as ClockFull } from "icono:clock-circle-bold";
export { default as HeartFull } from "icono:heart-bold";
export { default as StoreFull } from "icono:shop-2-bold";
export { default as UserFull } from "icono:user-rounded-bold";
export { default as WalletFull } from "icono:wallet-money-bold";

/** Cada apartado con su ícono y su color */
export const apartados = {
  tienda: [Tienda, "azul"],
  streaming: [Streaming, "rojo"],
  musica: [Musica, "rojo"],
  cursos: [Cursos, "naranja"],
  edicion: [Edicion, "cian"],
  "inteligencia-artificial": [Inteligencia, "cian"],
  recursos: [Recursos, "verde"],
  billetera: [Billetera, "verde"],
  pedidos: [Pedidos, "azul"],
  combos: [Combos, "ambar"],
  favoritos: [Favoritos, "rosa"],
  comunidad: [Comunidad, "rosa"],
  foro: [Foro, "cian"],
  soporte: [Soporte, "turquesa"],
  ayuda: [Ayuda, "ambar"],
  avisos: [Avisos, "azul"],
  cuenta: [Cuenta, "cian"],
  revender: [Revender, "naranja"],
} satisfies Record<string, [typeof Tienda, Tono]>;
export type IconName = keyof typeof apartados;

/** Ícono blanco sobre el color de su apartado */
export function Insignia({ name }: { name: IconName }) {
  const [Icono, tono] = apartados[name];
  return (
    <span className={"insignia pantalla t-" + tono}>
      <Icono />
    </span>
  );
}
