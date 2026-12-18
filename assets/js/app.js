/* SL NexCart — storefront app
   Lightweight by design: no UI framework, no Firebase SDK on the public site.
   Products are read through the Firestore REST API and cached for instant repeat visits. */
/* Loaded as plain scripts (asset order in index.html): firebase-config.js sets the
   config globals, demo-data.js sets the preview catalogue. No bundler needed and the
   page also runs when index.html is opened directly from disk. */
const firebaseConfig = window.SLNEX_FIREBASE_CONFIG || {};
const isFirebaseConfigured = Boolean(window.SLNEX_FIREBASE_READY);

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const PLACEHOLDER = "assets/img/placeholder.svg";
const CACHE_KEY = "slnx_catalog_v2";
const CUSTOMER_KEY = "slnx_customer_v2";
const DEMO_ORDERS_KEY = "slnx_demo_orders_v1";
const LOADER_KEY = "slnx_loader_seen";
const PAGE_SIZE = 12;

const DEFAULT_SETTINGS = {
  shopName: "SL NexCart",
  announcement: "සතියේ තෝරාගත් භාණ්ඩ · දිවයින පුරා බෙදාහැරීම · WhatsApp ඇණවුම්",
  heroEyebrow: "THE CURATED SELLING EDIT",
  heroTitle: "හොදම තේරීම්\nඔබගේ ලගටම",
  heroSubtitle: "ශ්‍රී ලංකාවේ රීසෙල් භාණ්ඩ — අපි තෝරාගෙන, ඔබට ලස්සනට ගෙන්වා දෙනවා. තත්පර කිහිපයකින් WhatsApp හරහා ඇණවුම් කරන්න.",
  aboutTitle: "හොඳ දේවල්,\nතෝරාගෙන ඔබට.",
  aboutText: "SL NexCart යනු ශ්‍රී ලංකාවේ රීසෙල් භාණ්ඩ සඳහා තෝරාගත් එකතුවක්. අපි භාණ්ඩය, මිල සහ බෙදාහැරීමේ විස්තර පැහැදිලිව දාන්නෙමු. ඔබ තෝරාගෙන විස්තර පිරවූ පසු, ඇණවුම WhatsApp හරහා තහවුරු කරගන්න.",
  whatsapp: "",
  orderTemplate: "🛍️ *New order — {shop}*\n{orderNo}\n\n*Customer*\nName: {name}\nPhone: {phone}\nAlt. number: {phone2}\nAddress: {address}, {district}\nNote: {note}\n\n*Product*\n{product} ({code})\nQty: {qty}\nUnit price: LKR {price}\nDelivery: LKR {delivery}\n*Total: LKR {total}*\n\nPlease confirm my order. Thank you!",
  slots: [],
  categorySlots: { fashion: [], beauty: [], home: [], tech: [], kids: [], accessories: [], other: [] },
  festivalTheme: "none",
  location: "Colombo · Sri Lanka"
};

const DISTRICTS = [
  ["Colombo", "කොළඹ"], ["Gampaha", "ගම්පහ"], ["Kalutara", "කළුතර"],
  ["Kandy", "මහනුවර"], ["Matale", "මාතලේ"], ["Nuwara Eliya", "නුවරඑළිය"],
  ["Galle", "ගාල්ල"], ["Matara", "මාතර"], ["Hambantota", "හම්බන්තොට"],
  ["Jaffna", "යාපනය"], ["Kilinochchi", "කිලිනොච්චි"], ["Mannar", "මන්නාරම"],
  ["Vavuniya", "වවුනියාව"], ["Mullaitivu", "මුලතිව්"], ["Batticaloa", "මඩකලපුව"],
  ["Ampara", "අම්පාර"], ["Trincomalee", "ත්‍රිකුණාමලය"], ["Kurunegala", "කුරුණෑගල"],
  ["Puttalam", "පුත්තලම"], ["Anuradhapura", "අනුරාධපුරය"], ["Polonnaruwa", "පොළොන්නරුව"],
  ["Badulla", "බදුල්ල"], ["Monaragala", "මොණරාගල"], ["Ratnapura", "රත්නපුර"],
  ["Kegalle", "කෑගල්ල"]
];

const CATEGORY_FALLBACK = [
  { id: "fashion", name: "Fashion", nameSi: "විලාසිතා", sort: 1, active: true },
  { id: "beauty", name: "Beauty", nameSi: "රූපලාවන්‍ය", sort: 2, active: true },
  { id: "home", name: "Home & Living", nameSi: "ගෘහ භාණ්ඩ", sort: 3, active: true },
  { id: "tech", name: "Tech & Gadgets", nameSi: "ටෙක් ඇන්ඩ් ගැජට්", sort: 4, active: true },
  { id: "kids", name: "Kids", nameSi: "ළමයින්", sort: 5, active: true },
  { id: "accessories", name: "Accessories", nameSi: "උපාංග", sort: 6, active: true },
  { id: "other", name: "Other", nameSi: "වෙනත්", sort: 7, active: true }
];

const state = {
  products: [],
  categories: [],
  settings: { ...DEFAULT_SETTINGS },
  mode: "demo",
  live: false,
  filter: "all",
  search: "",
  sort: "featured",
  visible: PAGE_SIZE,
  activeProduct: null,
  galleryIndex: 0,
  orderProduct: null,
  orderQty: 1,
  lastFocus: null,
  openStack: [],
  hasLoadedLive: false,
  syncError: false
};

let refreshTimer = 0;
let lastLiveAt = 0;

/* ————— helpers ————— */
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const number = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
const money = (value) => "Rs " + new Intl.NumberFormat("en-LK").format(Math.round(number(value)));
const priceNumber = (value) => new Intl.NumberFormat("en-LK").format(Math.round(number(value)));
const digits = (value) => String(value ?? "").replace(/\D/g, "");
const formatWaNumber = (value) => {
  let d = digits(value);
  if (d.startsWith("0")) d = "94" + d.slice(1);
  if (d.length === 9 && d.startsWith("7")) d = "94" + d;
  return d;
};
const displayPhone = (value) => {
  const d = formatWaNumber(value);
  if (!d) return "";
  if (d.startsWith("94") && d.length === 11) return "+94 " + d.slice(2, 4) + " " + d.slice(4, 7) + " " + d.slice(7);
  return "+" + d;
};
const getWa = () => formatWaNumber(state.settings.whatsapp);
const waUrl = (text = "") => {
  const n = getWa();
  if (!n) return "";
  return "https://wa.me/" + n + (text ? "?text=" + encodeURIComponent(text) : "");
};
const safeImage = (url) => {
  if (!url) return PLACEHOLDER;
  if (String(url).startsWith("assets/")) return String(url);
  try {
    const u = new URL(String(url), window.location.href);
    if (u.protocol === "https:" || u.protocol === "http:") return u.href;
  } catch (e) { /* ignore */ }
  return PLACEHOLDER;
};
const debounce = (fn, wait = 160) => {
  let t = 0;
  return (...args) => { window.clearTimeout(t); t = window.setTimeout(() => fn(...args), wait); };
};
const loadCustomer = () => {
  try { return JSON.parse(localStorage.getItem(CUSTOMER_KEY) || "{}"); } catch (e) { return {}; }
};
const saveCustomer = (customer) => {
  try { localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customer)); } catch (e) { /* storage disabled */ }
};
const readCache = () => {
  try {
    const data = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    if (!data || !Array.isArray(data.products) || !data.products.length) return null;
    if (Date.now() - number(data.ts) > 1000 * 60 * 60 * 24 * 7) return null;
    return data;
  } catch (e) { return null; }
};
const writeCache = (data) => {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), products: data.products, categories: data.categories, settings: data.settings })); } catch (e) { /* storage disabled */ }
};
const toast = (message) => {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("is-show");
  window.clearTimeout(toast._timer);
  toast._timer = window.setTimeout(() => el.classList.remove("is-show"), 3400);
};
const hideLoader = (instant = false) => {
  const loader = $("#preloader");
  document.body.classList.remove("is-loading");
  if (!loader) return;
  if (instant) {
    loader.setAttribute("hidden", "");
    return;
  }
  loader.classList.add("is-done");
  window.setTimeout(() => {
    loader.setAttribute("hidden", "");
    rememberLoader();
  }, 1350);
};
const rememberLoader = () => {
  try {
    localStorage.setItem(LOADER_KEY, "1");
    document.documentElement.classList.add("loader-off");
  } catch (e) { /* storage disabled */ }
};
const inr = (n) => priceNumber(n);

/* ————— Firestore REST (public read / order create) ————— */
const projectId = String(firebaseConfig.projectId || "").trim();
const apiKey = String(firebaseConfig.apiKey || "").trim();
const fsBase = isFirebaseConfigured
  ? "https://firestore.googleapis.com/v1/projects/" + encodeURIComponent(projectId) + "/databases/(default)/documents"
  : "";

