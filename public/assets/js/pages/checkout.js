import { initLayout } from "../layout.js";
import { requireLogin } from "../auth.js";
import { getCart, getActiveProducts, getProfile, placeOrder, newOrderRef, makeOrderNumber } from "../data.js";
import { summaryBox } from "../components.js";
import { validateCheckout, sizeStock, orderTotals } from "../pricing.js";
import { $, h, clear, formatPrice, errorBox, loading, dbError, showNotice } from "../utils.js";

const app = $("#app");
let user, submitting = false;
// Created once per page so a repeated tap or retry can never create a second order.
const orderRef = newOrderRef();
const orderNumber = makeOrderNumber();

function field(id, label, attrs = {}) {
  return h("div", { class: "field" }, h("label", { for: id, text: label }), h("input", { class: "input", id, name: id, ...attrs }), h("div", { class: "err", id: id + "-err" }));
}

async function load() {
  loading(app, "Loading checkout...");
  let items, products, profile;
  try { [items, products, profile] = await Promise.all([getCart(user.uid), getActiveProducts(), getProfile(user.uid)]); }
  catch (e) { errorBox(app, dbError(e), load); return; }
  if (!items.length) {
    clear(app).append(h("div", { class: "empty" }, h("p", { text: "Your cart is empty." }), h("a", { class: "btn", href: "shop.html" }, "Browse T-shirts")));
    return;
  }
  const pmap = Object.fromEntries(products.map((p) => [p.id, p]));
  const need = {};
  items.forEach((i) => { const k = i.productId + "|" + i.size; need[k] = (need[k] || 0) + i.quantity; });
  const lines = [], problems = [];
  items.forEach((i) => {
    const p = pmap[i.productId];
    if (!p) { problems.push(`"${i.productName}" is no longer available.`); return; }
    if (sizeStock(p, i.size) < need[i.productId + "|" + i.size]) problems.push(`Not enough stock for "${i.productName}" (size ${i.size}).`);
    lines.push({ unitPrice: p.basePrice, customizationCharge: i.isCustom ? (p.customizationCharge || 0) : 0, quantity: i.quantity });
  });
  if (problems.length) {
    clear(app).append(h("h1", { text: "Checkout" }), h("div", { class: "notice error", role: "alert" }, problems.map((x) => h("p", { text: x })), h("a", { class: "btn", href: "cart.html" }, "Go back to cart")));
    return;
  }
  const totals = orderTotals(lines);
  const a = (profile && profile.defaultAddress) || {};
  const form = h("form", { novalidate: "", class: "stack" },
    h("fieldset", {}, h("legend", { text: "Contact" }),
      field("fullName", "Full name", { type: "text", autocomplete: "name", maxlength: "80", value: (profile && profile.fullName) || "" }),
      field("phone", "Phone number", { type: "tel", autocomplete: "tel", maxlength: "20", value: (profile && profile.phone) || "" })),
    h("fieldset", {}, h("legend", { text: "Delivery address" }),
      field("line1", "House / street", { type: "text", autocomplete: "address-line1", maxlength: "120", value: a.line1 || "" }),
      field("line2", "Area / landmark (optional)", { type: "text", autocomplete: "address-line2", maxlength: "120", value: a.line2 || "" }),
      field("city", "City", { type: "text", autocomplete: "address-level2", maxlength: "60", value: a.city || "" }),
      field("state", "State", { type: "text", autocomplete: "address-level1", maxlength: "60", value: a.state || "" }),
      field("pincode", "PIN code", { type: "text", inputmode: "numeric", autocomplete: "postal-code", maxlength: "6", value: a.pincode || "" })),
    h("fieldset", {}, h("legend", { text: "Payment" }), h("div", { class: "check" }, h("input", { type: "radio", checked: true, disabled: true, id: "cod" }), h("label", { for: "cod", text: "Cash on Delivery (the only payment method)" }))),
    h("h2", { text: "Order summary" }),
    h("div", {}, items.map((i) => h("div", { class: "row between small", style: "padding:4px 0" }, h("span", { text: `${i.productName} (${i.colour}, ${i.size}) \u00D7 ${i.quantity}${i.isCustom ? " \u2013 custom" : ""}` })))),
    summaryBox(totals),
    h("p", { class: "hint", text: "Prices and stock are checked again when you press the button. The owner will confirm your order." }),
    h("button", { class: "btn", type: "submit" }, "Place order (" + formatPrice(totals.total) + ")"));

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (submitting) return;
    const btn = form.querySelector("button[type=submit]");
    const v = {}; ["fullName", "phone", "line1", "line2", "city", "state", "pincode"].forEach((k) => (v[k] = form[k].value));
    const errs = validateCheckout(v);
    form.querySelectorAll(".err").forEach((e) => (e.textContent = ""));
    Object.entries(errs).forEach(([k, m]) => { const el = form.querySelector("#" + k + "-err"); if (el) el.textContent = m; });
    showNotice(form, "");
    if (Object.keys(errs).length) { form.querySelector(".err:not(:empty)")?.previousElementSibling?.focus(); return; }
    submitting = true; btn.disabled = true; btn.textContent = "Placing order...";
    try {
      const res = await placeOrder({
        user, orderRef, orderNumber,
        contact: { fullName: v.fullName, phone: v.phone },
        address: { line1: v.line1, line2: v.line2, city: v.city, state: v.state, pincode: v.pincode },
        cartItems: items
      });
      clear(app).append(h("div", { class: "stack", style: "max-width:520px;margin:0 auto;text-align:center" },
        h("h1", { text: "Order placed" }),
        h("div", { class: "notice ok" }, h("p", { text: "Thank you! Your order has been received." }), h("p", {}, "Order ID: ", h("strong", { text: res.orderNumber })), h("p", { text: "Total to pay on delivery: " + formatPrice(res.total) })),
        h("p", { class: "muted", text: "The store will confirm your order. You can follow its status in My orders." }),
        h("div", { class: "row", style: "justify-content:center" }, h("a", { class: "btn", href: "orders.html" }, "View my orders"), h("a", { class: "btn secondary", href: "shop.html" }, "Continue shopping"))));
      window.scrollTo(0, 0);
    } catch (err) {
      submitting = false; btn.disabled = false; btn.textContent = "Place order (" + formatPrice(totals.total) + ")";
      showNotice(form, dbError(err));
    }
  });
  clear(app).append(h("h1", { text: "Checkout" }), form);
}

initLayout("cart");
requireLogin().then((u) => { if (u) { user = u; load(); } });
