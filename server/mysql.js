const mysql = require("mysql2/promise");
const fs = require("node:fs");
const { catalog } = require("../js/catalog");

const settings = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  charset: "utf8mb4",
  dateStrings: true,
};
const database = process.env.DB_NAME || "kenangan_senja_portfolio";
if (!/^[a-zA-Z0-9_]{1,60}$/.test(database)) throw Error("Nama database tidak valid");
const pool = mysql.createPool({ ...settings, database, connectionLimit: 6 });

async function transaction(fn) {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const result = await fn(db);
    await db.commit();
    return result;
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
}

async function init() {
  try {
    await pool.query("SELECT 1");
  } catch (error) {
    if (error.code !== "ER_BAD_DB_ERROR") throw error;
    const connection = await mysql.createConnection(settings);
    try {
      await connection.query("CREATE DATABASE `" + database + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    } finally { await connection.end(); }
  }
  const sql = fs.readFileSync(__dirname + "/schema.sql", "utf8");
  for (const statement of sql.split(";")) {
    if (statement.trim()) await pool.query(statement);
  }
  await transaction(async db => {
    const [marker] = await db.query("INSERT IGNORE INTO migrations (id) VALUES ('catalog-v1')");
    if (!marker.affectedRows) return;
    const rows = catalog.map(i => [i.id, i.name, i.category, i.description, i.price, i.image]);
    await db.query("INSERT INTO products (id,name,category,description,price,image) VALUES ?", [rows]);
  });
}

module.exports = { init, pool, transaction };