function fsValue(v) {
  if (!v || typeof v !== "object") return v;
  if ("stringValue" in v) return v.stringValue;
  if ("booleanValue" in v) return Boolean(v.booleanValue);
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("timestampValue" in v) return v.timestampValue;
  if ("nullValue" in v) return null;
  if ("mapValue" in v) {
    const out = {};
    const fields = v.mapValue.fields || {};
    Object.keys(fields).forEach((key) => { out[key] = fsValue(fields[key]); });
    return out;
  }
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fsValue);
  return null;
}
function fsDoc(doc) {
  if (!doc || !doc.fields) return null;
  const out = { id: String(doc.name || "").split("/").pop() };
  Object.keys(doc.fields).forEach((key) => { out[key] = fsValue(doc.fields[key]); });
  return out;
}
function jsValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(jsValue) } };
  if (typeof v === "object") {
    const fields = {};
    Object.keys(v).forEach((key) => { fields[key] = jsValue(v[key]); });
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}
function jsFields(obj) {
  const fields = {};
  Object.keys(obj).forEach((key) => { if (obj[key] !== undefined) fields[key] = jsValue(obj[key]); });
  return fields;
}

async function fsFetch(url, options = {}, timeout = 9000) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal, cache: "no-store" });
    if (!res.ok) {
      let detail = "";
      try { detail = (await res.json()).error?.message || ""; } catch (e) { /* ignore */ }
      throw new Error(detail || "Firebase request failed (" + res.status + ")");
    }
    return await res.json();
  } finally {
    window.clearTimeout(timer);
  }
}
async function fsCollection(name) {
  const docs = [];
  let pageToken = "";
  do {
    const url = fsBase + "/" + encodeURIComponent(name) + "?pageSize=300&key=" + encodeURIComponent(apiKey) + (pageToken ? "&pageToken=" + encodeURIComponent(pageToken) : "");
    const data = await fsFetch(url);
    (data.documents || []).forEach((d) => {
      const row = fsDoc(d);
      if (row) docs.push(row);
    });
    pageToken = data.nextPageToken || "";
  } while (pageToken);
  return docs;
}
async function fsDocument(collection, id) {
  const url = fsBase + "/" + encodeURIComponent(collection) + "/" + encodeURIComponent(id) + "?key=" + encodeURIComponent(apiKey);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error("Firebase document request failed (" + res.status + ")");
    return fsDoc(await res.json());
  } finally {
    window.clearTimeout(timer);
  }
}
async function fsCreateOrder(order) {
  const url = fsBase + "/orders?key=" + encodeURIComponent(apiKey);
  return fsFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: jsFields(order) })
  });
}

function normaliseData(raw) {
  const products = (Array.isArray(raw.products) ? raw.products : [])
    .filter((p) => p && p.name && p.active !== false)
    .map((p, index) => ({
      id: String(p.id || p.code || "p" + index),
      name: String(p.name || "").trim(),
      code: String(p.code || "").trim(),
      categoryId: String(p.categoryId || p.category || "").trim(),
      description: String(p.description || "").trim(),
      details: String(p.details || p.note || "").trim(),
      images: (Array.isArray(p.images) ? p.images : (Array.isArray(p.photos) ? p.photos : [p.thumbnail || p.img])).filter(Boolean).map(String),
      price: number(p.price),
      delivery: number(p.delivery ?? p.deliveryCost ?? 0),
      stock: p.stock !== false && p.inStock !== false,
      active: p.active !== false,
      badge: String(p.badge || "").trim(),
      sort: number(p.sort, index + 1),
      createdAt: number(p.createdAt, 0),
      updatedAt: number(p.updatedAt, 0)
    }))
    .sort((a, b) => (a.sort - b.sort) || a.name.localeCompare(b.name));
  const categories = (Array.isArray(raw.categories) ? raw.categories : [])
    .filter((c) => c && (c.name || c.nameSi) && c.active !== false)
    .map((c, index) => ({
      id: String(c.id || c.slug || "cat" + index),
      name: String(c.name || c.nameSi || "").trim(),
      nameSi: String(c.nameSi || c.name || "").trim(),
      sort: number(c.sort, index + 1),
      active: c.active !== false
    }))
    .sort((a, b) => a.sort - b.sort);
  // The shop always uses the same fixed 7 categories (6 common + Other) as the admin panel.
  const knownCats = new Set(categories.map((c) => c.id));
  CATEGORY_FALLBACK.forEach((c) => { if (!knownCats.has(c.id)) categories.push({ ...c }); });
  categories.sort((a, b) => a.sort - b.sort);
  const settings = { ...DEFAULT_SETTINGS, ...(raw.settings || {}) };
  settings.slots = Array.isArray(settings.slots) ? settings.slots.filter(Boolean).map(String) : [];
  const cs = settings.categorySlots && typeof settings.categorySlots === "object" ? settings.categorySlots : {};
  settings.categorySlots = {};
  ["fashion", "beauty", "home", "tech", "kids", "accessories", "other"].forEach((id) => {
    settings.categorySlots[id] = Array.isArray(cs[id]) ? cs[id].filter(Boolean).map(String) : [];
  });
  settings.festivalTheme = typeof settings.festivalTheme === "string" ? settings.festivalTheme : "none";
  settings.location = typeof settings.location === "string" ? settings.location : DEFAULT_SETTINGS.location;
  return { products, categories, settings };
}

async function loadLiveCatalog() {
  const [products, categories, settings] = await Promise.all([
    fsCollection("products"),
    fsCollection("categories"),
    fsDocument("settings", "store").catch(() => null)
  ]);
  return normaliseData({ products, categories, settings: settings || {} });
}

/* ————— UI rendering ————— */
function categoryFor(id) {
  return state.categories.find((c) => c.id === id) || null;
}
function categoryLabel(product, full = false) {
  const cat = categoryFor(product.categoryId);
  if (!cat) return "Collection";
  return full ? (cat.name || cat.nameSi) + " · " + (cat.nameSi || cat.name) : (cat.name || cat.nameSi);
}
function activeSlots() {
  if (state.filter !== "all") {
    const map = state.settings.categorySlots || {};
    return Array.isArray(map[state.filter]) ? map[state.filter] : [];
  }
  return Array.isArray(state.settings.slots) ? state.settings.slots : [];
}
function slotIndex(product) {
  const idx = activeSlots().indexOf(String(product.id));
  return idx === -1 ? 999 : idx;
}
function sortedProducts(list) {
  const copy = [...list];
  if (state.sort === "price-low") return copy.sort((a, b) => a.price - b.price);
  if (state.sort === "price-high") return copy.sort((a, b) => b.price - a.price);
  if (state.sort === "newest") return copy.sort((a, b) => (b.createdAt - a.createdAt) || (a.sort - b.sort));
  return copy.sort((a, b) => (slotIndex(a) - slotIndex(b)) || (a.sort - b.sort) || a.name.localeCompare(b.name));
}
function filteredProducts() {
  const query = state.search.trim().toLowerCase();
  return sortedProducts(state.products.filter((p) => {
    if (state.filter !== "all" && p.categoryId !== state.filter) return false;
    if (!query) return true;
    const cat = categoryFor(p.categoryId);
    const haystack = [p.name, p.code, p.description, p.details, cat?.name, cat?.nameSi].filter(Boolean).join(" ").toLowerCase();
    return haystack.includes(query);
  }));
}

function renderSettings() {
  const s = state.settings;
  const shop = s.shopName || DEFAULT_SETTINGS.shopName;
  document.title = shop + " — Curated selling finds, delivered.";
  const titleEl = $("#hero-title");
  if (titleEl) {
    const lines = String(s.heroTitle || DEFAULT_SETTINGS.heroTitle).split(/\n/).filter((l) => l.trim());
    titleEl.innerHTML = lines.map((line, i) => i === 0 ? esc(line.trim()) : "<em>" + esc(line.trim()) + "</em>").join("<br>");
  }
  const eyebrow = $("#hero-eyebrow"); if (eyebrow) eyebrow.textContent = s.heroEyebrow || DEFAULT_SETTINGS.heroEyebrow;
  const sub = $("#hero-subtitle"); if (sub) sub.textContent = s.heroSubtitle || DEFAULT_SETTINGS.heroSubtitle;
  const aboutTitle = $("#about-title");
  if (aboutTitle) {
    const lines = String(s.aboutTitle || DEFAULT_SETTINGS.aboutTitle).split(/\n/).filter((l) => l.trim());
    aboutTitle.innerHTML = lines.map((line, i) => i === 0 ? esc(line.trim()) : "<em>" + esc(line.trim()) + "</em>").join("<br>");
  }
  const aboutText = $("#about-text"); if (aboutText) aboutText.textContent = s.aboutText || DEFAULT_SETTINGS.aboutText;
  const footerPhone = $("#footer-phone");
  const phone = displayPhone(s.whatsapp);
  if (footerPhone) footerPhone.textContent = phone || "WhatsApp number coming soon";
  const footerShop = $("#footer-shop"); if (footerShop) footerShop.textContent = shop;
  const footerLocation = $("#footer-location"); if (footerLocation) footerLocation.textContent = s.location || DEFAULT_SETTINGS.location;

  const announcement = s.announcement || DEFAULT_SETTINGS.announcement;
  const track = $(".announce__track");
  if (track) {
    const items = String(announcement).split("·").map((x) => x.trim()).filter(Boolean);
    if (items.length) {
      const group = '<span class="announce__group">' + items.map((x) => "<span>" + esc(x) + "</span><i></i>").join("") + "</span>";
      track.innerHTML = group + group;
    }
  }

  const n = getWa();
  const supportHref = waUrl("Hi " + shop + ", I need some help with a product.") || "#order";
  ["header-wa", "footer-wa"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.href = supportHref;
    if (n) {
      el.hidden = false;
      el.target = "_blank";
      el.rel = "noopener";
      el.classList.remove("is-offline");
      el.removeAttribute("aria-disabled");
    } else {
      el.removeAttribute("target");
      el.removeAttribute("rel");
      el.classList.add("is-offline");
      el.setAttribute("aria-disabled", "true");
      if (id === "header-wa") el.hidden = true;
      if (id === "footer-wa") el.hidden = true;
    }
  });
  const float = $("#wa-float");
  if (float) {
    if (n) {
      float.hidden = false;
      float.href = supportHref;
    } else {
      float.hidden = true;
    }
  }
  applyFestival(s.festivalTheme);
}

