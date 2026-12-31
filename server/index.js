const express = require("express");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { promisify } = require("node:util");
const { init, pool, transaction, products } = require("./database");
const { catalog } = require("../js/catalog");
const scrypt = promisify(crypto.scrypt);
const root = path.resolve(__dirname, "..");
const app = express();
const { setupAdmin, adminId } = require("./admin");
const images = new Set(catalog.map(item => item.image));
const hash = value => crypto.createHash("sha256").update(value).digest("hex");
const token = () => crypto.randomBytes(32).toString("hex");
const cookie = { httpOnly: true, sameSite: "strict", secure: process.env.COOKIE_SECURE === "1", path: "/" };
const wib = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0,19).replace("T"," ");

function check(ok, message = "Periksa kembali isianmu.", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status, publicMessage: message });
}
function field(value, max) {
  check(typeof value === "string" && value.trim() && value.length <= max);
  return value.trim();
}
function needUser(req, res, next) {
  check(req.user, "Silakan masuk kembali.", 401);
  next();
}
function needAdmin(req, res, next) {
  check(req.user?.role === "admin", "Akses khusus admin.", 403);
  next();
}

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set("X-Content-Type-Options","nosniff");
  res.set("X-Frame-Options","DENY");
  res.set("Cache-Control","no-store");
  next();
});
for (const dir of ["css","img","js","fonts"]) app.use("/" + dir, express.static(path.join(root,dir), { index: false }));
app.use(express.json({ limit: "32kb" }));
app.use(async (req, res, next) => {
  if (!["GET","HEAD"].includes(req.method)) {
    check(req.is("application/json") && req.get("X-Senja") === "1", "Permintaan tidak valid.", 403);
    check(req.body && typeof req.body === "object" && !Array.isArray(req.body));
  }
  const sid = req.get("cookie")?.match(/(?:^|;\s*)senja=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (sid) {
    req.sessionKey = hash(sid);
    const [users] = await pool.execute(
      "SELECT u.id,u.name,u.email,u.role,u.points FROM users u JOIN sessions s ON u.id=s.user_id WHERE s.token=? AND s.expires>UTC_TIMESTAMP()",
      [req.sessionKey]);
    req.user = users[0];
  }
  next();
});

app.get(["/","/index.html"], async (req,res) => {
  const data = { items: await products(), user: req.user || null };
  const html = await fs.promises.readFile(path.join(root,"index.html"),"utf8");
  res.type("html").send(html.replace("<!-- STORE -->", () =>
    '<script id="store" type="application/json">' + JSON.stringify(data).replace(/</g,"\\u003c") + "</script>"));
});
app.get("/admin", (req,res,next) => req.user?.role === "admin" ? next() : res.redirect("/#admin"), (req,res) => res.sendFile(path.join(__dirname,"admin.html")));

const attempts = new Map();
app.post(["/api/register","/api/login","/api/admin-login"], async (req,res) => {
  const now = Date.now();
  const recent = (attempts.get(req.ip) || []).filter(t => now - t < 60000);
  check(recent.length < 15, "Terlalu banyak percobaan. Tunggu sebentar.", 429);
  attempts.set(req.ip, [...recent, now]);
  const adminLogin = req.path === "/api/admin-login";
  const email = adminLogin ? adminId : field(req.body.email,190).toLowerCase();
  const password = req.body.password;
  check(adminLogin || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), "Periksa format email.");
  check(typeof password === "string" && password.length >= 8 && password.length <= 128, "Gunakan 8–128 karakter untuk kata sandi.");
  let userId;
  if (req.path === "/api/register") {
    const name = field(req.body.name,70);
    const salt = crypto.randomBytes(16).toString("hex");
    const key = await scrypt(password,salt,64);
    const [result] = await pool.execute("INSERT INTO users (email,name,password_hash) VALUES (?,?,?)",
      [email,name,salt + ":" + key.toString("hex")]);
    userId = result.insertId;
  } else {
    const [[user]] = await pool.execute("SELECT id,password_hash FROM users WHERE email=?",[email]);
    const [salt, stored] = user ? user.password_hash.split(":") : [token(), ""];
    const key = await scrypt(password,salt,64);
    check(user && stored.length === 128 && crypto.timingSafeEqual(key,Buffer.from(stored,"hex")), adminLogin ? "Kata sandi admin kurang tepat." : "Email atau kata sandi kurang tepat.",401);
    userId = user.id;
  }
  const sid = token();
  await pool.execute("DELETE FROM sessions WHERE expires<=UTC_TIMESTAMP() OR token=?", [req.sessionKey || ""]);
  await pool.execute("INSERT INTO sessions (token,user_id,expires) VALUES (?,?,UTC_TIMESTAMP()+INTERVAL 7 DAY)",[hash(sid),userId]);
  res.cookie("senja",sid,{...cookie,maxAge:604800000}).json({ok:true});
});
app.post("/api/logout",async (req,res)=>{
  if(req.sessionKey) await pool.execute("DELETE FROM sessions WHERE token=?",[req.sessionKey]);
  res.clearCookie("senja",cookie).json({ok:true});
});

