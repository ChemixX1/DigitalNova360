import { useState, useRef, useEffect, Fragment } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bolt,
  Check,
  ChevronLeft,
  ChevronRight,
  CirclePlay,
  Clock3,
  Heart,
  Search,
  SlidersHorizontal,
  Star,
  Zap,
  X,
  MessageCircleQuestion,
  ShieldCheck,
  Wallet,
  ShoppingBag,
} from "lucide-react";
import { NovaIcon } from "./icons";
import {
  departments,
  departmentFor,
  belongsTo,
  type Department,
} from "./catalog";
import { OrderMenu } from "./menus";
import { Artwork, Doodles, Spark } from "./art";
import {
  findItems,
  instant,
  planOf,
  productLink,
  ready,
  titleOf,
  useShop,
  whatsapp,
} from "./store";
import type { Ad, Product } from "./store";
import { Dialog, Empty } from "./widgets";

const groups = [{ name: "Todos", icon: "tienda" }, ...departments] as const;
function Hero({ ads }: { ads: Ad[] }) {
  const [index, setIndex] = useState(0),
    { go, open } = useShop();
  const active = index % ads.length,
    a = ads[active],
    start = useRef<number | null>(null);
  if (!a) return null;
  const turn = (i: number) => setIndex((active + i + ads.length) % ads.length);
  return (
    <section
      className={"hero bg-" + a.art}
      aria-label="Anuncios de la tienda"
      aria-roledescription="carrusel"
      onTouchStart={(e) => (start.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (start.current !== null) {
          const dx = start.current - e.changedTouches[0].clientX;
          if (Math.abs(dx) > 65) turn(Math.sign(dx));
        }
      }}
    >
      {a.art === "arte" ? (
        <div className="hero-abstract">
          <Spark />
          <NovaIcon name="edicion" />
          <Spark />
        </div>
      ) : (
        <div className="hero-visual">
          <img
            src={a.art === "regalo" ? "/bienvenida.webp" : "/nova.webp"}
            alt=""
            fetchPriority="high"
          />
          {a.art === "nova" && <Doodles />}
        </div>
      )}
      <div
        key={a.id}
        className={
          "hero-copy" +
          (a.title.length > 43 || a.copy.length > 110 ? " extended" : "")
        }
        aria-live="polite"
      >
        <h1 className={a.title.length > 43 ? "long" : ""}>
          {a.title.split("|").map((l, i) => (
            <span key={i}>
              {l}
              {a.id === "inicio" && i === 1 && (
                <svg
                  className="swash"
                  viewBox="0 0 360 21"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 13Q161 -7 351 10Q366 14 353 17Q144 8 8 20Q-3 21 4 13Z"
                    fill="#c2fa48"
                  />
                </svg>
              )}
            </span>
          ))}
        </h1>
        <p>{a.copy}</p>
        <div className="actions">
          <button className="btn black" onClick={() => go(a.href)}>
            {a.cta}
            <ArrowUpRight size={18} />
          </button>
          <button className="plain learn" onClick={() => open("how")}>
            <CirclePlay size={21} />
            Cómo comprar
          </button>
        </div>
      </div>
      {ads.length > 1 && (
        <div className="slide-controls">
          <button
            className="round"
            aria-label="Anuncio anterior"
            onClick={() => turn(-1)}
          >
            <ChevronLeft />
          </button>
          <div className="bullets">
            {ads.map((ad, i) => (
              <button
                key={ad.id}
                aria-label={"Anuncio " + (i + 1)}
                aria-current={i === active}
                onClick={() => setIndex(i)}
              >
                <i />
              </button>
            ))}
          </div>
          <button
            className="round"
            aria-label="Siguiente anuncio"
            onClick={() => turn(1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </section>
  );
}
export function Banners({ ads }: { ads: Ad[] }) {
  const { go } = useShop();
  return (
    <div className="promos">
      {ads.map((a) => (
        <button
          className={"promo bg-" + a.art}
          key={a.id}
          onClick={() => go(a.href)}
        >
          <span>
            <b>{titleOf(a)}</b>
            <small>{a.copy}</small>
            <strong>
              {a.cta} <ArrowRight size={16} />
            </strong>
          </span>
          {a.art === "arte" ? (
            <NovaIcon name="cursos" className="graduate" />
          ) : (
            <img
              alt=""
              loading="lazy"
              src={a.art === "regalo" ? "/bienvenida.webp" : "/nova.webp"}
            />
          )}
        </button>
      ))}
    </div>
  );
}
function Favorite({ p }: { p: Product }) {
  const { favs, favorite } = useShop(),
    on = favs.includes(p.id);
  return (
    <button
      type="button"
      aria-label={
        (on ? "Quitar de favoritos " : "Guardar en favoritos ") + p.name
      }
      aria-pressed={on}
      className="round like"
      onClick={() => favorite(p.id)}
    >
      <Heart size={18} fill={on ? "currentColor" : "none"} />
    </button>
  );
}
export function Card({
  p,
  feature = false,
}: {
  p: Product;
  feature?: boolean;
}) {
  const { go, money } = useShop(),
    plan = planOf(p);
  return (
    <article className={feature ? "card feature-product" : "card"}>
      <div className="cover">
        <Artwork p={p} />
        <Favorite p={p} />
      </div>
      <div className="card-body">
        <div className="meta">
          <span>
            {p.category === "IA" ? "Inteligencia artificial" : p.category}
          </span>
          {ready(plan) && (
            <span className={"delivery " + (instant(p) ? "auto" : "")}>
              {instant(p) ? (
                <Zap size={13} fill="currentColor" />
              ) : (
                <Clock3 size={13} />
              )}{" "}
              {instant(p) ? "Inmediata" : "Manual"}
            </span>
          )}
        </div>
        <h3>
          <a
            href={productLink(p)}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey) {
                e.preventDefault();
                go(productLink(p));
              }
            }}
          >
            {p.name}
          </a>
        </h3>
        {feature && <p className="product-intro">{p.description}</p>}
        <div className="minor plan-summary">
          <span>{plan.label}</span>
          {plan.days > 0 && <span>{plan.days} días</span>}
        </div>
        <div className="between price-row">
          <strong>
            {!plan.price ? (
              "Por confirmar"
            ) : !ready(plan) ? (
              "Agotado"
            ) : (
              <>
                {p.plans.filter(ready).length > 1 && <small>Desde </small>}
                {money(plan.price)}
              </>
            )}
          </strong>
          <span className="card-arrow">
            <ArrowUpRight size={18} />
          </span>
        </div>
      </div>
    </article>
  );
}
function ProductGrid({ items }: { items: Product[] }) {
  return (
    <div className="grid">
      {items.map((p) => (
        <Card p={p} key={p.id} feature={items.length === 1} />
      ))}
    </div>
  );
}

function CatalogBlock({
  department,
  items,
  choose,
}: {
  department: Department;
  items: Product[];
  choose: (group: string) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const { name, all } = department;
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const update = () => {
      const start = el.scrollLeft < 2,
        end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
      setEdges((prev) =>
        prev.start === start && prev.end === end ? prev : { start, end },
      );
    };
    const observer = new ResizeObserver(update);
    observer.observe(el);
    el.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, [items.length]);
  function turn(direction: number) {
    const el = rail.current;
    if (!el) return;
    const gap = parseFloat(getComputedStyle(el).columnGap);
    el.scrollBy({
      left: direction * (el.clientWidth + gap),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  const hasOverflow = !edges.start || !edges.end;
  const sectionId = name.toLowerCase();
  return (
    <section className="catalog-block" id={sectionId} aria-label={name}>
      <div className="between shop-title">
        <h2>
          {name}
          <span className="count">{items.length}</span>
        </h2>
        {items.length > 1 && (
          <div className="block-actions">
            <button
              className="see-all"
              aria-label={
                all +
                (all === "Ver todas" ? " las " : " los ") +
                name.toLowerCase()
              }
              onClick={() => choose(name)}
            >
              {all}
              <ArrowUpRight size={16} />
            </button>
            {hasOverflow && (
              <>
                <button
                  className="round"
                  aria-label={"Retroceder en " + name}
                  aria-controls={"lista-" + sectionId}
                  disabled={edges.start}
                  onClick={() => turn(-1)}
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  className="round"
                  aria-label={"Avanzar en " + name}
                  aria-controls={"lista-" + sectionId}
                  disabled={edges.end}
                  onClick={() => turn(1)}
                >
                  <ChevronRight size={18} />
                </button>
              </>
            )}
          </div>
        )}
      </div>
      {items.length === 1 ? (
        <ProductGrid items={items} />
      ) : (
        <div className="grid product-rail" id={"lista-" + sectionId} ref={rail}>
          {items.map((p) => (
            <Card key={p.id} p={p} />
          ))}
        </div>
      )}
    </section>
  );
}

const baseline = { delivery: "Toda", stock: false, max: "", min: "" };
export function Market({ onlyFav = false }: { onlyFav?: boolean }) {
  const { data, go, favs, open, unit } = useShop(),
    params = new URLSearchParams(location.search);
  const q = params.get("q") || "",
    cat = params.get("cat") || "Todos";
  const [filter, setFilter] = useState(baseline),
    [draft, setDraft] = useState(baseline),
    [filters, showFilters] = useState(false);
  const [sort, setSort] = useState("Destacados");
  const isHome = !onlyFav && !q && cat === "Todos";
  const rate = unit === "PEN" ? 3.5 : 1;
  function results(f: typeof filter) {
    const items = findItems(data.items, q).filter((p) => {
      const plan = planOf(p),
        price = (plan.price * rate) / 100;
      return (
        (!onlyFav || favs.includes(p.id)) &&
        belongsTo(p, cat) &&
        (!f.stock || ready(plan)) &&
        (!f.min || price >= Number(f.min)) &&
        (!f.max || price <= Number(f.max)) &&
        (f.delivery === "Toda" || (f.delivery === "Inmediata") === instant(p))
      );
    });
    const val = (p: Product) => planOf(p).price;
    if (sort === "Más vendidos") items.sort((a, b) => b.sales - a.sales);
    if (sort.startsWith("Precio"))
      items.sort((a, b) =>
        val(a) && val(b)
          ? (val(a) - val(b)) * (sort.endsWith("mayor") ? 1 : -1)
          : Number(!val(a)) - Number(!val(b)),
      );
    return items;
  }
  const list = results(filter),
    panels = data.ads.filter((a) => a.slot === "panel"),
    filtered = JSON.stringify(filter) !== JSON.stringify(baseline);
  const grouped = isHome && !filtered && sort === "Destacados";
  const activeGroup = departmentFor(cat);
  const blocks = grouped
    ? departments
        .map((department) => ({
          department,
          items: list.filter((p) => belongsTo(p, department.name)),
        }))
        .filter((block) => block.items.length)
    : [];
  function chooseTab(name: string) {
    if (name === "Todos" && cat === "Todos") {
      setFilter(baseline);
      setSort("Destacados");
    }
    choose(name);
  }
  function choose(group: string) {
    go(
      (onlyFav ? "/favoritos" : "/") +
        (group === "Todos" ? "" : "?cat=" + encodeURIComponent(group)) +
        "#catalogo",
    );
  }
  const reset = () => {
    setFilter(baseline);
    setSort("Destacados");
    choose("Todos");
  };
  return (
    <>
      {isHome && <Hero ads={data.ads.filter((a) => a.slot === "portada")} />}
      <section
        id="catalogo"
        aria-label="Catálogo"
        className={isHome ? "" : "standalone"}
      >
        {!isHome && (
          <div className="crumbs">
            <button onClick={() => go("/")}>Tienda</button>
            <ChevronRight size={15} />
            {onlyFav ? "Favoritos" : q ? "Búsqueda" : cat}
          </div>
        )}
        <div className="catbar">
          <div
            className="categories"
            role="group"
            aria-label="Secciones del catálogo"
          >
            {groups.map(({ name, icon }) => (
              <button
                className="category"
                key={name}
                aria-pressed={(activeGroup?.name ?? cat) === name}
                onClick={() => chooseTab(name)}
              >
                <NovaIcon name={icon} />
                <span>{name}</span>
              </button>
            ))}
            <div className="sortbar">
              <OrderMenu value={sort} onChange={setSort} />
              <button
                className={"pill filter-btn " + (filtered ? "on" : "")}
                aria-label="Filtros"
                title="Filtros"
                onClick={() => {
                  setDraft(filter);
                  showFilters(true);
                }}
              >
                <SlidersHorizontal size={17} />
                Filtros
              </button>
            </div>
          </div>
        </div>
        {!grouped && (
          <div className="between shop-title results-title">
            <h2>
              {onlyFav
                ? "Mis favoritos"
                : q
                  ? "Resultados para “" + q + "”"
                  : cat === "Todos"
                    ? "Todos los productos"
                    : (activeGroup?.name ?? cat)}
              <span className="count">{list.length}</span>
            </h2>
            {activeGroup && activeGroup.categories.length > 1 && (
              <div
                className="subcategories"
                role="group"
                aria-label={"Tipos de " + activeGroup.name.toLowerCase()}
              >
                {[activeGroup.name, ...activeGroup.categories].map((item) => (
                  <button
                    key={item}
                    aria-pressed={cat === item}
                    aria-label={
                      item === "IA" ? "Inteligencia artificial" : undefined
                    }
                    onClick={() => choose(item)}
                  >
                    {item === activeGroup.name ? (
                      "Todas"
                    ) : item === "IA" ? (
                      <span>
                        <span className="ia-full">Inteligencia artificial</span>
                        <span className="ia-short">IA</span>
                      </span>
                    ) : (
                      item
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {(filtered || q || sort !== "Destacados") && (
          <button
            className="clear"
            onClick={filtered || q ? reset : () => setSort("Destacados")}
          >
            <X size={16} />
            {filtered || q
              ? "Limpiar búsqueda y filtros"
              : "Quitar orden por " + sort.toLowerCase()}
          </button>
        )}
        {!list.length ? (
          <Empty
            icon={onlyFav ? "favoritos" : Search}
            title={
              onlyFav && !favs.length
                ? "Guarda tus productos favoritos"
                : "No hay resultados"
            }
            copy={
              onlyFav && !favs.length
                ? "Toca el corazón en un producto para encontrarlo aquí"
                : "Prueba con otra categoría o cambia los filtros"
            }
            action={onlyFav ? "Ir a la tienda" : "Ver todos"}
            onClick={() => {
              reset();
              if (onlyFav) go("/");
            }}
          />
        ) : grouped ? (
          <div className="catalog-blocks">
            {blocks.map(({ department, items }, index) => (
              <Fragment key={department.name}>
                <CatalogBlock
                  department={department}
                  items={items}
                  choose={choose}
                />
                {index === 0 && panels.length > 0 && <Banners ads={panels} />}
              </Fragment>
            ))}
          </div>
        ) : (
          <ProductGrid items={list} />
        )}
      </section>
      {filters && (
        <Dialog title="Filtros" close={() => showFilters(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              setFilter(draft);
              showFilters(false);
            }}
          >
            <b>Precio en {unit}</b>
            <div className="pair">
              {(["min", "max"] as const).map((k) => (
                <label key={k}>
                  {k === "min" ? "Mínimo" : "Máximo"}
                  <input
                    type="number"
                    min="0"
                    step=".01"
                    placeholder={k === "min" ? "0" : "Sin límite"}
                    value={draft[k]}
                    onChange={(e) =>
                      setDraft({ ...draft, [k]: e.target.value })
                    }
                  />
                </label>
              ))}
            </div>
            <label>
              Entrega
              <select
                aria-label="Entrega"
                value={draft.delivery}
                onChange={(e) =>
                  setDraft({ ...draft, delivery: e.target.value })
                }
              >
                <option value="Toda">Cualquier modalidad</option>
                <option>Inmediata</option>
                <option>Manual</option>
              </select>
            </label>
            <label className="inline">
              <input
                type="checkbox"
                checked={draft.stock}
                onChange={(e) =>
                  setDraft({ ...draft, stock: e.target.checked })
                }
              />
              Solo disponibles con precio confirmado
            </label>
            <button className="btn black">
              Ver productos ({results(draft).length})
            </button>
            <button
              type="button"
              className="plain center"
              onClick={() => setDraft(baseline)}
            >
              Restablecer filtros
            </button>
          </form>
        </Dialog>
      )}
      <div className="end-links">
        <button onClick={() => open("how")}>
          <MessageCircleQuestion />
          Cómo comprar
        </button>
        <button onClick={() => go("/billetera")}>
          <Wallet />
          Billetera
        </button>
        <button onClick={() => go("/mis-compras")}>
          <ShoppingBag />
          Mis compras
        </button>
      </div>
    </>
  );
}
export function Detail({ p }: { p: Product }) {
  const { data, open, go, money, save, busy } = useShop(),
    [selected, select] = useState(p.plans.indexOf(planOf(p))),
    v = p.plans[selected],
    ok = ready(v);
  const [confirm, setConfirm] = useState(false);
  const related = data.items
    .filter((i) => i.id !== p.id && i.category === p.category)
    .slice(0, 4);
  const renewal =
    Number(new URLSearchParams(location.search).get("renovar")) || undefined;
  const reviews = data.reviews.filter((x) => x.product === p.id);
  const checkout = async () => {
    if (
      await save(
        "order",
        { product: p.id, variant: selected, renewal },
        "Pedido de prueba registrado",
      )
    )
      go("/mis-compras");
    setConfirm(false);
  };
  return (
    <section className="standalone">
      <div className="crumbs">
        <button onClick={() => go("/")}>Inicio</button>
        <ChevronRight size={15} />
        <button onClick={() => go("/?cat=" + p.category)}>{p.category}</button>
        <ChevronRight size={15} />
        {p.name}
      </div>
      <div className="detail">
        <div>
          <div className="cover">
            <Artwork p={p} />
            <Favorite p={p} />
          </div>
          <div className="description">
            <h2>
              {p.category === "Cursos"
                ? "Lo que aprenderás"
                : "Acerca del producto"}
            </h2>
            <p>{p.description}</p>
            <p className="minor">
              {p.sales > 0 && (
                <span className="sales">{p.sales} ventas registradas</span>
              )}
              {p.renew
                ? "Admite renovación"
                : "Consulta las condiciones antes de elegir tu plan"}
            </p>
          </div>
        </div>
        <div className="box stack">
          <div className="inline">
            <span className="badge">{p.category}</span>
            <span className="inline">
              {instant(p) ? <Bolt size={16} /> : <Clock3 size={16} />}Entrega{" "}
              {instant(p) ? "inmediata" : "manual"}
            </span>
          </div>
          <h1>{p.name}</h1>
          <b>{renewal ? "Renueva tu acceso" : "Elige una opción"}</b>
          {p.plans.map((plan, i) => (
            <button
              className="plan between"
              key={i}
              disabled={!ready(plan)}
              aria-pressed={i === selected && ok}
              onClick={() => select(i)}
            >
              <span>
                <b>{plan.label}</b>
                <small>
                  {plan.days ? plan.days + " días" : "Duración por confirmar"}
                </small>
                <small>
                  {plan.stock === null
                    ? "Activación manual"
                    : plan.stock
                      ? plan.stock + " disponible" + (plan.stock > 1 ? "s" : "")
                      : "Agotado"}
                </small>
              </span>
              <strong>
                {plan.price ? money(plan.price) : "Por confirmar"}
              </strong>
            </button>
          ))}
          <div className="between total">
            Total<strong>{ok ? money(v.price) : "—"}</strong>
          </div>
          {!ok ? (
            <a
              className="btn black"
              href={whatsapp}
              rel="noreferrer"
              target="_blank"
            >
              Consultar disponibilidad <ArrowUpRight size={17} />
            </a>
          ) : !data.user ? (
            <button className="btn black" onClick={() => open("login")}>
              Ingresar para comprar <ArrowRight size={17} />
            </button>
          ) : data.user.balance < v.price ? (
            <button
              className="btn black"
              onClick={() =>
                go(
                  "/billetera?volver=" +
                    p.id +
                    (renewal ? "&renovar=" + renewal : ""),
                )
              }
            >
              Recargar mi billetera
            </button>
          ) : (
            <button className="btn black" onClick={() => setConfirm(true)}>
              Revisar pedido
            </button>
          )}
          <p className="minor inline">
            <ShieldCheck size={17} />
            Prueba sin cobros ni accesos reales
          </p>
        </div>
      </div>
      <section className="description">
        <h2>Reseñas de compradores</h2>
        {reviews.length ? (
          reviews.map((r, i) => (
            <div className="box" key={i}>
              <b>
                {r.name} <span className="badge">{r.rating}</span>{" "}
                <Star size={14} />
              </b>
              <p>{r.body}</p>
            </div>
          ))
        ) : (
          <p className="minor">Todavía no hay reseñas en esta tienda</p>
        )}
      </section>
      {!!related.length && (
        <>
          <h2 className="section-title">También te puede interesar</h2>
          <div className="grid">
            {related.map((i) => (
              <Card p={i} key={i.id} />
            ))}
          </div>
        </>
      )}
      {confirm && (
        <Dialog close={() => setConfirm(false)} title="Revisa tu pedido">
          <div className="stack">
            <h3>{p.name}</h3>
            <p>{v.label}</p>
            <p>{v.days ? v.days + " días" : "Duración por confirmar"}</p>
            <p>
              La entrega{" "}
              {instant(p)
                ? "inmediata se simulará al confirmar"
                : "manual queda pendiente de preparación"}
            </p>
            <p>El pedido de prueba no incluye cuentas ni licencias reales</p>
            <div className="between">
              Saldo actual<b>{money(data.user!.balance)}</b>
            </div>
            <div className="between">
              Saldo después del pedido
              <b>{money(data.user!.balance - v.price)}</b>
            </div>
            <button disabled={busy} className="btn black" onClick={checkout}>
              <Check size={18} />
              Confirmar prueba por {money(v.price)}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