function renderCategories() {
  const grid = $("#category-grid");
  if (!grid) return;
  const rows = state.categories.filter((cat) => cat.active !== false);
  if (!rows.length) {
    grid.innerHTML = '<div class="empty" style="grid-column:1/-1;padding:42px 20px"><h3>කාණ්ඩ ඉක්මනින්ම.</h3><p>නව එකතුවක් සූදානම් වෙමින් පවතී.</p></div>';
    return;
  }
  grid.innerHTML = rows.map((cat, i) => {
    const items = state.products.filter((p) => p.categoryId === cat.id);
    const cover = items[0] && items[0].images && items[0].images[0];
    return '<button type="button" class="category-card' + (cover ? "" : " category-card--empty") + '" data-cat="' + esc(cat.id) + '">' +
      (cover ? '<img class="category-card__img" src="' + esc(safeImage(cover)) + '" alt="" loading="lazy" decoding="async">' : "") +
      '<span class="category-card__top"><span>0' + (i + 1) + '</span><span class="category-card__arrow">↗</span></span>' +
      '<span class="category-card__bottom"><h3>' + esc(cat.name || cat.nameSi) + '</h3><p>' + esc(cat.nameSi || cat.name) + ' · ' + items.length + ' items</p></span>' +
      '</button>';
  }).join("");
}

function renderChips() {
  const holder = $("#filter-chips");
  if (!holder) return;
  const rows = state.categories.filter((cat) => cat.active !== false);
  holder.innerHTML = '<button type="button" class="chip' + (state.filter === "all" ? " is-active" : "") + '" data-filter="all">All <span>' + state.products.length + '</span></button>' +
    rows.map((cat) => '<button type="button" class="chip' + (state.filter === cat.id ? " is-active" : "") + '" data-filter="' + esc(cat.id) + '">' + esc(cat.name || cat.nameSi) + '</button>').join("");
}

function productCard(p) {
  const badge = p.badge || (slotIndex(p) < 6 ? "EDITOR'S PICK" : "");
  const badgeClass = p.badge && /new|editor|best|trend|limited|party|gift|travel|kid/i.test(p.badge) ? " product-card__tag--gold" : "";
  const out = !p.stock;
  return '<article class="product-card' + (out ? " sold-out" : "") + '" data-product="' + esc(p.id) + '" tabindex="0" role="button" aria-label="View ' + esc(p.name) + '">' +
    '<div class="product-card__media">' +
      '<img src="' + esc(safeImage(p.images[0])) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async" width="400" height="465">' +
      (out ? '<span class="product-card__tag product-card__tag--out">SOLD OUT</span>' : badge ? '<span class="product-card__tag' + badgeClass + '">' + esc(badge) + '</span>' : "") +
      '<span class="product-card__quick" aria-hidden="true">↗</span>' +
    '</div>' +
    '<div class="product-card__body">' +
      '<p class="product-card__cat">' + esc(categoryLabel(p)) + '</p>' +
      '<h3 class="product-card__title">' + esc(p.name) + '</h3>' +
      '<div class="product-card__bottom"><span class="product-card__price">' + money(p.price) + '<small>' + (p.delivery > 0 ? "Delivery " + money(p.delivery) : "Free delivery") + '</small></span><span class="product-card__code">' + esc(p.code || "") + '</span></div>' +
    '</div>' +
  '</article>';
}

function renderProducts() {
  const grid = $("#product-grid");
  const empty = $("#empty-state");
  const count = $("#product-count");
  const load = $("#load-more");
  if (!grid) return;
  const rows = filteredProducts();
  if (count) count.textContent = rows.length + " භාණ්ඩ";
  if (!rows.length) {
    grid.innerHTML = "";
    if (empty) {
      empty.hidden = false;
      if (!state.products.length) {
        empty.innerHTML = '<span class="empty__mark">✦</span><h3>අලුත් එකතුවක් සූදානම් වෙමින් පවතී.</h3><p>නව භාණ්ඩ ඉක්මනින් එකතු වේ. ටික වේලාවකින් නැවත බලන්න.</p>';
      } else {
        empty.innerHTML = '<span class="empty__mark">✦</span><h3>මෙතන දැනට නිශ්ශබ්දයි.</h3><p>ඔබේ සෙවුමට හෝ කාණ්ඩයට ගැලපෙන භාණ්ඩ හමු නොවීය. වෙනත් එකක් උත්සාහ කරන්න.</p><button class="btn btn--outline" id="reset-filters" type="button">View all products</button>';
      }
    }
    if (load) load.hidden = true;
    return;
  }
  if (empty) empty.hidden = true;
  const shown = rows.slice(0, state.visible);
  grid.innerHTML = shown.map(productCard).join("");
  if (load) load.hidden = rows.length <= state.visible;
}

/* All Products button + every category from the admin panel. */
function barCategories() {
  return state.categories.filter((cat) => cat.active !== false);
}
/* Hand-drawn lucide-style icon set — crisp at small sizes, no image assets needed. */
const ICONS = {
  all: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6" fill="currentColor" fill-opacity=".25"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  fashion: '<path d="M20.4 3.5 16 2a4 4 0 0 1-8 0L3.6 3.5a2 2 0 0 0-1.3 2.2l.6 3.5a1 1 0 0 0 1 .8H6v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V10h2.2a1 1 0 0 0 1-.8l.5-3.5a2 2 0 0 0-1.3-2.2Z"/>',
  beauty: '<rect x="9.2" y="10" width="5.6" height="11" rx="1"/><path d="M14.5 10V6.2A2.6 2.6 0 0 0 11.9 3.6H9.4"/>',
  home: '<path d="M20 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v3"/><path d="M2 11v5a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v2H6v-2a2 2 0 0 0-4 0Z"/><path d="M4 18v2"/><path d="M20 18v2"/>',
  tech: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  kids: '<circle cx="9.5" cy="8.5" r="2.1"/><circle cx="14.5" cy="8.5" r="2.1"/><circle cx="12" cy="14.5" r="4.6"/><circle cx="12" cy="15.2" r="1.9"/><path d="M10.9 13.4h.01"/><path d="M13.1 13.4h.01"/>',
  accessories: '<path d="M9.5 7.5a2.5 2.5 0 0 1 5 0"/><path d="M5.5 7.5h13v8.5a4 4 0 0 1-4 4h-5a4 4 0 0 1-4-4Z"/>',
  fallback: '<path d="M12.6 2.6 21 11a2 2 0 0 1 0 2.8l-7.2 7.2a2 2 0 0 1-2.8 0L2.6 12.6a2 2 0 0 1-.6-1.4V4a2 2 0 0 1 2-2h7.2a2 2 0 0 1 1.4.6Z"/><circle cx="7.5" cy="7.5" r="1.3"/>',
};
const ICON_KEYS = {
  fashion: ["fashion", "style", "cloth", "විලාසිතා", "ඇඳුම්"],
  beauty: ["beauty", "makeup", "skin", "රූපලාව", "සුරූපී"],
  home: ["home", "living", "decor", "නිවස", "ගෘහ"],
  tech: ["tech", "electronic", "phone", "gadget", "තාක්ෂණ"],
  kids: ["kid", "baby", "toy", "ළමා", "බබා"],
  accessories: ["accessor", "bag", "jewel", "උපාංග"],
};
function categoryIcon(cat) {
  const key = ((cat.id || "") + " " + (cat.name || "") + " " + (cat.nameSi || "")).toLowerCase();
  for (const [icon, words] of Object.entries(ICON_KEYS)) {
    if (words.some((w) => key.includes(w))) return ICONS[icon];
  }
  return ICONS.fallback;
}
function glassButton(id, ariaLabel, active, icon, label) {
  return '<button type="button" class="m-glass-btn' + (active ? ' is-active' : '') + '" data-cat="' + esc(id) + '" aria-label="' + esc(ariaLabel) + '" title="' + esc(ariaLabel) + '">' +
    '<span class="m-glass-btn__mark"><svg viewBox="0 0 24 24" aria-hidden="true">' + icon + '</svg></span>' +
    '<span class="m-glass-btn__label">' + esc(label) + '</span>' +
    '</button>';
}
function barLabel(cat) {
  const name = (cat.name || cat.nameSi || "").trim();
  const alias = { "home & living": "Home", "tech & gadgets": "Tech" };
  return alias[name.toLowerCase()] || name;
}
function renderMobileGlassBar() {
  const bar = $("#mobile-glass-bar");
  if (!bar) return;
  let html = glassButton("all", "All Products", state.filter === "all", ICONS.all, "All");
  barCategories().forEach((cat) => {
    const name = cat.name || cat.nameSi;
    html += glassButton(cat.id, name, state.filter === cat.id, categoryIcon(cat), barLabel(cat));
  });
  bar.innerHTML = html;
  const active = bar.querySelector(".is-active");
  if (active && bar.scrollWidth > bar.clientWidth + 2) {
    const b = bar.getBoundingClientRect();
    const a = active.getBoundingClientRect();
    const target = bar.scrollLeft + (a.left - b.left) - (bar.clientWidth - active.offsetWidth) / 2;
    try { bar.scrollTo({ left: Math.max(0, target), behavior: "smooth" }); } catch (e) { bar.scrollLeft = Math.max(0, target); }
  }
}

