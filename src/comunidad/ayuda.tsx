import { either, fields, longDate, useShop, whatsapp } from "../lib/tienda";
import { Fondo, pantalla } from "../ui/fondo";
import { Campo, Enlace, PideCuenta, Titulo } from "../ui/piezas";
import { Plus, WhatsApp } from "../ui/iconos";

export function Soporte() {
  const { data, save, busy } = useShop();
  const { mine, config } = data;
  const chat = (
    <Enlace
      className="btn ghost"
      href={whatsapp(config.whatsapp, "Hola, necesito ayuda con mi cuenta")}
    >
      <WhatsApp />
      WhatsApp
    </Enlace>
  );
  if (!mine)
    return (
      <PideCuenta
        name="Soporte"
        fondo="soporte"
        why="Así vemos tu pedido y te respondemos más rápido"
      >
        {chat}
      </PideCuenta>
    );
  return (
    <>
      <Titulo name="Soporte" fondo="soporte" extra={chat} />
      <div className={mine.tickets.length ? "two" : undefined}>
        <form
          className="box stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = fields(form);
            if (
              await save(
                "tickets",
                {
                  subject: f.subject,
                  body: f.body,
                  ...(f.access && { access: Number(f.access) }),
                },
                "El equipo ya recibió tu consulta",
              )
            )
              form.reset();
          }}
        >
          <h2>Nueva consulta</h2>
          <div className="cols">
            <Campo label="Acceso relacionado">
              <select name="access">
                <option value="">Ninguno</option>
                {mine.accesses
                  .filter((a) => a.state !== "terminado")
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}, pedido {a.order}
                    </option>
                  ))}
              </select>
            </Campo>
            <Campo label="Asunto">
              <input name="subject" required maxLength={100} />
            </Campo>
          </div>
          <Campo label="Mensaje">
            <textarea name="body" required maxLength={1600} rows={5} />
          </Campo>
          <button className="btn main" disabled={busy}>
            Enviar consulta
          </button>
        </form>
        <section
          className="stack"
          aria-label="Tus consultas"
          hidden={!mine.tickets.length}
        >
          {mine.tickets.map((t) => (
            <article className="box" key={t.id}>
              <div className="row between">
                <h3>{t.subject}</h3>
                <span
                  className={"tag " + (t.reply ? "acreditada" : "esperando")}
                >
                  {t.reply ? "Respondida" : "Pendiente"}
                </span>
              </div>
              <small className="muted">{longDate(t.created)}</small>
              <p className="body">{t.body}</p>
              {t.reply && (
                <div className="reply">
                  <b>Equipo Nova360</b>
                  <p className="body">{t.reply}</p>
                </div>
              )}
            </article>
          ))}
        </section>
      </div>
    </>
  );
}

