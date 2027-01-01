export type Ad = {
  id: string;
  slot: "portada" | "modal" | "panel";
  title: string;
  copy: string;
  cta: string;
  href: string;
  enabled: boolean;
  art:
    | "nova"
    | "musica"
    | "edicion"
    | "cursos"
    | "saldo"
    | "comunidad"
    | "revendedores"
    | "regalo";
  /** Palabra gigante del cartel, si falta se usa la suya */
  word?: string;
  start: string;
  end: string;
  priority: number;
  repeat: "sesion" | "visita";
  revision: number;
};
export type Plan = {
  id: number;
  label: string;
  days: number;
  list: number;
  price: number;
  stock: number | null;
};
export type Product = {
  id: string;
  category: string;
  name: string;
  description: string;
  rules: string[];
  ask: string;
  instant: boolean;
  renew: boolean;
  sales: number;
  plans: Plan[];
};
export type Combo = {
  id: number;
  name: string;
  description: string;
  price: number;
  list: number;
  ask: string;
  ready: boolean;
  items: { product: string; name: string; label: string }[];
};
export type Renew = "manual" | "auto" | "no";
export type Access = {
  id: number;
  order: number;
  product: string;
  name: string;
  label: string;
  days: number;
  combo: number | null;
  state: "activo" | "preparando" | "terminado";
  starts: number | null;
  ends: number | null;
  renew: Renew;
  renewable: boolean;
  price: number;
  renewPrice: number;
  note: string;
  todo: boolean;
  created: number;
  client: number | null;
  clientName: string | null;
  clientPhone: string | null;
  resale: number | null;
  credentials:
    | null
    | { text: string }
    | {
        login: string;
        password: string;
        profile: string;
        pin: string;
        updated: number;
      };
};
export type Currency = "PEN" | "USDT" | "USD";
export type AutoMethod = {
  id: "yape" | "binance" | "paypal";
  name: string;
  currency: Currency;
  to: string;
  holder: string;
  mode: "codigo" | "monto";
};
export type Topup = {
  id: number;
  amount: number;
  bonus: number;
  method: string;
  mode: "codigo" | "monto" | "manual";
  pay: number;
  currency: Currency;
  code: string;
  state: "esperando" | "revision" | "acreditada" | "rechazada" | "vencida";
  created: number;
};
export type Notice = {
  id: number;
  title: string;
  body: string;
  href: string;
  seen: number;
  created: number;
};
export type Ticket = {
  id: number;
  access: number | null;
  subject: string;
  body: string;
  reply: string | null;
  created: number;
};
export type Method = { id: string; name: string; detail: string; on: boolean };
export type Store = {
  user: {
    id: number;
    name: string;
    email: string;
    phone: string;
    balance: number;
    reseller: "" | "pendiente" | "aprobado" | "activo";
    resellerUntil: number | null;
    active: boolean;
  } | null;
  admin: boolean;
  demo: boolean;
  items: Product[];
  combos: Combo[];
  ads: Ad[];
  reviews: { name: string; product: string; rating: number; body: string }[];
  mine: {
    accesses: Access[];
    orders: {
      id: number;
      kind: string;
      total: number;
      discount: number;
      detail: string;
      created: number;
    }[];
    ledger: {
      id: number;
      amount: number;
      kind: string;
      detail: string;
      balance: number;
      created: number;
    }[];
    topups: Topup[];
    tickets: Ticket[];
    notices: Notice[];
  } | null;
  config: {
    whatsapp: string;
    group: string;
    auto: AutoMethod[];
    rate: number;
    methods: Method[];
    packs: { amount: number; bonus: number }[];
    minTopup: number;
    maxTopup: number;
    graceHours: number;
    resellerDiscount: number;
    resellerFee: number;
  };
};
export type Post = {
  id: number;
  name: string;
  body: string;
  subject: string;
  channel: string;
  parent: number | null;
  created: number;
};
export type Line =
  | { plan: number; qty: number; note?: string }
  | { combo: number; note?: string };
export type Client = {
  id: number;
  name: string;
  phone: string;
  note: string;
  created: number;
};
export type ResellerData = {
  clients: Client[];
  resales: {
    id: number;
    access: number;
    client: number | null;
    price: number;
    cost: number;
    created: number;
    product: string;
    client_name: string | null;
  }[];
};

