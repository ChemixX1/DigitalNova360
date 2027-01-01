import { Fragment, useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import "../estilos/panel.css";
import { api, daysLeft, useShop } from "../lib/tienda";
import type { PanelData } from "../lib/tipos";
import {
  Fondo,
  pantalla,
  tonos,
  type NombreFondo,
  type Tono,
} from "../ui/fondo";
import { Brand } from "../ui/marca";
import { Campo, Enlace } from "../ui/piezas";
import { Confirmar, PanelContext } from "./base";
import type { Question } from "./base";
import { Resumen } from "./resumen";
import { Cuentas } from "./cuentas";
import { Vencimientos } from "./vencimientos";
import { Entregas, Soporte, Ventas } from "./ventas";
import { Pagos } from "./pagos";
import { Clientes, Revendedores } from "./clientes";
import { Catalogo, Ofertas } from "./catalogo";
import { Ajustes, Anuncios, Proveedores } from "./ajustes";
import { ArrowLeft, LogOut, Menu, X } from "../ui/iconos";
import {
  AccountsDuo,
  AdsDuo,
  BoxDuo,
  CalendarDuo,
  ChartDuo,
  DeliveryDuo,
  OffersDuo,
  PhoneDuo,
  SettingsDuo,
  ShopDuo,
  SummaryDuo,
  SupplierDuo,
  SupportDuo,
  UsersDuo,
} from "./iconos";

type Section = {
  slug: string;
  name: string;
  icon: typeof BoxDuo;
  /** Trazos de la franja, el color es el de esos trazos si no se indica otro */
  de: NombreFondo;
  tono?: Tono;
  view: () => ReactNode;
  /** Lo que espera atención, se ve como número en el menú */
  count?: (d: PanelData) => number;
};
const groups: [string, Section[]][] = [
  [
    "",
    [
      {
        slug: "",
        name: "Resumen",
        icon: SummaryDuo,
        de: "panel",
        view: () => <Resumen />,
      },
    ],
  ],
  [
    "Operación",
    [
      {
        slug: "entregas",
        name: "Entregas",
        icon: DeliveryDuo,
        de: "recursos",
        tono: "lima",
        view: () => <Entregas />,
        count: (d) =>
          d.accesses.filter((a) => a.todo || a.state === "preparando").length,
      },
      {
        slug: "pagos",
        name: "Pagos",
        icon: PhoneDuo,
        de: "billetera",
        view: () => <Pagos />,
        count: (d) =>
          d.payments.filter((x) => ["libre", "ilegible"].includes(x.state))
            .length + d.topups.filter((t) => t.state === "revision").length,
      },
      {
        slug: "vencimientos",
        name: "Vencimientos",
        icon: CalendarDuo,
        de: "compras",
        tono: "ambar",
        view: () => <Vencimientos />,
        count: (d) =>
          d.accesses.filter(
            (a) => a.ends && a.state === "activo" && daysLeft(a.ends) <= 1,
          ).length,
      },
      {
        slug: "soporte",
        name: "Soporte",
        icon: SupportDuo,
        de: "soporte",
        view: () => <Soporte />,
        count: (d) => d.tickets.filter((t) => !t.reply).length,
      },
    ],
  ],
  [
    "Stock",
    [
      {
        slug: "cuentas",
        name: "Cuentas madre",
        icon: AccountsDuo,
        de: "plataformas",
        view: () => <Cuentas />,
        count: (d) =>
          d.accounts.filter((a) => a.state === "caida" || a.rotate).length,
      },
      {
        slug: "proveedores",
        name: "Proveedores",
        icon: SupplierDuo,
        de: "foro",
        view: () => <Proveedores />,
      },
    ],
  ],
  [
    "Tienda",
    [
      {
        slug: "catalogo",
        name: "Productos",
        icon: BoxDuo,
        de: "carrito",
        view: () => <Catalogo />,
      },
      {
        slug: "ofertas",
        name: "Combos y cupones",
        icon: OffersDuo,
        de: "combos",
        view: () => <Ofertas />,
      },
      {
        slug: "anuncios",
        name: "Anuncios",
        icon: AdsDuo,
        de: "portada",
        tono: "rosa",
        view: () => <Anuncios />,
      },
    ],
  ],
  [
    "Negocio",
    [
      {
        slug: "ventas",
        name: "Ventas y gastos",
        icon: ChartDuo,
        de: "revendedores",
        tono: "verde",
        view: () => <Ventas />,
      },
      {
        slug: "clientes",
        name: "Clientes",
        icon: UsersDuo,
        de: "comunidad",
        tono: "turquesa",
        view: () => <Clientes />,
      },
      {
        slug: "revendedores",
        name: "Revendedores",
        icon: ShopDuo,
        de: "revendedores",
        view: () => <Revendedores />,
        count: (d) =>
          d.members.filter((m) => m.reseller === "pendiente").length,
      },
      {
        slug: "ajustes",
        name: "Ajustes",
        icon: SettingsDuo,
        de: "legal",
        view: () => <Ajustes />,
      },
    ],
  ],
];
const sections = groups.flatMap(([, list]) => list);
const toneOf = (s: Section) => s.tono ?? tonos[s.de];

function Entrada() {
  const { data, save, busy, error } = useShop();
  const [key, setKey] = useState("");
  return (
    <main className={"panel-login " + pantalla("panel")}>
      <Fondo de="panel" />
      <form
        className="box stack"
        onSubmit={(e) => {
          e.preventDefault();
          save("account/panel", { key });
        }}
      >
        <Brand />
        <h1>Panel de la tienda</h1>
        {error && (
          <p className="alert bad" role="alert">
            {error}
          </p>
        )}
        <Campo
          label="Clave del panel"
          hint={
            data.demo
              ? "Para probar usa demo-nova360"
              : "Está en el archivo .data/panel.txt del servidor"
          }
        >
          <input
            type="password"
            autoComplete="current-password"
            required
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
        </Campo>
        <button className="btn main big" disabled={busy}>
          Entrar
        </button>
        <Enlace className="link" href="/">
          <ArrowLeft />
          Volver a la tienda
        </Enlace>
      </form>
    </main>
  );
}

export default function Panel() {
  const {
    data,
    path,
    go,
    notify,
    clearError,
    reload: reloadShop,
    save,
  } = useShop();
  const [d, setD] = useState<PanelData | null>(null);
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [question, ask] = useState<Question | null>(null);
  const load = useCallback(async () => {
    try {
      setD(await api<PanelData>("panel"));
      setFailed("");
    } catch (e) {
      setFailed((e as Error).message);
    }
  }, []);
  useEffect(() => {
    if (!data.admin) return;
    load();
    const timer = setInterval(
      () => document.visibilityState === "visible" && load(),
      20000,
    );
    return () => clearInterval(timer);
  }, [data.admin, load]);
  const act = useCallback(
    async <T = object,>(url: string, body: object, done?: string) => {
      setBusy(true);
      clearError();
      try {
        const value = await api<T>("panel/" + url, body);
        await load();
        if (done) notify(done);
        return value;
      } catch (e) {
        notify((e as Error).message, true);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [load, notify, clearError],
  );
  if (!data.admin) return <Entrada />;
  const slug = path.split("?")[0].slice(7);
  const now = sections.find((s) => s.slug === slug) ?? sections[0];
  return (
    <div className="panel">
      <aside
        className="panel-nav"
        data-open={menu || undefined}
        onClick={(e) => (e.target as Element).closest("a") && setMenu(false)}
      >
        <Enlace
          href="/panel"
          className="home"
          aria-label="Digital Nova 360, tu mundo digital en un solo lugar, resumen del panel"
        >
          <Brand />
        </Enlace>
        <button
          className="btn small panel-menu"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
          Menú
        </button>
        <nav aria-label="Panel">
          {groups.map(([group, list]) => (
            <Fragment key={group}>
              {group && <b>{group}</b>}
              {list.map((s) => {
                const n = d ? (s.count?.(d) ?? 0) : 0;
                return (
                  <Enlace
                    key={s.slug}
                    className={"t-" + toneOf(s)}
                    href={"/panel" + (s.slug && "/" + s.slug)}
                    aria-current={s === now ? "page" : undefined}
                  >
                    <s.icon />
                    <span>{s.name}</span>
                    {n > 0 && <i>{n}</i>}
                  </Enlace>
                );
              })}
            </Fragment>
          ))}
        </nav>
        <div className="panel-exit">
          <Enlace className="link" href="/">
            <ArrowLeft />
            Ver tienda
          </Enlace>
          <button
            className="link"
            onClick={async () => {
              if (await save("exit", {})) {
                await reloadShop();
                go("/");
              }
            }}
          >
            <LogOut />
            Salir
          </button>
        </div>
      </aside>
      <main id="contenido" tabIndex={-1} className={"t-" + toneOf(now)}>
        {failed && <p className="alert bad">{failed}</p>}
        {d ? (
          <PanelContext.Provider
            value={{ d, act, ask, busy, de: now.de, tono: toneOf(now) }}
          >
            <div key={now.slug}>{now.view()}</div>
            {question && <Confirmar q={question} close={() => ask(null)} />}
          </PanelContext.Provider>
        ) : (
          !failed && <p className="muted">Cargando el panel</p>
        )}
      </main>
    </div>
  );
}