export function Ayuda() {
  const { data } = useShop();
  const { auto, graceHours } = data.config;
  const names = either(auto.map((a) => a.name));
  const topics: [string, string[]][] = [
    [
      "¿Cómo recargo mi billetera?",
      [
        "Entra a Billetera, elige un monto y un método",
        names
          ? "Con " + names + " el saldo se acredita solo cuando llega tu pago"
          : "El equipo revisa tu operación y acredita el saldo",
      ],
    ],
    [
      "¿Por qué me piden un código de Yape?",
      [
        "Tu comprobante muestra un código de seguridad de 3 dígitos",
        "Lo usamos para reconocer tu pago sin que envíes capturas",
      ],
    ],
    [
      "¿Cuándo recibo mi acceso?",
      [
        "Los productos con entrega inmediata muestran usuario y clave apenas compras",
        "Los que activa el equipo aparecen en preparación y recibes un aviso cuando están listos",
      ],
    ],
    [
      "¿Cómo renuevo?",
      [
        "En Mis compras puedes renovar en cualquier momento, los días se suman a los que te quedan",
        "También puedes dejar la renovación automática con tu saldo",
      ],
    ],
    [
      "¿Qué pasa si no renuevo?",
      [
        "Elige No renovar y el acceso termina en su fecha",
        graceHours
          ? "Si no eliges nada, tienes " +
            graceHours +
            " horas después del vencimiento para renovar"
          : "Si no eliges nada, el acceso termina al vencer",
      ],
    ],
    [
      "¿Y si cambia la clave de mi cuenta?",
      ["La clave nueva aparece sola en Mis compras y te llega un aviso"],
    ],
    [
      "¿Cómo funcionan los combos?",
      [
        "Pagas menos por varias plataformas juntas y cada una queda como un acceso separado",
        "Al vencer puedes renovar solo las que quieras conservar",
      ],
    ],
  ];
  return (
    <>
      <Titulo name="Centro de ayuda" fondo="ayuda" />
      <div className="help">
        <div className="faq">
          {topics.map(([q, a]) => (
            <details key={q} name="ayuda">
              <summary>
                {q}
                <Plus />
              </summary>
              {a.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </details>
          ))}
        </div>
        <aside className={"contact " + pantalla("soporte")}>
          <Fondo de="soporte" />
          <h2>¿Aún tienes dudas?</h2>
          <Enlace className="btn white" href="/soporte">
            Contactar con soporte
          </Enlace>
          <Enlace
            className="btn ghost"
            href={whatsapp(data.config.whatsapp, "Hola, tengo una consulta")}
          >
            <WhatsApp />
            WhatsApp
          </Enlace>
        </aside>
      </div>
    </>
  );
}

export function Legal({ kind }: { kind: "terminos" | "privacidad" }) {
  const { data } = useShop();
  const { graceHours } = data.config;
  const terms: [string, string[]][] = [
    [
      "Compras",
      [
        "El precio se paga con el saldo de tu billetera y se muestra en soles, el valor en dólares es una referencia",
        "La vigencia empieza cuando recibes el acceso",
      ],
    ],
    [
      "Uso de los accesos",
      [
        "Usa solo el perfil y la cantidad de dispositivos que indica tu plan",
        "No cambies la clave, el correo ni los perfiles de una cuenta compartida",
      ],
    ],
    [
      "Vencimiento y renovación",
      [
        "Renovar suma días a tu acceso actual",
        graceHours
          ? "Sin renovación, el acceso se cierra " +
            graceHours +
            " horas después de vencer"
          : "Sin renovación, el acceso se cierra al vencer",
      ],
    ],
    [
      "Fallas y devoluciones",
      [
        "Si una cuenta deja de funcionar durante tu vigencia, la reemplazamos o devolvemos el valor correspondiente a tu billetera",
        "Los pedidos que el equipo no pueda entregar se devuelven completos",
      ],
    ],
  ];
  const privacy: [string, string[]][] = [
    [
      "Qué guardamos",
      [
        "Tu nombre, correo, WhatsApp, compras, recargas y consultas",
        "Tu contraseña se guarda protegida y nadie del equipo puede leerla",
      ],
    ],
    [
      "Pagos",
      [
        "De cada pago recibido guardamos el nombre del pagador, el monto y el código que muestra el aviso",
        "Nunca pedimos claves de tu banco ni datos de tarjetas",
      ],
    ],
    [
      "En tu navegador",
      [
        "Recordamos tu sesión, tema, moneda, favoritos y carrito",
        "No usamos cookies de publicidad",
      ],
    ],
    [
      "Comunidad",
      ["Tu nombre es visible cuando publicas en el foro, el chat o una reseña"],
    ],
    [
      "Tus derechos",
      [
        "Puedes pedir una copia, corregir o eliminar tus datos escribiendo a soporte",
      ],
    ],
  ];
  return (
    <>
      <Titulo
        name={kind === "terminos" ? "Términos de uso" : "Privacidad"}
        fondo="legal"
      />
      <article className="prose fill">
        {(kind === "terminos" ? terms : privacy).map(([title, lines]) => (
          <section className="box" key={title}>
            <h2>{title}</h2>
            {lines.map((l) => (
              <p key={l}>{l}</p>
            ))}
          </section>
        ))}
        {kind === "terminos" && (
          <>
            <section className="box">
              <h2>Marcas</h2>
              <p>
                Los nombres de las plataformas pertenecen a sus dueños y se usan
                para identificar cada servicio
              </p>
              <p>
                Los logos vienen de{" "}
                <Enlace href="https://github.com/gilbarbara/logos">
                  SVG Logos
                </Enlace>
                , <Enlace href="https://simpleicons.org">Simple Icons</Enlace>,{" "}
                <Enlace href="https://lineicons.com">Lineicons</Enlace>,{" "}
                <Enlace href="https://thesvg.org">theSVG</Enlace> y{" "}
                <Enlace href="https://github.com/elax46/custom-brand-icons">
                  Custom Brand Icons
                </Enlace>
              </p>
            </section>
            <section className="box">
              <h2>Íconos y tipografías</h2>
              <p>
                Los íconos son de{" "}
                <Enlace href="https://www.figma.com/community/file/1166831539721848736">
                  Solar
                </Enlace>
                , de 480 Design, con licencia{" "}
                <Enlace href="https://creativecommons.org/licenses/by/4.0/deed.es">
                  Creative Commons Atribución 4.0
                </Enlace>
                , y de{" "}
                <Enlace href="https://phosphoricons.com">Phosphor</Enlace> y{" "}
                <Enlace href="https://hugeicons.com">Hugeicons</Enlace>, con
                licencia MIT
              </p>
              <p>
                Las letras son DM Sans, Manrope y Montserrat, con licencia SIL
                Open Font
              </p>
            </section>
            <section className="box">
              <h2>Créditos del anuncio</h2>
              <p>
                Las escenas son de{" "}
                <Enlace href="https://studio.blender.org/films/">
                  Charge, Spring, Wing It!, Sprite Fright y Tears of Steel
                </Enlace>
                , de Blender Foundation, y la canción es{" "}
                <Enlace href="https://incompetech.com">Latin Industries</Enlace>
                , de Kevin MacLeod
              </p>
              <p>
                Se usan recortadas, con licencia Creative Commons Atribución{" "}
                <Enlace href="https://creativecommons.org/licenses/by/4.0/deed.es">
                  4.0
                </Enlace>{" "}
                y, en Tears of Steel,{" "}
                <Enlace href="https://creativecommons.org/licenses/by/3.0/deed.es">
                  3.0
                </Enlace>
              </p>
              <p>Las pantallas de las aplicaciones son una recreación</p>
            </section>
          </>
        )}
      </article>
    </>
  );
}
