import { createRoot } from "react-dom/client";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Bell,
  ChevronDown,
  Heart,
  Menu,
  MessageCircle,
  Search,
  ShoppingBag,
  Store as Shop,
  UserRound,
  Wallet,
  ArrowUpRight,
  Compass,
  Moon,
  Sun,
} from "lucide-react";
import {
  AppContext,
  formatAd,
  tidy,
  api,
  current,
  read,
  useShop,
  write,
  whatsapp,
  type Popup,
  type Store,
  type Ad,
} from "./store";
import { ShopMenu } from "./menus";
import { Brand } from "./art";
import { Market, Detail } from "./market";
import { Account, Community, Info } from "./pages";
import { Actions, Welcome, Empty } from "./widgets";
import "./style.css";
const Panel = lazy(() => import("./panel").then((m) => ({ default: m.Panel })));
const nav = [
  ["Tienda", "/"],
  ["Foro", "/foro"],
  ["Comunidad", "/comunidad"],
];
function Link({
  to,
  children,
  className = "",
}: {
  to: string;
  children: ReactNode;
  className?: string;
}) {
  const { go } = useShop();
  return (
    <a
      className={className}
      aria-current={location.pathname === to ? "page" : undefined}
      href={to}
      onClick={(e) => {
        if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
          e.preventDefault();
          go(to);
        }
      }}
    >
      {children}
    </a>
  );
}
function Header() {
  const { data, open, go, unit, favs } = useShop();
  return (
    <header className="top">
      <div className="wrap nav">
        <button
          className="icon mobile-menu"
          aria-label="Abrir menú"
          onClick={() => open("menu")}
        >
          <Menu />
        </button>
        <Link to="/">
          <Brand />
        </Link>
        <nav className="desktop-nav">
          {nav.map(([n, p]) => (
            <Link key={p} to={p}>
              {n}
            </Link>
          ))}
          <ShopMenu />
        </nav>
        <button
          className="search"
          aria-label="Buscar productos"
          aria-keyshortcuts="Control+K Meta+K"
          onClick={() => open("search")}
        >
          <Search size={19} />
          <span>Buscar productos</span>
          <kbd className="keyboard-hint" aria-hidden="true" />
        </button>
        <button className="currency" onClick={() => open("money")}>
          {unit}
          <ChevronDown size={15} />
        </button>
        <button
          className="icon wish"
          aria-label="Mis favoritos"
          onClick={() => go("/favoritos")}
        >
          <Heart />
          {favs.length > 0 && <i>{favs.length}</i>}
        </button>
        <button
          className="icon alert"
          aria-label="Anuncios"
          onClick={() => open("alerts")}
        >
          <Bell />
          {!!data.ads.length && <i />}
        </button>
        <button
          className="btn black signin"
          aria-label={data.user ? "Mi cuenta" : "Ingresar"}
          onClick={() => open(data.user ? "account" : "login")}
        >
          <UserRound size={18} />
          <span>{data.user?.name.split(" ")[0] || "Ingresar"}</span>
        </button>
      </div>
    </header>
  );
}
function Footer() {
  const { open, theme, toggleTheme } = useShop();
  return (
    <>
      <footer>
        <div className="wrap foot">
          <div>
            <Brand />
            <p>Tu tienda de productos digitales</p>
            <button className="plain" onClick={toggleTheme}>
              {theme === "dark" ? <Sun /> : <Moon />}Modo{" "}
              {theme === "dark" ? "claro" : "oscuro"}
            </button>
          </div>
          <div>
            <b>Explorar</b>
            {nav.map(([n, p]) => (
              <Link key={p} to={p}>
                {n}
              </Link>
            ))}
            <button onClick={() => open("alerts")}>Anuncios</button>
          </div>
          <div>
            <b>Mi espacio</b>
            <Link to="/mis-compras">Mis compras</Link>
            <Link to="/billetera">Billetera</Link>
            <Link to="/favoritos">Favoritos</Link>
            <Link to="/perfil">Mi cuenta</Link>
          </div>
          <div>
            <b>Ayuda</b>
            <Link to="/ayuda">Centro de ayuda</Link>
            <Link to="/soporte">Soporte</Link>
            <button onClick={() => open("how")}>Cómo comprar</button>
            <a href={whatsapp} target="_blank" rel="noreferrer">
              WhatsApp <ArrowUpRight size={13} />
            </a>
          </div>
        </div>
        <div className="wrap bottom">
          <span>
            © 2026 Digital Nova360{" "}
            <span className="demo-tag">Demostración local</span>
          </span>
          <Link to="/terminos">Términos</Link>
          <Link to="/privacidad">Privacidad</Link>
          <Link to="/panel">Administración</Link>
        </div>
      </footer>
      <nav aria-label="Menú inferior" className="mobile-nav">
        <Link to="/">
          <Shop />
          Tienda
        </Link>
        <Link to="/comunidad">
          <MessageCircle />
          Chat
        </Link>
        <Link to="/billetera">
          <Wallet />
          Billetera
        </Link>
        <Link to="/mis-compras">
          <ShoppingBag />
          Compras
        </Link>
        <Link to="/perfil">
          <UserRound />
          Perfil
        </Link>
      </nav>
    </>
  );
}
const labels: Record<string, string> = {
  "/": "Tienda",
  "/foro": "Foro",
  "/comunidad": "Comunidad",
  "/soporte": "Soporte",
  "/ayuda": "Ayuda",
  "/terminos": "Términos",
  "/privacidad": "Privacidad",
  "/panel": "Administración",
  "/favoritos": "Favoritos",
  "/billetera": "Billetera",
  "/mis-compras": "Mis compras",
  "/perfil": "Mi perfil",
};
const keyFor = (a: Ad) => "aviso-" + a.id + "-" + a.revision;
function App() {
  const [data, setData] = useState<Store>(),
    [failure, failed] = useState(false),
    [path, route] = useState(current);
  const [popup, open] = useState<Popup>(null),
    [alert, setAlert] = useState<Ad | null>(null);
  const [unit, setUnit] = useState(read("money", "USD")),
    [theme, setTheme] = useState(read("theme", "light"));
  const [favs, setFavs] = useState(() =>
    read("favs").split(",").filter(Boolean),
  );
  const [toast, tell] = useState(""),
    [busy, setBusy] = useState(false),
    saving = useRef(false),
    seen = useRef(false),
    timer = useRef(0);
  const notify = useCallback((msg: string) => {
    const box = document.querySelector(".dialog-error");
    if (box && document.querySelector("dialog[open]")) {
      box.textContent = tidy(msg);
      return;
    }
    tell(tidy(msg));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => tell(""), 3600);
  }, []);
  const reload = useCallback(async () => {
    const s = await api<Store>("store");
    setData({
      ...s,
      ads: s.ads.map((a) =>
        formatAd(
          a.id === "entrada" &&
            a.copy.startsWith("Únete a nuestra comunidad y entérate antes")
            ? {
                ...a,
                copy: "Recibe ofertas, novedades y avisos de nuevos productos en nuestra comunidad",
              }
            : a,
        ),
      ),
      items: s.items.map((p) => ({
        ...p,
        // Los catálogos antiguos incluían el paquete de vídeo entre los cursos
        category: p.art === "pack" ? "Recursos" : p.category,
        name: tidy(
          p.name
            .replace(" · Móvil", " para móvil")
            .replace(" · Cuenta personal", " personal")
            .replace(" · PC o laptop", " para computadora")
            .replace(" · Shadia", " con Shadia"),
        ),
        description: tidy(p.description),
        plans: p.plans.map((v) => ({
          ...v,
          label: tidy(
            v.label.replace("Compartida · ", "Plan compartido para "),
          ),
        })),
      })),
    });
    failed(false);
  }, []);
  useEffect(() => {
    reload().catch(() => failed(true));
    const back = () => {
      route(current());
      open(null);
      setAlert(null);
    };
    const keys = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("dialog[open]")) open("search");
      }
    };
    const update = () => {
      if (!document.hidden) reload().catch(() => {});
    };
    const poll = window.setInterval(update, 60000);
    window.addEventListener("popstate", back);
    window.addEventListener("keydown", keys);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.removeEventListener("popstate", back);
      window.removeEventListener("keydown", keys);
      document.removeEventListener("visibilitychange", update);
      clearInterval(poll);
    };
  }, [reload]);
  useEffect(() => {
    if (!data || seen.current) return;
    seen.current = true;
    const a = data.ads.find((a) => a.slot === "modal");
    if (
      location.pathname === "/" &&
      !location.hash &&
      a &&
      (a.repeat === "visita" || !read(keyFor(a), "", true))
    )
      setAlert(a);
  }, [data]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    write("theme", theme);
  }, [theme]);
  const closeAlert = () => {
    if (alert) write(keyFor(alert), "1", true);
    setAlert(null);
  };
  function go(url: string) {
    const target = new URL(url, location.origin);
    if (target.origin !== location.origin) {
      if (target.protocol === "https:")
        window.open(target.href, "_blank", "noopener,noreferrer");
      return;
    }
    if (current() !== target.pathname + target.search + target.hash)
      history.pushState({}, "", target);
    route(current());
    open(null);
    closeAlert();
    requestAnimationFrame(() => {
      if (target.hash === "#catalogo")
        document.getElementById("catalogo")?.scrollIntoView({
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
        });
      else window.scrollTo(0, 0);
    });
  }
  async function save(url: string, body: object, msg?: string) {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    try {
      await api(url, body);
      await reload();
      if (msg) notify(msg);
      return true;
    } catch (e) {
      notify(
        e instanceof Error ? e.message : "No se pudo completar la operación",
      );
      return false;
    } finally {
      setBusy(false);
      saving.current = false;
    }
  }
  function favorite(id: string) {
    const was = favs.includes(id),
      next = was ? favs.filter((k) => k !== id) : [...favs, id];
    setFavs(next);
    write("favs", next.join(","));
    notify(was ? "Eliminado de favoritos" : "Guardado en favoritos");
  }
  const money = (n: number) =>
    (unit === "PEN" ? "S/ " : "US$ ") +
    new Intl.NumberFormat("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      useGrouping: false,
    }).format((n * (unit === "PEN" ? 3.5 : 1)) / 100);
  const page = location.pathname,
    product = data?.items.find((i) => page === "/producto/" + i.id);
  useEffect(() => {
    document.title =
      (product?.name || labels[page] || "Producto") + " | Digital Nova360";
  }, [product, page]);
  if (!data)
    return (
      <div className="loading">
        <Brand />
        {failure ? (
          <>
            <p>La tienda no está disponible</p>
            <button className="btn black" onClick={() => location.reload()}>
              Reintentar
            </button>
          </>
        ) : (
          <span role="status">Cargando tienda</span>
        )}
      </div>
    );
  let content;
  if (page === "/" || page === "/favoritos")
    content = (
      <Market key={page + location.search} onlyFav={page === "/favoritos"} />
    );
  else if (product) content = <Detail p={product} key={path} />;
  else if (page === "/panel")
    content = (
      <Suspense fallback="Cargando panel">
        <Panel />
      </Suspense>
    );
  else if (["/perfil", "/billetera", "/mis-compras"].includes(page))
    content = <Account key={page} path={page} />;
  else if (["/comunidad", "/foro"].includes(page))
    content = <Community key={page} chat={page === "/comunidad"} />;
  else if (labels[page]) content = <Info path={page} />;
  else
    content = (
      <Empty
        icon={Compass}
        title="Página no encontrada"
        copy="Esta sección no existe"
        action="Volver a la tienda"
        onClick={() => go("/")}
      />
    );
  return (
    <AppContext.Provider
      value={{
        data,
        go,
        open,
        notify,
        money,
        unit,
        favorite,
        favs,
        save,
        busy,
        reload,
        theme,
        toggleTheme: () => setTheme(theme === "light" ? "dark" : "light"),
      }}
    >
      <a href="#main" className="skip">
        Ir al contenido
      </a>
      <Header />
      <main id="main" className="wrap">
        {content}
      </main>
      <Footer />
      {alert ? (
        <Welcome ad={alert} close={closeAlert} />
      ) : (
        popup && (
          <Actions
            key={popup}
            kind={popup}
            setCurrency={(v) => {
              setUnit(v);
              write("money", v);
            }}
          />
        )
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </AppContext.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
