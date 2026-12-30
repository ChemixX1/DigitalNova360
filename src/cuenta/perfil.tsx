import { fields, longDate, soles, useShop } from "../lib/tienda";
import { Campo, Enlace, PideCuenta, Titulo } from "../ui/piezas";
import { LogOut } from "../ui/iconos";

export function Perfil() {
  const { data, save, busy, go } = useShop();
  const u = data.user;
  if (!u)
    return (
      <PideCuenta
        name="Mi cuenta"
        fondo="perfil"
        why="Actualiza tus datos y revisa tus compras"
      />
    );
  const { orders } = data.mine!;
  return (
    <>
      <Titulo
        name="Mi cuenta"
        fondo="perfil"
        extra={
          <>
            <p>{u.email}</p>
            <div className="row">
              <Enlace
                className="btn white"
                href={u.active ? "/gestor" : "/revendedores"}
              >
                {u.active ? "Abrir mi gestor" : "Precios de revendedor"}
              </Enlace>
              <button
                className="btn ghost"
                onClick={async () => {
                  if (await save("exit", {}, "Sesión cerrada")) go("/");
                }}
              >
                <LogOut />
                Cerrar sesión
              </button>
            </div>
          </>
        }
      />
      <div className={orders.length ? "two" : undefined}>
        <form
          className="box stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (await save("profile", fields(form), "Datos guardados"))
              form
                .querySelectorAll<HTMLInputElement>("[type=password]")
                .forEach((i) => (i.value = ""));
          }}
        >
          <h2>Tus datos</h2>
          <div className="cols">
            <Campo label="Nombre">
              <input
                name="name"
                defaultValue={u.name}
                autoComplete="name"
                minLength={2}
                maxLength={42}
                required
              />
            </Campo>
            <Campo label="WhatsApp">
              <input
                name="phone"
                type="tel"
                defaultValue={u.phone}
                autoComplete="tel"
                maxLength={20}
              />
            </Campo>
          </div>
          <hr />
          <h2>Cambiar contraseña</h2>
          <div className="cols">
            <Campo label="Contraseña actual">
              <input
                name="current"
                type="password"
                autoComplete="current-password"
                maxLength={128}
              />
            </Campo>
            <Campo label="Contraseña nueva">
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
              />
            </Campo>
          </div>
          <button className="btn main" disabled={busy}>
            Guardar
          </button>
        </form>
        <section
          className="box roll"
          aria-label="Compras"
          hidden={!orders.length}
        >
          <h2>Compras</h2>
          <ul className="ledger" tabIndex={0} aria-label="Lista de compras">
            {orders.slice(0, 30).map((o) => (
              <li key={o.id}>
                <span>
                  <b>{o.detail}</b>
                  <small>
                    {o.kind === "renovacion" ? "Renovación" : "Pedido"} {o.id},{" "}
                    {longDate(o.created)}
                  </small>
                </span>
                <b>{soles(o.total)}</b>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
