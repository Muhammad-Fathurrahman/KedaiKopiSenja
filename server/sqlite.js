const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");
const { catalog } = require("../js/catalog");
const folder = path.join(__dirname, "..", ".senja");
let db;

// Satu koneksi SQLite. Antrekan transaksi utuh agar permintaan lain tidak
// ikut masuk ke transaksi yang sedang menunggu await.
let tail = Promise.resolve();
function queue(task) {
  const result = tail.then(task);
  tail = result.catch(() => {});
  return result;
}

function execute(sql, args = []) {
  sql = sql.replace(/ FOR UPDATE$/, "")
    .replace("UTC_TIMESTAMP()+INTERVAL 7 DAY", "datetime('now','+7 days')")
    .replaceAll("UTC_TIMESTAMP()", "CURRENT_TIMESTAMP")
    .replace("ON DUPLICATE KEY UPDATE slot=slot", "ON CONFLICT(slot) DO NOTHING");
  if (Array.isArray(args[0])) {
    args = args[0];
    sql = sql.replace("IN (?)", "IN (" + args.map(() => "?").join(",") + ")");
  }
  const stmt = db.prepare(sql);
  if (sql.startsWith("SELECT")) return [stmt.all(...args)];
  try {
    const result = stmt.run(...args);
    return [{ affectedRows: result.changes, insertId: result.lastInsertRowid }];
  } catch (error) {
    if (error.errcode === 2067) error.code = "ER_DUP_ENTRY";
    throw error;
  }
}
const run = (...args) => queue(() => execute(...args));
const pool = { query:run, execute:run, end:() => queue(() => { db?.close(); db = null; }) };

function transaction(fn) {
  return queue(async () => {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = await fn({ query:execute, execute });
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  });
}

async function init() {
  if (db) return;
  const memory = process.env.SQLITE_MEMORY === "1";
  if (!memory) fs.mkdirSync(folder, { recursive:true });
  db = new DatabaseSync(memory ? ":memory:" : path.join(folder,"kedai.sqlite"));
  db.exec(`
    PRAGMA busy_timeout=5000;
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL COLLATE NOCASE,
      password_hash TEXT NOT NULL, role TEXT DEFAULT 'member', points INTEGER DEFAULT 0 CHECK(points>=0));
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, expires TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS products (
      position INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, name TEXT, category TEXT,
      description TEXT, price INTEGER, image TEXT);
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY, request_id TEXT NOT NULL UNIQUE, user_id INTEGER REFERENCES users(id),
      customer TEXT, items TEXT, total INTEGER, discount INTEGER, method TEXT, status TEXT DEFAULT 'Baru', created TEXT);
    CREATE TABLE IF NOT EXISTS slots (slot TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id), customer TEXT, slot TEXT REFERENCES slots(slot),
      guests INTEGER, status TEXT DEFAULT 'Menunggu');
    CREATE INDEX IF NOT EXISTS reservations_slot ON reservations(slot);
    CREATE TABLE IF NOT EXISTS migrations (id TEXT PRIMARY KEY);
  `);
  await transaction(async () => {
    if (!db.prepare("INSERT OR IGNORE INTO migrations VALUES ('catalog-v1')").run().changes) return;
    const add = db.prepare("INSERT INTO products(id,name,category,description,price,image) VALUES(?,?,?,?,?,?)");
    for (const p of catalog) add.run(p.id,p.name,p.category,p.description,p.price,p.image);
  });
}

module.exports = { init, pool, transaction };
