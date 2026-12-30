import {
  Component,
  lazy,
  StrictMode,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./estilos/color.css";
import "./estilos/base.css";
import "./estilos/tienda.css";
import "./estilos/cuenta.css";
import "./estilos/arte.css";
import "./estilos/carteles.css";
import { api, read, ShopContext, soles, write } from "./lib/tienda";
import type { Popup } from "./lib/tienda";
import type { Line, Store } from "./lib/tipos";
import { BarraMovil, Cabecera, Pie, Ventanas } from "./ui/marco";
import { fondoDe, tonos } from "./ui/fondo";
import { Brand, tonoDe } from "./ui/marca";
import { Enlace, Titulo } from "./ui/piezas";
import { Inicio, Favoritos } from "./tienda/inicio";
import { Producto } from "./tienda/producto";
import { Carrito } from "./tienda/carrito";
import { Accesos } from "./cuenta/accesos";
import { Billetera } from "./cuenta/billetera";
import { Perfil } from "./cuenta/perfil";
import { Comunidad } from "./comunidad/foro";
import { Ayuda, Legal, Soporte } from "./comunidad/ayuda";
import { Revendedores } from "./trabajo/revendedores";

const Gestor = lazy(() => import("./trabajo/gestor"));
const Panel = lazy(() => import("./panel/panel"));

const routes: Record<string, [string, () => ReactNode]> = {
  "/": ["Tu tienda digital", () => <Inicio />],
  "/favoritos": ["Favoritos", () => <Favoritos />],
  "/carrito": ["Carrito", () => <Carrito />],
  "/mis-compras": ["Mis compras", () => <Accesos />],
  "/billetera": ["Billetera", () => <Billetera />],
  "/perfil": ["Mi cuenta", () => <Perfil />],
  "/foro": ["Foro", () => <Comunidad key="foro" chat={false} />],
  "/comunidad": ["Comunidad", () => <Comunidad key="chat" chat />],
  "/soporte": ["Soporte", () => <Soporte />],
  "/ayuda": ["Centro de ayuda", () => <Ayuda />],
  "/terminos": ["Términos", () => <Legal kind="terminos" />],
  "/privacidad": ["Privacidad", () => <Legal kind="privacidad" />],
  "/revendedores": ["Revendedores", () => <Revendedores />],
  "/gestor": ["Mi gestor", () => <Gestor />],
};

const readCart = (): Line[] => {
  try {
    const list = JSON.parse(read("cart", "[]"));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
const urlNow = () => location.pathname + location.search;

function App() {
  const [data, setData] = useState<Store | null>(null);
  const [offline, setOffline] = useState("");
  const [path, setPath] = useState(urlNow);
  const [popup, open] = useState<Popup>(null);
  const [toast, setToast] = useState<{
    text: string;
    bad: boolean;
    n: number;
  } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [unit, setUnitState] = useState(() =>
    read("moneda") === "USD" ? "USD" : "PEN",
  );
  const [theme, setTheme] = useState(() => read("tema", "light"));
  const [favs, setFavs] = useState<string[]>(() =>
    read("favoritos").split("|").filter(Boolean),
  );
  const [cart, setCartState] = useState<Line[]>(readCart);
  const main = useRef<HTMLElement>(null);
  const toastRef = useRef<HTMLDivElement>(null);

  const reload = useCallback(async () => {
    try {
      setData(await api<Store>("store"));
      setOffline("");
    } catch (e) {
      setOffline((e as Error).message);
    }
  }, []);
  useEffect(() => {
    reload();
    const back = () => setPath(urlNow());
    // Al volver a la pestaña se refrescan saldo y vencimientos
    const focus = () => document.visibilityState === "visible" && reload();
    addEventListener("popstate", back);
    document.addEventListener("visibilitychange", focus);
    return () => {
      removeEventListener("popstate", back);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [reload]);

  const go = useCallback((url: string) => {
    if (/^https?:/.test(url)) {
      window.open(url, "_blank", "noreferrer");
      return;
    }
    const [to, hash] = url.split("#");
    open(null);
    history.pushState(null, "", url);
    setPath(decodeURI(to) || "/");
    requestAnimationFrame(() => {
      const target = hash && document.getElementById(hash);
      if (target) target.scrollIntoView();
      else {
        scrollTo(0, 0);
        main.current?.focus({ preventScroll: true });
      }
    });
  }, []);
  const notify = useCallback((text: string, bad = false) => {
    if (bad) setError(text);
    if (bad && document.querySelector("dialog[open]")) return;
    setToast({ text, bad, n: Date.now() });
  }, []);
  const clearError = useCallback(() => setError(""), []);
  const save = useCallback(
    async <T = object,>(url: string, body: object, done?: string) => {
      setBusy(true);
      setError("");
      try {
        const value = await api<T>(url, body);
        await reload();
        if (done) notify(done);
        return value;
      } catch (e) {
        notify((e as Error).message, true);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [notify, reload],
  );

  // El aviso se muestra en la capa superior para no quedar detrás de una ventana
  useEffect(() => {
    const el = toastRef.current;
    if (!el || !toast) return;
    if (el.matches(":popover-open")) el.hidePopover();
    el.showPopover();
    const timer = setTimeout(() => setToast(null), toast.bad ? 6000 : 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#0b0d12" : "#ffffff");
  }, [theme]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open("buscar");
      }
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, []);

  const page = path.split("?")[0];
  const product = page.startsWith("/producto/")
    ? data?.items.find((p) => p.id === page.slice(10))
    : undefined;
  const title =
    product?.name ??
    routes[page]?.[0] ??
    (page.startsWith("/panel") ? "Panel" : "Página no encontrada");
  useEffect(() => {
    document.title = title + " | Digital Nova360";
  }, [title]);

  const shop = useMemo(
    () =>
      data && {
        data,
        path,
        go,
        open,
        notify,
        error,
        clearError,
        unit,
        setUnit: (v: string) => {
          write("moneda", v);
          setUnitState(v);
        },
        money: (n: number) =>
          unit === "USD"
            ? "US$\u00a0" + (n / data.config.rate).toFixed(2)
            : soles(n),
        theme,
        toggleTheme: () => {
          const next = theme === "dark" ? "light" : "dark";
          write("tema", next);
          setTheme(next);
        },
        favs,
        favorite: (id: string) => {
          const next = favs.includes(id)
            ? favs.filter((f) => f !== id)
            : [...favs, id];
          write("favoritos", next.join("|"));
          setFavs(next);
        },
        cart,
        setCart: (lines: Line[]) => {
          write("cart", JSON.stringify(lines));
          setCartState(lines);
        },
        busy,
        reload,
        save,
      },
    [
      data,
      path,
      go,
      notify,
      error,
      clearError,
      unit,
      theme,
      favs,
      cart,
      busy,
      reload,
      save,
    ],
  );

  if (!shop)
    return (
      <div className="boot" role="status">
        <Brand />
        <p>{offline || "Cargando tienda"}</p>
        {offline && (
          <button className="btn main" onClick={reload}>
            Reintentar
          </button>
        )}
      </div>
    );
  const inPanel = page === "/panel" || page.startsWith("/panel/");
  const view = inPanel ? (
    <Panel />
  ) : product ? (
    <Producto key={product.id} product={product} />
  ) : routes[page] ? (
    routes[page][1]()
  ) : (
    <Titulo
      name="Esta página no existe"
      fondo="legal"
      extra={
        <Enlace className="btn white" href="/">
          Ir a la tienda
        </Enlace>
      }
    />
  );
  return (
    <ShopContext.Provider value={shop}>
      <a className="skip" href="#contenido">
        Ir al contenido
      </a>
      {inPanel ? (
        <Suspense fallback={<div className="boot">Abriendo el panel</div>}>
          {view}
        </Suspense>
      ) : (
        <>
          <Cabecera />
          <main
            id="contenido"
            ref={main}
            tabIndex={-1}
            // Botones y enlaces toman el color del apartado o del producto
            className={
              "wrap t-" + (product ? tonoDe(product.id) : tonos[fondoDe(path)])
            }
          >
            <Suspense fallback={<p className="muted">Cargando</p>}>
              {view}
            </Suspense>
          </main>
          <Pie />
          <BarraMovil />
        </>
      )}
      <Ventanas popup={popup} />
      <div
        className="toast"
        popover="manual"
        ref={toastRef}
        role="status"
        hidden={!toast}
        data-bad={toast?.bad || undefined}
      >
        {toast?.text}
      </div>
    </ShopContext.Provider>
  );
}

class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="boot" role="alert">
        <Brand />
        <p>Algo no cargó bien</p>
        <button className="btn main" onClick={() => location.reload()}>
          Volver a cargar
        </button>
      </div>
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Guard>
      <App />
    </Guard>
  </StrictMode>,
);
