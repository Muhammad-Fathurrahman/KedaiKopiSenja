(() => {
  const panel = document.querySelector("#content");
  const feedback = document.querySelector("#feedback");
  const editor = document.querySelector("#editor");
  const form = editor.querySelector("form");
  const remove = document.querySelector("#remove");
  const tabs = document.querySelectorAll("[data-page]");
  const esc = escapeText;
  const transitions = {
    Baru: ["Diproses","Dibatalkan"],
    Diproses: ["Selesai","Dibatalkan"],
    Menunggu: ["Dikonfirmasi","Dibatalkan"],
    Dikonfirmasi: ["Hadir","Dibatalkan"],
  };
  let page = "summary";
  let data;
  let editing;
  let removing;

  function table(columns,rows) {
    if (!rows.length) return '<div class="table-wrap"><p>Belum ada data di bagian ini.</p></div>';
    return `<div class="table-wrap" tabindex="0"><table><thead><tr>
      ${columns.map(c=>"<th>"+c+"</th>").join("")}</tr></thead><tbody>
      ${rows.map(row=>"<tr>"+row.map((v,i)=>`<td data-label="${columns[i]}"><div>${v}</div></td>`).join("")+"</tr>").join("")}
      </tbody></table></div>`;
  }
  function action(kind,row) {
    const choices = transitions[row.status];
    if(!choices) return esc(row.status);
    return `<select data-update="${kind}/${row.id}" aria-label="Status #${row.id}">
      <option value="">${row.status}</option>${choices.map(s=>"<option>"+s+"</option>").join("")}</select>`;
  }
  function orders(list) {
    return table(["Pesanan","Pelanggan","Rincian","Total","Status"],list.map(row=>[
      "#"+row.id+"<small>"+shortDate(row.created)+"</small>",esc(row.customer),esc(orderLines(row)),
      rupiah(row.total)+"<small>"+row.method+(row.discount?" · diskon poin":"")+"</small>",action("orders",row)
    ]));
  }
  function overview() {
    const days = Array.from({length:7},(_,i)=>{
      const day = new Date(data.today+"T00:00:00Z");
      day.setUTCDate(day.getUTCDate()+i-6);
      return {day:day.toISOString().slice(0,10),label:day.toLocaleDateString("id-ID",{day:"numeric",month:"short",timeZone:"UTC"}),value:0};
    });
    for (const order of data.orders) {
      const d=days.find(item=>order.created.startsWith(item.day));
      if(d && order.status==="Selesai") d.value+=order.total;
    }
    const max = Math.max(1,...days.map(d=>d.value));
    const sum = days.reduce((total,d)=>total+d.value,0);
    const pending = data.orders.filter(o=>transitions[o.status]).length;
    const bookings = data.reservations.filter(r=>r.status==="Menunggu").length;
    return `<div class="stats">
      <div>Penjualan 7 hari<strong>${rupiah(sum)}</strong></div>
      <div>Pesanan aktif<strong>${pending}</strong></div>
      <div>Reservasi menunggu<strong>${bookings}</strong></div>
    </div>
    <section class="report"><h2>Penjualan harian</h2><p>Pesanan selesai berdasarkan tanggal pemesanan, WIB.</p>
      <div class="chart">${days.map(d=>`<div><small>${rupiah(d.value)}</small>
        <i style="--amount:${100*d.value/max}%;--bar-height:${4+146*d.value/max}px"></i><span>${d.label}</span></div>`).join("")}</div>
    </section><h2>Pesanan terbaru</h2>${orders(data.orders.slice(0,5))}`;
  }
  function show() {
    tabs.forEach(tab=>tab.setAttribute("aria-pressed",tab.dataset.page===page));
    if (!data) return;
    if (page==="summary") panel.innerHTML=overview();
    if (page==="orders") panel.innerHTML="<h2>Semua pesanan</h2>"+orders(data.orders);
    if (page==="reservations") panel.innerHTML="<h2>Reservasi meja</h2>"+table(
      ["Reservasi","Pelanggan","Jadwal (WIB)","Tamu","Status"],
      data.reservations.map(row=>["#"+row.id,esc(row.customer),shortDate(row.slot),row.guests+" orang",action("reservations",row)])
    );
    if (page==="products") panel.innerHTML=`<div class="list-head"><h2>Menu &amp; produk</h2>
      <button class="button" data-edit="">+ Tambah produk</button></div>`+table(
      ["Nama","Kategori","Harga","Tindakan"],
      data.items.map(row=>[
        `<img class="thumb" src="${esc(row.image)}" alt="">${esc(row.name)}`,
        row.category==="biji"?"Biji kopi":"Minuman",rupiah(row.price),
        `<div class="edit-actions"><button data-edit="${row.id}">Ubah</button><button data-remove="${row.id}">Hapus</button></div>`
      ])
    );
  }
  async function refresh() {
    feedback.textContent="";
    try {
      data=await api("admin");
      show();
    } catch (err) {
      panel.textContent="Gagal memuat data. Coba perbarui halaman atau masuk kembali.";
      feedback.textContent=err.message;
    }
  }
  panel.onchange=async event=>{
    const input=event.target;
    if (!input.dataset.update || !input.value) return;
    if (input.value==="Dibatalkan" && !confirm("Batalkan transaksi ini?")) { input.value=""; return; }
    input.disabled=true;
    try {
      await api("admin/"+input.dataset.update,{status:input.value},"PATCH");
      await refresh();
    } catch (err) { await refresh(); feedback.textContent=err.message; }
  };
  form.elements.image.innerHTML=originals.map(p=>`<option value="${p.image}">${p.name}</option>`).join("");
  panel.onclick=event=>{
    const button=event.target.closest("button");
    if(!button) return;
    if("edit" in button.dataset) {
      editing=data.items.find(i=>i.id===button.dataset.edit);
      editor.querySelector("h2").textContent=editing?"Ubah produk":"Produk baru";
      form.reset();
      form.querySelector("p").textContent="";
      if(editing) for(const name of ["name","price","category","image","description"]) form.elements[name].value=editing[name];
      editor.showModal();
    }
    if(button.dataset.remove) {
      removing=data.items.find(i=>i.id===button.dataset.remove);
      remove.querySelector("p").textContent=removing.name+" akan dihapus dari katalog. Riwayat pesanan tetap tersimpan.";
      remove.showModal();
    }
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    const body=Object.fromEntries(new FormData(form));
    body.price=Number(body.price);
    form.querySelector("button").disabled=true;
    try {
      await api("admin/products"+(editing?"/"+editing.id:""),body,editing?"PUT":"POST");
      editor.close();
      await refresh();
    } catch(err) { form.querySelector("p").textContent=err.message; }
    finally {form.querySelector("button").disabled=false;}
  };
  remove.querySelector(".button").onclick=async()=>{
    try {
      await api("admin/products/"+removing.id,{},"DELETE");
      remove.close();
      await refresh();
    } catch(err) {remove.querySelector("p").textContent=err.message;}
  };
  document.querySelectorAll("[data-dismiss]").forEach(b=>b.onclick=()=>b.closest("dialog").close());
  tabs.forEach(tab=>tab.onclick=()=>{page=tab.dataset.page;show();});
  document.querySelector("#reload").onclick=refresh;
  document.querySelector("#logout").onclick=async()=>{
    try { await api("logout",{}); location.assign("/"); }
    catch(err) { feedback.textContent=err.message; }
  };
  refresh();
})();
