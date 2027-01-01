import { categoryName, useShop, whatsapp } from "../lib/tienda";
import type { Product } from "../lib/tipos";
import { Fondo, fondoDe, pantalla } from "../ui/fondo";
import { Artwork, tonoDe } from "../ui/marca";
import { Enlace, Nota } from "../ui/piezas";
import { Compra } from "./compra";
import { Entrega, Gusta, Sugerencias } from "./tarjetas";
import { Check, ChevronRight, WhatsApp } from "../ui/iconos";

export function Producto({ product: p }: { product: Product }) {
  const { data } = useShop();
  const section = "/?cat=" + p.category;
  const reviews = data.reviews.filter((r) => r.product === p.id);
  // Primero los de su categoría y luego el resto, siempre una fila completa
  const near = data.items
    .filter((x) => x.id !== p.id)
    .sort(
      (a, b) =>
        Number(b.category === p.category) - Number(a.category === p.category),
    );
  // Sin precio todavía, lo que ofrece va junto al botón de consulta
  const priced = p.plans.length > 0;
  const about = (
    <div className="about">
      <h2>
        {p.category === "Cursos" ? "Lo que aprenderás" : "Acerca del producto"}
      </h2>
      <p>{p.description}</p>
      {p.rules.length > 0 && (
        <ul className="ticks fill">
          {p.rules.map((r) => (
            <li key={r}>
              <Check />
              {r}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
  return (
    <>
      <nav className="crumbs" aria-label="Ruta">
        <Enlace href="/">Tienda</Enlace>
        <ChevronRight />
        <Enlace href={section}>{categoryName(p.category)}</Enlace>
      </nav>
      <div className="detail">
        <div className={"stage " + pantalla(fondoDe(section), tonoDe(p.id))}>
          <Fondo de={fondoDe(section)} />
          <Artwork id={p.id} name={p.name} clip="start" />
          <Gusta p={p} />
        </div>
        <div className="box buy">
          <h1>{p.name}</h1>
          <div className="meta">
            <span>{categoryName(p.category)}</span>
            <Entrega p={p} />
          </div>
          {!priced && about}
          <Compra product={p} />
          {priced && (
            <Enlace
              className="link"
              href={whatsapp(
                data.config.whatsapp,
                "Hola, tengo una duda sobre " + p.name,
              )}
            >
              <WhatsApp />
              Preguntar por WhatsApp
            </Enlace>
          )}
        </div>
        {priced && about}
      </div>
      {reviews.length > 0 && (
        <section aria-labelledby="opiniones">
          <h2 id="opiniones" className="section-title">
            Reseñas
          </h2>
          <div className="reviews fill">
            {reviews.slice(0, 6).map((r, i) => (
              <figure key={i}>
                <Nota value={r.rating} />
                <blockquote>{r.body}</blockquote>
                <figcaption>{r.name}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
      <Sugerencias title="También te puede interesar" list={near} />
    </>
  );
}
