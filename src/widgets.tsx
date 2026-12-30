import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  X,
  ArrowUpRight,
  Check,
  Wallet,
  ChevronRight,
  LogIn,
  LogOut,
  Moon,
  Sun,
  Search,
  User,
  type LucideIcon,
} from "lucide-react";
import {
  fields,
  findItems,
  planOf,
  productLink,
  titleOf,
  useShop,
  type Popup,
  type Ad,
} from "./store";
import { NovaIcon, SectionIcon } from "./icons";
import { Artwork } from "./art";
export function Dialog({
  children,
  title,
  close,
  feature = false,
}: {
  children: ReactNode;
  title: string;
  close: () => void;
  feature?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!,
      before = document.body.style.overflow;
    d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = before;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={feature ? "feature" : ""}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section className="dialog-inner">
        <div className="between dialog-head">
          {!feature && <h2>{title}</h2>}
          <button className="round close" aria-label="Cerrar" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
        <div className="dialog-error" role="alert"></div>
      </section>
    </dialog>
  );
}
export function Welcome({
  ad,
  close,
  preview = false,
}: {
  ad: Ad;
  close: () => void;
  preview?: boolean;
}) {
  const { go } = useShop();
  return (
    <Dialog feature title={titleOf(ad)} close={close}>
      <div className={"modal-art bg-" + ad.art}>
        {ad.art === "arte" ? (
          <NovaIcon name="avisos" />
        ) : (
          <img
            src={ad.art === "regalo" ? "/bienvenida.webp" : "/nova.webp"}
            width="1120"
            height="448"
            alt=""
            fetchPriority="high"
          />
        )}
      </div>
      <div className="welcome-copy">
        <h2>
          {ad.id === "entrada" && ad.title === "¡Bienvenido a Digital Nova360!"
            ? "¡Bienvenido a "
            : null}
          {ad.id === "entrada" &&
          ad.title === "¡Bienvenido a Digital Nova360!" ? (
            <span>Digital Nova360!</span>
          ) : (
            titleOf(ad)
          )}
        </h2>
        <p>{ad.copy}</p>
        <button
          className="btn black"
          onClick={() => {
            close();
            if (!preview) go(ad.href);
          }}
        >
          {ad.cta}
          <ArrowUpRight size={19} />
        </button>
        <button className="plain center" onClick={close}>
          {preview ? "Volver al editor" : "Seguir explorando"}
        </button>
      </div>
    </Dialog>
  );
}
export function Empty({
  icon: Icon,
  title,
  copy,
  action,
  onClick,
}: {
  icon: LucideIcon | "favoritos";
  title: string;
  copy: string;
  action?: string;
  onClick?: () => void;
}) {
  return (
    <div className="empty">
      {typeof Icon === "string" ? <NovaIcon name={Icon} /> : <Icon size={34} />}
      <h2>{title}</h2>
      <p>{copy}</p>
      {action && (
        <button className="btn black" onClick={onClick}>
          {action}
        </button>
      )}
    </div>
  );
}
export function NeedLogin() {
  const { open } = useShop();
  return (
    <Empty
      icon={User}
      title="Entra a tu cuenta"
      copy="Inicia sesión o crea una cuenta para acceder a esta sección"
      action="Ingresar"
      onClick={() => open("login")}
    />
  );
}
export function Actions({
  kind,
  setCurrency,
}: {
  kind: NonNullable<Popup>;
  setCurrency: (v: string) => void;
}) {
  const {
    open,
    go,
    save,
    busy,
    data,
    notify,
    theme,
    toggleTheme,
    money,
    unit,
  } = useShop();
  const [query, setQuery] = useState(
    new URLSearchParams(location.search).get("q") || "",
  );
  const close = () => open(null);
  const titles = {
    login: "Iniciar sesión",
    register: "Crear cuenta",
    how: "Cómo comprar",
    menu: "Menú",
    more: "Más de Nova360",
    account: "Mi cuenta",
    alerts: "Anuncios",
    money: "Moneda de la tienda",
    search: "Buscar productos",
    filters: "Filtros",
  };
  const reg = kind === "register";
  const links = [
    ["Tienda", "/"],
    ["Foro", "/foro"],
    ["Comunidad", "/comunidad"],
    ["Favoritos", "/favoritos"],
    ["Mis compras", "/mis-compras"],
    ["Billetera", "/billetera"],
    ["Soporte", "/soporte"],
    ["Centro de ayuda", "/ayuda"],
    ["Anuncios", "avisos"],
  ];
  const matched = findItems(data.items, query);
  return (
    <Dialog close={close} title={titles[kind]}>
      {(reg || kind === "login") && (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await save(
                "account/" + (reg ? "registro" : "ingresar"),
                fields(e.currentTarget),
                reg ? "Cuenta creada" : "Sesión iniciada",
              )
            )
              close();
          }}
        >
          <p className="minor">Usa datos de prueba en esta cuenta local</p>
          {reg && (
            <label>
              Nombre
              <input name="name" maxLength={42} required autoComplete="name" />
            </label>
          )}
          <label>
            Correo electrónico
            <input
              name="email"
              autoComplete="email"
              required
              type="email"
              placeholder="Tu correo electrónico"
            />
          </label>
          <label>
            Contraseña
            <input
              required
              name="password"
              type="password"
              minLength={8}
              maxLength={128}
              placeholder="8 caracteres como mínimo"
              autoComplete={reg ? "new-password" : "current-password"}
            />
          </label>
          <button className="btn black" disabled={busy}>
            {reg ? "Crear cuenta" : "Ingresar"}
          </button>
          <button
            className="plain center"
            type="button"
            onClick={() => open(reg ? "login" : "register")}
          >
            {reg ? "Ya tengo cuenta" : "Crear una cuenta"}
          </button>
        </form>
      )}
      {kind === "how" && (
        <div className="stack">
          {[
            [
              "/billetera",
              "Recarga tu billetera",
              "Ingresa a tu cuenta y añade saldo de prueba",
            ],
            [
              "/",
              "Elige tu producto",
              "Revisa la duración, el precio y la modalidad de entrega",
            ],
            [
              "/mis-compras",
              "Consulta Mis compras",
              "La entrega inmediata se confirma al instante y la manual queda en preparación",
            ],
          ].map(([url, t, p], i) => {
            return (
              <div className="row-detail" key={i}>
                <SectionIcon path={url} />
                <div>
                  <b>
                    <span className="step-num">{i + 1}</span> {t}
                  </b>
                  <p>{p}</p>
                </div>
              </div>
            );
          })}
          <button className="btn black" onClick={() => go("/billetera")}>
            Ir a la billetera
          </button>
        </div>
      )}
      {["account", "menu", "more"].includes(kind) && (
        <div className="menu-list">
          {data.user && (
            <div className="identity">
              <b>{data.user.name}</b>
              <small>{data.user.email}</small>
              <strong>{money(data.user.balance)}</strong>
            </div>
          )}
          {links.slice(kind === "menu" ? 0 : 3).map(([t, url]) => (
            <button
              key={t}
              onClick={() => (url === "avisos" ? open("alerts") : go(url))}
            >
              <SectionIcon path={url} />
              {t}
              <ChevronRight />
            </button>
          ))}
          <button onClick={toggleTheme}>
            {theme === "dark" ? <Sun /> : <Moon />}Tema{" "}
            {theme === "dark" ? "claro" : "oscuro"}
            <ChevronRight />
          </button>
          <button onClick={() => open("money")}>
            <Wallet />
            Moneda <span className="badge">{unit}</span>
            <ChevronRight />
          </button>
          {data.user || data.admin ? (
            <button
              onClick={async () => {
                if (await save("exit", {}, "Sesión cerrada")) go("/");
              }}
            >
              <LogOut />
              Cerrar sesión
              <ChevronRight />
            </button>
          ) : (
            <button onClick={() => open("login")}>
              <LogIn />
              Ingresar
              <ChevronRight />
            </button>
          )}
        </div>
      )}
      {kind === "alerts" && (
        <div className="stack">
          {data.ads.map((a) => (
            <button className="plan" key={a.id} onClick={() => go(a.href)}>
              <b>{titleOf(a)}</b>
              <small>{a.copy}</small>
              <strong>{a.cta} ↗</strong>
            </button>
          ))}
          {!data.ads.length && <p>Sin anuncios activos</p>}
        </div>
      )}
      {kind === "money" && (
        <div className="menu-list">
          {["USD", "PEN"].map((v) => (
            <button
              key={v}
              onClick={() => {
                setCurrency(v);
                close();
              }}
            >
              {v === "PEN" ? "Soles peruanos (PEN)" : "Dólares (USD)"}
              {v === unit && <Check />}
            </button>
          ))}
          <p className="minor">Cambio de prueba de S/ 3,50 por dólar</p>
        </div>
      )}
      {kind === "search" && (
        <div className="stack">
          <form
            className="inline"
            onSubmit={(e) => {
              e.preventDefault();
              if (!query.trim()) {
                notify("Escribe algo para buscar");
                return;
              }
              go("/?q=" + encodeURIComponent(query.trim()));
            }}
          >
            <input
              aria-label="Buscar en el catálogo"
              autoFocus
              type="search"
              placeholder="Buscar en la tienda"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button className="btn black" aria-label="Buscar">
              <Search size={19} />
            </button>
          </form>
          <b>{query ? matched.length + " resultados" : "Sugerencias"}</b>
          {matched.slice(0, 5).map((p) => (
            <button
              className="search-item"
              key={p.id}
              onClick={() => go(productLink(p))}
            >
              <Artwork p={p} />
              <span>
                {p.name}
                <small>
                  {planOf(p).price ? money(planOf(p).price) : "Por confirmar"}
                </small>
              </span>
              <ChevronRight />
            </button>
          ))}
          {!!query && matched.length > 5 && (
            <button
              className="btn black"
              onClick={() => go("/?q=" + encodeURIComponent(query))}
            >
              Ver todos los resultados
            </button>
          )}
        </div>
      )}
    </Dialog>
  );
}
