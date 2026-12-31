(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function enter(element) {
    if (!reduced.matches) element.animate([
      {opacity:.3, translate:"0 8px"}, {opacity:1, translate:"0 0"}
    ], {duration:420, easing:"ease-out"});
  }

  const signature = document.querySelector("#signature");
  const photo = signature.querySelector(".signature-photo");
  const copy = signature.querySelector("#signature-copy");
  const picks = ["aren","cappuccino","latte"].map(getItem).filter(Boolean);
  let current = 0;
  function pick(step) {
    current = (current+step+picks.length)%picks.length;
    const drink = picks[current];
    photo.querySelector("img").src = drink.image;
    photo.dataset.detail = drink.id;
    photo.setAttribute("aria-label","Lihat detail "+drink.name);
    signature.querySelector("#signature-add").dataset.add = drink.id;
    copy.innerHTML = `<h2>${escapeText(drink.name)}<em>.</em></h2><p>${escapeText(drink.description)}</p><strong>${rupiah(drink.price)}</strong>`;
    if (step) { enter(copy); enter(photo); }
  }
  if (picks.length) pick(0);
  else signature.hidden=true;
  signature.querySelector(".carousel-buttons").hidden = picks.length<2;
  for (const button of signature.querySelectorAll("[data-signature]")) {
    button.onclick = () => pick(Number(button.dataset.signature));
  }

  const grid = document.querySelector(".menu-grid");
  const filters = document.querySelectorAll("[data-filter]");
  const [prev,next] = document.querySelectorAll("[data-shift]");
  function syncGrid() {
    prev.disabled = grid.scrollLeft<=1;
    next.disabled = grid.scrollLeft+grid.clientWidth>=grid.scrollWidth-1;
  }
  for (const button of [prev,next]) {
    button.onclick = () => {
      const card = grid.querySelector(".menu-item:not([hidden])");
      if (!card) return;
      const step = card.offsetWidth + parseFloat(getComputedStyle(grid).columnGap);
      grid.scrollBy({left:Number(button.dataset.shift)*step});
    };
  }
  for (const filter of filters) {
    filter.onclick = () => {
      const type = filter.dataset.filter;
      for (const button of filters) button.setAttribute("aria-pressed",button===filter);
      for (const card of grid.children) card.hidden=type!=="all" && type!==card.dataset.category;
      grid.scrollTo({left:0,behavior:"instant"});
      document.querySelector("#menu-empty").hidden = Boolean(grid.querySelector(":not([hidden]).menu-item"));
      syncGrid();
      enter(grid);
    };
  }
  grid.addEventListener("scroll",syncGrid,{passive:true});
  window.addEventListener("resize",syncGrid);
  document.querySelector("#menu-empty").hidden = Boolean(catalog.length);
  syncGrid();

  const pour = document.querySelector(".pour");
  const clamp = v => Math.min(1, Math.max(0, v));
  let frame;
  function pourCoffee() {
    frame = 0;
    const box = pour.getBoundingClientRect();
    const progress = reduced.matches ? 1 : clamp((innerHeight-box.top) / ((innerHeight+box.height)*.75));
    // Tarik ujung aliran dari atas saat cangkir sudah penuh.
    pour.style.setProperty("--stream",1-clamp((progress-.12)/.22)-clamp((progress-.9)/.1));
    pour.style.setProperty("--fill",115*(1-clamp((progress-.34)/.56))+"px");
    pour.style.setProperty("--splash",progress>.35 && progress<.95 ? 1 : 0);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(pourCoffee);
  }
  window.addEventListener("scroll",schedule,{passive:true});
  window.addEventListener("resize",schedule);
  reduced.addEventListener("change",schedule);
  pourCoffee();

  const reviews = [
    [5,"Hujannya sudah reda dari tadi. Kami masih di meja dekat jendela, pesan cappuccino kedua.","Dira"],
    [5,"Es Kopi Senja pas buatku. Manis gula arennya terasa, tapi kopinya tetap paling menonjol.","Ilham"],
    [4,"Terasnya teduh buat baca buku. Kalau datang sore, aku lebih suka pesan meja dulu.","Rani"],
  ];
  const panel = document.querySelector(".reviews div");
  let index=0;
  function review(step) {
    index=(index+step+reviews.length)%reviews.length;
    const [rating,text,author] = reviews[index];
    panel.querySelector(".stars").textContent="★".repeat(rating)+"☆".repeat(5-rating);
    panel.querySelector(".stars").setAttribute("aria-label",rating+" dari 5 bintang");
    panel.querySelector("blockquote").textContent="“"+text+"”";
    panel.querySelector("p").textContent=author+" · Bandung";
    if(step) enter(panel);
  }
  review(0);
  for(const button of document.querySelectorAll("[data-review]")) {
    button.onclick = () => review(Number(button.dataset.review));
  }

  const reader=document.querySelector("#reader");
  const body=reader.querySelector("#reader-content");
  function openReader(title,src,paragraphs=[]) {
    reader.classList.toggle("article",paragraphs.length>0);
    reader.querySelector("h2").textContent=title;
    const image=new Image();
    image.src=src;
    image.alt=title;
    body.replaceChildren(image);
    for (const text of paragraphs) {
      const p=document.createElement("p");
      p.textContent=text;
      body.append(p);
    }
    reader.showModal();
    reader.scrollTop=0;
  }
  for (const button of document.querySelectorAll(".gallery-strip button")) {
    const image=button.querySelector("img");
    button.onclick=()=>openReader(image.alt,image.src);
  }

  const stories=[
    {
      title:"Menyeduh kopi tubruk tanpa buru-buru", category:"Seduh di rumah", image:"img/kedai/teras.webp",
      paragraphs:[
        "Di kedai kami, ada satu cara paling sederhana untuk mencoba biji baru. Siapkan gelas, sendok, dan air panas. Tak perlu mesin atau kertas saring.",
        "Mulai dengan 12 gram kopi giling sedang dan 180 ml air. Tuang air yang baru berhenti mendidih hingga seluruh bubuk basah, lalu biarkan empat menit. Aduk lapisan bubuk di permukaan perlahan.",
        "Tunggu dua menit lagi agar ampas turun. Cicipi ketika hangat, lalu bandingkan rasanya setelah agak dingin. Kalau terlalu pekat, tambahkan sedikit air. Catat takaran yang paling kamu suka untuk besok pagi."
      ]
    },
    {
      title:"Latte dan cappuccino, apa bedanya?", category:"Di balik bar", image:"img/barista.webp",
      paragraphs:[
        "Dua pesanan itu dimulai dengan suara yang sama, bunyi mesin menggiling biji espresso. Perbedaannya mulai terlihat ketika barista mengambil teko susu.",
        "Untuk cappuccino, kami memasukkan lebih banyak udara saat memanaskan susu. Busa yang tebal terasa ringan di bibir, sementara rasa espresso tetap jelas. Untuk latte, kami mengejar tekstur susu yang halus dan lapisan busa yang lebih tipis.",
        "Pilih cappuccino kalau kamu suka kontras antara kopi dan busa. Kalau kamu lebih suka rasa susu yang lembut sampai tegukan terakhir, coba latte. Di kedai kami, versi dinginnya disajikan dengan es dan susu segar."
      ]
    },
    {
      title:"Membaca rasa dari seteguk espresso", category:"Catatan rasa", image:"img/menu/espresso.webp",
      paragraphs:[
        "Dekatkan cangkir ke hidung sebelum mengaduk kopi. Aroma apa yang pertama terlintas? Coba mulai dengan sesuatu yang akrab, seperti roti panggang, buah, atau gula merah.",
        "Aduk pelan dan ambil satu teguk kecil. Perhatikan teksturnya. Apakah terasa ringan seperti teh, atau lebih kental seperti sirup? Setelah ditelan, perhatikan rasa yang masih tertinggal.",
        "Ulangi setelah satu menit. Saat suhu turun, rasa yang tadinya tertutup panas bisa lebih mudah dikenali. Tidak harus sama dengan catatan pada kemasan. Ingatan tentang makanan dan minuman setiap orang berbeda."
      ]
    }
  ];
  const articles=document.querySelector("#articles");
  for (const story of stories) {
    const button=document.createElement("button");
    button.className="reveal";
    button.innerHTML=`<figure><img loading="lazy" alt="" src="${story.image}"></figure>
      <small>${story.category} · 1 menit</small><strong>${story.title}</strong><span class="text-link">Baca artikel ${icon("arrow")}</span>`;
    button.onclick=()=>openReader(story.title,story.image,story.paragraphs);
    articles.append(button);
  }
})();