function renderAll() {
  renderSettings();
  renderCategories();
  renderChips();
  renderProducts();
  renderMobileGlassBar();
}

function renderSkeletons() {
  const grid = $("#product-grid");
  if (!grid) return;
  grid.innerHTML = Array.from({ length: 8 }).map(() => '<article class="product-card"><div class="product-card__media skeleton" style="border-radius:18px"></div><div class="product-card__body"><div class="skeleton" style="height:9px;width:40%;border-radius:4px"></div><div class="skeleton" style="height:14px;width:85%;margin-top:8px;border-radius:4px"></div><div class="skeleton" style="height:12px;width:55%;margin-top:8px;border-radius:4px"></div></div></article>').join("");
}

function renderLoadError(message) {
  const grid = $("#product-grid");
  const empty = $("#empty-state");
  if (!grid) return;
  grid.innerHTML = "";
  if (empty) {
    empty.hidden = false;
    empty.innerHTML = '<span class="empty__mark">!</span><h3>එකතුව පූරණය කළ නොහැක.</h3><p>' + esc(message || "අන්තර්ජාල සම්බන්ධතාවය පරීක්ෂා කර නැවත උත්සාහ කරන්න.") + '</p><button class="btn btn--outline" id="retry-live" type="button">නැවත උත්සාහ කරන්න</button>';
    const retry = $("#retry-live");
    if (retry) retry.onclick = () => refreshLive(true);
  }
}

let demoChipTimer = 0;
function showDemoChip(show) {
  const chip = $("#demo-chip");
  if (!chip) return;
  chip.hidden = !show;
  chip.classList.remove("is-hidden");
  window.clearTimeout(demoChipTimer);
  if (show) demoChipTimer = window.setTimeout(() => chip.classList.add("is-hidden"), 7000);
}

/* ————— modal helpers ————— */
function syncBodyLock() {
  document.body.classList.toggle("is-locked", state.openStack.length > 0);
}
function openModal(id, trigger) {
  const el = document.getElementById(id);
  if (!el) return;
  state.lastFocus = trigger || document.activeElement;
  if (!state.openStack.includes(id)) state.openStack.push(id);
  el.hidden = false;
  syncBodyLock();
  const focusable = el.querySelector("button, a, input, select, textarea");
  if (focusable) window.setTimeout(() => focusable.focus({ preventScroll: true }), 30);
}
function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  if (id === "product-modal") {
    el.classList.add("is-closing");
    window.setTimeout(() => {
      el.hidden = true;
      el.classList.remove("is-closing");
      state.openStack = state.openStack.filter((x) => x !== id);
      syncBodyLock();
      if (state.lastFocus && typeof state.lastFocus.focus === "function") state.lastFocus.focus({ preventScroll: true });
    }, 280);
    return;
  }
  el.hidden = true;
  state.openStack = state.openStack.filter((x) => x !== id);
  syncBodyLock();
  if (state.lastFocus && typeof state.lastFocus.focus === "function") state.lastFocus.focus({ preventScroll: true });
}

function productUrl(product) {
  const base = location.origin && location.origin !== "null"
    ? location.origin + location.pathname + location.search
    : String(location.href).split("#")[0];
  return base + "#product=" + encodeURIComponent(product.id);
}

function openProduct(id, trigger) {
  const p = state.products.find((x) => String(x.id) === String(id));
  if (!p) return;
  state.activeProduct = p;
  state.galleryIndex = 0;
  renderProductModal();
  openModal("product-modal", trigger);
  try { history.replaceState(null, "", "#product=" + encodeURIComponent(p.id)); } catch (e) { /* ignore */ }
}

async function shareProduct() {
  const p = state.activeProduct;
  if (!p) return;
  const url = productUrl(p);
  const label = $("#pm-share-label");
  const setLabel = (text) => {
    if (!label) return;
    label.textContent = text;
    if (text !== "Share this product") window.setTimeout(() => { label.textContent = "Share this product"; }, 2200);
  };
  if (navigator.share) {
    try {
      await navigator.share({ title: p.name, text: p.name + " — " + (state.settings.shopName || "SL NexCart"), url });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(url);
    } else {
      const field = document.createElement("textarea");
      field.value = url;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      document.execCommand("copy");
      document.body.removeChild(field);
    }
    setLabel("Link copied");
    toast("Product link copied — share it anywhere.");
  } catch (err) {
    setLabel("Copy failed");
    toast("Copy the link from your browser address bar instead.");
  }
}
function renderProductModal() {
  const p = state.activeProduct;
  if (!p) return;
  const cat = categoryLabel(p, false);
  const $title = $("#pm-title"), $code = $("#pm-code"), $cat = $("#pm-category"), $price = $("#pm-price"), $desc = $("#pm-desc"), $details = $("#pm-details"), $delivery = $("#pm-delivery"), $stock = $("#pm-stock");
  if ($title) $title.textContent = p.name;
  if ($code) $code.textContent = p.code || "—";
  if ($cat) $cat.textContent = cat;
  if ($price) $price.innerHTML = money(p.price) + ' <small>LKR</small>';
  if ($desc) $desc.textContent = p.description || "A carefully selected find from the SL NexCart edit.";
  if ($details) $details.textContent = p.details || "Stock, sizes and delivery timeline will be confirmed on WhatsApp.";
  if ($delivery) $delivery.textContent = p.delivery > 0 ? money(p.delivery) : "Free";
  if ($stock) { $stock.textContent = p.stock ? "In stock" : "Sold out"; $stock.style.color = p.stock ? "" : "var(--red)"; }
  const btn = $("#pm-order");
  if (btn) {
    btn.disabled = !p.stock;
    btn.style.opacity = p.stock ? "" : ".55";
    btn.style.cursor = p.stock ? "" : "not-allowed";
    btn.innerHTML = p.stock ? 'Order Now <span class="btn__arrow">↗</span>' : "Sold out";
  }
  const ask = $("#pm-wa");
  if (ask) {
    const n = getWa();
    if (n) {
      ask.hidden = false;
      ask.href = waUrl("Hi " + (state.settings.shopName || "SL NexCart") + ", I'm interested in " + p.name + (p.code ? " (" + p.code + ")" : "") + ". Is it available?");
    } else {
      ask.hidden = true;
    }
  }
  renderGallery();
}
function renderGallery() {
  const p = state.activeProduct;
  if (!p) return;
  const images = p.images.length ? p.images : [PLACEHOLDER];
  state.galleryIndex = Math.max(0, Math.min(state.galleryIndex, images.length - 1));
  const main = $("#pm-main-image");
  if (main) {
    main.src = safeImage(images[state.galleryIndex]);
    main.alt = p.name + " — image " + (state.galleryIndex + 1);
  }
  const count = $("#pm-count"); if (count) count.textContent = (state.galleryIndex + 1) + " / " + images.length;
  const prev = $("#pm-prev"), next = $("#pm-next");
  if (prev) prev.hidden = images.length < 2;
  if (next) next.hidden = images.length < 2;
  const thumbs = $("#pm-thumbs");
  if (thumbs) {
    thumbs.innerHTML = images.map((img, i) => '<button type="button" class="' + (i === state.galleryIndex ? "is-active" : "") + '" data-thumb="' + i + '" aria-label="Product image ' + (i + 1) + '"><img src="' + esc(safeImage(img)) + '" alt="" loading="lazy"></button>').join("");
    thumbs.hidden = images.length < 2;
  }
}
function changeGallery(step) {
  const p = state.activeProduct;
  if (!p || p.images.length < 2) return;
  const len = p.images.length;
  state.galleryIndex = (state.galleryIndex + step + len) % len;
  renderGallery();
}

