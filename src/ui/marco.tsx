import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  categoryName,
  fields,
  findItems,
  longDate,
  mainPlan,
  productUrl,
  read,
  useShop,
  whatsapp,
  write,
  adTitle,
} from "../lib/tienda";
import type { Popup } from "../lib/tienda";
import { Cartel, cartelDe } from "./carteles";
import { Artwork, Brand } from "./marca";
import { Avatar, Campo, Desplegable, Enlace, Modal, Vacio } from "./piezas";
import {
  Bag,
  BagFull,
  Bell,
  ChevronDown,
  Heart,
  type IconName,
  Insignia,
  LogOut,
  Menu,
  Moon,
  Search,
  ShoppingCart,
  Store,
  StoreFull,
  Sun,
  User,
  UserFull,
  Wallet,
  WalletFull,
} from "./iconos";

const hello = "Hola, tengo una consulta sobre la tienda";
const main = [
  ["/", "Tienda"],
  ["/foro", "Foro"],
  ["/comunidad", "Comunidad"],
] as const;

/** Página actual, para marcarla en los menús */
function useHere() {
  const page = useShop().path.split("?")[0];
  return (href: string) => (page === href ? "page" : undefined);
}
function useMore(): [string, string, IconName][] {
  const { data } = useShop();
  return [
    ["/mis-compras", "Mis compras", "pedidos"],
    ["/billetera", "Billetera", "billetera"],
    ["/favoritos", "Favoritos", "favoritos"],
    data.user?.active
      ? ["/gestor", "Mi gestor", "revender"]
      : ["/revendedores", "Revendedores", "revender"],
    ["/soporte", "Soporte", "soporte"],
    ["/ayuda", "Centro de ayuda", "ayuda"],
  ];
}
function Tema() {
  const { theme, toggleTheme } = useShop();
  return (
    <button onClick={toggleTheme}>
      {theme === "dark" ? <Sun /> : <Moon />}
      {theme === "dark" ? "Tema claro" : "Tema oscuro"}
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

export function Cabecera() {
  const { data, open, unit, setUnit, money, favs, cart } = useShop();
  const here = useHere();
  const more = useMore();
  const unseen = data.mine?.notices.filter((n) => !n.seen).length ?? 0;
  const count = cart.reduce((t, l) => t + ("plan" in l ? l.qty : 1), 0);
  return (
    <header className="top">
      <div className="wrap nav">
        <button
          className="icon mobile-only"
          aria-label="Abrir menú"
          onClick={() => open("menu")}
        >
          <Menu />
        </button>
        <Enlace
          href="/"
          className="home"
          aria-label="Digital Nova360, ir a la tienda"
        >
          <Brand />
        </Enlace>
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
            {more.map(([href, name, icon]) => (
              <Enlace key={href} href={href} aria-current={here(href)}>
                <Insignia name={icon} />
                {name}
              </Enlace>
            ))}
            <hr />
            <Tema />
          </Desplegable>
        </nav>
        <button
          className="search"
          aria-label="Buscar productos"
          aria-keyshortcuts="Control+K"
          onClick={() => open("buscar")}
        >
          <Search />
          <span>Buscar productos</span>
          <kbd />
        </button>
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
        {data.user && (
          <Enlace
            className="balance t-verde"
            href="/billetera"
            aria-label={"Billetera, " + money(data.user.balance)}
          >
            <Wallet />
            <b>{money(data.user.balance)}</b>
          </Enlace>
        )}
        <Enlace
          className="icon wide-only"
          href="/favoritos"
          aria-label={
            favs.length
              ? "Favoritos, " + favs.length + " en total"
              : "Favoritos"
          }
        >
          <Heart />
          {favs.length > 0 && <i>{favs.length}</i>}
        </Enlace>
        {data.user && (
          <button
            className="icon"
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
        {data.user ? (
          <Desplegable
            end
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
              <Insignia name="cuenta" />
              Mi cuenta
            </Enlace>
            {more.slice(0, 2).map(([href, name, icon]) => (
              <Enlace key={href} href={href}>
                <Insignia name={icon} />
                {name}
              </Enlace>
            ))}
            <hr />
            <Salir />
          </Desplegable>
        ) : (
          <button
            className="btn main signin"
            aria-label="Ingresar"
            onClick={() => open("ingresar")}
          >
            <User />
            <span>Ingresar</span>
          </button>
        )}
      </div>
    </header>
  );
}

export function BarraMovil() {
  const here = useHere();
  return (
    <nav className="mobile-nav" aria-label="Menú inferior">
      {(
        [
          ["/", "Tienda", Store, StoreFull],
          ["/mis-compras", "Compras", Bag, BagFull],
          ["/billetera", "Billetera", Wallet, WalletFull],
          ["/perfil", "Perfil", User, UserFull],
        ] as const
      ).map(([href, name, Line, Full]) => (
        <Enlace key={href} href={href} aria-current={here(href)}>
          {here(href) ? <Full /> : <Line />}
          {name}
        </Enlace>
      ))}
    </nav>
  );
}

export function Pie() {
  const { data, theme, toggleTheme } = useShop();
  return (
    <footer className="foot">
      <div className="wrap foot-in">
        <div>
          <Brand />
          <p>Tu tienda de productos digitales</p>
          <button onClick={toggleTheme}>
            {theme === "dark" ? <Sun /> : <Moon />}
            {theme === "dark" ? "Modo claro" : "Modo oscuro"}
          </button>
        </div>
        <nav aria-label="Explorar">
          <b>Explorar</b>
          {main.map(([href, name]) => (
            <Enlace key={href} href={href}>
              {name}
            </Enlace>
          ))}
          <Enlace href="/revendedores">Revendedores</Enlace>
        </nav>
        <nav aria-label="Mi espacio">
          <b>Mi espacio</b>
          <Enlace href="/mis-compras">Mis compras</Enlace>
          <Enlace href="/billetera">Billetera</Enlace>
          <Enlace href="/favoritos">Favoritos</Enlace>
          <Enlace href="/perfil">Mi cuenta</Enlace>
        </nav>
        <nav aria-label="Ayuda">
          <b>Ayuda</b>
          <Enlace href="/ayuda">Centro de ayuda</Enlace>
          <Enlace href="/soporte">Soporte</Enlace>
          <Enlace href={whatsapp(data.config.whatsapp, hello)}>WhatsApp</Enlace>
          {data.config.group && (
            <Enlace href={data.config.group}>Grupo de ofertas</Enlace>
          )}
        </nav>
      </div>
      <div className="wrap foot-end">
        <span>
          © {new Date().getFullYear()} Digital Nova360
          {data.demo && <i>Demostración</i>}
        </span>
        <Enlace href="/terminos">Términos</Enlace>
        <Enlace href="/privacidad">Privacidad</Enlace>
        <Enlace href="/panel">Administración</Enlace>
      </div>
    </footer>
  );
}

function MenuMovil() {
  const { open, unit, setUnit } = useShop();
  const here = useHere();
  const items: [string, string, IconName][] = [
    ["/", "Tienda", "tienda"],
    ["/foro", "Foro", "foro"],
    ["/comunidad", "Comunidad", "comunidad"],
    ...useMore(),
  ];
  return (
    <Modal title="Menú" close={() => open(null)} kind="side">
      <nav className="menu-list" aria-label="Todas las secciones">
        {items.map(([href, name, icon]) => (
          <Enlace key={href} href={href} aria-current={here(href)}>
            <Insignia name={icon} />
            {name}
          </Enlace>
        ))}
        <hr />
        <button onClick={() => setUnit(unit === "PEN" ? "USD" : "PEN")}>
          <Wallet />
          {unit === "PEN" ? "Precios en dólares" : "Precios en soles"}
        </button>
        <Tema />
      </nav>
    </Modal>
  );
}

function Cuenta({ kind }: { kind: "ingresar" | "registro" }) {
  const { open, save, busy, data } = useShop();
  const signup = kind === "registro";
  return (
    <Modal
      title={signup ? "Crea tu cuenta" : "Ingresa a tu cuenta"}
      close={() => open(null)}
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await save(
              "account/" + kind,
              fields(e.currentTarget),
              signup ? "Tu cuenta está lista" : "Qué bueno verte",
            )
          )
            open(null);
        }}
      >
        {signup && (
          <Campo label="Nombre">
            <input
              name="name"
              autoComplete="name"
              minLength={2}
              maxLength={42}
              required
              data-foco
            />
          </Campo>
        )}
        <Campo label="Correo">
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={180}
            required
            data-foco
          />
        </Campo>
        {signup && (
          <Campo
            label="WhatsApp"
            hint="Para avisarte antes de que venza un acceso"
          >
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              maxLength={20}
            />
          </Campo>
        )}
        <Campo
          label="Contraseña"
          hint={signup ? "Mínimo 8 caracteres" : undefined}
        >
          <input
            name="password"
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
            minLength={8}
            maxLength={128}
            required
          />
        </Campo>
        <button className="btn main" disabled={busy}>
          {signup ? "Crear cuenta" : "Ingresar"}
        </button>
        {data.demo && !signup && (
          <small className="muted">
            Para probar usa cliente@demo.pe con la clave demo-nova360
          </small>
        )}
      </form>
      <div className="row between">
        <button
          className="link"
          onClick={() => open(signup ? "ingresar" : "registro")}
        >
          {signup ? "Ya tengo cuenta" : "Crear una cuenta"}
        </button>
        {!signup && (
          <Enlace
            className="link"
            href={whatsapp(
              data.config.whatsapp,
              "Hola, olvidé la contraseña de mi cuenta",
            )}
          >
            Olvidé mi contraseña
          </Enlace>
        )}
      </div>
    </Modal>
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

/** Anuncio emergente: una vez por sesión o en cada visita, según el panel */
function Bienvenida() {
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
  const close = () => {
    write(key, "1", true);
    setGone(true);
  };
  return (
    <Modal title={adTitle(ad)} close={close}>
      <div className={"modal-art anuncio solo t-" + cartelDe(ad).tono}>
        <Cartel ad={ad} />
      </div>
      <p>{ad.copy}</p>
      <div className="row">
        <button
          className="btn main"
          onClick={() => {
            close();
            if (ad.href.startsWith("/")) go(ad.href);
            else window.open(ad.href, "_blank", "noreferrer");
          }}
        >
          {ad.cta}
        </button>
        <button className="btn" onClick={close}>
          Seguir mirando
        </button>
      </div>
    </Modal>
  );
}

export function Ventanas({ popup }: { popup: Popup }) {
  if (popup === "ingresar" || popup === "registro")
    return <Cuenta key={popup} kind={popup} />;
  if (popup === "buscar") return <Buscador />;
  if (popup === "avisos") return <Avisos />;
  if (popup === "menu") return <MenuMovil />;
  return <Bienvenida />;
}
