// Promosi akun hanya dapat dijalankan oleh pengelola server.
const { init, pool, transaction } = require("./database");

async function promote(address) {
  const email = address?.trim().toLowerCase();
  if (!email) throw Error("Gunakan npm run admin -- email-akun-yang-sudah-terdaftar");
  await init();
  await transaction(async db => {
    const [result] = await db.execute("UPDATE users SET role='admin' WHERE email=?", [email]);
    if (!result.affectedRows) throw Error("Daftarkan akun tersebut di web terlebih dahulu.");
    await db.execute("DELETE FROM sessions WHERE user_id=(SELECT id FROM users WHERE email=?)", [email]);
  });
}

const adminId = "local-admin";
async function setupAdmin(reset = false) {
  const crypto = require("node:crypto");
  await init();
  const [[existing]] = await pool.execute("SELECT id FROM users WHERE email=?", [adminId]);
  if (existing && !reset) return;
  const password = crypto.randomBytes(12).toString("base64url");
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = salt + ":" + crypto.scryptSync(password,salt,64).toString("hex");
  await transaction(async db => {
    if (existing) {
      await db.execute("UPDATE users SET password_hash=? WHERE id=?", [hash,existing.id]);
      await db.execute("DELETE FROM sessions WHERE user_id=?", [existing.id]);
    } else {
      await db.execute("INSERT INTO users (name,email,password_hash,role) VALUES ('Admin',?,?,'admin')",[adminId,hash]);
    }
  });
  return password;
}

if (require.main === module) {
  const address = process.argv[2];
  (address ? promote(address) : setupAdmin(true))
    .then(password => console.log(password ? "Kata sandi admin baru = " + password : "Masuk kembali untuk membuka dasbor."))
    .catch(e => { console.error(e.message); process.exitCode = 1; })
    .finally(() => pool.end());
}

module.exports = { promote, setupAdmin, adminId };