/* ————— order ————— */
function populateDistricts() {
  const select = $('#order-form select[name="district"]');
  if (!select || select.options.length) return;
  select.innerHTML = '<option value="" disabled selected>Select district</option>' + DISTRICTS.map(([en, si]) => '<option value="' + esc(en) + '">' + esc(si) + " / " + esc(en) + '</option>').join("");
}
function openOrder(product) {
  if (!product) return;
  if (!product.stock) { toast("මෙම භාණ්ඩය දැනට අවසන්."); return; }
  state.orderProduct = product;
  state.orderQty = 1;
  state.syncError = false;
  const modal = $("#order-modal");
  const formWrap = $("#order-form-wrap"), success = $("#order-success");
  if (formWrap) formWrap.hidden = false;
  if (success) success.hidden = true;
  const thumb = $("#om-thumb");
  if (thumb) { thumb.src = safeImage(product.images[0]); thumb.alt = product.name; }
  const omTitle = $("#om-product"); if (omTitle) omTitle.textContent = product.name;
  const omCode = $("#om-code"); if (omCode) omCode.textContent = product.code || "";
  const mThumb = $("#om-mobile-thumb"); if (mThumb) { mThumb.src = safeImage(product.images[0]); mThumb.alt = product.name; }
  const mName = $("#om-mobile-name"); if (mName) mName.textContent = product.name;
  const mMeta = $("#om-mobile-meta"); if (mMeta) mMeta.textContent = money(product.price) + " · Delivery " + (product.delivery > 0 ? money(product.delivery) : "free");
  const mTotal = $("#om-mobile-total"); if (mTotal) mTotal.textContent = money(product.price + product.delivery);
  const qty = $("#order-qty"); if (qty) qty.value = "1";
  const form = $("#order-form");
  if (form) {
    const saved = loadCustomer();
    form.elements.name.value = saved.name || "";
    form.elements.phone.value = saved.phone || "";
    form.elements.phone2.value = saved.phone2 || "";
    form.elements.address.value = saved.address || "";
    form.elements.note.value = saved.note || "";
    if (saved.district) form.elements.district.value = saved.district;
    const err = $("#order-error"); if (err) err.hidden = true;
    const submit = $("#order-submit"); if (submit) submit.disabled = false;
    const label = $("#order-submit-label"); if (label) label.textContent = "Order Now · WhatsApp";
    updateOrderTotals();
  }
  openModal("order-modal", document.activeElement);
}
function updateOrderTotals() {
  if (!state.orderProduct) return;
  const p = state.orderProduct;
  const qty = Math.max(1, Math.min(10, number(state.orderQty, 1)));
  const subtotal = p.price * qty;
  const total = subtotal + p.delivery;
  const subEl = $("#om-subtotal"), delEl = $("#om-delivery"), totEl = $("#om-total");
  if (subEl) subEl.textContent = money(subtotal);
  if (delEl) delEl.textContent = p.delivery > 0 ? money(p.delivery) : "Free";
  if (totEl) totEl.textContent = money(total);
  const mTotal = $("#om-mobile-total"); if (mTotal) mTotal.textContent = money(total);
}
function isValidPhone(value) {
  const d = digits(value);
  return (d.length === 10 && d.startsWith("0")) || (d.length === 11 && d.startsWith("94"));
}
function validateOrder(values) {
  if (!values.name || values.name.trim().length < 2) return "ඔබේ නම ඇතුළත් කරන්න.";
  if (!isValidPhone(values.phone)) return "වලංගු WhatsApp අංකයක් ඇතුළත් කරන්න (උදා: 07XXXXXXXX).";
  if (values.phone2 && !isValidPhone(values.phone2)) return "දෙවන අංකය වලංගු නොවේ (උදා: 07XXXXXXXX).";
  if (!values.address || values.address.trim().length < 8) return "බෙදාහැරීම සඳහා සම්පූර්ණ ලිපිනය ඇතුළත් කරන්න.";
  if (!values.district) return "දිස්ත්‍රික්කය තෝරන්න.";
  return "";
}
function makeOrderNo() {
  const d = new Date();
  const ymd = String(d.getFullYear()).slice(-2) + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return "NXC-" + ymd + "-" + rand;
}
function fillTemplate(order) {
  const template = state.settings.orderTemplate || DEFAULT_SETTINGS.orderTemplate;
  const item = order.items[0];
  const values = {
    shop: state.settings.shopName || "SL NexCart",
    orderNo: order.orderNo,
    name: order.customerName,
    phone: order.customerPhone,
    phone2: order.customerPhone2 || "",
    address: order.address,
    district: order.district,
    note: order.customerNote || "—",
    product: item.name,
    code: item.code || "—",
    qty: String(item.quantity),
    price: priceNumber(order.subtotal / item.quantity),
    delivery: priceNumber(order.delivery),
    total: priceNumber(order.total)
  };
  let text = String(template);
  // If the customer gave no second number, drop any line that only references it
  // (only safe for multi-line templates — a one-line template would be wiped).
  if (!values.phone2 && text.includes("\n")) text = text.replace(/^.*\{phone2\}.*(\r?\n|$)/gm, "");
  return text.replace(/\{(\w+)\}/g, (match, key) => values[key] !== undefined ? values[key] : match);
}
function saveDemoOrder(order) {
  try {
    const rows = JSON.parse(localStorage.getItem(DEMO_ORDERS_KEY) || "[]");
    rows.push(order);
    localStorage.setItem(DEMO_ORDERS_KEY, JSON.stringify(rows.slice(-50)));
  } catch (e) { /* ignore */ }
}

async function submitOrder(event) {
  event.preventDefault();
  if (!state.orderProduct) return;
  const form = $("#order-form");
  const errorEl = $("#order-error");
  const submit = $("#order-submit");
  const label = $("#order-submit-label");
  const values = {
    name: form.elements.name.value.trim(),
    phone: form.elements.phone.value.trim(),
    phone2: form.elements.phone2.value.trim(),
    address: form.elements.address.value.trim(),
    district: form.elements.district.value,
    note: form.elements.note.value.trim(),
    qty: Math.max(1, Math.min(10, number(form.elements.qty.value, 1)))
  };
  const error = validateOrder(values);
  if (error) {
    if (errorEl) { errorEl.textContent = error; errorEl.hidden = false; }
    const firstBad = !values.name ? "name" : !values.phone ? "phone" : (values.phone2 && !isValidPhone(values.phone2)) ? "phone2" : !values.address ? "address" : "district";
    form.elements[firstBad]?.focus();
    return;
  }
  if (errorEl) errorEl.hidden = true;
  saveCustomer({ name: values.name, phone: values.phone, phone2: values.phone2, address: values.address, district: values.district, note: values.note });
  const p = state.orderProduct;
  const qty = values.qty;
  const orderNo = makeOrderNo();
  const order = {
    orderNo,
    status: "new",
    customerName: values.name,
    customerPhone: values.phone,
    customerPhone2: values.phone2,
    address: values.address,
    district: values.district,
    customerNote: values.note,
    subtotal: p.price * qty,
    delivery: p.delivery,
    total: p.price * qty + p.delivery,
    items: [{
      productId: p.id,
      name: p.name,
      code: p.code || "",
      image: p.images[0] || "",
      quantity: qty,
      price: p.price,
      delivery: p.delivery
    }],
    createdAt: Date.now(),
    source: "website",
    pageUrl: location.href
  };
  const waText = fillTemplate(order);
  const waHref = waUrl(waText);
  const waWindow = waHref ? window.open("", "_blank") : null;
  if (submit) submit.disabled = true;
  if (label) label.textContent = "Saving order…";

  let syncNote = "";
  try {
    if (state.mode === "live") {
      await fsCreateOrder(order);
    } else {
      saveDemoOrder(order);
    }
  } catch (err) {
    console.warn("Order sync failed:", err);
    state.syncError = true;
    saveDemoOrder({ ...order, sync: "failed" });
    syncNote = "ඇණවුම WhatsApp හරහා යවන්න. Live sync තාවකාලිකව නොහැකි විය.";
  }

  if (waWindow && waHref) {
    try { waWindow.location.href = waHref; } catch (e) { /* ignore */ }
  } else if (waHref) {
    window.open(waHref, "_blank", "noopener");
  }

  const formWrap = $("#order-form-wrap"), success = $("#order-success");
  if (formWrap) formWrap.hidden = true;
  if (success) success.hidden = false;
  const no = $("#success-order-no"); if (no) no.textContent = orderNo;
  const successText = success ? success.querySelector("p:not(.eyebrow)") : null;
  if (successText) {
    successText.innerHTML = waHref
      ? "ඔබේ ඇණවුම් අංකය <b id=\"success-order-no\">" + esc(orderNo) + "</b>. දැන් WhatsApp හි ඇණවුම යවන්න — අපි තහවුරු කිරීමට පිළිතුරු දෙන්නෙමු."
      : "ඔබේ ඇණවුම් අංකය <b id=\"success-order-no\">" + esc(orderNo) + "</b>. ඇණවුම සුරැකිණි. WhatsApp අංකය තවම සකසා නැති නිසා අපට message එකක් යැවිය නොහැක. කරුණාකර පසුව නැවත උත්සාහ කරන්න.";
    if (waHref && syncNote) successText.textContent = "ඔබේ ඇණවුම් අංකය " + orderNo + ". " + syncNote;
  }
  const successWa = $("#success-wa");
  if (successWa) {
    if (waHref) {
      successWa.hidden = false;
      successWa.href = waHref;
    } else {
      successWa.hidden = true;
    }
  }
  if (syncNote) toast(syncNote);
  if (label) label.textContent = "Order Now · WhatsApp";
  if (submit) submit.disabled = false;
}

/* ————— live data ————— */
async function refreshLive(initial = false) {
  if (!isFirebaseConfigured || state.mode === "demo") return;
  try {
    const data = await loadLiveCatalog();
    state.products = data.products;
    state.categories = data.categories;
    state.settings = data.settings;
    state.live = true;
    state.hasLoadedLive = true;
    state.syncError = false;
    lastLiveAt = Date.now();
    writeCache(data);
    showDemoChip(false);
    renderAll();
    if (initial && !data.products.length) {
      const empty = $("#empty-state");
      if (empty) {
        empty.hidden = false;
        empty.innerHTML = '<span class="empty__mark">✦</span><h3>එකතුව ඉක්මනින්ම.</h3><p>නව භාණ්ඩ එකතු වෙමින් පවතී. ටික වේලාවකින් නැවත බලන්න.</p>';
      }
    }
  } catch (err) {
    console.warn("Live catalogue unavailable:", err);
    state.syncError = true;
    if (initial && !state.products.length) {
      renderLoadError("Firebase connection එක පරීක්ෂා කරන්න. Network හෝ Firestore rules විස්තර බලන්න.");
    } else if (!initial && state.products.length) {
      toast("Live sync නැවත උත්සාහ කරමින්… cached දත්ත පෙන්වයි.");
    }
  } finally {
    if (!state.products.length) {
      const count = $("#product-count"); if (count) count.textContent = "";
    }
  }
}

