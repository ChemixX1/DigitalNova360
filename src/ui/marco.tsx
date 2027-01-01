import {
  type CSSProperties,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  categoryName,
  doorUrl,
  findItems,
  longDate,
  mainPlan,
  productUrl,
  read,
  soles,
  useShop,
  whatsapp,
  write,
} from "../lib/tienda";
import type { Popup } from "../lib/tienda";
import { quieto } from "../lib/movimiento";
import { Anticipo, Cartel, Titular, cartelDe, fotoDe } from "./carteles";
import { Nombre } from "./emblema";
import { Artwork, Brand } from "./marca";
import { Avatar, Desplegable, Enlace, Modal, Vacio } from "./piezas";
import {
  ArrowRight,
  ArrowUp,
  Bag,
  BagFull,
  Bell,
  ChevronDown,
  CircleUser,
  Grupo,
  Headphones,
  Heart,
  Ingreso,
  LifeBuoy,
  LogOut,
  Menu,
  Monedas,
  Moon,
  Search,
  ShoppingCart,
  Store,
  StoreFull,
  Sun,
  User,
  UserFull,
  Users,
  Wallet,
  WalletFull,
  WhatsApp,
  X,
} from "./iconos";

const hello = "Hola, tengo una consulta sobre la tienda";

/** Página actual, para marcarla en los menús */
function useHere() {
  const page = useShop().path.split("?")[0];
  return (href: string) => (page === href ? "page" : undefined);
}
/** Las principales, a la vista en la barra. Quien ya revende va directo a su gestor */
function useMain(): [string, string][] {
  const { data } = useShop();
  return [
    ["/", "Tienda"],
    data.user?.active
      ? ["/gestor", "Mi gestor"]
      : ["/revendedores", "Revendedores"],
    ["/comunidad", "Comunidad"],
  ];
}
/** El resto, en el menú de la barra y en el del celular */
const more = [
  ["/mis-compras", "Mis compras", Bag],
  ["/billetera", "Billetera", Wallet],
  ["/favoritos", "Favoritos", Heart],
  ["/soporte", "Soporte", Headphones],
  ["/ayuda", "Centro de ayuda", LifeBuoy],
] as const;
function Tema({ className }: { className: string }) {
  const { theme, toggleTheme } = useShop();
  return (
    <button
      className={"icon " + className}
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Modo claro" : "Modo oscuro"}
    >
      {theme === "dark" ? <Sun /> : <Moon />}
    </button>
  );
}
function Busca({ className }: { className: string }) {
  const { open } = useShop();
  return (
    <button
      className={"icon " + className}
      aria-label="Buscar productos"
      aria-keyshortcuts="Control+K"
      onClick={() => open("buscar")}
    >
      <Search />
    </button>
  );
}
function Salir() {
  const { save, go } = useShop();
  return (
    <button
      onClick={async () => {
        if (await save("exit", {}, "Sesión cerrada")) go("/");
      }}
    >
      <LogOut />
      Cerrar sesión
    </button>
  );
}
function Identidad() {
  const { data, money } = useShop();
  return (
    data.user && (
      <div className="identity">
        <b>{data.user.name}</b>
        <strong>{money(data.user.balance)}</strong>
      </div>
    )
  );
}

/** El sol se vuelve luna y al revés: una sombra tapa el disco y los rayos se recogen */
function Astro() {
  const id = useId();
  return (
    <svg className="astro" viewBox="0 0 24 24" aria-hidden="true">
      <mask id={id}>
        <path fill="#fff" d="M0 0h24v24H0z" />
        <circle className="astro-sombra" cx="16.6" cy="7.6" r="7" />
      </mask>
      <circle
        className="astro-disco"
        cx="12"
        cy="12"
        r="9"
        mask={`url(#${id})`}
      />
      <path
        className="astro-rayos"
        pathLength={1}
        d="M12 4.6V1.8M12 19.4v2.8M4.6 12H1.8M19.4 12h2.8M6.8 6.8l-2-2M17.2 17.2l2 2M6.8 17.2l-2 2M17.2 6.8l2-2"
      />
    </svg>
  );
}