function owner(req) {
  check((req.body.member ?? null) === (req.user?.id ?? null), "Akun berubah. Muat ulang halaman.", 409);
  return req.user?.name || field(req.body.customer,70);
}

app.post("/api/orders", async (req,res) => {
  const customer = owner(req);
  const { items, method, redeem, requestId } = req.body;
  check(typeof requestId === "string" && /^[a-f0-9-]{36}$/.test(requestId));
  check(["Debit","QRIS","Tunai"].includes(method) && typeof redeem === "boolean");
  check(Array.isArray(items) && items.length && items.length <= 100);
  const ids = items.map(i => field(i?.id,40));
  check(new Set(ids).size === ids.length);
  const receipt = await transaction(async db => {
    const [rows] = await db.query("SELECT id,name,price FROM products WHERE id IN (?) FOR UPDATE",[ids]);
    let total = 0;
    const lines = items.map(({id,qty,price})=>{
      const item = rows.find(p => p.id === id);
      check(item && item.price === price,"Menu berubah. Muat ulang untuk meninjau harga.",409);
      check(Number.isInteger(qty) && qty>=1 && qty<=99);
      total += qty * item.price;
      return {...item,qty};
    });
    check(total <= 1000000000,"Jumlah pesanan terlalu besar.");
    const discount = redeem ? 10000 : 0;
    if (redeem) {
      check(req.user && total >= discount,"Minimum belanja untuk menukar poin adalah Rp10.000.");
      const [result] = await db.execute("UPDATE users SET points=points-10 WHERE id=? AND points>=10",[req.user.id]);
      check(result.affectedRows,"Poin belum cukup. Periksa saldo member.",409);
    }
    total -= discount;
    const [order] = await db.execute(
      "INSERT INTO orders (request_id,user_id,customer,items,total,discount,method,created) VALUES (?,?,?,?,?,?,?,?)",
      [requestId,req.user?.id || null,customer,JSON.stringify(lines),total,discount,method,wib()]);
    return {id:order.insertId,total,discount};
  });
  res.status(201).json(receipt);
});

app.post("/api/reservations", async (req,res)=>{
  const customer = owner(req);
  const {date,time,guests} = req.body;
  check(typeof date === "string" && /^\d{4}-\d\d-\d\d$/.test(date));
  check(["10:00","12:00","14:00","16:00","18:00","20:00"].includes(time));
  check(Number.isInteger(guests) && guests>=1 && guests<=6);
  const slot = date + " " + time + ":00";
  const instant = new Date(date+"T"+time+":00+07:00");
  check(instant > new Date() && instant.getTime() < Date.now()+31*86400000 &&
    new Date(instant.getTime()+7*3600000).toISOString().startsWith(date), "Pilih jadwal yang masih tersedia dalam 30 hari ke depan.");
  const id = await transaction(async db=>{
    // Kunci satu slot selama pemeriksaan kursi dan pembuatan reservasi.
    await db.execute("INSERT INTO slots (slot) VALUES (?) ON DUPLICATE KEY UPDATE slot=slot",[slot]);
    const [[row]] = await db.execute("SELECT COALESCE(SUM(guests),0) AS booked FROM reservations WHERE slot=? AND status<>'Dibatalkan'",[slot]);
    check(Number(row.booked)+guests<=12,"Kursi tidak cukup. Coba jam lain.",409);
    const [result] = await db.execute("INSERT INTO reservations (customer,user_id,slot,guests) VALUES (?,?,?,?)",
      [customer,req.user?.id || null,slot,guests]);
    return result.insertId;
  });
  res.status(201).json({id});
});

