import { DatabaseSync } from "node:sqlite";

const schema = `
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS members(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, phone TEXT NOT NULL DEFAULT '',
  salt TEXT, hash BLOB, balance INTEGER NOT NULL DEFAULT 0 CHECK(balance>=0), blocked INTEGER NOT NULL DEFAULT 0,
  reseller TEXT NOT NULL DEFAULT '', reseller_note TEXT NOT NULL DEFAULT '', reseller_until INTEGER, discount INTEGER,
  created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, member INTEGER REFERENCES members, admin INTEGER, expires INTEGER);
CREATE TABLE IF NOT EXISTS products(
  id TEXT PRIMARY KEY, category TEXT, name TEXT, description TEXT, rules TEXT, ask TEXT, delivery TEXT,
  renew INTEGER, sales INTEGER NOT NULL DEFAULT 0, enabled INTEGER NOT NULL DEFAULT 1, position INTEGER);
CREATE TABLE IF NOT EXISTS plans(
  id INTEGER PRIMARY KEY, product TEXT NOT NULL REFERENCES products, label TEXT, days INTEGER, price INTEGER,
  reseller INTEGER, pool TEXT NOT NULL DEFAULT '', enabled INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS suppliers(id INTEGER PRIMARY KEY, name TEXT, phone TEXT, note TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS accounts(
  id INTEGER PRIMARY KEY, product TEXT NOT NULL REFERENCES products, pool TEXT NOT NULL DEFAULT '',
  supplier INTEGER REFERENCES suppliers, login TEXT, secret TEXT, cost INTEGER NOT NULL DEFAULT 0, bought INTEGER,
  expires INTEGER, state TEXT NOT NULL DEFAULT 'activa', rotate INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '', updated INTEGER);
CREATE TABLE IF NOT EXISTS profiles(
  id INTEGER PRIMARY KEY, account INTEGER NOT NULL REFERENCES accounts, label TEXT, pin TEXT,
  state TEXT NOT NULL DEFAULT 'libre');
CREATE TABLE IF NOT EXISTS combos(id INTEGER PRIMARY KEY, name TEXT, description TEXT, price INTEGER, enabled INTEGER);
CREATE TABLE IF NOT EXISTS combo_items(combo INTEGER REFERENCES combos, plan INTEGER REFERENCES plans, PRIMARY KEY(combo,plan));
CREATE TABLE IF NOT EXISTS coupons(
  id INTEGER PRIMARY KEY, code TEXT UNIQUE, kind TEXT, value INTEGER, minimum INTEGER, max_uses INTEGER,
  audience TEXT, ends INTEGER, enabled INTEGER);
CREATE TABLE IF NOT EXISTS orders(
  id INTEGER PRIMARY KEY, member INTEGER NOT NULL REFERENCES members, kind TEXT, subtotal INTEGER, discount INTEGER, total INTEGER,
  coupon INTEGER REFERENCES coupons, detail TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS clients(id INTEGER PRIMARY KEY, reseller INTEGER REFERENCES members, name TEXT, phone TEXT, note TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS accesses(
  id INTEGER PRIMARY KEY, order_id INTEGER REFERENCES orders, member INTEGER NOT NULL REFERENCES members,
  product TEXT REFERENCES products, plan INTEGER REFERENCES plans, combo INTEGER REFERENCES combos,
  profile INTEGER REFERENCES profiles, price INTEGER, note TEXT NOT NULL DEFAULT '', starts INTEGER, ends INTEGER,
  renew TEXT NOT NULL DEFAULT 'manual', state TEXT NOT NULL, delivery TEXT NOT NULL DEFAULT '', todo INTEGER NOT NULL DEFAULT 0,
  reminded INTEGER NOT NULL DEFAULT 0, client INTEGER REFERENCES clients, resale INTEGER, created INTEGER);
CREATE UNIQUE INDEX IF NOT EXISTS one_access_per_profile ON accesses(profile) WHERE state='activo' AND profile IS NOT NULL;
CREATE INDEX IF NOT EXISTS access_member ON accesses(member,state);
CREATE INDEX IF NOT EXISTS access_ends ON accesses(state,ends);
CREATE TABLE IF NOT EXISTS resales(id INTEGER PRIMARY KEY, reseller INTEGER REFERENCES members, access INTEGER REFERENCES accesses, client INTEGER REFERENCES clients, price INTEGER, cost INTEGER, created INTEGER);
CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY, member INTEGER REFERENCES members, amount INTEGER, kind TEXT, detail TEXT, balance INTEGER, created INTEGER);
CREATE TABLE IF NOT EXISTS topups(
  id INTEGER PRIMARY KEY, member INTEGER REFERENCES members, amount INTEGER, bonus INTEGER, method TEXT, mode TEXT NOT NULL,
  pay INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'PEN', code TEXT,
  state TEXT, tries INTEGER NOT NULL DEFAULT 0, tried INTEGER, note TEXT NOT NULL DEFAULT '', created INTEGER, closed INTEGER);
CREATE TABLE IF NOT EXISTS payments(
  id INTEGER PRIMARY KEY, app TEXT NOT NULL, ref TEXT UNIQUE, payer TEXT, amount INTEGER, currency TEXT, code TEXT, raw TEXT, state TEXT,
  topup INTEGER REFERENCES topups, received INTEGER);
CREATE TABLE IF NOT EXISTS expenses(id INTEGER PRIMARY KEY, supplier INTEGER REFERENCES suppliers, account INTEGER REFERENCES accounts, amount INTEGER, detail TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS notices(id INTEGER PRIMARY KEY, member INTEGER REFERENCES members, title TEXT, body TEXT, href TEXT, seen INTEGER NOT NULL DEFAULT 0, created INTEGER);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, kind TEXT, detail TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS ads(id TEXT PRIMARY KEY, body TEXT);
CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY, member INTEGER REFERENCES members, channel TEXT, subject TEXT, body TEXT, parent INTEGER REFERENCES posts, created INTEGER);
CREATE TABLE IF NOT EXISTS reviews(member INTEGER REFERENCES members, product TEXT, rating INTEGER, body TEXT, created INTEGER, PRIMARY KEY(member,product));
CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY, member INTEGER REFERENCES members, access INTEGER, subject TEXT, body TEXT, reply TEXT, created INTEGER);
`;

export function openStore(path) {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;" + schema);
  const cache = new Map();
  const prepare = (sql) => {
    if (!cache.has(sql)) cache.set(sql, db.prepare(sql));
    return cache.get(sql);
  };
  let depth = 0;
  return {
    db,
    run: (sql, ...v) => prepare(sql).run(...v),
    get: (sql, ...v) => prepare(sql).get(...v),
    all: (sql, ...v) => prepare(sql).all(...v),
    // Las operaciones internas comparten la transacción de quien las llama
    tx(fn) {
      if (depth) return fn();
      db.exec("BEGIN IMMEDIATE");
      depth++;
      try {
        const result = fn();
        db.exec("COMMIT");
        return result;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      } finally {
        depth--;
      }
    },
  };
}
