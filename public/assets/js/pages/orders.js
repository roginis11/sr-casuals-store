import { initLayout } from "../layout.js";
import { requireLogin } from "../auth.js";
import { getMyOrders, getOrderItems } from "../data.js";
import { statusTag } from "../components.js";
import { $, h, clear, formatPrice, formatDate, errorBox, loading, dbError, safeImageSrc } from "../utils.js";

const app = $("#app");
let user;

async function showItems(order, box, btn) {
  if (box.dataset.loaded) { box.classList.toggle("hidden"); btn.textContent = box.classList.contains("hidden") ? "View items" : "Hide items"; return; }
  btn.disabled = true; btn.textContent = "Loading...";
  try {
    const items = await getOrderItems(order.id);
    clear(box);
    items.forEach((i) => {
      const prev = i.isCustom && i.design && safeImageSrc(i.design.previewUrl);
      box.append(h("div", { class: "line" },
        prev ? h("img", { src: i.design.previewUrl, alt: "Your design preview" }) : h("div", { class: "ph" }),
        h("div", {}, h("strong", { text: i.productName }), h("div", { class: "muted small", text: `${i.colour} \u00B7 Size ${i.size} \u00B7 Qty ${i.quantity}` }),
          i.isCustom ? h("div", { class: "small", text: "Custom design (+" + formatPrice(i.customizationCharge) + " each)" }) : null,
          h("div", { text: formatPrice(i.lineTotal) }))));
    });
    box.dataset.loaded = "1";
    btn.textContent = "Hide items";
  } catch (e) { clear(box).append(h("div", { class: "notice error", text: dbError(e) })); btn.textContent = "View items"; }
  btn.disabled = false;
}

async function load() {
  loading(app, "Loading your orders...");
  let orders;
  try { orders = await getMyOrders(user.uid); } catch (e) { errorBox(app, dbError(e), load); return; }
  clear(app).append(h("h1", { text: "My orders" }));
  if (!orders.length) { app.append(h("div", { class: "empty" }, h("p", { text: "You have not placed any orders yet." }), h("a", { class: "btn", href: "shop.html" }, "Browse T-shirts"))); return; }
  orders.forEach((o) => {
    const box = h("div", {}); const btn = h("button", { class: "btn secondary sm", type: "button" }, "View items");
    btn.addEventListener("click", () => showItems(o, box, btn));
    const a = o.shippingAddress || {};
    app.append(h("article", { class: "order" },
      h("div", { class: "row between" }, h("strong", { text: o.orderNumber }), statusTag(o.status)),
      h("div", { class: "muted small", text: formatDate(o.createdAt) }),
      h("div", { class: "row between", style: "margin-top:6px" }, h("span", { text: "Payment: " + o.paymentMethod }), h("strong", { text: formatPrice(o.total) })),
      h("div", { class: "small muted", text: [a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(", ") }),
      h("div", { style: "margin-top:8px" }, btn), box));
  });
}

initLayout("orders");
requireLogin().then((u) => { if (u) { user = u; load(); } });