/**
 * El menú baja sobre toda la pantalla, por detrás del logo y de su botón.
 * En el celular no repite lo que ya está en la barra de abajo
 */
function MenuTotal({
  id,
  shown,
  close,
  here,
  unseen,
}: {
  id: string;
  shown: boolean;
  close: () => void;
  here: (href: string) => "page" | undefined;
  unseen: number;
}) {
  const { data, open, theme, toggleTheme, unit, setUnit } = useShop();
  const links = [...useMain(), ...more];
  const paso = (i: number) => ({ "--i": i }) as CSSProperties;
  return (
    <nav
      id={id}
      className="menu-total"
      aria-label="Todas las secciones"
      inert={!shown}
    >
      <div className="menu-lista">
        {links.map(([href, name], i) => (
          <Enlace
            key={href}
            href={href}
            aria-current={here(href)}
            className={
              href === "/mis-compras" || href === "/billetera"
                ? "tablet-up"
                : undefined
            }
            style={paso(i)}
            onClick={close}
          >
            {name}
          </Enlace>
        ))}
        {data.user && (
          <button
            style={paso(links.length)}
            onClick={() => {
              close();
              open("avisos");
            }}
          >
            Avisos
            {unseen > 0 && <i>{unseen}</i>}
          </button>
        )}
      </div>
      <div className="menu-pie">
        <button
          className="icon menu-moneda"
          aria-label={
            unit === "PEN"
              ? "PEN, ver precios en dólares"
              : "USD, ver precios en soles"
          }
          onClick={() => setUnit(unit === "PEN" ? "USD" : "PEN")}
        >
          <Monedas />
          {unit}
        </button>
        <button
          className="icon"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Modo claro" : "Modo oscuro"}
        >
          <Astro />
        </button>
      </div>
    </nav>
  );
}

