// Data bersama untuk galeri, menu, pencarian, dan simulasi pesanan.
// Koordinat uap pada masing-masing foto berupa [pusat X, permukaan Y, lebar cangkir].
const originals = [
  {
    id: "cappuccino",
    name: "Cappuccino",
    price: 25000,
    description: "Espresso dengan susu hangat dan lapisan busa tebal yang lembut.",
    image: "img/menu/cappuccino.webp",
    hero: "img/hero/cappuccino.webp",
    steam: { desktop: [.667, .35, .345], mobile: [.475, .322, .60] },
  },
  {
    id: "espresso",
    name: "Espresso",
    price: 15000,
    description: "Kopi hitam pekat dengan crema keemasan dan aroma cokelat panggang.",
    image: "img/menu/espresso.webp",
    hero: "img/hero/espresso.webp",
    steam: { desktop: [.71, .34, .265], mobile: [.50, .311, .46] },
  },
  {
    id: "latte",
    name: "Iced Latte",
    price: 20000,
    description: "Espresso, susu segar, dan es batu untuk rasa ringan yang menyegarkan.",
    image: "img/menu/latte.webp",
    hero: "img/hero/latte.webp",
  },
  {
    id: "aren",
    name: "Es Kopi Senja",
    price: 28000,
    description: "Gula aren cair, susu segar, dan espresso pekat dengan aroma pandan.",
    image: "img/menu/aren.webp",
  },
  {
    id: "senja",
    name: "Senja Blend",
    price: 30000,
    previousPrice: 55000,
    description: "Bawa pulang racikan khas kedai kami. Biji kopi sangrai medium dengan rasa cokelat dan sentuhan karamel, cocok untuk seduhan pagi di rumah.",
    image: "img/products/senja.webp",
    size: "100 g",
  },
];

const store = typeof document !== "undefined" && JSON.parse(document.querySelector("#store")?.textContent || "null");
const catalog = store ? store.items : originals.map(item => ({ ...item, category: item.size ? "biji" : "kopi" }));
const getItem = (id) => catalog.find((item) => item.id === id);
const drinks = originals.filter(item => item.hero).map(photo => {
  const item = getItem(photo.id);
  return { ...photo, name: item?.name ?? photo.name, price: item?.price };
});
const rupiah = (amount) => "Rp" + amount.toLocaleString("id-ID");
const icon = (name) => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;

if (typeof module !== "undefined") module.exports = { catalog };
