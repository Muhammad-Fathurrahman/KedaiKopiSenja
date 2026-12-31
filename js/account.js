(() => {
  const dialog = document.querySelector("#account");
  const content = document.querySelector("#account-content");
  const title = document.querySelector("#account-title");
  const book = document.querySelector("#booking");
  const message = book.querySelector('[role="status"]');
  const member = store?.user;

  function login(register = false, admin = false) {
    title.textContent = register ? "Buat akun" : "Masuk";
    content.innerHTML = `
      <div class="login-options" role="group" aria-label="Jenis akun">
        <button aria-pressed="${!admin}">Login Pengguna</button>
        <button aria-pressed="${admin}">Login Admin</button>
      </div>
      <form class="fields">
        <p>Gunakan data contoh dan kata sandi khusus untuk demo ini.</p>
        ${register ? '<label>Nama<input name="name" autocomplete="given-name" required maxlength="70"></label>' : ""}
        <label>Email<input type="email" required name="email" autocomplete="email" maxlength="190"></label>
        <label>Kata sandi<input type="password" name="password" required minlength="8" maxlength="128" autocomplete="${register ? "new-password" : "current-password"}" placeholder="Minimal 8 karakter"></label>
        <p role="status"></p>
        <button class="button">${register ? "Daftar" : "Masuk"}</button>
      </form>
      <button class="text-link">${register ? "Sudah punya akun? Masuk" : "Daftar Teman Senja"}</button>`;
    content.querySelector(".text-link").onclick = () => login(!register);
    const form = content.querySelector("form");
    const options = content.querySelectorAll(".login-options button");
    options.forEach((button,index) => {
      button.onclick = () => {
        if (!register && Boolean(index) === admin) return;
        login(false,Boolean(index));
        content.querySelector("input").focus();
      };
    });
    const toggle = content.querySelector(".text-link");
    if (admin) {
      form.elements.email.closest("label").remove();
      form.querySelector("p").textContent = "Masukkan kata sandi admin dari terminal.";
      toggle.remove();
    }
    form.onsubmit = async event => {
      event.preventDefault();
      form.querySelector("button").disabled = true;
      options.forEach(button => button.disabled = true);
      toggle.disabled = true;
      try {
        await api(admin ? "admin-login" : register ? "register" : "login",Object.fromEntries(new FormData(form)));
        if (admin) location.assign("/admin");
        else location.reload();
      } catch (err) {
        form.querySelector('[role="status"]').textContent = err.message;
        form.querySelector("button").disabled = false;
        options.forEach(button => button.disabled = false);
        toggle.disabled = false;
      }
    };
  }

  async function profile() {
    title.textContent = "Teman Senja";
    content.textContent = "Memuat riwayat…";
    try {
      const {user,orders,reservations} = await api("account");
      store.user.points = user.points;
      const line = (label,info,status) => `<div class="history-line"><div>${escapeText(label)}<small>${escapeText(info)}</small></div><b>${escapeText(status)}</b></div>`;
      content.innerHTML = `
        <div class="balance">Halo, ${escapeText(user.name)}<strong>${user.points} poin</strong>10 poin = diskon Rp10.000</div>
        ${user.role === "admin" ? '<a href="/admin" class="button">Buka Dasbor Admin</a>' : ""}
        <div><h3>Pesanan</h3>${orders.map(o=>line("#"+o.id+" · "+rupiah(o.total),shortDate(o.created)+" · "+orderLines(o),o.status)).join("") || "<p>Belum ada pesanan.</p>"}</div>
        <div><h3>Reservasi</h3>${reservations.map(r=>line("#"+r.id+" · "+shortDate(r.slot)+" WIB",r.guests+" orang",r.status)).join("") || "<p>Belum ada reservasi.</p>"}</div>
        <button class="text-link">Keluar</button><p role="status"></p>`;
      content.querySelector(".text-link").onclick = async () => {
        try { await api("logout",{}); location.reload(); }
        catch (err) { content.querySelector('[role="status"]').textContent = err.message; }
      };
    } catch (err) {
      content.innerHTML = '<p role="status"></p><button class="button">Muat ulang</button>';
      content.querySelector("p").textContent = err.message;
      content.querySelector("button").onclick = () => location.reload();
    }
  }

  for (const trigger of document.querySelectorAll("[data-account]")) {
    trigger.onclick = () => {
      if (!store) {
        const local = ["localhost","127.0.0.1",""].includes(location.hostname);
        content.innerHTML = local ? `<p>Jalankan <code>npm start</code> di folder utama, lalu pilih jenis akun untuk masuk di server lokal.</p>
          <div class="login-options"><a href="http://127.0.0.1:3000/#login">Login Pengguna</a>
          <a href="http://127.0.0.1:3000/#admin">Login Admin</a></div>` :
          '<p>Ini pratinjau portofolio. Login dan akun memerlukan server yang belum terhubung.</p>';
      } else if (member) profile();
      else login();
      dialog.showModal();
    };
  }
  if (store && ["#admin","#login"].includes(location.hash)) {
    const admin = location.hash === "#admin";
    history.replaceState(null,"",location.pathname);
    login(false,admin);
    dialog.showModal();
  }
  if (member) {
    document.querySelector("#account-button").classList.add("member");
    document.querySelector(".membership button").textContent = "Lihat Poin & Riwayat";
    book.elements.customer.value = member.name;
    book.elements.customer.readOnly = true;
  }

  const date = book.elements.date;
  const time = book.elements.time;
  const wib = (days=0) => new Date(Date.now()+7*3600000+days*86400000).toISOString();
  const hours = ["10:00","12:00","14:00","16:00","18:00","20:00"];
  function slots() {
    const choices = hours.filter(hour=>date.value+"T"+hour > wib().slice(0,16));
    time.innerHTML = choices.map(hour=>"<option>"+hour+"</option>").join("") || '<option value="">Penuh</option>';
    time.setCustomValidity(choices.length ? "" : "Pilih tanggal lain.");
  }
  date.min = wib().slice(0,10);
  date.max = wib(30).slice(0,10);
  date.value = wib(1).slice(0,10);
  slots();
  date.onchange = slots;
  document.querySelector(".booking-note").textContent = member
    ? "Demo portofolio. Pantau status reservasi di akun Teman Senja."
    : store
      ? "Demo portofolio. Gunakan nama contoh. Masuk sebelum reservasi untuk memantau statusnya."
      : "Pratinjau statis. Reservasi demo tidak disimpan.";
  book.oninput = () => { message.textContent = ""; book.querySelector("button").disabled=false; };
  book.onsubmit = async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(book));
    if (!data.customer.trim()) { message.textContent="Masukkan nama panggilan."; return; }
    data.guests = Number(data.guests);
    data.member = member?.id;
    const button = book.querySelector("button");
    if (button.disabled) return;
    button.disabled = true;
    try {
      const result = store ? await api("reservations",data) : null;
      const note = result ? "Reservasi demo #"+result.id+" menunggu konfirmasi" : "Simulasi berhasil";
      message.textContent = note+" · "+data.date+" · "+data.time+" WIB · "+data.guests+" orang.";
    } catch (err) {
      message.textContent = err.message;
      button.disabled = false;
    }
  };
})();