/** Al ingresar no marca ninguna página ni ofrece ir a donde ya se está */
export function Cabecera({ door }: { door?: boolean }) {
  const { data, path, open, unit, setUnit, money, cart } = useShop();
  const [menu, setMenu] = useState(false);
  const menuId = useId();
  const top = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  // Se esconde al bajar y vuelve apenas se sube. El rebote del final en el iPhone no cuenta
  useEffect(() => {
    let last = scrollY;
    const move = () => {
      const end = document.documentElement.scrollHeight - innerHeight;
      const y = Math.max(0, Math.min(scrollY, end));
      if (Math.abs(y - last) < 6) return;
      top.current!.toggleAttribute("data-oculta", y > last && y > 140);
      last = y;
    };
    addEventListener("scroll", move, { passive: true });
    return () => removeEventListener("scroll", move);
  }, []);
  // Con el menú abierto lo de atrás no recibe el foco y el anuncio en video espera
  useEffect(() => {
    if (!menu) return;
    const rest = [...top.current!.parentElement!.children].filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement &&
        el !== top.current &&
        !el.matches(".toast, dialog"),
    );
    const keys = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
      setMenu(false);
      toggle.current?.focus();
    };
    const close = () => setMenu(false);
    const wide = matchMedia("(min-width: 1081px)");
    rest.forEach((el) => (el.inert = true));
    addEventListener("keydown", keys);
    addEventListener("popstate", close);
    wide.addEventListener("change", close);
    dispatchEvent(new Event("escena"));
    return () => {
      rest.forEach((el) => (el.inert = false));
      removeEventListener("keydown", keys);
      removeEventListener("popstate", close);
      wide.removeEventListener("change", close);
      dispatchEvent(new Event("escena"));
    };
  }, [menu]);
  const at = useHere();
  const here = door ? () => undefined : at;
  const main = useMain();
  const unseen = data.mine?.notices.filter((n) => !n.seen).length ?? 0;
  const count = cart.reduce((t, l) => t + ("plan" in l ? l.qty : 1), 0);
  return (
    <header className="top" ref={top} data-menu={menu || undefined}>
      <i className="filo" />
      <div className="wrap nav">
        <div>
          <Busca className="menu-only tablet-up" />
          <Tema className="menu-only tablet-up" />
          <nav className="desktop-nav" aria-label="Principal">
            {main.map(([href, name]) => (
              <Enlace key={href} href={href} aria-current={here(href)}>
                {name}
              </Enlace>
            ))}
            <Desplegable
              trigger={
                <>
                  Más <ChevronDown />
                </>
              }
            >
              {/* En una pantalla justa no entra en la barra y se muestra aquí */}
              <Enlace
                className="justa"
                href="/comunidad"
                aria-current={here("/comunidad")}
              >
                <Users />
                Comunidad
              </Enlace>
              {more.map(([href, name, Icono]) => (
                <Enlace key={href} href={href} aria-current={here(href)}>
                  <Icono />
                  {name}
                </Enlace>
              ))}
            </Desplegable>
          </nav>
        </div>
        <Enlace
          href="/"
          className="home"
          aria-label="Digital Nova360, ir a la tienda"
          onClick={() => setMenu(false)}
        >
          <Brand lema={false} />
        </Enlace>
        <div>
          <Busca className="wide-only" />
          <Tema className="wide-only phone" />
          {data.user && (
            <button
              className="icon tablet-up"
              onClick={() => open("avisos")}
              aria-label={unseen ? "Avisos, " + unseen + " sin leer" : "Avisos"}
            >
              <Bell />
              {unseen > 0 && <i>{unseen}</i>}
            </button>
          )}
          <Enlace
            className="icon"
            href="/carrito"
            aria-label={count ? "Carrito, " + count + " en total" : "Carrito"}
          >
            <ShoppingCart />
            {count > 0 && <i>{count}</i>}
          </Enlace>
          {data.user && (
            <Enlace
              className="balance"
              href="/billetera"
              aria-label={"Billetera, " + money(data.user.balance)}
            >
              <Wallet />
              <b>{money(data.user.balance)}</b>
            </Enlace>
          )}
          {data.user ? (
            <Desplegable
              end
              name={"Cuenta de " + data.user.name}
              className="account"
              trigger={
                <>
                  <Avatar name={data.user.name} />
                  <span>{data.user.name.split(" ")[0]}</span>
                  <ChevronDown />
                </>
              }
            >
              <Identidad />
              <Enlace href="/perfil">
                <CircleUser />
                Mi cuenta
              </Enlace>
              {more.slice(0, 2).map(([href, name, Icono]) => (
                <Enlace key={href} href={href}>
                  <Icono />
                  {name}
                </Enlace>
              ))}
              <hr />
              <Salir />
            </Desplegable>
          ) : (
            !door && (
              <Enlace
                className="btn main signin"
                href={doorUrl("ingresar", path)}
                aria-label="Ingresar"
              >
                <Ingreso />
                <span>Ingresar</span>
              </Enlace>
            )
          )}
          <button
            className="currency"
            aria-label={
              unit === "PEN"
                ? "PEN, ver precios en dólares"
                : "USD, ver precios en soles"
            }
            onClick={() => setUnit(unit === "PEN" ? "USD" : "PEN")}
          >
            {unit}
          </button>
          <button
            ref={toggle}
            className="icon menu-only menu-boton"
            aria-label={menu ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={menu}
            aria-controls={menuId}
            onClick={() => setMenu(!menu)}
          >
            <Menu />
            <X />
            {unseen > 0 && <i>{unseen}</i>}
          </button>
        </div>
      </div>
      <MenuTotal
        id={menuId}
        shown={menu}
        close={() => setMenu(false)}
        here={here}
        unseen={unseen}
      />
    </header>
  );
}

