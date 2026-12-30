import { departmentFor } from "./catalog";
import { createContext, useContext } from "react";
export type Ad = {
  id: string;
  slot: "portada" | "modal" | "panel";
  title: string;
  copy: string;
  cta: string;
  href: string;
  enabled: boolean;
  art: "regalo" | "nova" | "arte";
  start: string;
  end: string;
  priority: number;
  repeat: "sesion" | "visita";
  revision: number;
};
export type Plan = {
  label: string;
  price: number;
  stock: number | null;
  days: number;
};
export type Product = {
  id: string;
  category: string;
  name: string;
  art: string;
  sales: number;
  description: string;
  plans: Plan[];
  renew: boolean;
};
export type Order = {
  id: number;
  product: string;
  variant: number;
  price: number;
  created: number;
  status: string;
  renewal: number | null;
};
export type Ticket = {
  id: number;
  subject: string;
  body: string;
  reply: string | null;
  created: number;
};
export type Store = {
  items: Product[];
  ads: Ad[];
  orders: Order[];
  reviews: { product: string; rating: number; body: string; name: string }[];
  deposits: { id: number; amount: number; created: number }[];
  tickets: Ticket[];
  admin: boolean;
  user: { name: string; id: number; email: string; balance: number } | null;
};
export type PanelData = { ads: Ad[]; orders: Order[]; tickets: Ticket[] };
export type Post = {
  id: number;
  name: string;
  body: string;
  subject: string;
  channel: string;
  parent: number | null;
  created: number;
};
export type Popup =
  | "login"
  | "register"
  | "how"
  | "menu"
  | "filters"
  | "account"
  | "more"
  | "money"
  | "search"
  | "alerts"
  | null;
type Context = {
  data: Store;
  go: (url: string) => void;
  open: (popup: Popup) => void;
  notify: (m: string) => void;
  money: (amount: number) => string;
  unit: string;
  favorite: (id: string) => void;
  favs: string[];
  save: (url: string, body: object, msg?: string) => Promise<boolean>;
  busy: boolean;
  reload: () => Promise<void>;
  theme: string;
  toggleTheme: () => void;
};
export const AppContext = createContext<Context | null>(null);
export const useShop = () => useContext(AppContext)!;
export const current = () =>
  location.pathname + location.search + location.hash;
export async function api<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Nova": "1" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const value = await res.json();
  if (!res.ok)
    throw new Error(value.error || "No se pudo conectar con la tienda");
  return value;
}
export function read(k: string, fallback = "", session = false) {
  try {
    return (
      (session ? sessionStorage : localStorage).getItem("nv:" + k) ?? fallback
    );
  } catch {
    return fallback;
  }
}
export function write(k: string, v: string, session = false) {
  try {
    (session ? sessionStorage : localStorage).setItem("nv:" + k, v);
  } catch {
    return;
  }
}
export const dateText = (n: number) =>
  new Date(n).toLocaleString("es-ES", {
    dateStyle: "short",
    timeStyle: "short",
  });
export const fields = (f: HTMLFormElement) =>
  Object.fromEntries(new FormData(f));
export const instant = (p: Product) => p.plans[0].stock !== null;
export const ready = (p: Plan) => p.price > 0 && p.stock !== 0;
export const planOf = (p: Product) =>
  p.plans.filter(ready).sort((a, b) => a.price - b.price)[0] || p.plans[0];
export const searchKey = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f\s-]/g, "");
export function findItems(items: Product[], q: string) {
  return items.filter((p) =>
    searchKey(
      [p.name, p.category, departmentFor(p.category)?.name, p.description].join(
        " ",
      ),
    ).includes(searchKey(q)),
  );
}
export const productLink = (p: Product) => "/producto/" + p.id;
export const titleOf = (a: Ad) => a.title.split("|").join(" ");
export const whatsapp =
  "https://wa.me/51935268806?text=Hola%2C%20necesito%20ayuda";

export const tidy = (s: string) =>
  s
    .replace(/[·•]|\.(?=\s)/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[. …]+$/g, "");
export const formatAd = (ad: Ad): Ad => ({
  ...ad,
  title: tidy(ad.title.replace(",|", "|")),
  copy: tidy(ad.copy),
  cta: tidy(ad.cta),
});
