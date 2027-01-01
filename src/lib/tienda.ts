import { createContext, useContext } from "react";
import type { Ad, Currency, Line, Plan, Product, Store } from "./tipos";

export type Popup = "buscar" | "avisos" | null;
type Shop = {
  data: Store;
  /** La entrada todavía tapa la tienda */
  intro: boolean;
  path: string;
  go: (url: string) => void;
  open: (popup: Popup) => void;
  notify: (text: string, bad?: boolean) => void;
  error: string;
  clearError: () => void;
  money: (cents: number) => string;
  unit: string;
  setUnit: (unit: string) => void;
  theme: string;
  toggleTheme: () => void;
  favs: string[];
  favorite: (id: string) => void;
  cart: Line[];
  setCart: (lines: Line[]) => void;
  busy: boolean;
  reload: () => Promise<void>;
  save: <T = object>(
    url: string,
    body: object,
    done?: string,
  ) => Promise<T | null>;
};
export const ShopContext = createContext<Shop | null>(null);
export const useShop = () => useContext(ShopContext)!;

export async function api<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(
    "/api/" + path,
    body && {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Nova": "1" },
      body: JSON.stringify(body),
    },
  ).catch(() => null);
  const value = await res?.json().catch(() => ({}));
  if (!res?.ok)
    throw new Error(value?.error || "No se pudo conectar con la tienda");
  return value;
}

export function read(key: string, fallback = "", session = false) {
  try {
    return (
      (session ? sessionStorage : localStorage).getItem("n360:" + key) ??
      fallback
    );
  } catch {
    return fallback;
  }
}
export function write(key: string, value: string, session = false) {
  try {
    (session ? sessionStorage : localStorage).setItem("n360:" + key, value);
  } catch {
    return;
  }
}

/** Secciones de la tienda y las categorías que reúne cada una */
export const departments = [
  {
    name: "Plataformas",
    icon: "streaming",
    all: "Ver todas",
    of: ["Streaming", "Música"],
  },
  { name: "Cursos", icon: "cursos", all: "Ver todos", of: ["Cursos"] },
  {
    name: "Herramientas",
    icon: "inteligencia-artificial",
    all: "Ver todas",
    of: ["IA", "Edición y diseño"],
  },
  { name: "Recursos", icon: "recursos", all: "Ver todos", of: ["Recursos"] },
] as const;
export const categories: string[] = departments.flatMap((d) => [...d.of]);
export const departmentOf = (name: string) =>
  departments.find(
    (d) => d.name === name || d.of.some((category) => category === name),
  );
/** Acepta tanto una sección como una categoría */
export const belongsTo = (p: Product, filter: string) =>
  p.category === filter || departmentOf(p.category)?.name === filter;
export const categoryName = (name: string) =>
  name === "IA" ? "Inteligencia artificial" : name;

export const DAY = 864e5;
// El espacio no se corta, así el símbolo no queda solo al final de un renglón
export const soles = (cents: number) =>
  "S/\u00a0" +
  new Intl.NumberFormat("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
// Los pagos se copian con punto decimal, así los aceptan las tres apps
export const plainAmount = (cents: number) => (cents / 100).toFixed(2);
export const payText = (cents: number, currency: Currency) =>
  currency === "PEN"
    ? soles(cents)
    : currency === "USD"
      ? "US$\u00a0" + plainAmount(cents)
      : plainAmount(cents) + " USDT";
export const cents = (value: string) =>
  Math.round(Number(value.replace(",", ".")) * 100);
export const shortDate = (t: number) =>
  new Date(t)
    .toLocaleDateString("es-PE", { day: "numeric", month: "short" })
    .replaceAll(".", "");
export const longDate = (t: number) =>
  new Date(t)
    .toLocaleString("es-PE", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
    .replaceAll(".", "");
export const daysLeft = (ends: number) => Math.ceil((ends - Date.now()) / DAY);
export function leftText(ends: number) {
  const hours = (ends - Date.now()) / 36e5;
  if (hours <= 0) return "Venció";
  if (hours < 24) return "Vence en " + Math.ceil(hours) + " h";
  const n = Math.ceil(hours / 24);
  return "Vence en " + n + " días";
}
export const either = (names: string[]) =>
  new Intl.ListFormat("es", { type: "disjunction" }).format(names);
export const plural = (n: number, one: string, many = one + "s") =>
  n + " " + (n === 1 ? one : many);
export const fields = (form: HTMLFormElement) =>
  Object.fromEntries(new FormData(form)) as Record<string, string>;

export const productUrl = (id: string) => "/producto/" + id;
export type Door = "ingresar" | "registro";
/** Las dos páginas para entrar, llevan en la dirección a cuál se vuelve */
export const doorOf = (url: string) =>
  /^\/(ingresar|registro)(?=\?|$)/.exec(url)?.[1] as Door | undefined;
export const doorUrl = (door: Door, from: string) =>
  "/" + door + (from === "/" ? "" : "?volver=" + encodeURIComponent(from));
/** Un anuncio que lleva a los datos de la cuenta pasa antes por ingresar, y de ahí sigue a su página */
export const adUrl = (ad: Ad, user: unknown) =>
  !user && /^\/(billetera|mis-compras|perfil)(?=[?#]|$)/.test(ad.href)
    ? doorUrl("ingresar", ad.href)
    : ad.href;
/** Solo páginas de la tienda, cualquier otra dirección lleva al inicio */
export const backFrom = (url: string) => {
  const to = new URLSearchParams(url.split("?")[1]).get("volver") ?? "";
  return /^\/(?![/\\])/.test(to) && !doorOf(to) ? to : "/";
};
export const ready = (v: Plan) => v.stock !== 0;
export const mainPlan = (p: Product): Plan | undefined =>
  p.plans.find((v) => ready(v) && v.days >= 25) ??
  p.plans.find(ready) ??
  p.plans[0];
const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f\s+-]/g, "");
export const findItems = (items: Product[], q: string) =>
  items.filter((p) =>
    plain(
      p.name + categoryName(p.category) + p.category + p.description,
    ).includes(plain(q)),
  );
export const adTitle = (a: Ad) => a.title.replaceAll("|", " ");
export const whatsapp = (phone: string, text: string) => {
  const digits = phone.replace(/\D/g, "");
  return (
    "https://wa.me/" +
    (digits.length === 9 ? "51" + digits : digits) +
    "?text=" +
    encodeURIComponent(text)
  );
};
