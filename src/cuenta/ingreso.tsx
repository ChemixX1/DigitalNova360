import { type ComponentProps, useEffect, useState } from "react";
import { type Door, doorUrl, fields, useShop, whatsapp } from "../lib/tienda";
import { Eye, EyeOff, Lock, Mail, Phone, User } from "../ui/iconos";
import { Nombre } from "../ui/emblema";
import { Cabecera } from "../ui/marco";
import { Campo, Enlace } from "../ui/piezas";
import { Muro } from "./muro";
import { Traido } from "./robot";

/** Campo alto con su ícono adentro */
function Dato({
  icon: Icon,
  label,
  hint,
  ...input
}: {
  icon: typeof Mail;
  label: string;
  hint?: string;
} & ComponentProps<"input">) {
  return (
    <Campo label={label} hint={hint}>
      <span className="dato">
        <Icon />
        <input {...input} />
      </span>
    </Campo>
  );
}

function Formulario({ kind }: { kind: Door }) {
  const { save, busy, data, error, clearError } = useShop();
  const [shown, show] = useState(false);
  const signup = kind === "registro";
  useEffect(clearError, [clearError]);
  return (
    <div className="ingreso-datos">
      <header>
        <h1>{signup ? "Crea tu cuenta" : "Ingresa a tu cuenta"}</h1>
        <p>
          {signup
            ? "Es gratis y reúne tus accesos, compras y saldo en un solo lugar"
            : "Tus accesos, compras y saldo te esperan"}
        </p>
      </header>
      {error && (
        <p className="alert bad" role="alert">
          {error}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          // Con la cuenta abierta la tienda vuelve sola a la página de antes
          save(
            "account/" + kind,
            fields(e.currentTarget),
            signup ? "Tu cuenta está lista" : "Qué bueno verte",
          );
        }}
      >
        <div className="datos">
          {signup && (
            <Dato
              icon={User}
              label="Nombre"
              name="name"
              autoComplete="name"
              minLength={2}
              maxLength={42}
              required
            />
          )}
          <Dato
            icon={Mail}
            label="Correo"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={180}
            required
          />
          {signup && (
            <Dato
              icon={Phone}
              label="WhatsApp"
              hint="Para avisarte antes de que venza un acceso"
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              maxLength={20}
            />
          )}
          <div className="secreto">
            <Dato
              icon={Lock}
              label="Contraseña"
              hint={signup ? "Mínimo 8 caracteres" : undefined}
              name="password"
              type={shown ? "text" : "password"}
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={8}
              maxLength={128}
              required
            />
            <button
              type="button"
              className="icon"
              aria-label={shown ? "Ocultar clave" : "Mostrar clave"}
              onClick={() => show(!shown)}
            >
              {shown ? <EyeOff /> : <Eye />}
            </button>
          </div>
          {!signup && (
            <Enlace
              className="link"
              href={whatsapp(
                data.config.whatsapp,
                "Hola, olvidé la contraseña de mi cuenta",
              )}
            >
              ¿Olvidaste tu contraseña?
            </Enlace>
          )}
        </div>
        <button className="btn main big" disabled={busy}>
          {signup ? "Crear cuenta" : "Ingresar"}
        </button>
      </form>
      {data.demo && !signup && (
        <small>Para probar usa cliente@demo.pe con la clave demo-nova360</small>
      )}
    </div>
  );
}

/** Ingresar o crear una cuenta, en su propia página: el robot trae el formulario y las plataformas quedan de fondo */
export function Ingreso({ kind, back }: { kind: Door; back: string }) {
  const signup = kind === "registro";
  return (
    <>
      <Cabecera door />
      <main id="contenido" className="ingreso" tabIndex={-1}>
        <Muro />
        <Traido>
          <section className="ingreso-caja t-lima" data-kind={kind}>
            <div className="ingreso-marca">
              <img src="/emblema.avif" alt="" width={640} height={640} />
              <Nombre />
              <p>Tu mundo digital, en un solo lugar</p>
            </div>
            <div className="ingreso-panel">
              <Formulario key={kind} kind={kind} />
            </div>
            <p className="ingreso-cambio">
              {signup ? "¿Ya tienes una cuenta?" : "¿Todavía no tienes cuenta?"}
              <Enlace href={doorUrl(signup ? "ingresar" : "registro", back)}>
                {signup ? "Ingresa" : "Crea tu cuenta"}
              </Enlace>
            </p>
          </section>
        </Traido>
      </main>
    </>
  );
}