/** Sin una cuenta abierta el perfil lleva de frente a ingresar, y al entrar se llega a él */
export function BarraMovil() {
  const { data, open } = useShop();
  const here = useHere();
  const [tienda, compras, billetera, perfil] = (
    [
      ["/", "Tienda", Store, StoreFull],
      ["/mis-compras", "Compras", Bag, BagFull],
      ["/billetera", "Billetera", Wallet, WalletFull],
      ["/perfil", "Perfil", User, UserFull],
    ] as const
  ).map(([href, name, Line, Full]) => (
    <Enlace
      key={href}
      href={href === "/perfil" && !data.user ? doorUrl("ingresar", href) : href}
      aria-current={here(href)}
    >
      {here(href) ? <Full /> : <Line />}
      {name}
    </Enlace>
  ));
  return (
    <nav className="mobile-nav" aria-label="Menú inferior">
      {tienda}
      {compras}
      <button aria-label="Buscar productos" onClick={() => open("buscar")}>
        <Search />
        Buscar
      </button>
      {billetera}
      {perfil}
    </nav>
  );
}

/** Cierra la página como la abre la barra: el mismo filo, que aquí sube hacia el botón de volver arriba */
export function Pie() {
  const { data } = useShop();
  return (
    <footer className="foot">
      <i className="filo" />
      <button
        className="icon"
        aria-label="Volver arriba"
        onClick={() =>
          scrollTo({ top: 0, behavior: quieto() ? "instant" : "smooth" })
        }
      >
        <ArrowUp />
      </button>
      <div className="wrap foot-in">
        <div>
          <p>¿Te ayudamos?</p>
          <div className="row">
            <Enlace
              className="btn main big"
              href={whatsapp(data.config.whatsapp, hello)}
            >
              <WhatsApp />
              WhatsApp
            </Enlace>
            {data.config.group && (
              <Enlace className="btn big" href={data.config.group}>
                <Grupo />
                Grupo de ofertas
              </Enlace>
            )}
          </div>
        </div>
        <nav aria-label="Explorar">
          <Enlace href="/">Tienda</Enlace>
          <Enlace href="/revendedores">Revendedores</Enlace>
          <Enlace href="/comunidad">Comunidad</Enlace>
          <Enlace href="/foro">Foro</Enlace>
        </nav>
        <nav aria-label="Mi espacio">
          <Enlace href="/mis-compras">Mis compras</Enlace>
          <Enlace href="/billetera">Billetera</Enlace>
          <Enlace href="/favoritos">Favoritos</Enlace>
          <Enlace href="/perfil">Mi cuenta</Enlace>
        </nav>
        <nav aria-label="Ayuda">
          <Enlace href="/ayuda">Centro de ayuda</Enlace>
          <Enlace href="/soporte">Soporte</Enlace>
          <Enlace href="/terminos">Términos</Enlace>
          <Enlace href="/privacidad">Privacidad</Enlace>
        </nav>
      </div>
      <div className="wrap foot-end">
        <Nombre />
        <span>© {new Date().getFullYear()}</span>
        {data.demo && <i>Demostración</i>}
        <Enlace href="/panel">Administración</Enlace>
      </div>
    </footer>
  );
}

function Buscador() {
  const { data, open, go, money } = useShop();
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const q = useDeferredValue(text);
  const list = useMemo(
    () => findItems(data.items, q).slice(0, 8),
    [data.items, q],
  );
  const pick = (id?: string) => {
    if (!id) return;
    open(null);
    go(productUrl(id));
  };
  return (
    <Modal title="Buscar" close={() => open(null)}>
      <input
        type="search"
        role="combobox"
        aria-label="Buscar productos"
        aria-expanded="true"
        aria-controls="resultados"
        aria-activedescendant={list[at] ? "r" + at : undefined}
        placeholder="Netflix, Spotify, cursos"
        data-foco
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setAt(0);
        }}
        onKeyDown={(e) => {
          const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
          if (step && list.length) {
            e.preventDefault();
            setAt((at + step + list.length) % list.length);
          } else if (e.key === "Enter") pick(list[at]?.id);
          // El navegador usaría el primer Escape solo para borrar lo escrito
          else if (e.key === "Escape") {
            e.preventDefault();
            open(null);
          }
        }}
      />
      <ul
        id="resultados"
        role="listbox"
        aria-label="Resultados"
        className="results"
      >
        {list.map((p, i) => {
          const plan = mainPlan(p);
          return (
            <li
              key={p.id}
              id={"r" + i}
              role="option"
              aria-selected={i === at}
              onMouseMove={() => setAt(i)}
              onClick={() => pick(p.id)}
            >
              <Artwork id={p.id} name={p.name} />
              <span>
                <b>{p.name}</b>
                <small>{categoryName(p.category)}</small>
              </span>
              <b>{plan ? money(plan.price) : "Consultar"}</b>
            </li>
          );
        })}
      </ul>
      {!list.length && <p className="muted">No encontramos ese producto</p>}
    </Modal>
  );
}

