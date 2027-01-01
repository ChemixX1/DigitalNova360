import { useEffect, useState } from "react";
import {
  cents,
  longDate,
  payText,
  plainAmount,
  soles,
  useShop,
  whatsapp,
} from "../lib/tienda";
import type { AutoMethod, Topup } from "../lib/tipos";
import {
  Campo,
  Dato,
  Enlace,
  PideCuenta,
  Segmentos,
  Titulo,
} from "../ui/piezas";
import { WhatsApp } from "../ui/iconos";

const kinds: Record<string, string> = {
  recarga: "Recarga",
  bono: "Bono de recarga",
  compra: "Compra",
  renovacion: "Renovación",
  devolucion: "Devolución",
  ajuste: "Ajuste",
  membresia: "Membresía de revendedor",
};
const states: Record<Topup["state"], string> = {
  esperando: "Esperando pago",
  revision: "En revisión",
  acreditada: "Acreditada",
  rechazada: "Rechazada",
  vencida: "Vencida",
};
const target = {
  yape: "Número de Yape",
  binance: "Binance ID",
  paypal: "Correo de PayPal",
};

/** Recarga abierta: qué enviar, a quién y el estado en vivo */
function Pago({ t, m }: { t: Topup; m: AutoMethod }) {
  const { save, busy, data, reload } = useShop();
  const [code, setCode] = useState(t.code);
  const waiting = t.mode === "monto" || !!t.code;
  useEffect(() => {
    const timer = setInterval(reload, waiting ? 4000 : 12000);
    return () => clearInterval(timer);
  }, [reload, waiting]);
  return (
    <section className="box stack" aria-label="Pago pendiente">
      <h2>Paga con {m.name}</h2>
      <ol className="steps">
        <li>
          <b>Envía el monto exacto</b>
          {t.mode === "monto" && (
            <span>Los céntimos identifican tu pago, no los cambies</span>
          )}
          <div className="data fill">
            <Dato
              big
              label={
                "Monto en " + (t.currency === "PEN" ? "soles" : t.currency)
              }
              value={plainAmount(t.pay)}
            />
            <Dato big label={target[m.id]} value={m.to} />
          </div>
          {m.holder && <small>A nombre de {m.holder}</small>}
        </li>
        {t.mode === "codigo" && (
          <li>
            <b>Escribe el código de seguridad</b>
            <span>Son los 3 dígitos que muestra tu comprobante de Yape</span>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                save<{ credited: boolean }>("topup/code", { id: t.id, code });
              }}
            >
              <input
                className="code"
                aria-label="Código de seguridad"
                inputMode="numeric"
                autoComplete="off"
                pattern="\d{3}"
                maxLength={3}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              />
              <button
                className="btn main"
                disabled={busy || code.length !== 3 || code === t.code}
              >
                Confirmar pago
              </button>
            </form>
          </li>
        )}
        <li>
          <b>Tu saldo se acredita solo</b>
          <span role="status">
            {waiting
              ? "Buscando tu pago, suele tardar menos de un minuto"
              : "Al confirmar el código revisamos tu pago"}
          </span>
        </li>
      </ol>
      <div className="row">
        {data.demo && (
          <button
            className="btn"
            disabled={busy || (t.mode === "codigo" && !t.code)}
            onClick={() =>
              save(
                "demo/pago",
                { id: t.id, code: t.code || "000" },
                "Llegó el aviso de " + m.name,
              )
            }
          >
            Simular el aviso del teléfono
          </button>
        )}
        <Enlace
          className="link"
          href={whatsapp(
            data.config.whatsapp,
            "Hola, pagué una recarga de " +
              payText(t.pay, t.currency) +
              " con " +
              m.name +
              " y aún no la veo",
          )}
        >
          Ya pagué y no aparece
        </Enlace>
      </div>
    </section>
  );
}

