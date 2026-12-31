const test = require("node:test");
const assert = require("node:assert/strict");
const mysql = require("mysql2/promise");
const { randomUUID, randomBytes } = require("node:crypto");

// Selalu gunakan database baru, terpisah dari data portofolio.
test("Transaksi dan akses Kenangan Senja", async t => {
  const name = "senja_test_" + randomBytes(10).toString("hex");
  process.env.DB_NAME = name;
  process.env.SQLITE_MEMORY = "1";
  const server = require("../server/index");
  const { promote } = require("../server/admin");
  const { pool, init } = require("../server/database");
  const control = process.env.DB_ENGINE !== "mysql" ? null : await mysql.createConnection({
    host: process.env.DB_HOST || "127.0.0.1", port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root", password: process.env.DB_PASSWORD || "",
  });
  t.after(async () => { await pool.end(); await control?.end(); });
  await control?.query("CREATE DATABASE " + name + " CHARACTER SET utf8mb4");
  let listener;
  try {
    await init();
    listener = server.listen(0,"127.0.0.1");
    await new Promise(resolve => listener.once("listening", resolve));
    const base = "http://127.0.0.1:" + listener.address().port;
    function client() {
      let cookie = "";
      return async (path, body, method=body?"POST":"GET", status=200) => {
        const result = await fetch(base + "/api/" + path, { method,
          headers: { cookie, "Content-Type": "application/json", "X-Senja":"1" },
          body: body ? JSON.stringify(body) : undefined });
        if(result.headers.has("set-cookie")) cookie = result.headers.get("set-cookie").split(";")[0];
        const json = await result.json();
        if(status) assert.equal(result.status, status, path+" "+JSON.stringify(json));
        return {...json, code:result.status};
      };
    }
    const guest=client(), member=client(), admin=client();
    const login = {name:"Kopi",email:"demo@example.test",password:randomUUID(),role:"admin"};
    await t.test("registrasi, sesi dan hak admin",async()=>{
      await guest("admin",null,"GET",403);
      await member("register",login);
      await member("admin",null,"GET",403);
      await guest("register",login,"POST",409);
      await member("logout",{});
      await member("account",null,"GET",401);
      await member("login",login);
      const demo = {...login,email:"admin@example.test"};
      await admin("register",demo);
      await promote(demo.email);
      await admin("account",null,"GET",401);
      await admin("login",demo);
      await admin("admin");
    });
    await t.test("login admin tanpa email dan penggantian sandi", async()=>{
      const { setupAdmin } = require("../server/admin");
      const password = await setupAdmin();
      const local = client();
      await local("admin-login",{password:"wrong-password"},"POST",401);
      await local("admin-login",{password});
      await local("admin");
      await setupAdmin(true);
      await local("admin",null,"GET",403);
      await local("admin-login",{password},"POST",401);
    });
    const user=(await member("account")).user;
    await t.test("CRUD dan harga katalog",async()=>{
      const product={name:"Kopi",description:"Hitam",price:12000,category:"kopi",image:"img/menu/espresso.webp"};
      const {id}=await admin("admin/products",product,"POST",201);
      await member("admin/products/"+id,{},"DELETE",403);
      await admin("admin/products/"+id,{...product,price:100},"PUT",400);
      await admin("admin/products/"+id,{...product,price:25000},"PUT");
      assert.equal((await admin("admin")).items.find(p=>p.id===id).price,25000);
      await admin("admin/products/"+id,{},"DELETE");
      assert.equal((await admin("admin")).items.length,5);
    });
    await t.test("pesanan, diskon, dan poin sekali per transaksi",async()=>{
      const item={id:"cappuccino",price:25000,qty:4};
      const order={member:user.id,items:[item],requestId:randomUUID(),redeem:false,method:"QRIS"};
      await member("orders",{...order,items:[{...item,price:1}]},"POST",409);
      await member("orders",{...order,redeem:true},"POST",409);
      const receipt=await member("orders",order,"POST",201);
      assert.equal(receipt.total,100000);
      await member("orders",order,"POST",409);
      const url="admin/orders/"+receipt.id;
      await admin(url,{status:"Diproses"},"PATCH");
      await admin(url,{status:"Selesai"},"PATCH");
      await admin(url,{status:"Selesai"},"PATCH",409);
      assert.equal((await member("account")).user.points,10);
      const orders=await Promise.all([1,2].map(()=>member("orders",{...order,requestId:randomUUID(),redeem:true},"POST",0)));
      assert.deepEqual(orders.map(o=>o.code).sort(),[201,409]);
      const paid=orders.find(o=>o.id);
      assert.equal(paid.total,90000);
      assert.equal((await member("account")).user.points,0);
      await admin("admin/orders/"+paid.id,{status:"Dibatalkan"},"PATCH");
      assert.equal((await member("account")).user.points,10);
      assert.equal((await admin("account")).orders.length,0);
    });
    await t.test("kapasitas 12 kursi, reservasi serentak, pembatalan",async()=>{
      const date=new Date(Date.now()+172800000).toISOString().slice(0,10);
      const booking={guest:true,customer:"Demo",guests:6,time:"12:00",date};
      await guest("reservations",{...booking,date:"2020-01-01"},"POST",400);
      const bookings=await Promise.all([1,2,3].map(()=>guest("reservations",booking,"POST",0)));
      assert.deepEqual(bookings.map(b=>b.code).sort(),[201,201,409]);
      await admin("admin/reservations/"+bookings.find(b=>b.id).id,{status:"Dibatalkan"},"PATCH");
      const {id}=await member("reservations",{...booking,member:user.id},"POST",201);
      await admin("admin/reservations/"+id,{status:"Dikonfirmasi"},"PATCH");
      assert.equal((await member("account")).reservations[0].status,"Dikonfirmasi");
    });
  } finally {
    listener?.close();
    await control?.query("DROP DATABASE "+name);
  }
});
