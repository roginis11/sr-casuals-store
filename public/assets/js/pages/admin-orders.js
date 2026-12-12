import { initLayout } from "../layout.js";
import { requireAdmin } from "../auth.js";
import { getAllOrders, getOrderItems, checkOrderItems, changeOrderStatus } from "../data.js";
import { adminTabs, statusTag } from "../components.js";
import { ORDER_STATUSES, NEXT_STATUS } from "../config.js";
import { $, h, clear, formatPrice, formatDate, toast, errorBox, loading, dbError, showNotice, withBusy, safeImageSrc } from "../utils.js";

const app = $("#app");
let orders = [], filter = "All";

async function load() {
  loading(app);
  try { orders = await getAllOrders(); } catch (e) { errorBox(app, dbError(e), load); return; }
  showList();
}

function showList() {
  const list = orders.filter((o) => filter === "All" || o.status === filter);
  const chips = h("div", { class: "chips", role: "group", "aria-label": "Filter by status" },
    ["All", ...ORDER_STATUSES].map((s) => h("button", { class: "chip", type: "button", "aria-pressed": filter === s ? "true" : "false", onclick: () => { filter = s; showList(); } }, s)));
  clear(app).append(h("h1", { text: "Orders" }), adminTabs("orders"), chips,
    list.length ? h("div", { class: "tablewrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["Order", "Date", "Customer", "Total", "Status", ""].map((t) => h("th", { text: t })))),
      h("tbody", {}, list.map((o) => h("tr", {}, h("td", { text: o.orderNumber }), h("td", { text: formatDate(o.createdAt) }), h("td", { text: (o.customer && o.customer.fullName) || "" }), h("td", { text: formatPrice(o.total) }), h("td", {}, statusTag(o.status)),
        h("td", {}, h("button", { class: "btn sm", type: "button", onclick: () => showOrder(o.id) }, "Open")))))))
      : h("p", { class: "muted", text: "No orders" + (filter === "All" ? " yet." : " with this status.") }));
}

function describeDesign(d) {
  const parts = [];
  (d.elements || []).forEach((e) => {
    if (e.type === "text") parts.push(`Text "${e.text}" (${e.fontFamily}, ${e.fontSize}px, ${e.fill}${e.bold ? ", bold" : ""}${e.italic ? ", italic" : ""})`);
    else if (e.type === "image") parts.push("Image " + ((e.artworkIndex || 0) + 1));
  });
  return parts;
}

