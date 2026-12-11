import { initLayout } from "../layout.js";
import { getActiveCategories, getActiveProducts } from "../data.js";
import { productCard } from "../components.js";
import { matchesSearch } from "../pricing.js";
import { $, h, clear, params, debounce, errorBox, loading, dbError } from "../utils.js";

const app = $("#app");
let products = [], categories = [];
const state = { q: (params().get("q") || "").slice(0, 60), category: params().get("category") || "all" };

function syncUrl() {
  const p = new URLSearchParams();
  if (state.q) p.set("q", state.q);
  if (state.category !== "all") p.set("category", state.category);
  history.replaceState(null, "", "shop.html" + (p.toString() ? "?" + p : ""));
}

function renderResults() {
  const box = $("#results");
  const list = products.filter((p) => (state.category === "all" || p.categoryId === state.category) && matchesSearch(p, state.q));
  clear(box);
  if (!list.length) {
    box.append(h("div", { class: "empty" }, h("p", { text: products.length ? "No T-shirts match your search." : "No products are available yet." }),
      products.length ? h("button", { class: "btn secondary", type: "button", onclick: () => { state.q = ""; state.category = "all"; $("#q").value = ""; renderChips(); renderResults(); syncUrl(); } }, "Clear search and filters") : null));
    return;
  }
  box.append(h("p", { class: "muted small", text: list.length + (list.length === 1 ? " T-shirt" : " T-shirts") }), h("div", { class: "grid" }, list.map(productCard)));
}

function renderChips() {
  const chips = $("#chips");
  clear(chips);
  const make = (id, name) => h("button", { class: "chip", type: "button", "aria-pressed": state.category === id ? "true" : "false", onclick: () => { state.category = id; renderChips(); renderResults(); syncUrl(); } }, name);
  chips.append(make("all", "All"), ...categories.map((c) => make(c.id, c.name)));
}

async function load() {
  loading(app, "Loading T-shirts...");
  try {
    [categories, products] = await Promise.all([getActiveCategories(), getActiveProducts()]);
  } catch (e) { errorBox(app, dbError(e), load); return; }
  if (state.category !== "all" && !categories.some((c) => c.id === state.category)) state.category = "all";
  clear(app).append(
    h("h1", { text: "Shop" }),
    h("form", { class: "search", role: "search", onsubmit: (e) => e.preventDefault() },
      h("label", { class: "sr-only", for: "q" }, "Search by name"),
      h("input", { class: "input", id: "q", type: "search", placeholder: "Search by name", maxlength: "60", value: state.q })),
    h("div", { class: "chips", id: "chips", role: "group", "aria-label": "Categories" }),
    h("div", { id: "results", "aria-live": "polite" })
  );
  $("#q").addEventListener("input", debounce((e) => { state.q = e.target.value.slice(0, 60); renderResults(); syncUrl(); }, 200));
  renderChips();
  renderResults();
}

initLayout(state.category === "custom" ? "custom" : "shop");
load();