function Avisos() {
  const { data, open, save, go } = useShop();
  const list = data.mine?.notices ?? [];
  const unseen = list.some((n) => !n.seen);
  const first = useRef(unseen);
  useEffect(() => {
    if (first.current) save("notices/seen", {});
    first.current = false;
  }, [save]);
  return (
    <Modal title="Avisos" close={() => open(null)} kind="side">
      {!list.length && <Vacio icon="avisos" title="Sin avisos por ahora" />}
      <div className="notices">
        {list.map((n) => (
          <button
            key={n.id}
            onClick={() => {
              open(null);
              go(n.href);
            }}
          >
            <b>{n.title}</b>
            <span>{n.body}</span>
            <small>{longDate(n.created)}</small>
          </button>
        ))}
      </div>
    </Modal>
  );
}

/** Lo que se recibe en cada recarga con bono, tal como está en los ajustes */
function Bonos() {
  const { packs } = useShop().data.config;
  const redondo = (n: number) => soles(n).replace(/\.00$/, "");
  if (!packs.length) return null;
  return (
    <table className="bonos">
      <thead>
        <tr>
          <th scope="col">Recargas</th>
          <th scope="col">Recibes</th>
        </tr>
      </thead>
      <tbody>
        {[...packs]
          .sort((a, b) => a.amount - b.amount)
          .slice(-3)
          .map((p) => (
            <tr key={p.amount}>
              <td>{redondo(p.amount)}</td>
              <td>
                <ArrowRight />
                {redondo(p.amount + p.bonus)}
              </td>
            </tr>
          ))}
      </tbody>
    </table>
  );
}

/** Anuncio emergente: una vez por sesión o en cada visita, según el panel. Mientras espera solo trae su foto */
function Bienvenida({ espera }: { espera: boolean }) {
  const { data, go, path } = useShop();
  const ad = data.ads.find((a) => a.slot === "modal");
  const key = ad ? "modal:" + ad.id + ":" + ad.revision : "";
  const [gone, setGone] = useState(
    () =>
      !ad ||
      path !== "/" ||
      (ad.repeat === "sesion" && read(key, "", true) === "1"),
  );
  if (!ad || gone) return null;
  if (espera) return <Anticipo ad={ad} />;
  const close = () => {
    write(key, "1", true);
    setGone(true);
  };
  return (
    <Modal
      title={<Titular ad={ad} />}
      close={close}
      kind="entrada"
      foto={fotoDe(ad)}
    >
      <div className={"lienzo anuncio t-" + cartelDe(ad).tono}>
        <Cartel ad={ad} />
      </div>
      <p>{ad.copy}</p>
      {ad.art === "saldo" && <Bonos />}
      <button
        className="btn white"
        onClick={() => {
          close();
          if (ad.href.startsWith("/")) go(ad.href);
          else window.open(ad.href, "_blank", "noreferrer");
        }}
      >
        {ad.cta}
        <ArrowRight />
      </button>
    </Modal>
  );
}

/** La bienvenida queda siempre puesta: si se quitara al abrir otra ventana, volvería a saludar */
export const Ventanas = ({
  popup,
  espera,
}: {
  popup: Popup;
  /** Nada se abre hasta que termina la entrada */
  espera: boolean;
}) => (
  <>
    {!espera && popup === "buscar" && <Buscador />}
    {!espera && popup === "avisos" && <Avisos />}
    <Bienvenida espera={espera} />
  </>
);
