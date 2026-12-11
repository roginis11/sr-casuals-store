/*
  SR CASUALS - small UI pieces used on several pages.
*/
import { h, formatPrice, safeImageSrc } from "./utils.js";
import { ikResize } from "./images.js";
import { stockLabel } from "./pricing.js";

export function imgEl(url, alt, width = 400) {
  const src = safeImageSrc(url);
  if (!src) return h("div", { class: "muted small", "aria-hidden": "true", text: "No image" });
  const img = h("img", { src: src.startsWith("data:") ? src : ikResize(src, width), alt, loading: "lazy" });
  // If ImageKit refuses the resized version, fall back to the original picture once.
  img.addEventListener("error", () => { if (img.getAttribute("src") !== src) img.setAttribute("src", src); }, { once: true });
  return img;
}

export function productCard(p) {
  const label = stockLabel(p);
  return h("a", { class: "card", href: "product.html?id=" + encodeURIComponent(p.id) },
    h("div", { class: "card-img" }, imgEl(p.images && p.images[0], p.name, 400)),
    h("div", { class: "card-body" },
      h("p", { class: "card-title", text: p.name }),
      h("p", { class: "price", text: formatPrice(p.basePrice) }),
      h("div", { class: "row" },
        p.isCustomizable ? h("span", { class: "tag", text: "Customizable" }) : null,
        label === "Out of stock" ? h("span", { class: "tag out", text: label }) : (label === "Low stock" ? h("span", { class: "tag", text: label }) : null)))
  );
}

export function statusTag(status) {
  return h("span", { class: "status " + status, text: status });
}

export function adminTabs(active) {
  const t = (href, text, key) => h("a", { href, "aria-current": active === key ? "page" : null }, text);
  return h("nav", { class: "tabs", "aria-label": "Admin sections" },
    t("admin.html", "Dashboard", "dash"), t("admin-products.html", "Products", "products"),
    t("admin-categories.html", "Categories", "categories"), t("admin-orders.html", "Orders", "orders"));
}

export function summaryBox(totals) {
  return h("div", { class: "summary" },
    h("div", { class: "r" }, h("span", { text: "Items" }), h("span", { text: formatPrice(totals.itemsSubtotal) })),
    h("div", { class: "r" }, h("span", { text: "Customization" }), h("span", { text: formatPrice(totals.customizationTotal) })),
    h("div", { class: "r" }, h("span", { text: "Delivery" }), h("span", { text: formatPrice(totals.deliveryCharge) })),
    h("div", { class: "r total" }, h("span", { text: "Total (Cash on Delivery)" }), h("span", { text: formatPrice(totals.total) })));
}
