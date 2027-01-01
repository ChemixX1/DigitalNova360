/**
 * Íconos de Iconify. Los apartados usan Phosphor, con licencia MIT, y las
 * acciones Solar de 480 Design, con licencia CC BY 4.0. Los nombres están en
 * https://icon-sets.iconify.design/ph y https://icon-sets.iconify.design/solar
 */
import type { Tono } from "./fondo";
import Tienda from "icono:ph/storefront-fill";
import Streaming from "icono:ph/popcorn-fill";
import Musica from "icono:ph/music-notes-fill";
import Cursos from "icono:ph/graduation-cap-fill";
import Edicion from "icono:ph/palette-fill";
import Inteligencia from "icono:ph/robot-fill";
import Recursos from "icono:ph/package-fill";
import Billetera from "icono:ph/wallet-fill";
import Pedidos from "icono:ph/shopping-bag-open-fill";
import Combos from "icono:ph/stack-fill";
import Favoritos from "icono:ph/heart-fill";
import Comunidad from "icono:ph/chats-circle-fill";
import Foro from "icono:ph/chat-teardrop-text-fill";
import Soporte from "icono:ph/headset-fill";
import Ayuda from "icono:ph/question-fill";
import Avisos from "icono:ph/bell-ringing-fill";
import Revender from "icono:ph/rocket-launch-fill";

// Acciones
export { default as ArrowLeft } from "icono:arrow-left-linear";
export { default as ArrowRight } from "icono:arrow-right-linear";
export { default as ArrowUp } from "icono:arrow-up-linear";
export { default as Bell } from "icono:bell-linear";
export { default as Check } from "icono:check-linear";
export { default as ChevronDown } from "icono:alt-arrow-down-linear";
export { default as ChevronLeft } from "icono:alt-arrow-left-linear";
export { default as ChevronRight } from "icono:alt-arrow-right-linear";
export { default as CircleUser } from "icono:user-circle-linear";
export { default as Copy } from "icono:copy-linear";
export { default as Eye } from "icono:eye-linear";
export { default as EyeOff } from "icono:eye-closed-linear";
export { default as Headphones } from "icono:headphones-round-sound-linear";
export { default as Heart } from "icono:heart-linear";
export { default as Help } from "icono:question-circle-linear";
export { default as LifeBuoy } from "icono:help-linear";
export { default as Lock } from "icono:lock-keyhole-minimalistic-linear";
export { default as LogOut } from "icono:logout-2-linear";
export { default as Mail } from "icono:letter-linear";
export { default as Menu } from "icono:hamburger-menu-linear";
export { default as Message } from "icono:chat-round-line-linear";
export { default as Minus } from "icono:minus-linear";
export { default as Moon } from "icono:moon-linear";
export { default as Opinion } from "icono:chat-round-like-linear";
export { default as Pencil } from "icono:pen-2-linear";
export { default as CartPlus } from "icono:cart-plus-linear";
export { default as Phone } from "icono:phone-rounded-linear";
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
export { default as Users } from "icono:users-group-rounded-linear";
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
export { default as WhatsApp } from "icono:ph/whatsapp-logo-fill";
export { default as Grupo } from "icono:ph/users-three-fill";
export { default as Ingreso } from "icono:ph/user-circle-fill";
export { default as Monedas } from "icono:ph/coins-bold";

// Mandos del anuncio
export { default as Pausa } from "icono:ph/pause-fill";
export { default as Sigue } from "icono:ph/play-fill";
export { default as Sonido } from "icono:ph/speaker-high-fill";
export { default as SinSonido } from "icono:ph/speaker-slash-fill";

// Cómo se ordena el catálogo, de contorno
export { default as Destaca } from "icono:crown-minimalistic-linear";
export { default as Vendidos } from "icono:graph-up-linear";
export { default as Sube } from "icono:tag-price-linear";
export { default as Baja } from "icono:medal-ribbon-linear";

/** Cada apartado con su ícono y su color */
export const apartados = {
  tienda: [Tienda, "lima"],
  streaming: [Streaming, "rojo"],
  musica: [Musica, "rojo"],
  cursos: [Cursos, "naranja"],
  edicion: [Edicion, "lima"],
  "inteligencia-artificial": [Inteligencia, "lima"],
  recursos: [Recursos, "verde"],
  billetera: [Billetera, "verde"],
  pedidos: [Pedidos, "lima"],
  combos: [Combos, "ambar"],
  favoritos: [Favoritos, "rosa"],
  comunidad: [Comunidad, "rosa"],
  foro: [Foro, "lima"],
  soporte: [Soporte, "turquesa"],
  ayuda: [Ayuda, "ambar"],
  avisos: [Avisos, "lima"],
  revender: [Revender, "naranja"],
} satisfies Record<string, [typeof Tienda, Tono]>;
export type IconName = keyof typeof apartados;

/** Ícono suelto con el color de su apartado */
export function Insignia({ name }: { name: IconName }) {
  const [Icono, tono] = apartados[name];
  return <Icono className={"insignia t-" + tono} />;
}
