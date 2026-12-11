import { initLayout } from "../layout.js";
import { getProduct, getActiveCategories, addPlainToCart } from "../data.js";
import { getUser, goToLogin } from "../auth.js";
import { refreshCartBadge } from "../layout.js";
import { countCartLines } from "../data.js";
import { imgEl } from "../components.js";
import { sizeStock, clampQty, stockLabel } from "../pricing.js";
import { SIZES, LIMITS } from "../config.js";
import { $, h, clear, params, formatPrice, toast, errorBox, loading, dbError, safeImageSrc, withBusy } from "../utils.js";
import { ikResize } from "../images.js";

const app = $("#app");
const id = params().get("id");
const sel = { colour: null, size: null, qty: 1, image: 0 };

function thumbImg(u) {
  const img = h("img", { src: ikResize(u, 120), alt: "" });
  img.addEventListener("error", () => { if (img.getAttribute("src") !== u) img.setAttribute("src", u); }, { once: true });
  return img;
}

async function load() {
  if (!id) { notFound(); return; }
  loading(app);
  let product, cats = [];
  try { [product, cats] = await Promise.all([getProduct(id), getActiveCategories().catch(() => [])]); }
  catch (e) { errorBox(app, dbError(e), load); return; }
  if (!product || !product.isActive) { notFound(); return; }
  document.title = product.name + " | SR CASUALS";
  sel.colour = product.colours && product.colours[0] ? product.colours[0].name : null;
  const cat = cats.find((c) => c.id === product.categoryId);
  render(product, cat);
}

function notFound() {
  clear(app).append(h("div", { class: "empty" }, h("h1", { text: "Product not found" }), h("p", { text: "This T-shirt is not available." }), h("a", { class: "btn", href: "shop.html" }, "Back to shop")));
}

function render(p, cat) {
  const images = (p.images || []).filter((u) => safeImageSrc(u));
  const main = h("div", { class: "gallery-main" }, imgEl(images[0], p.name, 800));
  const thumbs = h("div", { class: "thumbs" });
  images.forEach((u, i) => {
    thumbs.append(h("button", { type: "button", "aria-label": "Show image " + (i + 1), "aria-pressed": i === 0 ? "true" : "false", onclick: () => {
      clear(main).append(imgEl(u, p.name, 800));
      thumbs.querySelectorAll("button").forEach((b, j) => b.setAttribute("aria-pressed", j === i ? "true" : "false"));
    } }, thumbImg(u)));
  });

  const msg = h("div", { "aria-live": "polite" });
  const priceEl = h("p", { class: "price", style: "font-size:1.4rem", text: formatPrice(p.basePrice) });

  // colours
  const colourBox = h("div", { class: "opts", role: "group", "aria-label": "Colour" });
  (p.colours || []).forEach((c) => {
    colourBox.append(h("button", { type: "button", class: "opt", "aria-pressed": c.name === sel.colour ? "true" : "false", onclick: (e) => {
      sel.colour = c.name;
      colourBox.querySelectorAll(".opt").forEach((b) => b.setAttribute("aria-pressed", "false"));
      e.currentTarget.setAttribute("aria-pressed", "true");
    } }, h("span", { class: "dot", style: "background:" + (/^#[0-9a-fA-F]{6}$/.test(c.hex) ? c.hex : "#fff") }), c.name));
  });

  // sizes
  const sizeBox = h("div", { class: "opts", role: "group", "aria-label": "Size" });
  const addBtn = h("button", { class: "btn", type: "button" }, "Add to cart");
  const total = SIZES.reduce((s, z) => s + sizeStock(p, z), 0);
  SIZES.forEach((s) => {
    const st = sizeStock(p, s);
    sizeBox.append(h("button", { type: "button", class: "opt", disabled: st <= 0, "aria-pressed": "false", title: st <= 0 ? "Out of stock" : (st <= LIMITS.lowStock ? "Only " + st + " left" : "In stock"), onclick: (e) => {
      sel.size = s; sel.qty = clampQty(Math.min(sel.qty, st));
      sizeBox.querySelectorAll(".opt").forEach((b) => b.setAttribute("aria-pressed", "false"));
      e.currentTarget.setAttribute("aria-pressed", "true");
      qtyVal.textContent = String(sel.qty);
      stockNote.textContent = st <= LIMITS.lowStock ? "Only " + st + " left in size " + s + "." : "";
    } }, s));
  });
  const stockNote = h("p", { class: "hint", "aria-live": "polite" });

  // quantity
  const qtyVal = h("span", { text: "1" });
  const setQty = (n) => {
    const max = sel.size ? Math.min(LIMITS.maxQty, sizeStock(p, sel.size)) : LIMITS.maxQty;
    sel.qty = Math.max(1, Math.min(n, max || 1)); qtyVal.textContent = String(sel.qty);
  };
  const qty = h("div", { class: "qty", role: "group", "aria-label": "Quantity" },
    h("button", { type: "button", "aria-label": "Decrease quantity", onclick: () => setQty(sel.qty - 1) }, "\u2212"), qtyVal,
    h("button", { type: "button", "aria-label": "Increase quantity", onclick: () => setQty(sel.qty + 1) }, "+"));

  addBtn.addEventListener("click", () => withBusy(addBtn, async () => {
    msg.replaceChildren();
    if (!sel.colour) { msg.append(h("div", { class: "notice error", text: "Choose a colour." })); return; }
    if (!sel.size) { msg.append(h("div", { class: "notice error", text: "Choose a size." })); return; }
    const user = await getUser();
    if (!user) { goToLogin(); return; }
    try {
      await addPlainToCart(user.uid, p, sel.colour, sel.size, sel.qty);
      toast("Added to cart");
      msg.append(h("div", { class: "notice ok" }, "Added to your cart. ", h("a", { href: "cart.html", text: "View cart" })));
      try { refreshCartBadge(await countCartLines(user.uid)); } catch (e) { /* optional */ }
    } catch (err) { msg.append(h("div", { class: "notice error", role: "alert", text: dbError(err) })); }
  }));
  if (total <= 0) addBtn.disabled = true;

  clear(app).append(
    h("p", { class: "small" }, h("a", { href: "shop.html", text: "\u2190 Back to shop" })),
    h("div", { class: "product" },
      h("div", {}, main, thumbs),
      h("div", { class: "stack" },
        cat ? h("p", { class: "muted small", text: cat.name }) : null,
        h("h1", { text: p.name }),
        priceEl,
        p.isCustomizable ? h("p", { class: "small muted", text: "Customization available: + " + formatPrice(p.customizationCharge || 0) + " per T-shirt." }) : null,
        total <= 0 ? h("div", { class: "notice error", text: "Out of stock" }) : h("span", { class: "tag", text: stockLabel(p) }),
        p.description ? h("p", { text: p.description, style: "white-space:pre-line" }) : null,
        h("div", {}, h("span", { class: "label", text: "Colour" }), colourBox),
        h("div", {}, h("span", { class: "label", text: "Size" }), sizeBox, stockNote),
        h("div", {}, h("span", { class: "label", text: "Quantity" }), qty),
        msg,
        h("div", { class: "row" },
          addBtn,
          p.isCustomizable && total > 0 ? h("a", { class: "btn secondary", href: "customize.html?id=" + encodeURIComponent(p.id) }, "Customize this T-shirt") : null),
        p.isCustomizable ? h("p", { class: "hint", text: "\"Add to cart\" adds the plain T-shirt without a design." }) : null,
        h("p", { class: "hint", text: "Payment: Cash on Delivery." })))
  );
}

initLayout("shop");
load();