export function Billetera() {
  const { data, path, money, save, busy } = useShop();
  const { config, mine, user } = data;
  const asked = Number(new URLSearchParams(path.split("?")[1]).get("monto"));
  const [amount, setAmount] = useState(() =>
    plainAmount(asked > 0 ? asked : 3000),
  );
  const [method, setMethod] = useState<string>(
    config.auto[0]?.id ?? config.methods[0]?.id ?? "",
  );
  const [again, setAgain] = useState(false);
  if (!mine || !user)
    return (
      <PideCuenta
        name="Billetera"
        fondo="billetera"
        why="Recarga saldo y paga tus compras al instante"
      />
    );
  const open = mine.topups.find((t) => t.state === "esperando");
  const openMethod = config.auto.find((m) => m.id === open?.method);
  const auto = config.auto.find((m) => m.id === method);
  const manual = config.methods.find((m) => m.id === method);
  const value = cents(amount) || 0;
  const bonus = config.packs
    .filter((p) => value >= p.amount)
    .reduce((t, p) => Math.max(t, p.bonus), 0);
  const bad = value < config.minTopup || value > config.maxTopup;
  const methods = [...config.auto, ...config.methods].map(
    (m) => [m.id as string, m.name] as const,
  );
  return (
    <>
      <Titulo
        name="Billetera"
        fondo="billetera"
        extra={
          <div className="wallet">
            <strong>{money(user.balance)}</strong>
            <span>Saldo disponible</span>
          </div>
        }
      />
      <div className={mine.ledger.length ? "two" : undefined}>
        <div className="stack">
          {open && openMethod && !again ? (
            <>
              <Pago key={open.id} t={open} m={openMethod} />
              <button className="link" onClick={() => setAgain(true)}>
                Cambiar monto o método
              </button>
            </>
          ) : (
            <section className="box" aria-label="Recargar">
              <h2>Recargar</h2>
              {!methods.length ? (
                <>
                  <p className="muted">
                    Por ahora las recargas se coordinan por WhatsApp
                  </p>
                  <Enlace
                    className="btn main"
                    href={whatsapp(
                      config.whatsapp,
                      "Hola, quiero recargar mi billetera",
                    )}
                  >
                    <WhatsApp />
                    Escribir por WhatsApp
                  </Enlace>
                </>
              ) : (
                <form
                  className="stack"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const code = String(
                      new FormData(e.currentTarget).get("code") ?? "",
                    ).trim();
                    if (
                      await save(
                        "topup",
                        { amount: value, method, code },
                        manual
                          ? "Recibimos tu operación, la revisaremos pronto"
                          : undefined,
                      )
                    )
                      setAgain(false);
                  }}
                >
                  <div className="packs fill" role="group" aria-label="Montos">
                    {[1000, 2000, ...config.packs.map((p) => p.amount)]
                      .filter((n, i, l) => l.indexOf(n) === i)
                      .sort((a, b) => a - b)
                      .map((n) => {
                        const plus = config.packs.find(
                          (p) => p.amount === n,
                        )?.bonus;
                        return (
                          <button
                            type="button"
                            key={n}
                            aria-pressed={value === n}
                            onClick={() => setAmount(plainAmount(n))}
                          >
                            <b>{soles(n)}</b>
                            {plus && <small>+ {soles(plus)}</small>}
                          </button>
                        );
                      })}
                  </div>
                  <Campo
                    label="Monto en soles"
                    hint={
                      "Desde " +
                      soles(config.minTopup) +
                      " hasta " +
                      soles(config.maxTopup)
                    }
                  >
                    <input
                      inputMode="decimal"
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </Campo>
                  <Segmentos
                    label="Método de pago"
                    value={method}
                    options={methods}
                    onChange={setMethod}
                  />
                  {auto && (
                    <p className="muted">
                      {auto.currency === "PEN"
                        ? "Se acredita solo"
                        : "Se cobra en " +
                          (auto.currency === "USD" ? "dólares" : "USDT") +
                          " a S/ " +
                          plainAmount(config.rate) +
                          " y se acredita solo"}
                    </p>
                  )}
                  {manual && (
                    <>
                      <p className="alert">{manual.detail}</p>
                      <Campo
                        label="Número de operación"
                        hint="El equipo lo revisa antes de acreditar"
                      >
                        <input
                          name="code"
                          minLength={4}
                          maxLength={40}
                          required
                        />
                      </Campo>
                    </>
                  )}
                  <div className="total">
                    <span>{bonus ? "Recibes con bono" : "Recibes"}</span>
                    <strong>{soles(value + bonus)}</strong>
                  </div>
                  <button className="btn main big" disabled={busy || bad}>
                    {manual ? "Enviar para revisión" : "Continuar al pago"}
                  </button>
                </form>
              )}
            </section>
          )}
          {mine.topups.length > 0 && (
            <section className="box" aria-label="Recargas">
              <h2>Tus recargas</h2>
              <ul className="ledger">
                {mine.topups.slice(0, 6).map((t) => (
                  <li key={t.id}>
                    <span>
                      <b>
                        {[...config.auto, ...config.methods].find(
                          (m) => m.id === t.method,
                        )?.name ?? t.method}
                      </b>
                      <small>{longDate(t.created)}</small>
                    </span>
                    <span className={"tag " + t.state}>{states[t.state]}</span>
                    <b>{soles(t.amount)}</b>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <section
          className="box roll"
          aria-label="Movimientos"
          hidden={!mine.ledger.length}
        >
          <h2>Movimientos</h2>
          <ul className="ledger" tabIndex={0} aria-label="Lista de movimientos">
            {mine.ledger.slice(0, 30).map((l) => (
              <li key={l.id}>
                <span>
                  <b>{kinds[l.kind] ?? l.kind}</b>
                  <small>
                    {l.detail}, {longDate(l.created)}
                  </small>
                </span>
                <b className={l.amount > 0 ? "plus" : ""}>
                  {l.amount > 0 ? "+ " : "- "}
                  {soles(Math.abs(l.amount))}
                </b>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
