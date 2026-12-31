(() => {
  const header = document.querySelector(".site-header");
  const navToggle = document.querySelector("#hamburger-menu");
  const links = [...document.querySelectorAll("#navigation a")];
  const sections = links.map((link) => document.querySelector(link.hash));
  const hero = sections[0];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function setNav(open) {
    header.classList.toggle("open", open);
    navToggle.setAttribute("aria-expanded", open);
    navToggle.setAttribute("aria-label", open ? "Tutup navigasi" : "Buka navigasi");
    navToggle.querySelector("use").setAttribute("href", open ? "#close" : "#bars");
    if (open) links[0].focus({ preventScroll: true });
  }

  navToggle.addEventListener("click", () => setNav(!header.classList.contains("open")));
  document.addEventListener("click", (event) => {
    if (header.classList.contains("open") && !navToggle.contains(event.target)) setNav(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && header.classList.contains("open")) {
      setNav(false);
      navToggle.focus();
    }
  });
  header.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !header.contains(event.relatedTarget)) setNav(false);
  });
  matchMedia("(max-width: 930px)").addEventListener("change", () => setNav(false));

  let currentSection = 0;
  function updateHeader() {
    header.classList.toggle("solid", window.scrollY > 35);
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    const index = atEnd ? links.length - 1 : sections.reduce((active, section, i) =>
      section.getBoundingClientRect().top <= header.offsetHeight + 90 ? i : active, 0);
    if (index === currentSection) return;
    links[currentSection].removeAttribute("aria-current");
    links[index].setAttribute("aria-current", "location");
    currentSection = index;
  }
  window.addEventListener("scroll", updateHeader, { passive: true });
  window.addEventListener("resize", updateHeader);
  updateHeader();

  const scenery = hero.querySelector(".scenery");
  for (const drink of drinks.slice(1)) {
    scenery.insertAdjacentHTML("beforeend", `
      <picture class="slide" style="--scene: url('../${drink.hero}')">
        <source media="(max-width: 740px)" srcset="${drink.image}">
        <img src="${drink.hero}" alt="" fetchpriority="low">
      </picture>`);
  }
  const slides = [...scenery.children];
  const counter = hero.querySelector("#slide-number");
  const featured = hero.querySelector(".featured-info");
  const quickAdd = hero.querySelector("[data-add]");
  let index = 0;

  function showDrink(step) {
    if (step) {
      slides[index].classList.remove("current");
      index = (index + step + drinks.length) % drinks.length;
      slides[index].classList.add("current");
    }
    const drink = drinks[index];
    updateSteam(slides[index], drink.steam);
    counter.textContent = String(index + 1).padStart(2, "0");
    hero.style.setProperty("--progress", (index + 1) / drinks.length);
    featured.dataset.detail = drink.id;
    featured.querySelector("strong").textContent = drink.name;
    featured.querySelector("span").textContent = drink.price ? rupiah(drink.price) : "Tidak tersedia";
    featured.disabled = !drink.price;
    quickAdd.hidden = !drink.price;
    quickAdd.dataset.add = drink.id;
    quickAdd.setAttribute("aria-label", `Tambah ${drink.name} ke keranjang`);
    if (step && !reducedMotion.matches) {
      featured.animate([{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], { duration: 400 });
    }
  }
  showDrink(0);
  hero.querySelector("#slide-total").textContent = String(drinks.length).padStart(2, "0");
  hero.querySelectorAll("[data-step]").forEach((button) => {
    button.addEventListener("click", () => showDrink(Number(button.dataset.step)));
  });
  hero.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      showDrink(event.key === "ArrowRight" ? 1 : -1);
    }
  });
  let swipeStart;
  hero.addEventListener("touchstart", (event) => {
    swipeStart = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  hero.addEventListener("touchend", (event) => {
    if (!swipeStart) return;
    const dx = event.changedTouches[0].clientX - swipeStart.clientX;
    const dy = event.changedTouches[0].clientY - swipeStart.clientY;
    if (Math.abs(dx) > Math.max(55, Math.abs(dy) * 1.5)) showDrink(dx < 0 ? 1 : -1);
    swipeStart = null;
  }, { passive: true });

  const form = document.querySelector("#contact-form");
  const feedback = document.querySelector("#contact-feedback");
  form.addEventListener("input", () => {
    feedback.textContent = "";
    form.elements.message.setCustomValidity("");
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.elements.message.value.trim()) {
      form.elements.message.setCustomValidity("Isi pesanmu terlebih dahulu.");
      form.reportValidity();
      return;
    }
    form.reset();
    feedback.textContent = "Simulasi berhasil. Tidak ada pesan yang dikirim.";
  });

  // Jalankan setelah kartu menu selesai dibuat oleh shop.js.
  document.addEventListener("DOMContentLoaded", () => {
    if (!("IntersectionObserver" in window) || reducedMotion.matches) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove("pending");
        observer.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -5% 0px" });
    document.querySelectorAll(".reveal").forEach((element) => {
      element.classList.add("pending");
      observer.observe(element);
    });
  });
})();
