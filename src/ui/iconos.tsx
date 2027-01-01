/**
 * Íconos de Iconify. Los apartados usan Phosphor, con licencia MIT, y las
 * acciones Solar de 480 Design, con licencia CC BY 4.0. Los nombres están en
 * https://icon-sets.iconify.design/ph y https://icon-sets.iconify.design/solar
 */
import { useId } from "react";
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
export { default as Resell } from "icono:tag-price-linear";
export { default as Search } from "icono:magnifer-linear";
export { default as Send } from "icono:plain-2-linear";
export { default as ShoppingCart } from "icono:cart-large-2-linear";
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
export { default as CircleUserFull } from "icono:user-circle-bold";
export { default as ResellFull } from "icono:tag-price-bold";
export { default as WalletFull } from "icono:wallet-money-bold";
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

/**
 * La tienda que sonríe como la bolsa de Compras, hugeicons:store-01 en Iconify, con licencia MIT.
 * Ese juego no trae los llenos: el de aquí es la misma silueta rellena, con los detalles del color del fondo
 */
const local = {
  cuerpo:
    "M3.5 10v5c0 2.828 0 4.243.879 5.121C5.257 21 6.672 21 9.5 21h5c2.828 0 4.243 0 5.121-.879c.879-.878.879-2.293.879-5.121v-5",
  toldo:
    "M17 7.502a2.5 2.5 0 0 1-5-.002a2.5 2.5 0 0 1-5 0C7 8.88 5.827 10 4.379 10c-.78 0-1.479-.324-1.959-.84c-.825-.884-.294-2.186.394-3.172l.388-.53c.882-1.205 1.323-1.808 1.963-2.133S6.552 3 8.045 3l7.91.001c1.493 0 2.24 0 2.88.326c.64.324 1.08.927 1.962 2.133l.389.53c.688.986 1.22 2.288.394 3.173a2.67 2.67 0 0 1-1.959.839c-1.448 0-2.621-1.12-2.621-2.5",
  sonrisa: "M14.997 17c-.684.607-1.772 1-2.998 1S9.684 17.607 9 17",
  trazo: {
    viewBox: "0 0 24 24",
    "aria-hidden": true,
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    strokeWidth: 1.5,
  },
} as const;
export const Store = () => (
  <svg {...local.trazo}>
    <path d={local.cuerpo} />
    <path d={local.toldo} />
    <path d={local.sonrisa} />
  </svg>
);
export const StoreFull = () => (
  <svg {...local.trazo}>
    <path fill="currentColor" d={local.cuerpo} />
    {/* La orilla del toldo, que lo separa del cuerpo */}
    <path
      stroke="var(--bg)"
      strokeWidth={4.2}
      d="M4.379 10C5.827 10 7 8.88 7 7.5a2.5 2.5 0 0 0 5 0a2.5 2.5 0 0 0 5 .002C17 8.88 18.173 10 19.621 10"
    />
    <path fill="currentColor" d={local.toldo} />
    <path stroke="var(--bg)" d={local.sonrisa} />
  </svg>
);

/**
 * El logo original, logos:whatsapp-icon en Iconify. Cada copia lleva su propio degradado:
 * con uno solo para todas, al esconderse la primera las demás perderían el verde
 */
export function WhatsApp() {
  const id = useId();
  return (
    <svg className="whatsapp" viewBox="0 0 256 258" aria-hidden="true">
      <linearGradient id={id} x1="0" x2="0" y1="1" y2="0">
        <stop stopColor="#1faf38" />
        <stop offset="1" stopColor="#60d669" />
      </linearGradient>
      <path
        fill={`url(#${id})`}
        d="M5.463 127.456c-.006 21.677 5.658 42.843 16.428 61.499L4.433 252.697l65.232-17.104a123 123 0 0 0 58.8 14.97h.054c67.815 0 123.018-55.183 123.047-123.01c.013-32.867-12.775-63.773-36.009-87.025c-23.23-23.25-54.125-36.061-87.043-36.076c-67.823 0-123.022 55.18-123.05 123.004"
      />
      <path
        fill="#fff"
        d="M1.07 127.416c-.007 22.457 5.86 44.38 17.014 63.704L0 257.147l67.571-17.717c18.618 10.151 39.58 15.503 60.91 15.511h.055c70.248 0 127.434-57.168 127.464-127.423c.012-34.048-13.236-66.065-37.3-90.15C194.633 13.286 162.633.014 128.536 0C58.276 0 1.099 57.16 1.071 127.416m40.24 60.376l-2.523-4.005c-10.606-16.864-16.204-36.352-16.196-56.363C22.614 69.029 70.138 21.52 128.576 21.52c28.3.012 54.896 11.044 74.9 31.06c20.003 20.018 31.01 46.628 31.003 74.93c-.026 58.395-47.551 105.91-105.943 105.91h-.042c-19.013-.01-37.66-5.116-53.922-14.765l-3.87-2.295l-40.098 10.513zM96.678 74.148c-2.386-5.303-4.897-5.41-7.166-5.503c-1.858-.08-3.982-.074-6.104-.074c-2.124 0-5.575.799-8.492 3.984c-2.92 3.188-11.148 10.892-11.148 26.561s11.413 30.813 13.004 32.94c1.593 2.123 22.033 35.307 54.405 48.073c26.904 10.609 32.379 8.499 38.218 7.967c5.84-.53 18.844-7.702 21.497-15.139c2.655-7.436 2.655-13.81 1.859-15.142c-.796-1.327-2.92-2.124-6.105-3.716s-18.844-9.298-21.763-10.361c-2.92-1.062-5.043-1.592-7.167 1.597c-2.124 3.184-8.223 10.356-10.082 12.48c-1.857 2.129-3.716 2.394-6.9.801c-3.187-1.598-13.444-4.957-25.613-15.806c-9.468-8.442-15.86-18.867-17.718-22.056c-1.858-3.184-.199-4.91 1.398-6.497c1.431-1.427 3.186-3.719 4.78-5.578c1.588-1.86 2.118-3.187 3.18-5.311c1.063-2.126.531-3.986-.264-5.579c-.798-1.593-6.987-17.343-9.819-23.64"
      />
    </svg>
  );
}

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
