import { initLayout, refreshCartBadge } from "../layout.js";
import { requireLogin } from "../auth.js";
import { getCart, getActiveProducts, setCartQuantity, removeCartItem } from "../data.js";
import { imgEl, summaryBox } from "../components.js";
import { sizeStock, orderTotals, clampQty, lineTotal } from "../pricing.js";
import { LIMITS } from "../config.js";
import { $, h, clear, formatPrice, toast, errorBox, loading, dbError, safeImageSrc, withBusy } from "../utils.js";

const app = $("#app");
let user, busy = false;

async function load() {
  loading(app, "Loading your cart...");
  let items, products;
  try { [items, products] = await Promise.all([getCart(user.uid), getActiveProducts()]); }
  catch (e) { errorBox(app, dbError(e), load); return; }
  refreshCartBadge(items.length);
  render(items, Object.fromEntries(products.map((p) => [p.id, p])));
}

function render(items, pmap) {
  clear(app).append(h("h1", { text: "Your cart" }));
  if (!items.length) {
    app.append(h("div", { class: "empty" }, h("p", { text: "Your cart is empty." }), h("a", { class: "btn", href: "shop.html" }, "Browse T-shirts")));
    return;
  }
  let blocked = false;
  const lines = [];
  const list = h("div", {});
  const need = {};
  items.forEach((it) => { const k = it.productId + "|" + it.size; need[k] = (need[k] || 0) + it.quantity; });

  items.forEach((it) => {
    const p = pmap[it.productId];
    const problems = [];
    let unit = it.unitPrice, charge = it.isCustom ? (it.customizationCharge || 0) : 0;
    if (!p) problems.push("This T-shirt is no longer available. Please remove it.");
    else {
      if (!p.colours || !p.colours.some((c) => c.name === it.colour)) problems.push("This colour is no longer available. Please remove it.");
      if (p.basePrice !== it.unitPrice) problems.push("The price changed. The current price is shown.");
      unit = p.basePrice;
      charge = it.isCustom ? (p.customizationCharge || 0) : 0;
      if (it.isCustom && !p.isCustomizable) problems.push("This T-shirt can no longer be customized. Please remove it.");
      const st = sizeStock(p, it.size);
      if (st <= 0) problems.push("Size " + it.size + " is out of stock. Please remove it.");
      else if (need[it.productId + "|" + it.size] > st) problems.push("Only " + st + " in stock for size " + it.size + ". Reduce the quantity.");
    }
    const hard = problems.some((x) => !x.startsWith("The price changed"));
    if (hard) blocked = true;
    if (!hard) lines.push({ unitPrice: unit, customizationCharge: charge, quantity: it.quantity });

    const thumb = it.isCustom && it.design && safeImageSrc(it.design.previewUrl)
      ? h("img", { src: it.design.previewUrl, alt: "Your design preview" })
      : (it.imageUrl ? imgEl(it.imageUrl, it.productName, 200) : h("div", { class: "ph" }));
    const max = p ? Math.min(LIMITS.maxQty, Math.max(1, sizeStock(p, it.size))) : LIMITS.maxQty;
    const change = async (n) => {
      if (busy) return;
      const q = clampQty(Math.min(n, max));
      if (q === it.quantity) return;
      busy = true;
      try { await setCartQuantity(user.uid, it.id, q); } catch (e) { toast(dbError(e), "error"); }
      busy = false;
      await load();
    };
    list.append(h("div", { class: "line" }, thumb,
      h("div", {},
        h("strong", { text: it.productName }),
        h("div", { class: "muted small", text: it.colour + " \u00B7 Size " + it.size }),
        it.isCustom ? h("div", { class: "small", text: "Custom design (+" + formatPrice(charge) + " each)" }) : null,
        h("div", { text: formatPrice(unit + charge) + " each" }),
        problems.map((x) => h("div", { class: "err", role: "alert", text: x })),
        h("div", { class: "row", style: "margin-top:8px" },
          h("div", { class: "qty", role: "group", "aria-label": "Quantity" },
            h("button", { type: "button", "aria-label": "Decrease quantity", onclick: () => change(it.quantity - 1) }, "\u2212"),
            h("span", { text: String(it.quantity) }),
            h("button", { type: "button", "aria-label": "Increase quantity", onclick: () => change(it.quantity + 1) }, "+")),
          h("strong", { text: formatPrice(lineTotal(unit, charge, it.quantity)) }),
          h("button", { class: "btn danger sm", type: "button", onclick: (e) => withBusy(e.currentTarget, async () => {
            try { await removeCartItem(user.uid, it.id); toast("Removed"); await load(); } catch (er) { toast(dbError(er), "error"); }
          }) }, "Remove")))));
  });

  const totals = orderTotals(lines);
  const go = h("a", { class: "btn", href: blocked ? null : "checkout.html", "aria-disabled": blocked ? "true" : null, style: blocked ? "opacity:.5;pointer-events:none" : "" }, "Proceed to checkout");
  app.append(list, h("div", { style: "margin-top:16px" }, summaryBox(totals)),
    blocked ? h("div", { class: "notice error", style: "margin-top:12px", text: "Fix the items marked in red before checkout." }) : null,
    h("p", { class: "hint", text: "Prices and stock are checked again when you place the order." }),
    h("div", { class: "row", style: "margin-top:12px" }, go, h("a", { class: "btn secondary", href: "shop.html" }, "Continue shopping")));
}

initLayout("cart");
requireLogin().then((u) => { if (u) { user = u; load(); } });
