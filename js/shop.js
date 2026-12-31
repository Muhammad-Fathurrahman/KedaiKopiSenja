(() => {
  const grid = document.querySelector(".menu-grid");
  const searchDialog = document.querySelector("#search-dialog");
  const searchBox = document.querySelector("#search-box");
  const detail = document.querySelector("#detail-dialog");
  const cart = document.querySelector("#cart");
  const cartBody = cart.querySelector(".cart-content");
  const cartFooter = cart.querySelector(".cart-actions");
  const cartButton = document.querySelector("#shopping-cart-button");
  const toast = document.querySelector(".toast");
  const storageKey = "kenangan-senja:cart:1";
  const limit = 99;
  let toastTimer;
  let basket = {};
  let selected;
  let quantity = 1;

  grid.innerHTML = catalog.map((drink) => `
    <article class="menu-item reveal" data-category="${drink.category}">
      <button class="menu-photo" data-detail="${drink.id}" aria-label="Lihat detail ${escapeText(drink.name)}">
        <img src="${drink.image}" loading="lazy" alt="">
      </button>
      <div class="menu-info">
        <div>
          <h3><button data-detail="${drink.id}">${escapeText(drink.name)}</button></h3>
          <span class="price">${rupiah(drink.price)}</span>
        </div>
        <button class="circle" data-add="${drink.id}" aria-label="Tambah ${escapeText(drink.name)} ke keranjang">${icon("plus")}</button>
      </div>
      <p>${escapeText(drink.description)}</p>
    </article>
  `).join("");

  const blend = getItem("senja");
  const product = document.querySelector(".products");
  if (blend) {
    product.querySelector(".description").textContent = blend.description;
    if (blend.name !== "Senja Blend") product.querySelector("h2").textContent = blend.name;
    product.querySelector(".price").textContent = rupiah(blend.price);
    if (blend.price < 55000) product.querySelector(".price").insertAdjacentHTML("beforeend"," <s>Rp55.000</s>");
  } else {
    product.querySelector(".actions").hidden = true;
    product.querySelector(".description").textContent = "Senja Blend sedang tidak tersedia.";
  }

  function readBasket() {
    basket = {};
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      for (const { id } of catalog) {
        const amount = saved?.[id];
        if (Number.isInteger(amount) && amount > 0 && amount <= limit) basket[id] = amount;
      }
    } catch {
      // Penyimpanan bisa dinonaktifkan oleh browser.
    }
    updateCount();
  }

  function updateCount() {
    const total = Object.values(basket).reduce((sum, n) => sum + n, 0);
    cartButton.setAttribute("aria-label", `Keranjang, ${total} item`);
    cartButton.querySelector("#count").textContent = total;
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(basket));
    } catch {
      // Keranjang tetap dapat digunakan di memori selama halaman terbuka.
    }
    updateCount();
  }

  function notify(message) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add("show");
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
  }

  function add(item, amount) {
    const next = (basket[item.id] || 0) + amount;
    if (next > limit) {
      notify(`Maksimal ${limit} item per produk.`);
      return;
    }
    basket[item.id] = next;
    save();
    notify(`${amount} × ${item.name} masuk keranjang`);
  }

  function results() {
    const query = searchBox.value.trim().toLowerCase();
    const matches = catalog.filter((item) =>
      `${item.name} ${item.description}`.toLowerCase().includes(query));
    matches.sort((a, b) => Number(b.name.toLowerCase().startsWith(query)) -
      Number(a.name.toLowerCase().startsWith(query)));
    searchDialog.querySelector(".results").innerHTML = matches.map((item) => `
      <button class="result" data-detail="${item.id}">
        <img class="thumb" src="${item.image}" alt="">
        <strong>${escapeText(item.name)}</strong>
        <span>${rupiah(item.price)}</span>
        ${icon("arrow")}
      </button>
    `).join("") || "<p>Belum ada yang cocok. Coba kata kunci lain.</p>";
  }

  function stepper(item, count, max) {
    return `
      <button data-change="-1" aria-label="Kurangi ${escapeText(item.name)}" ${count <= 1 ? "disabled" : ""}>${icon("minus")}</button>
      <span aria-live="polite">${count}</span>
      <button data-change="1" aria-label="Tambah jumlah ${escapeText(item.name)}" ${count >= max ? "disabled" : ""}>${icon("plus")}</button>`;
  }

  function renderDetailOrder() {
    const remaining = limit - (basket[selected.id] || 0);
    quantity = Math.min(Math.max(quantity, 1), remaining);
    detail.querySelector(".quantity").innerHTML = stepper(selected, quantity, remaining);
    detail.querySelector(".detail-order strong").textContent = rupiah(selected.price * quantity);
    const button = detail.querySelector("#detail-add");
    button.disabled = !remaining;
    button.innerHTML = remaining ? icon("bag") + " Tambah ke Keranjang" : "Keranjang sudah mencapai batas";
  }

  function openDetail(item) {
    selected = item;
    quantity = 1;
    detail.querySelector(".detail-photo").src = item.image;
    detail.querySelector("#detail-title").textContent = item.name + (item.size ? " · " + item.size : "");
    detail.querySelector(".description").textContent = item.description;
    renderDetailOrder();
    detail.showModal();
  }

  function renderCart() {
    cart.querySelector("h2").textContent = "Keranjang";
    const items = catalog.filter(({ id }) => basket[id]);
    if (!items.length) {
      cartBody.innerHTML = `
        <div class="empty">
          ${icon("bag")}
          <h3>Keranjangmu masih kosong.</h3>
          <p>Pilih kopi yang ingin kamu coba.</p>
          <a class="button" href="#menu" data-close>Jelajahi Menu ${icon("arrow")}</a>
        </div>`;
      cartFooter.replaceChildren();
      return;
    }

    const total = items.reduce((sum, item) => sum + item.price * basket[item.id], 0);
    cartBody.innerHTML = items.map(({ id, name, image, price }) => `
      <div class="cart-item" data-item="${id}">
        <img class="thumb" src="${image}" alt="">
        <div>
          <strong>${escapeText(name)}</strong>
          <div class="quantity">${stepper(getItem(id), basket[id], limit)}</div>
        </div>
        <div class="subtotal">
          <strong>${rupiah(price * basket[id])}</strong>
          <button class="icon-btn" data-remove="${id}" aria-label="Hapus ${escapeText(name)}">${icon("bin")}</button>
        </div>
      </div>
    `).join("");
    cartFooter.innerHTML = `
      <div class="total"><span>Total</span> <strong>${rupiah(total)}</strong></div>
      <p>Simulasi portofolio. Tidak ada transaksi atau pembayaran sungguhan.</p>
      <button class="button" data-checkout>Lanjut ke Pembayaran ${icon("arrow")}</button>`;
  }

  function checkout() {
    const items = catalog.filter(({ id }) => basket[id]);
    if (!items.length) return;
    const member = store?.user;
    const lines = items.map(item => ({ id:item.id, qty:basket[item.id], price:item.price, name:item.name }));
    const total = lines.reduce((sum,item)=>sum+item.price*item.qty,0);
    const requestId = store ? crypto.randomUUID() : null;
    cart.querySelector("h2").textContent = "Pembayaran";
    cartFooter.replaceChildren();
    cartBody.innerHTML = `
      <form class="fields" id="checkout">
        <p>Simulasi untuk portofolio. Uang tidak ditarik. Gunakan nama contoh.</p>
        <label>Atas nama<input required name="customer" maxlength="70" placeholder="Nama panggilan" autocomplete="given-name"></label>
        <label>Metode pembayaran<select name="method">
          <option>QRIS</option><option>Debit</option><option>Tunai</option>
        </select></label>
        ${member ? `<label class="checkbox"><input type="checkbox" name="redeem" ${member.points<10 || total<10000 ? "disabled" : ""}> Tukar 10 poin untuk Rp10.000 (saldo ${member.points} poin)</label>` : ""}
        <div class="total"><span>Total</span><strong>${rupiah(total)}</strong></div>
        <label>Hasil simulasi<select name="outcome"><option>Berhasil</option><option>Gagal</option></select></label>
        <p role="status"></p>
        <button class="button">Bayar Demo ${icon("arrow")}</button>
        <button type="button" class="text-link" data-return>Kembali ke keranjang</button>
      </form>`;
    cartBody.scrollTop = 0;
    const form = cartBody.querySelector("form");
    const status = form.querySelector('[role="status"]');
    if (member) {
      form.elements.customer.value = member.name;
      form.elements.customer.readOnly = true;
      form.elements.redeem.onchange = () => {
        form.querySelector(".total strong").textContent = rupiah(total-(form.elements.redeem.checked ? 10000 : 0));
      };
    }
    form.querySelector("[data-return]").onclick = renderCart;
    form.onsubmit = async event => {
      event.preventDefault();
      const customer = form.elements.customer.value.trim();
      if (!customer) { status.textContent="Masukkan nama panggilan."; return; }
      if (form.elements.outcome.value === "Gagal") {
        status.textContent="Pembayaran demo gagal. Keranjang tetap tersimpan. Pilih Berhasil untuk mencoba lagi.";
        return;
      }
      const method = form.elements.method.value;
      const redeem = Boolean(form.elements.redeem?.checked);
      const data = {requestId,customer,method,redeem,member:member?.id,items:lines};
      for (const el of form.elements) el.disabled=true;
      try {
        const result = store ? await api("orders",data) : {total, discount:0};
        if (redeem) member.points -= 10;
        showReceipt(lines,method,result);
      } catch (error) {
        status.textContent = error.message;
        for (const el of form.elements) el.disabled=false;
        if (member) {
          form.elements.redeem.disabled = member.points<10 || total<10000;
        }
      }
    };
  }

  function showReceipt(lines,method,result) {
    cart.querySelector("h2").textContent = "Ringkasan";
    cartBody.innerHTML = `
      <div class="receipt">
        ${icon("check")}
        <h3>Pembayaran demo berhasil.</h3>
        <p>${result.id ? "Pesanan #"+result.id+" tercatat di dasbor demo." : "Simulasi ini tidak disimpan di server."}</p>
        <pre tabindex="0"></pre>
        <button class="text-link" data-copy>Salin ringkasan</button>
        <p role="status"></p>
      </div>`;
    cartBody.querySelector("pre").textContent = [
      "Kenangan Senja · Demo " + (result.id ? "#"+result.id : ""), method, "",
      ...lines.map(item=>item.qty+" × "+item.name+"  ·  "+rupiah(item.price*item.qty)),
      result.discount ? "Diskon  −"+rupiah(result.discount) : "", "Total  " + rupiah(result.total),
    ].join("\n");
    cartFooter.innerHTML = '<button data-close class="button">Selesai</button>';
    cartFooter.querySelector("button").focus();
    basket = {};
    save();
  }

  async function copyReceipt() {
    const receipt = cartBody.querySelector("pre");
    const status = cartBody.querySelector('[role="status"]');
    try {
      await navigator.clipboard.writeText(receipt.textContent);
      status.textContent = "Ringkasan disalin.";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(receipt);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = "Pilih Salin atau tekan Ctrl+C untuk menyalin teks.";
    }
  }

  document.querySelector("#search-button").addEventListener("click", () => {
    searchBox.value = "";
    results();
    searchDialog.showModal();
  });
  searchBox.addEventListener("input", results);
  searchBox.addEventListener("keydown", (event) => {
    if (event.key === "Enter") searchDialog.querySelector(".result")?.click();
  });
  cartButton.addEventListener("click", () => {
    renderCart();
    cart.showModal();
  });

  document.addEventListener("click", (event) => {
    const button = event.target.closest("button, a");
    if (!button) return;
    const data = button.dataset;
    if ("close" in data) button.closest("dialog").close();
    else if (data.detail) openDetail(getItem(data.detail));
    else if (data.add) add(getItem(data.add), 1);
    else if (button.id === "detail-add") {
      detail.close();
      searchDialog.close();
      add(selected, quantity);
    } else if (data.change) {
      const row = button.closest(".cart-item");
      const step = Number(data.change);
      if (row) {
        basket[row.dataset.item] += step;
        save();
        renderCart();
      } else {
        quantity += step;
        renderDetailOrder();
      }
      const group = row ? cart.querySelector(`[data-item="${row.dataset.item}"]`) : detail;
      const next = group.querySelector(`[data-change="${step}"]:enabled`) || group.querySelector("[data-change]:enabled");
      next?.focus({ preventScroll: true });
    } else if (data.remove) {
      delete basket[data.remove];
      save();
      renderCart();
      (cartBody.querySelector("[data-remove]") || cartBody.querySelector("a")).focus();
    } else if ("checkout" in data) checkout();
    else if ("copy" in data) copyReceipt();
  });

  for (const dialog of document.querySelectorAll("dialog")) {
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
  }
  readBasket();
  window.addEventListener("storage", (event) => {
    if (event.key !== storageKey && event.key !== null) return;
    readBasket();
    if (cart.open && !cart.querySelector(".receipt")) renderCart();
    if (detail.open) renderDetailOrder();
  });
})();
