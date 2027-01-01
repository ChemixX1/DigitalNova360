import {
  doorUrl,
  fields,
  mainPlan,
  shortDate,
  soles,
  useShop,
} from "../lib/tienda";
import { Insignia } from "../ui/iconos";
import { Campo, Enlace, Titulo } from "../ui/piezas";

const perks = [
  ["billetera", "Precio de revendedor en toda la tienda"],
  ["comunidad", "Tus clientes y sus vencimientos en un gestor"],
  ["avisos", "Avisos por WhatsApp y ganancia del mes"],
] as const;

export function Revendedores() {
  const { data, save, busy, path, go } = useShop();
  const { user, config } = data;
  const off = config.resellerDiscount;
  const fee = config.resellerFee;
  const state = !user ? "nuevo" : user.active ? "vigente" : user.reseller;
  const sample = data.items
    .filter((p) => p.plans.length && p.instant)
    .slice(0, 6);
  // La franja dice en qué va la persona y da el siguiente paso
  const copy = {
    nuevo: `Compra con ${off}% menos en toda la tienda`,
    "": `Compra con ${off}% menos en toda la tienda`,
    vigente: user?.resellerUntil
      ? "Tu membresía vence el " + shortDate(user.resellerUntil)
      : `Ya compras con ${off}% menos en toda la tienda`,
    pendiente: "Estamos revisando tu solicitud y te avisaremos aquí",
    aprobado: `Tu solicitud fue aprobada, activa 30 días por ${soles(fee)}`,
    activo: `Tu membresía venció, activa 30 días más por ${soles(fee)}`,
  }[state];
  return (
    <>
      <Titulo
        name="Revendedores"
        fondo="revendedores"
        extra={
          <>
            <p>{copy}</p>
            {state === "nuevo" && (
              <div className="row">
                <Enlace className="btn white" href={doorUrl("registro", path)}>
                  Crear cuenta
                </Enlace>
                <Enlace className="btn ghost" href={doorUrl("ingresar", path)}>
                  Ya tengo cuenta
                </Enlace>
              </div>
            )}
            {state === "vigente" && (
              <Enlace className="btn white" href="/gestor">
                Abrir mi gestor
              </Enlace>
            )}
            {(state === "aprobado" || state === "activo") && (
              <button
                className="btn white"
                disabled={busy}
                onClick={async () => {
                  if (
                    await save("reseller/activate", {}, "Tu gestor está listo")
                  )
                    go("/gestor");
                }}
              >
                Activar con mi saldo
              </button>
            )}
          </>
        }
      />
      <ul className="perks fill" aria-label="Qué incluye">
        {perks.map(([icon, text]) => (
          <li className="box" key={icon}>
            <Insignia name={icon} />
            {text}
          </li>
        ))}
      </ul>
      <div className={state === "" ? "two" : undefined}>
        {state === "" && (
          <form
            className="box stack"
            onSubmit={(e) => {
              e.preventDefault();
              save(
                "reseller/request",
                fields(e.currentTarget),
                "Solicitud enviada",
              );
            }}
          >
            <h2>Solicita tu acceso</h2>
            <Campo label="WhatsApp">
              <input
                name="phone"
                type="tel"
                defaultValue={user!.phone}
                required
                maxLength={20}
              />
            </Campo>
            <Campo label="Cuéntanos cómo vendes">
              <textarea
                name="note"
                rows={4}
                maxLength={400}
                placeholder="Redes, cantidad de clientes, plataformas que más piden"
              />
            </Campo>
            <button className="btn main big" disabled={busy}>
              Enviar solicitud
            </button>
            <small className="muted">
              {fee
                ? "La membresía cuesta " + soles(fee) + " cada 30 días"
                : "Sin cuota mensual"}
            </small>
          </form>
        )}
        <section className="box">
          <h2>Ejemplo de precios</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th className="num">Cliente</th>
                  <th className="num">Revendedor</th>
                </tr>
              </thead>
              <tbody>
                {sample.map((p) => {
                  const v = mainPlan(p)!;
                  return (
                    <tr key={p.id}>
                      <td>{p.name}</td>
                      <td className="num">{soles(v.list)}</td>
                      <td className="num">
                        <b>
                          {soles(
                            user?.active
                              ? v.price
                              : Math.round((v.list * (100 - off)) / 1000) * 10,
                          )}
                        </b>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