// ---------- Panel ----------
export type PanelProfile = {
  id: number;
  account: number;
  label: string;
  state: string;
  access: number | null;
  ends: number | null;
  renew: Renew | null;
  member: string | null;
  phone: string | null;
};
export type PanelAccount = {
  id: number;
  product: string;
  pool: string;
  supplier: number | null;
  login: string;
  cost: number;
  bought: number;
  expires: number | null;
  state: "activa" | "caida";
  rotate: number;
  note: string;
  updated: number;
  name: string;
  supplier_name: string | null;
  supplier_phone: string | null;
  profiles: PanelProfile[];
};
export type PanelPlan = {
  id: number;
  label: string;
  days: number;
  price: number;
  reseller: number | null;
  pool: string;
  enabled: number;
  stock: number | null;
};
export type PanelProduct = {
  id: string;
  category: string;
  name: string;
  description: string;
  delivery: "stock" | "manual";
  renew: number;
  ask: string;
  enabled: number;
  plans: PanelPlan[];
};
export type PanelAccess = {
  id: number;
  member: number;
  product: string;
  combo: number | null;
  price: number;
  note: string;
  starts: number | null;
  ends: number | null;
  renew: Renew;
  state: "activo" | "preparando";
  todo: number;
  created: number;
  name: string;
  kind: "stock" | "manual";
  label: string;
  member_name: string;
  phone: string;
  profile: string | null;
  account: number | null;
};
export type Member = {
  id: number;
  name: string;
  email: string;
  phone: string;
  balance: number;
  blocked: number;
  reseller: "" | "pendiente" | "aprobado" | "activo";
  reseller_note: string;
  reseller_until: number | null;
  discount: number | null;
  created: number;
  active: number;
  spent: number;
};
export type Supplier = {
  id: number;
  name: string;
  phone: string;
  note: string;
  accounts: number;
  spent: number;
};
export type Coupon = {
  id: number;
  code: string;
  kind: "porcentaje" | "monto";
  value: number;
  minimum: number;
  max_uses: number;
  audience: "todos" | "clientes" | "revendedores";
  ends: number | null;
  enabled: number;
  used: number;
};
export type PanelCombo = {
  id: number;
  name: string;
  description: string;
  price: number;
  enabled: number;
  plans: number[];
};
type AutoConfig = { on: boolean; to: string; holder: string };
export type Config = Omit<Store["config"], "auto"> & {
  auto: {
    yape: AutoConfig & { mode: "codigo" | "monto" };
    binance: AutoConfig;
    paypal: AutoConfig;
  };
  remindDays: number;
  supplierDays: number;
};
export type PanelData = {
  now: number;
  demo: boolean;
  config: Config;
  hook: {
    ready: boolean;
    seen: number | null;
    created: number | null;
    device: string;
    android: number;
    access: boolean;
    pending: number;
    hidden: number | null;
  };
  finance: {
    sales: number;
    orders: number;
    costs: number;
    wallets: number;
    topups: number;
    days: { day: number; total: number }[];
  };
  products: PanelProduct[];
  accounts: PanelAccount[];
  suppliers: Supplier[];
  accesses: PanelAccess[];
  orders: {
    id: number;
    kind: string;
    total: number;
    discount: number;
    detail: string;
    created: number;
    member_name: string;
    coupon: string | null;
  }[];
  topups: (Topup & {
    member: number;
    member_name: string;
    phone: string;
    note: string;
  })[];
  payments: {
    id: number;
    app: AutoMethod["id"];
    payer: string;
    amount: number | null;
    currency: Currency;
    code: string | null;
    raw: string;
    state: string;
    topup: number | null;
    received: number;
  }[];
  members: Member[];
  combos: PanelCombo[];
  coupons: Coupon[];
  expenses: {
    id: number;
    amount: number;
    detail: string;
    created: number;
    supplier_name: string | null;
  }[];
  events: { id: number; kind: string; detail: string; created: number }[];
  tickets: (Ticket & { member_name: string; phone: string })[];
  ads: Ad[];
};
