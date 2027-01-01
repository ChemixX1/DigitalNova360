import { hashOf, random } from "./cifrado.mjs";
import { DAY, HOUR } from "./util.mjs";

export const demoKey = "demo-nova360";
export const demoUsers = {
  cliente: "cliente@demo.pe",
  revendedor: "revendedor@demo.pe",
};

// Datos ficticios para mostrar el sistema completo, siempre en memoria
export async function seedDemo(core) {
  const { store, now } = core;
  const { run, all } = store;
  const t = now();
  core.writeKey("config", {
    ...core.config(),
    auto: {
      yape: {
        on: true,
        to: "900000000",
        holder: "Digital Nova360",
        mode: "codigo",
      },
      binance: { on: true, to: "123456789", holder: "DigitalNova360" },
      paypal: { on: true, to: "pagos@demo.pe", holder: "Digital Nova360" },
    },
    methods: core
      .config()
      .methods.map((m) =>
        m.id === "plin"
          ? { ...m, on: true, detail: "900 000 000, Digital Nova360" }
          : m,
      ),
  });
  const supplier = (name, phone, note) =>
    Number(
      run(
        "INSERT INTO suppliers(name,phone,note,created) VALUES(?,?,?,?)",
        name,
        phone,
        note,
        t,
      ).lastInsertRowid,
    );
  const norte = supplier(
    "Proveedor Norte",
    "900000001",
    "Netflix y Disney+, responde en la mañana",
  );
  const digital = supplier(
    "Digital Mayorista",
    "900000002",
    "Prime, HBO Max y Crunchyroll",
  );
  const tools = supplier("Tools Express", "900000003", "CapCut por lote");

  const account = (product, from, cost, days, slots, pool = "") =>
    core.saveAccount({
      product,
      pool,
      supplier: from,
      cost,
      note: "",
      login: product.split("-")[0] + "." + random(2) + "@correo.demo",
      password: "Nova-" + random(3),
      expires: t + days * DAY,
      profiles: Array.from({ length: slots }, (_, i) => ({
        label: slots === 1 ? "Cuenta completa" : "Perfil " + (i + 1),
        pin:
          slots === 1
            ? ""
            : String(1000 + (((i + 1) * 1379 + days * 31) % 9000)),
      })),
    }).id;
  account("netflix-personal-4k-premium", norte, 4200, 3, 5);
  account("netflix-personal-4k-premium", norte, 4200, 21, 5);
  account("disney-7espn", norte, 2400, 12, 4);
  account("disney-7espn", norte, 3200, 26, 4, "espn");
  account("prime-video", digital, 1500, 1, 5);
  account("hbo-max", digital, 1900, 17, 4);
  account("crunchyroll", digital, 1400, 24, 4);
  for (let i = 0; i < 4; i++) account("cap-cup-1-celular", tools, 700, 30, 1);
  account("cap-cut-pro-pc-o-laptop", tools, 900, 30, 2);

  const member = async (name, email, phone, balance) => {
    const salt = random();
    const hash = await hashOf(demoKey, salt);
    const id = Number(
      run(
        "INSERT INTO members(name,email,phone,salt,hash,created) VALUES(?,?,?,?,?,?)",
        name,
        email,
        phone,
        salt,
        hash,
        t - 60 * DAY,
      ).lastInsertRowid,
    );
    core.move(id, balance, "recarga", "Yape");
    return id;
  };
  const lucia = await member(
    "Lucía Ramos",
    demoUsers.cliente,
    "900000011",
    12000,
  );
  const marco = await member(
    "Marco Salas",
    demoUsers.revendedor,
    "900000012",
    30000,
  );
  const others = [
    await member("Diego Paredes", "diego@demo.pe", "900000013", 9000),
    await member("Rosa Quispe", "rosa@demo.pe", "900000014", 8000),
    await member("Kevin Torres", "kevin@demo.pe", "900000015", 7000),
  ];
  const nadia = await member(
    "Nadia Flores",
    "nadia@demo.pe",
    "900000016",
    1000,
  );
  run("UPDATE members SET reseller='activo' WHERE id=?", marco);
  run(
    "UPDATE members SET reseller='pendiente',reseller_note='Vendo por Instagram y tengo 30 clientes fijos' WHERE id=?",
    nadia,
  );

  const plan = (product, i = 0) =>
    all("SELECT id FROM plans WHERE product=? ORDER BY days,price", product)[i]
      .id;
  const combo = (name, description, price, plans) => {
    const id = Number(
      run(
        "INSERT INTO combos(name,description,price,enabled) VALUES(?,?,?,1)",
        name,
        description,
        price,
      ).lastInsertRowid,
    );
    for (const p of plans) run("INSERT INTO combo_items VALUES(?,?)", id, p);
    return id;
  };
  const cine = combo("Noche de cine", "Netflix y Disney+ por un mes", 2200, [
    plan("netflix-personal-4k-premium"),
    plan("disney-7espn"),
  ]);
  combo("Maratón total", "Tres plataformas por un mes", 2500, [
    plan("netflix-personal-4k-premium"),
    plan("prime-video"),
    plan("hbo-max"),
  ]);
  combo("Creador móvil", "Edita y diseña desde tu celular", 1650, [
    plan("cap-cup-1-celular", 1),
    plan("canva-pro"),
  ]);
  const coupon = (...v) =>
    run(
      "INSERT INTO coupons(code,kind,value,minimum,max_uses,audience,ends,enabled) VALUES(?,?,?,?,?,?,?,1)",
      ...v,
    );
  coupon("NOVA10", "porcentaje", 10, 1500, 100, "todos", t + 30 * DAY);
  coupon("VUELVE5", "monto", 500, 2000, 50, "clientes", t + 15 * DAY);

  const buy = (who, lines, ends) => {
    const { accesses, order } = core.place(
      who,
      lines.map((l) => ({ qty: 1, note: "", ...l })),
    );
    accesses.forEach((id, i) => {
      if (ends[i] === undefined) return;
      run(
        "UPDATE accesses SET ends=?,starts=? WHERE id=?",
        t + ends[i] * DAY,
        t + (ends[i] - 30) * DAY,
        id,
      );
    });
    const made = t - Math.min(13, Math.max(0, 30 - (ends[0] ?? 30))) * DAY;
    run("UPDATE orders SET created=? WHERE id=?", made, order);
    return accesses;
  };
  buy(lucia, [{ combo: cine }], [2, 2]);
  buy(lucia, [{ plan: plan("spotify") }], []);
  buy(lucia, [{ plan: plan("crunchyroll") }], [19]);
  const sold = [
    ...buy(
      marco,
      [{ plan: plan("netflix-personal-4k-premium"), qty: 2 }],
      [1.3, 23],
    ),
    ...buy(marco, [{ plan: plan("prime-video") }], [6]),
    ...buy(marco, [{ plan: plan("hbo-max") }], [25]),
  ];
  buy(others[0], [{ plan: plan("netflix-personal-4k-premium") }], [0.6]);
  buy(others[0], [{ plan: plan("cap-cup-1-celular", 1) }], [18]);
  buy(others[1], [{ plan: plan("disney-7espn", 1) }], [9]);
  buy(others[1], [{ plan: plan("canva-pro", 3), note: "rosa@demo.pe" }], []);
  const [late] = buy(others[2], [{ plan: plan("prime-video") }], [-0.4]);
  run("UPDATE accesses SET reminded=1 WHERE id=?", late);
  const [stop] = buy(others[2], [{ plan: plan("hbo-max") }], [4]);
  core.setRenew(stop, "no");

  // Historial de ventas para que el resumen tenga dos semanas de movimiento
  const history = [
    2700, 1500, 3400, 2200, 4100, 1800, 2500, 5200, 3000, 1500, 4400, 3700,
    2900,
  ];
  history.forEach((total, i) =>
    run(
      "INSERT INTO orders(member,kind,subtotal,discount,total,detail,created) VALUES(?,'renovacion',?,0,?,?,?)",
      others[i % 3],
      total,
      total,
      i % 2 ? "Netflix Premium 4K" : "CapCut Pro móvil",
      t - (13 - i) * DAY,
    ),
  );

  const client = (name, phone) =>
    Number(
      run(
        "INSERT INTO clients(reseller,name,phone,note,created) VALUES(?,?,?,'',?)",
        marco,
        name,
        phone,
        t,
      ).lastInsertRowid,
    );
  const ana = client("Ana Belén", "900000021");
  const jorge = client("Jorge Luis", "900000022");
  core.assignClient(sold[0], marco, ana, 1800);
  core.assignClient(sold[1], marco, jorge, 1800);
  core.assignClient(sold[2], marco, ana, 1000);

  core.receivePayment(
    "yape",
    "Confirmación de Pago Yape! CARLA M. te envió un pago por S/ 15. El cód. de seguridad es: 418",
  );
  core.requestTopup(others[1], 3000, "plin", "00481516");
  const post = (who, channel, subject, text, ago) =>
    run(
      "INSERT INTO posts(member,channel,subject,body,created) VALUES(?,?,?,?,?)",
      who,
      channel,
      subject,
      text,
      t - ago * HOUR,
    );
  post(
    others[0],
    "Ayuda y compras",
    "CapCut en dos celulares",
    "Quiero usarlo en mi celular y en el de mi hermana, qué plan me conviene",
    30,
  );
  post(
    others[1],
    "General",
    "Qué están viendo esta semana",
    "Busco una serie corta para el fin de semana",
    9,
  );
  post(lucia, "Chat", "", "Hola a todos, acabo de activar mi combo", 3);
  run(
    "INSERT INTO reviews VALUES(?,?,?,?,?)",
    lucia,
    "crunchyroll",
    5,
    "Me llegó al instante y sin cortes",
    t,
  );
  run(
    "INSERT INTO tickets(member,subject,body,created) VALUES(?,?,?,?)",
    others[2],
    "No me carga Prime Video",
    "Me pide un código al entrar desde el televisor",
    t - 2 * HOUR,
  );
  run("UPDATE notices SET seen=1");
}
