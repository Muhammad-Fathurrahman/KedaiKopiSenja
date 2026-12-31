const engine = process.env.DB_ENGINE || "sqlite";
if (!["mysql","sqlite"].includes(engine)) throw Error("Gunakan DB_ENGINE=sqlite atau mysql");
const adapter = engine === "mysql" ? require("./mysql") : require("./sqlite");
async function products() {
  const [items] = await adapter.pool.query("SELECT id,name,category,description,price,image FROM products ORDER BY position");
  return items;
}
module.exports = { ...adapter, products };