async function showOrder(id) {
  loading(app);
  const o = orders.find((x) => x.id === id);
  let items, checks;
  try { items = await getOrderItems(id); checks = await checkOrderItems(items); } catch (e) { errorBox(app, dbError(e), () => showOrder(id)); return; }
  const a = o.shippingAddress || {}, c = o.customer || {};
  const msg = h("div", {});

  const itemBlocks = checks.map((ck, idx) => {
    const i = ck.item; const d = i.isCustom ? i.design : null;
    const prev = d && safeImageSrc(d.previewUrl);
    const arts = d && Array.isArray(d.artwork) ? d.artwork.filter((x) => safeImageSrc(x)) : [];
    return h("div", { class: "line" },
      prev ? h("img", { src: d.previewUrl, alt: "Design preview", class: "preview-img" }) : h("div", { class: "ph" }),
      h("div", { class: "stack" },
        h("strong", { text: i.productName }),
        h("div", { class: "muted small", text: `${i.colour} \u00B7 Size ${i.size} \u00B7 Qty ${i.quantity} \u00B7 ordered at ${formatPrice(i.unitPrice)}${i.isCustom ? " + " + formatPrice(i.customizationCharge) : ""} each = ${formatPrice(i.lineTotal)}` }),
        !ck.exists ? h("div", { class: "err", text: "Product no longer exists." }) : null,
        ck.exists && !ck.active ? h("div", { class: "err", text: "Product is currently hidden." }) : null,
        ck.priceChanged ? h("div", { class: "err", text: `Price differs now: ${formatPrice(ck.currentPrice)}${i.isCustom ? " + " + formatPrice(ck.currentCharge) : ""} each.` }) : null,
        o.status === "Pending" ? h("div", { class: ck.stockOk ? "small muted" : "err", text: `Stock now: ${ck.stock} (this order needs ${ck.needed} of size ${i.size}).` }) : null,
        d ? h("div", { class: "small" }, h("strong", { text: "Custom design (front)" }), describeDesign(d).map((t) => h("div", { text: "\u2022 " + t }))) : null,
        arts.length ? h("div", { class: "row" }, arts.map((src, n) => h("a", { class: "btn secondary sm", href: src, download: `${o.orderNumber}-item${idx + 1}-artwork${n + 1}.${src.startsWith("data:image/png") ? "png" : src.startsWith("data:image/webp") ? "webp" : "jpg"}`, text: "Download artwork " + (n + 1) }))) : null));
  });

  // status actions
  const next = NEXT_STATUS[o.status] || [];
  const anyHardProblem = checks.some((x) => !x.exists || !x.active || !x.stockOk);
  const anyPriceChange = checks.some((x) => x.priceChanged);
  const accept = h("input", { type: "checkbox", id: "accept" });
  const actions = h("div", { class: "row" });
  next.forEach((s) => {
    const b = h("button", { class: s === "Cancelled" ? "btn danger" : "btn", type: "button" }, s === "Confirmed" ? "Confirm order" : s === "Cancelled" ? "Cancel order" : "Mark as " + s);
    if (s === "Confirmed" && anyHardProblem) b.disabled = true;
    b.addEventListener("click", () => withBusy(b, async () => {
      showNotice(msg, "");
      if (s === "Confirmed") {
        if (anyPriceChange && !accept.checked) { showNotice(msg, "Prices changed since the order was placed. Tick the box to accept the order's prices."); return; }
        if (!confirm("Confirm this order? Stock will be deducted.")) return;
      }
      if (s === "Cancelled" && !confirm(o.stockDeducted ? "Cancel this order? Stock will be returned." : "Cancel this order?")) return;
      try {
        await changeOrderStatus(o.id, s, {
        acceptPriceChange: s === "Confirmed" && anyPriceChange && accept.checked
      });
        o.status = s; if (s === "Confirmed") o.stockDeducted = true; if (s === "Cancelled") o.stockDeducted = false;
        toast("Status updated to " + s);
        orders = await getAllOrders();
        await showOrder(o.id);
      } catch (e) { showNotice(msg, dbError(e)); }
    }));
    actions.append(b);
  });

  clear(app).append(
    h("p", {}, h("button", { class: "btn secondary sm", type: "button", onclick: showList }, "\u2190 All orders")),
    h("h1", { text: "Order " + o.orderNumber }),
    h("div", { class: "row" }, statusTag(o.status), h("span", { class: "muted small", text: formatDate(o.createdAt) }), o.stockDeducted ? h("span", { class: "tag", text: "Stock deducted" }) : null),
    h("div", { class: "summary", style: "margin:12px 0" },
      h("div", {}, h("strong", { text: "Customer: " }), c.fullName || ""),
      h("div", {}, h("strong", { text: "Phone: " }), c.phone ? h("a", { href: "tel:" + String(c.phone).replace(/[^0-9+]/g, ""), text: c.phone }) : ""),
      h("div", {}, h("strong", { text: "Email: " }), c.email || ""),
      h("div", {}, h("strong", { text: "Address: " }), [a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(", ")),
      h("div", {}, h("strong", { text: "Payment: " }), o.paymentMethod + " \u00B7 Total " + formatPrice(o.total) + ` (items ${formatPrice(o.itemsSubtotal)} + customization ${formatPrice(o.customizationTotal)} + delivery ${formatPrice(o.deliveryCharge)})`)),
    h("h2", { text: "Items" }), h("div", {}, itemBlocks),
    msg,
    next.length ? h("div", { class: "stack", style: "margin-top:14px" },
      o.status === "Pending" && anyHardProblem ? h("div", { class: "notice error", text: "This order cannot be confirmed: a product is missing, inactive, or has insufficient stock. Check the product status and stock in Products, or cancel the order." }) : null,
      o.status === "Pending" && anyPriceChange ? h("label", { class: "check" }, accept, "I checked the price difference and accept the order's prices.") : null,
      h("div", {}, h("span", { class: "label", text: "Change status" }), actions)) : h("p", { class: "muted", text: "This order is " + o.status + ". No further changes." }));
}

initLayout("admin");
requireAdmin(app).then((u) => { if (u) load(); });