function scheduleRefresh() {
  if (!isFirebaseConfigured) return;
  window.clearInterval(refreshTimer);
  refreshTimer = window.setInterval(() => {
    if (document.visibilityState === "visible") refreshLive(false);
  }, 120000);
}

/* ————— event wiring ————— */
function bindUI() {
  $("#year") && ($("#year").textContent = new Date().getFullYear());
  populateDistricts();

  $("#search-jump")?.addEventListener("click", () => {
    const search = $("#search");
    document.getElementById("shop")?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (search) window.setTimeout(() => search.focus({ preventScroll: true }), 500);
  });

  $("#category-grid")?.addEventListener("click", (e) => {
    const card = e.target.closest("[data-cat]");
    if (!card) return;
    state.filter = card.dataset.cat;
    state.visible = PAGE_SIZE;
    renderChips();
    renderProducts();
    document.getElementById("shop")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("#filter-chips")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-filter]");
    if (!chip) return;
    state.filter = chip.dataset.filter;
    state.visible = PAGE_SIZE;
    renderChips();
    renderProducts();
  });

  $("#search")?.addEventListener("input", debounce((e) => {
    state.search = e.target.value;
    state.visible = PAGE_SIZE;
    renderProducts();
  }, 130));

  $("#sort")?.addEventListener("change", (e) => {
    state.sort = e.target.value;
    state.visible = PAGE_SIZE;
    renderProducts();
  });

  // The empty state is re-rendered with new buttons, so delegate the reset click.
  $("#empty-state")?.addEventListener("click", (e) => {
    if (!e.target.closest("#reset-filters")) return;
    state.filter = "all"; state.search = ""; state.sort = "featured"; state.visible = PAGE_SIZE;
    const search = $("#search"); if (search) search.value = "";
    const sort = $("#sort"); if (sort) sort.value = "featured";
    renderChips(); renderProducts();
  });

  $("#load-more")?.addEventListener("click", () => {
    state.visible += PAGE_SIZE;
    renderProducts();
  });

  $("#product-grid")?.addEventListener("click", (e) => {
    const card = e.target.closest("[data-product]");
    if (card) openProduct(card.dataset.product, card);
  });

  // Mobile glass bar & swipe gestures
  $("#mobile-glass-bar")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    const cat = btn.dataset.cat;
    state.filter = cat;
    state.visible = PAGE_SIZE;
    renderChips();
    renderProducts();
    renderMobileGlassBar();
    document.getElementById("shop")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  let touchStartX = 0;
  let touchStartY = 0;
  const grid = $("#product-grid");
  if (grid) {
    grid.addEventListener("touchstart", (e) => {
      touchStartX = e.changedTouches[0].screenX;
      touchStartY = e.changedTouches[0].screenY;
    }, { passive: true });
    grid.addEventListener("touchend", (e) => {
      const diffX = e.changedTouches[0].screenX - touchStartX;
      const diffY = e.changedTouches[0].screenY - touchStartY;
      if (Math.abs(diffX) > 80 && Math.abs(diffY) < 50) {
        const cats = ["all", ...barCategories().map((c) => c.id)];
        const currentIdx = cats.indexOf(state.filter);
        if (diffX < 0 && currentIdx < cats.length - 1) {
          state.filter = cats[currentIdx + 1];
          state.visible = PAGE_SIZE;
          renderChips(); renderProducts(); renderMobileGlassBar();
        } else if (diffX > 0 && currentIdx > 0) {
          state.filter = cats[currentIdx - 1];
          state.visible = PAGE_SIZE;
          renderChips(); renderProducts(); renderMobileGlassBar();
        }
      }
    }, { passive: true });
  }

  $("#product-grid")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const card = e.target.closest("[data-product]");
    if (card) { e.preventDefault(); openProduct(card.dataset.product, card); }
  });

  $$("[data-close]").forEach((btn) => btn.addEventListener("click", () => {
    const id = btn.dataset.close === "product" ? "product-modal" : "order-modal";
    closeModal(id);
    if (id === "product-modal") {
      state.activeProduct = null;
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* ignore */ }
    }
  }));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.openStack.length) {
      const id = state.openStack[state.openStack.length - 1];
      closeModal(id);
      if (id === "product-modal") {
        state.activeProduct = null;
        try { history.replaceState(null, "", location.pathname + location.search); } catch (err) { /* ignore */ }
      }
    }
    if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !$("#product-modal")?.hidden) {
      changeGallery(e.key === "ArrowLeft" ? -1 : 1);
    }
  });

  $("#pm-prev")?.addEventListener("click", () => changeGallery(-1));
  $("#pm-next")?.addEventListener("click", () => changeGallery(1));
  $("#pm-thumbs")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-thumb]");
    if (!btn) return;
    state.galleryIndex = number(btn.dataset.thumb);
    renderGallery();
  });
  $("#pm-share")?.addEventListener("click", shareProduct);
  $("#pm-order")?.addEventListener("click", () => {
    if (!state.activeProduct) return;
    const p = state.activeProduct;
    closeModal("product-modal");
    state.activeProduct = null;
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* ignore */ }
    openOrder(p);
  });

  $("#order-qty")?.addEventListener("input", (e) => {
    state.orderQty = Math.max(1, Math.min(10, number(e.target.value, 1)));
    e.target.value = state.orderQty;
    updateOrderTotals();
  });
  $$("[data-qty]").forEach((btn) => btn.addEventListener("click", () => {
    state.orderQty = Math.max(1, Math.min(10, state.orderQty + number(btn.dataset.qty)));
    const qty = $("#order-qty"); if (qty) qty.value = state.orderQty;
    updateOrderTotals();
  }));
  $("#order-form")?.addEventListener("submit", submitOrder);
  $("#success-close")?.addEventListener("click", () => closeModal("order-modal"));
  $("#success-wa")?.addEventListener("click", () => {
    window.setTimeout(() => closeModal("order-modal"), 400);
  });

  document.addEventListener("error", (e) => {
    const img = e.target;
    if (img && img.tagName === "IMG" && !img.dataset.fallback) {
      img.dataset.fallback = "1";
      img.src = PLACEHOLDER;
    }
  }, true);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && isFirebaseConfigured && state.mode === "live" && Date.now() - lastLiveAt > 120000) {
      refreshLive(false);
    }
  });
  window.addEventListener("online", () => { if (isFirebaseConfigured) refreshLive(false); });
  window.addEventListener("resize", debounce(() => {
    if (!festivalFx.config) return;
    festivalSetSize();
    if (festivalFx.reduced) { drawFestival(performance.now()); return; }
    seedFestivalParticles();
  }, 200));
  window.addEventListener("hashchange", openFromHash);
}

