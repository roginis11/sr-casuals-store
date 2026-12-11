import { initLayout } from "../layout.js";
import { getActiveCategories, getActiveProducts } from "../data.js";
import { productCard } from "../components.js";
import { $, h, clear, errorBox, dbError } from "../utils.js";

const app = $("#app");

async function render() {
  clear(app).append(
    h("section", { class: "hero" },
      h("img", { src: "assets/img/logo-full.png", alt: "SR CASUALS - STYLE THAT SPEAKS.", width: "300", height: "199" }),
      h("p", { class: "muted", text: "T-shirts for men, women and everyone. Ready-made, or designed by you." }),
      h("form", { class: "search", action: "shop.html", method: "get", role: "search" },
        h("label", { class: "sr-only", for: "q" }, "Search T-shirts"),
        h("input", { class: "input", id: "q", name: "q", type: "search", placeholder: "Search T-shirts", maxlength: "60" }),
        h("button", { class: "btn", type: "submit" }, "Search")),
      h("div", { class: "row", style: "justify-content:center" },
        h("a", { class: "btn", href: "shop.html" }, "Shop all T-shirts"),
        h("a", { class: "btn secondary", href: "shop.html?category=custom" }, "Design your own"))),
    h("section", { id: "cats", "aria-labelledby": "cat-h" }, h("h2", { id: "cat-h", text: "Categories" }), h("div", { class: "chips", id: "catChips" }, h("span", { class: "muted", text: "Loading..." }))),
    h("section", { "aria-labelledby": "new-h" }, h("h2", { id: "new-h", text: "Latest T-shirts" }), h("div", { id: "latest" }, h("div", { class: "loading", text: "Loading..." })))
  );

  const chips = $("#catChips"), latest = $("#latest");
  try {
    const cats = await getActiveCategories();
    clear(chips);
    if (!cats.length) chips.append(h("span", { class: "muted", text: "No categories yet." }));
    cats.forEach((c) => chips.append(h("a", { class: "chip", href: "shop.html?category=" + encodeURIComponent(c.id), text: c.name })));
  } catch (e) { clear(chips).append(h("span", { class: "muted", text: "Categories could not be loaded." })); }

  try {
    const products = (await getActiveProducts()).slice(0, 8);
    clear(latest);
    if (!products.length) latest.append(h("div", { class: "empty" }, h("p", { text: "No products are available yet. Please check back soon." })));
    else latest.append(h("div", { class: "grid" }, products.map(productCard)));
  } catch (e) { errorBox(latest, dbError(e), render); }
}

initLayout("home");
render();
