// Fungsi bersama untuk halaman pelanggan dan dasbor.
const escapeText = value => String(value).replace(/[&<>"']/g, char => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
})[char]);

async function api(path, data, method = data ? "POST" : "GET") {
  const response = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type":"application/json", "X-Senja":"1" },
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Permintaan gagal.");
  return result;
}

function orderLines(order) {
  return order.items.map(i => i.qty + " × " + i.name).join(", ");
}

function shortDate(date) {
  return new Date(date.replace(" ","T") + "+07:00").toLocaleString("id-ID", {
    timeZone:"Asia/Jakarta", day:"numeric", month:"short", hour:"2-digit", minute:"2-digit"
  });
}