/* A shared product link: show the product in the grid, scroll to it, then rise the card. */
let deepLinkTimer = 0;
function openFromHash() {
  const match = String(location.hash || "").match(/^#product=(.+)$/);
  if (!match) return;
  const key = decodeURIComponent(match[1]);
  const p = state.products.find((x) => String(x.id) === key || String(x.code) === key);
  if (!p || state.openStack.includes("product-modal")) return;

  state.filter = "all";
  state.search = "";
  const search = $("#search"); if (search) search.value = "";
  renderChips();

  const rows = sortedProducts(state.products);
  const idx = rows.findIndex((x) => x.id === p.id);
  if (idx >= 0 && idx >= state.visible) state.visible = idx + 1;
  renderProducts();

  const card = $$("#product-grid [data-product]").find((el) => el.dataset.product === p.id) || null;
  window.clearTimeout(deepLinkTimer);
  if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
  deepLinkTimer = window.setTimeout(() => openProduct(p.id, card), card ? 620 : 140);
}

/* ————— festival themes (seasonal storefront animations) ————— */
const FESTIVAL_CONFIG = {
  avurudu: { greeting: "සුබ අලුත් අවුරුද්දක් වේවා!", a: "#ffb347", b: "#ff6f91", particle: "petals", decor: "sun", colors: ["#ffd166", "#ffb347", "#ff8fa3", "#ffe8a3", "#f7a072"], count: 42 },
  newyear: { greeting: "Happy New Year!", a: "#ffd166", b: "#e8b4b8", particle: "fireworks", decor: "ribbon-gold", colors: ["#ffd166", "#e8b4b8", "#ffe8a3", "#ff9fb8", "#9fd8ff"], count: 0 },
  vesak: { greeting: "සුබ වෙසක්!", a: "#8ec5ff", b: "#ff9fb8", particle: "petals", decor: "lanterns-vesak", colors: ["#ffd6e7", "#cfe6ff", "#fff3c4", "#ffc3a0", "#d8c4ff"], count: 36 },
  poson: { greeting: "සුබ පොසොන්!", a: "#b9d7ff", b: "#ffe6a8", particle: "petals", decor: "lanterns-poson", colors: ["#ffffff", "#cfe6ff", "#fff3c4", "#bcd9ff"], count: 32 },
  pongal: { greeting: "සුබ තෛපොංගල්!", a: "#ffd166", b: "#9bd67a", particle: "grains", decor: "sun-green", colors: ["#ffe08a", "#ffd166", "#c7ef9a", "#ffb347"], count: 40 },
  shivaratri: { greeting: "සුබ මහා ශිවරාත්‍රී!", a: "#9fc7ff", b: "#c9b8ff", particle: "stars", decor: "moon-blue", colors: ["#dbe9ff", "#b7d3ff", "#e6ddff", "#ffffff"], count: 34 },
  eid: { greeting: "Eid Mubarak!", a: "#ffe0a3", b: "#8fd6b8", particle: "stars", decor: "moon-gold", colors: ["#fff0c2", "#ffe0a3", "#c9f2dc", "#ffffff"], count: 34 },
  deepavali: { greeting: "සුබ දීපාවලි!", a: "#ffb347", b: "#ff7a59", particle: "embers", decor: "diyas", colors: ["#ffd166", "#ffb347", "#ff8a4c", "#ffe8a3"], count: 34 },
  perahera: { greeting: "සුබ ඇසළ පෙරහැර!", a: "#ffca6b", b: "#e8b4b8", particle: "petals", decor: "rays", colors: ["#ffd98a", "#ffca6b", "#f4c2c2", "#ffe8b0"], count: 36 },
  christmas: { greeting: "Merry Christmas!", a: "#ff7a7a", b: "#8fd6a5", particle: "snow", decor: "lights", colors: ["#ffffff", "#dff1ff", "#ffe9ea", "#eafff2"], count: 60 },
  independence: { greeting: "සුබ නිදහස් දිනය!", a: "#ffb700", b: "#8d153a", particle: "confetti", decor: "ribbon-flag", colors: ["#ffb700", "#8d153a", "#ff7a00", "#00a383", "#ffe2a8"], count: 40 },
  childrens: { greeting: "සුබ ළමා දිනය!", a: "#ff8fb8", b: "#7ad1ff", particle: "balloons", decor: "bubbles", colors: ["#ff8fb8", "#7ad1ff", "#ffd166", "#9be3a8", "#c7a9ff"], count: 14 }
};
const festivalFx = { theme: null, config: null, raf: 0, running: false, last: 0, w: 0, h: 0, dpr: 1, parts: [], sparks: [], nextBurst: 0, reduced: false };

function hexToRgba(hex, alpha) {
  const h = String(hex || "#ffffff").replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return "rgba(255,255,255," + alpha + ")";
  return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + alpha + ")";
}
function festRandom(a, b) { return a + Math.random() * (b - a); }

function festivalDecorMarkup(decor) {
  if (decor === "sun" || decor === "sun-green") {
    return '<div class="fest-sun"></div>' + (decor === "sun-green" ? '<div class="fest-rays fest-rays--green"></div>' : "");
  }
  if (decor === "lanterns-vesak" || decor === "lanterns-poson") {
    const pal = decor === "lanterns-vesak"
      ? [["#8ec5ff", "#fff6ec", "rgba(142,197,255,.55)"], ["#ff9fb8", "#fff0f5", "rgba(255,159,184,.55)"], ["#ffd166", "#fff8e1", "rgba(255,209,102,.55)"], ["#a8e6a1", "#f3fff1", "rgba(168,230,161,.5)"], ["#c7a9ff", "#f8f2ff", "rgba(199,169,255,.55)"], ["#ffb37a", "#fff2e6", "rgba(255,179,122,.55)"]]
      : [["#ffffff", "#e8f2ff", "rgba(255,255,255,.55)"], ["#b9d7ff", "#ffffff", "rgba(185,215,255,.55)"], ["#ffe6a8", "#fffaf0", "rgba(255,230,168,.5)"], ["#9fc0ff", "#f2f7ff", "rgba(159,192,255,.55)"], ["#ffffff", "#d9ecff", "rgba(255,255,255,.5)"], ["#cfe3ff", "#ffffff", "rgba(207,227,255,.5)"]];
    const pos = [["3%", "48px"], ["7%", "24px"], ["70%", "30px"], ["77%", "68px"], ["88%", "94px"], ["95%", "74px"]];
    return '<div class="fest-lanterns">' + pos.map((p, i) => {
      const c = pal[i % pal.length];
      return '<span class="fest-lantern" style="--x:' + p[0] + ';--t:' + p[1] + ';--c1:' + c[0] + ';--c2:' + c[1] + ';--glow:' + c[2] + ';--d:-' + (i * 0.7).toFixed(1) + 's"><i></i></span>';
    }).join("") + '</div>';
  }
  if (decor === "lights") {
    const colors = ["#ff6b6b", "#ffd166", "#7ae582", "#6bcbff", "#ff9ff3", "#ffa94d"];
    const ys = [18, 28, 36, 41, 36, 28, 18, 16, 18, 28, 36, 41, 36, 28, 18, 16];
    return '<div class="fest-lights">' + ys.map((y, i) => '<i style="--x:' + (3 + i * 6.25).toFixed(2) + '%;--y:' + y + 'px;--c:' + colors[i % colors.length] + ';--d:-' + (i * 0.17).toFixed(2) + 's"></i>').join("") + '</div>';
  }
  if (decor === "moon-gold" || decor === "moon-blue") {
    const moon = decor === "moon-blue" ? "#c4dcff" : "#ffe0a3";
    const glow = decor === "moon-blue" ? "rgba(160,200,255,.55)" : "rgba(255,222,150,.55)";
    let stars = "";
    for (let i = 0; i < 16; i += 1) {
      const x = ((i * 37 + 11) % 92) + 4;
      const y = ((i * 23 + 9) % 52) + 6;
      stars += '<i style="left:' + x + '%;top:' + y + '%;animation-delay:-' + (i * 0.31).toFixed(2) + 's"></i>';
    }
    return '<div class="fest-moon" style="--moon:' + moon + ';--moon-glow:' + glow + '"></div><div class="fest-stars">' + stars + '</div>';
  }
  if (decor === "diyas") {
    return '<div class="fest-diyas"><span></span><span style="--d:-.4s"></span><span></span><span style="--d:-.9s"></span><span></span></div>';
  }
  if (decor === "rays") return '<div class="fest-rays"></div>';
  if (decor === "ribbon-gold") return '<div class="fest-ribbon" style="background:linear-gradient(90deg,#ffd166,#e8b4b8,#ffd166);box-shadow:0 0 22px rgba(255,209,102,.5)"></div>';
  if (decor === "ribbon-flag") return '<div class="fest-ribbon"></div>';
  if (decor === "bubbles") return '<div class="fest-bubbles"><i></i><i></i><i></i><i></i><i></i></div>';
  return "";
}

function festivalSetSize() {
  const canvas = $("#festival-canvas");
  if (!canvas) return;
  const w = window.innerWidth, h = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  festivalFx.w = w; festivalFx.h = h; festivalFx.dpr = dpr;
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
}
function makeFestivalParticle(type, colors, w, h) {
  const color = colors[Math.floor(Math.random() * colors.length)];
  const base = { color, phase: Math.random() * Math.PI * 2, rot: Math.random() * Math.PI * 2, vr: festRandom(-1.4, 1.4), sway: festRandom(8, 26), size: festRandom(4, 9), x: Math.random() * w, y: Math.random() * h, vx: 0, vy: 0, shape: "petal", twinkle: false, wrap: "down" };
  if (type === "petals") return { ...base, shape: "petal", size: festRandom(4.5, 9), vx: festRandom(-14, 14), vy: festRandom(24, 52) };
  if (type === "snow") return { ...base, shape: "snow", size: festRandom(1.4, 3.6), vx: festRandom(-8, 8), vy: festRandom(18, 42), vr: 0 };
  if (type === "stars") return { ...base, shape: "star", size: festRandom(1.2, 2.6), vx: festRandom(-4, 4), vy: festRandom(4, 12), twinkle: true, vr: 0 };
  if (type === "confetti") return { ...base, shape: "confetti", size: festRandom(3.5, 6.5), vx: festRandom(-22, 22), vy: festRandom(36, 74), vr: festRandom(-6, 6) };
  if (type === "embers") return { ...base, shape: "ember", size: festRandom(1.8, 3.6), x: Math.random() * w, y: h * (0.35 + Math.random() * 0.7), vx: festRandom(-10, 10), vy: -festRandom(14, 36), wrap: "up", twinkle: true };
  if (type === "grains") return { ...base, shape: "grain", size: festRandom(2, 3.6), vx: festRandom(-10, 10), vy: festRandom(20, 42), twinkle: Math.random() > 0.45, vr: festRandom(-3, 3) };
  if (type === "balloons") return { ...base, shape: "balloon", size: festRandom(11, 19), x: Math.random() * w, y: h + festRandom(20, h * 0.8), vx: festRandom(-8, 8), vy: -festRandom(22, 46), wrap: "up", vr: 0, sway: festRandom(8, 18) };
  return base;
}
function resetFestivalParticle(p, w, h, initial) {
  if (p.shape === "ember") {
    p.x = Math.random() * w;
    p.y = initial ? h * (0.35 + Math.random() * 0.65) : h + 16;
    return;
  }
  p.x = Math.random() * w;
  if (p.wrap === "up") p.y = initial ? h + festRandom(10, h * 0.7) : (p.shape === "balloon" ? h + 40 : h + 20);
  else p.y = initial ? Math.random() * h : -20;
}
function seedFestivalParticles() {
  const cfg = festivalFx.config;
  if (!cfg || !cfg.count) { festivalFx.parts = []; return; }
  festivalFx.parts = [];
  for (let i = 0; i < cfg.count; i += 1) {
    const p = makeFestivalParticle(cfg.particle, cfg.colors, festivalFx.w, festivalFx.h);
    resetFestivalParticle(p, festivalFx.w, festivalFx.h, true);
    festivalFx.parts.push(p);
  }
}
function spawnFestivalBurst() {
  const cfg = festivalFx.config;
  const cx = festivalFx.w * festRandom(0.14, 0.86);
  const cy = festivalFx.h * festRandom(0.12, 0.42);
  const color = cfg.colors[Math.floor(Math.random() * cfg.colors.length)];
  const color2 = cfg.colors[Math.floor(Math.random() * cfg.colors.length)];
  const n = 26 + Math.floor(Math.random() * 12);
  for (let i = 0; i < n; i += 1) {
    const ang = (Math.PI * 2 * i) / n + festRandom(-0.12, 0.12);
    const spd = festRandom(55, 160);
    const life = festRandom(0.8, 1.5);
    festivalFx.sparks.push({ x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life, max: life, color: Math.random() > 0.5 ? color : color2, size: festRandom(1.4, 2.6) });
  }
}
function stepFestival(dt, now) {
  const f = festivalFx, cfg = f.config;
  if (!cfg) return;
  const w = f.w, h = f.h;
  for (let i = 0; i < f.parts.length; i += 1) {
    const p = f.parts[i];
    p.x += (p.vx + Math.sin(now * 0.001 + p.phase) * p.sway) * dt;
    p.y += p.vy * dt;
    p.rot += (p.vr || 0) * dt;
    if (p.wrap === "up") { if (p.y < -55) resetFestivalParticle(p, w, h, false); }
    else if (p.y > h + 30) resetFestivalParticle(p, w, h, false);
    if (p.x < -45) p.x = w + 35; else if (p.x > w + 45) p.x = -35;
  }
  if (cfg.particle === "fireworks" && now >= f.nextBurst) {
    spawnFestivalBurst();
    f.nextBurst = now + festRandom(650, 1250);
  }
  for (let i = f.sparks.length - 1; i >= 0; i -= 1) {
    const sp = f.sparks[i];
    sp.vy += 70 * dt;
    sp.vx *= 0.992;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.life -= dt;
    if (sp.life <= 0) f.sparks.splice(i, 1);
  }
}
function drawFestival(now) {
  const f = festivalFx, canvas = $("#festival-canvas"), cfg = f.config;
  if (!canvas || !cfg) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
  ctx.clearRect(0, 0, f.w, f.h);
  for (let i = 0; i < f.parts.length; i += 1) {
    const p = f.parts[i];
    let alpha = 0.9;
    if (p.twinkle) alpha = 0.35 + 0.6 * (0.5 + 0.5 * Math.sin(now * 0.0026 + p.phase));
    ctx.save();
    ctx.globalAlpha = Math.max(0.05, Math.min(1, alpha));
    ctx.fillStyle = p.color;
    if (p.shape === "petal") {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot + Math.sin(now * 0.001 + p.phase) * 0.6);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === "snow") {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === "star") {
      ctx.translate(p.x, p.y);
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-p.size * 2, 0); ctx.lineTo(p.size * 2, 0);
      ctx.moveTo(0, -p.size * 2); ctx.lineTo(0, p.size * 2);
      ctx.stroke();
    } else if (p.shape === "confetti") {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillRect(-p.size, -p.size * 0.42, p.size * 2, p.size * 0.84);
    } else if (p.shape === "ember") {
      ctx.translate(p.x, p.y);
      ctx.globalAlpha = Math.max(0.05, alpha * 0.28);
      ctx.beginPath(); ctx.arc(0, 0, p.size * 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = Math.max(0.05, alpha);
      ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill();
    } else if (p.shape === "grain") {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    } else if (p.shape === "balloon") {
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.sin(now * 0.001 + p.phase) * 0.12);
      ctx.beginPath(); ctx.ellipse(0, 0, p.size * 0.82, p.size, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = Math.max(0.05, alpha * 0.35);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.ellipse(-p.size * 0.24, -p.size * 0.3, p.size * 0.2, p.size * 0.3, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(0, p.size); ctx.quadraticCurveTo(p.size * 0.5, p.size * 1.8, 0, p.size * 2.6); ctx.stroke();
    }
    ctx.restore();
  }
  for (let i = 0; i < f.sparks.length; i += 1) {
    const sp = f.sparks[i];
    ctx.globalAlpha = Math.max(0, sp.life / sp.max);
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function festivalTick(now) {
  const f = festivalFx;
  if (!f.running) return;
  const dt = Math.min(0.05, Math.max(0, (now - (f.last || now)) / 1000));
  f.last = now;
  stepFestival(dt, now);
  drawFestival(now);
  f.raf = window.requestAnimationFrame(festivalTick);
}
function startFestivalCanvas() {
  const f = festivalFx;
  const canvas = $("#festival-canvas");
  if (!canvas || !f.config) return;
  canvas.hidden = false;
  festivalSetSize();
  f.sparks = [];
  seedFestivalParticles();
  f.nextBurst = performance.now() + 350;
  f.last = 0;
  if (f.reduced) { drawFestival(performance.now()); return; }
  if (!f.running) { f.running = true; f.raf = window.requestAnimationFrame(festivalTick); }
}
function stopFestivalCanvas() {
  const f = festivalFx;
  f.running = false;
  if (f.raf) window.cancelAnimationFrame(f.raf);
  f.raf = 0;
  f.parts = []; f.sparks = []; f.config = null; f.theme = null;
  const canvas = $("#festival-canvas");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.hidden = true;
  }
}
function applyFestival(themeId) {
  const id = FESTIVAL_CONFIG[themeId] ? themeId : "none";
  if (state._festApplied === id) return;
  state._festApplied = id;
  const root = document.documentElement;
  const hero = $(".hero");
  let decor = $(".festival-decor");
  let greet = $(".festival-greeting");
  if (id === "none") {
    root.removeAttribute("data-festival");
    ["--fest-a", "--fest-b"].concat(["18", "22", "28", "30", "35", "45", "55", "65"].map((k) => "--fest-a-" + k), ["20", "30", "45"].map((k) => "--fest-b-" + k)).forEach((v) => root.style.removeProperty(v));
    if (decor) decor.remove();
    if (greet) greet.remove();
    stopFestivalCanvas();
    return;
  }
  const cfg = FESTIVAL_CONFIG[id];
  root.setAttribute("data-festival", id);
  root.style.setProperty("--fest-a", cfg.a);
  root.style.setProperty("--fest-b", cfg.b);
  [["18", 0.18], ["22", 0.22], ["28", 0.28], ["30", 0.3], ["35", 0.35], ["45", 0.45], ["55", 0.55], ["65", 0.65]].forEach(([k, a]) => root.style.setProperty("--fest-a-" + k, hexToRgba(cfg.a, a)));
  [["20", 0.2], ["30", 0.3], ["45", 0.45]].forEach(([k, a]) => root.style.setProperty("--fest-b-" + k, hexToRgba(cfg.b, a)));
  if (hero) {
    if (!decor) {
      decor = document.createElement("div");
      decor.className = "festival-decor";
      decor.setAttribute("aria-hidden", "true");
      const inner = hero.querySelector(".hero__inner");
      if (inner) hero.insertBefore(decor, inner); else hero.appendChild(decor);
    }
    decor.innerHTML = festivalDecorMarkup(cfg.decor);
    if (!greet) {
      greet = document.createElement("div");
      greet.className = "festival-greeting";
      greet.setAttribute("role", "status");
      greet.innerHTML = '<span class="festival-greeting__dot"></span><span></span>';
      hero.appendChild(greet);
    }
    greet.hidden = false;
    const label = greet.querySelector("span:last-child");
    if (label) label.textContent = cfg.greeting;
  }
  festivalFx.config = cfg;
  festivalFx.theme = id;
  festivalFx.reduced = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  startFestivalCanvas();
}

/* ————— boot ————— */
async function boot() {
  bindUI();
  const started = performance.now();
  const root = document.documentElement;

  /* The loading screen is a first-impression only: anyone who has loaded the site
     before goes straight in, with no flash and no wait. */
  let seenBefore = root.classList.contains("loader-off");
  if (!seenBefore) {
    try { seenBefore = localStorage.getItem(LOADER_KEY) === "1"; } catch (e) { /* storage disabled */ }
  }
  if (seenBefore) {
    hideLoader(true);
    root.classList.add("loader-off");
  }

  const hideWhenReady = () => {
    if (seenBefore) {
      hideLoader(true);
      return;
    }
    const elapsed = performance.now() - started;
    window.setTimeout(() => hideLoader(false), Math.max(0, 1100 - elapsed));
  };

  const forceDemo = new URLSearchParams(location.search).get("demo") === "1";
  const useLive = isFirebaseConfigured && !forceDemo;
  state.mode = useLive ? "live" : "demo";

  if (!useLive) {
    const demo = window.SLNEX_DEMO;
    if (demo) {
      const data = normaliseData(demo);
      state.products = data.products;
      state.categories = data.categories;
      state.settings = data.settings;
      showDemoChip(true);
      renderAll();
    } else {
      renderLoadError("Demo catalogue missing.");
    }
    hideWhenReady();
    openFromHash();
    return;
  }

  const cached = readCache();
  if (cached) {
    const data = normaliseData(cached);
    state.products = data.products;
    state.categories = data.categories;
    state.settings = data.settings;
    renderAll();
    hideWhenReady();
    openFromHash();
  } else {
    renderSkeletons();
    hideWhenReady();
  }
  await refreshLive(true);
  openFromHash();
  scheduleRefresh();
}

boot();