async function history(userId) {
  const where = userId ? " WHERE user_id=?" : "";
  const args = userId ? [userId] : [];
  const [orders] = await pool.execute("SELECT id,items,customer,total,discount,method,status,created FROM orders"+where+" ORDER BY id DESC",args);
  const [reservations] = await pool.execute("SELECT id,customer,guests,slot,status FROM reservations"+where+" ORDER BY id DESC",args);
  for (const row of orders) if(typeof row.items==="string") row.items=JSON.parse(row.items);
  return {orders,reservations};
}
app.get("/api/account",needUser,async(req,res)=>res.json({user:req.user,...await history(req.user.id)}));
app.use("/api/admin",needAdmin);
app.get("/api/admin",async (req,res)=>{
  res.json({items:await products(),...await history(),today:wib().slice(0,10)});
});

function inputProduct(body) {
  const {price,category,image} = body;
  check(Number.isInteger(price) && price>=1000 && price<=1000000, "Harga harus Rp1.000 sampai Rp1.000.000.");
  check(["kopi","biji"].includes(category) && images.has(image));
  return [field(body.name,60),field(body.description,350),price,category,image];
}
app.post("/api/admin/products", async (req,res)=>{
  const id = crypto.randomUUID();
  await pool.execute("INSERT INTO products (name,description,price,category,image,id) VALUES (?,?,?,?,?,?)",[...inputProduct(req.body),id]);
  res.status(201).json({id});
});
app.put("/api/admin/products/:id", async (req,res)=>{
  const [result] = await pool.execute("UPDATE products SET name=?,description=?,price=?,category=?,image=? WHERE id=?",
    [...inputProduct(req.body),req.params.id]);
  check(result.affectedRows,"Produk tidak ditemukan.",404);
  res.json({ok:true});
});
app.delete("/api/admin/products/:id", async(req,res)=>{
  const [result] = await pool.execute("DELETE FROM products WHERE id=?",[req.params.id]);
  check(result.affectedRows,"Produk tidak ditemukan.",404);
  res.json({ok:true});
});
const transitions = {
  orders: { Baru:["Diproses","Dibatalkan"], Diproses:["Selesai","Dibatalkan"] },
  reservations: { Menunggu:["Dikonfirmasi","Dibatalkan"], Dikonfirmasi:["Hadir","Dibatalkan"] },
};
for (const [table, allowed] of Object.entries(transitions)) {
  app.patch("/api/admin/"+table+"/:id",async(req,res)=>{
    const {status} = req.body;
    const id = Number(req.params.id);
    check(Number.isSafeInteger(id) && id>0);
    await transaction(async db=>{
      const [[row]] = await db.execute("SELECT * FROM "+table+" WHERE id=? FOR UPDATE",[id]);
      check(row && allowed[row.status]?.includes(status),"Status sudah berubah atau tidak valid.",409);
      await db.execute("UPDATE "+table+" SET status=? WHERE id=?",[status,id]);
      if(table==="orders" && row.user_id) {
        const points = status==="Selesai" ? Math.floor(row.total/10000) : status==="Dibatalkan" && row.discount ? 10 : 0;
        if(points) await db.execute("UPDATE users SET points=points+? WHERE id=?",[points,row.user_id]);
      }
    });
    res.json({ok:true});
  });
}
app.use((error,req,res,next)=>{
  if (error.code==="ER_DUP_ENTRY") return res.status(409).json({error:req.path==="/api/register"?"Email sudah terdaftar.":"Pesanan sudah tercatat."});
  if (!error.publicMessage && !error.status) console.error(error.code || error.message);
  res.status(error.status || 500).json({error:error.publicMessage || "Permintaan gagal. Periksa data atau koneksi server."});
});

if (require.main===module) {
  const port = Number(process.env.PORT || 3000);
  setupAdmin().then(password => {
    if (password) console.log("Simpan kata sandi admin = " + password);
    app.listen(port,"127.0.0.1",()=>console.log("Kenangan Senja aktif di http://127.0.0.1:"+port));
  })
    .catch(e=>{ console.error("Koneksi database gagal.",e.message); process.exitCode=1; pool.end(); });
}
module.exports = app;
