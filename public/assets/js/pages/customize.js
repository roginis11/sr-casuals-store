/*
  SR CASUALS - 2D T-shirt customizer (front side only).
  Uses Fabric.js for the canvas. Design is clipped to the printable area.
  Saved with the cart item: a preview picture, the (compressed) uploaded
  artwork, and the element list needed to recreate the design.
  NOT claimed: print-ready quality. The admin prepares printing manually.
*/
import { initLayout, refreshCartBadge } from "../layout.js";
import { requireLogin } from "../auth.js";
import { getProduct, addCustomToCart, countCartLines } from "../data.js";
import { loadFabric } from "../fabric-loader.js";
import { compressImageFile, dataUrlBytes } from "../images.js";
import { sizeStock, clampQty } from "../pricing.js";
import { PRINT_AREA, LIMITS, SIZES } from "../config.js";
import { $, h, clear, params, formatPrice, toast, errorBox, loading, dbError, showNotice, withBusy } from "../utils.js";

const app = $("#app");
const SHIRT_PATH = "M30 8 L12 18 L2 40 L18 46 L24 38 L24 92 L76 92 L76 38 L82 46 L98 40 L88 18 L70 8 C66 16 58 20 50 20 C42 20 34 16 30 8 Z";
const FONTS = ["Arial", "Georgia", "Courier New", "Impact", "Trebuchet MS", "Verdana"];
const NS = "http://www.w3.org/2000/svg";

let user, product, fabric, canvas, outline, area, W, H, shirtPath;
const sel = { colour: null, size: null, qty: 1 };
const artworks = []; // compressed data URLs of uploaded images

function makeShirtSvg() {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "shirt"); svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true");
  shirtPath = document.createElementNS(NS, "path");
  shirtPath.setAttribute("d", SHIRT_PATH); shirtPath.setAttribute("stroke", "#a4a4ab"); shirtPath.setAttribute("stroke-width", "0.6");
  svg.append(shirtPath);
  return svg;
}
const setShirtColour = (hex) => shirtPath.setAttribute("fill", hex);
const colourHex = () => ((product.colours || []).find((c) => c.name === sel.colour) || {}).hex || "#ffffff";
const designObjects = () => canvas.getObjects().filter((o) => o !== outline);

function styleHandles(obj) {
  obj.set({ cornerSize: 20, touchCornerSize: 44, transparentCorners: false, cornerStyle: "circle", cornerColor: "#ffffff", cornerStrokeColor: "#111111", borderColor: "#111111", padding: 6 });
  obj.clipPath = new fabric.Rect({ left: area.left, top: area.top, originX: "left", originY: "top", width: area.width, height: area.height, absolutePositioned: true });
  return obj;
}
function place(obj, kind) {
  obj.set({ left: area.left + area.width / 2, top: area.top + area.height / 2, originX: "center", originY: "center" });
  obj.__kind = kind;
  styleHandles(obj);
  canvas.add(obj); canvas.setActiveObject(obj); canvas.requestRenderAll();
  updatePrice();
}

/* ---------------- building the design record ---------------- */
const r2 = (n) => Math.round(n * 100) / 100;

async function makePreview() {
  canvas.discardActiveObject();
  outline.visible = false;
  canvas.renderAll();
  const out = document.createElement("canvas");
  out.width = W; out.height = H;
  const ctx = out.getContext("2d");
  ctx.save(); ctx.scale(W / 100, H / 100);
  const p = new Path2D(SHIRT_PATH);
  ctx.fillStyle = colourHex(); ctx.fill(p); ctx.lineWidth = 0.6; ctx.strokeStyle = "#a4a4ab"; ctx.stroke(p);
  ctx.restore();
  ctx.drawImage(canvas.lowerCanvasEl, 0, 0, W, H);
  outline.visible = true; canvas.requestRenderAll();
  let url = out.toDataURL("image/png");
  if (dataUrlBytes(url) > 150 * 1024) {
    const flat = document.createElement("canvas"); flat.width = W; flat.height = H;
    const c2 = flat.getContext("2d"); c2.fillStyle = "#ffffff"; c2.fillRect(0, 0, W, H); c2.drawImage(out, 0, 0);
    url = flat.toDataURL("image/jpeg", 0.8);
  }
  return url;
}

function buildElements() {
  const used = [];
  const elements = [];
  designObjects().forEach((o) => {
    const base = { left: r2(o.left), top: r2(o.top), scaleX: r2(o.scaleX), scaleY: r2(o.scaleY), angle: r2(o.angle || 0) };
    if (o.__kind === "text") {
      elements.push({ type: "text", text: String(o.text).slice(0, 100), fontFamily: o.fontFamily, fontSize: Math.round(o.fontSize), fill: String(o.fill), bold: o.fontWeight === "bold", italic: o.fontStyle === "italic", ...base });
    } else if (o.__kind === "image") {
      let idx = used.indexOf(o.__art);
      if (idx === -1) { used.push(o.__art); idx = used.length - 1; }
      elements.push({ type: "image", artworkIndex: idx, ...base });
    }
  });
  return { elements, artwork: used.map((i) => artworks[i]) };
}

async function buildDesign() {
  const { elements, artwork } = buildElements();
  if (!elements.length) throw Object.assign(new Error("empty"), { userMessage: "Add some text or an image to your design first." });
  const previewUrl = await makePreview();
  const design = {
    version: 1, side: "front", shirtColour: colourHex(), canvas: { width: W, height: H },
    printArea: { left: area.left, top: area.top, width: area.width, height: area.height },
    previewUrl, artwork, elements
  };
  const bytes = dataUrlBytes(previewUrl) + artwork.reduce((s, a) => s + dataUrlBytes(a), 0);
  if (bytes > LIMITS.maxDesignStoredBytes) throw Object.assign(new Error("big"), { userMessage: "This design is too large to save. Use a smaller or simpler image." });
  return design;
}

/* ---------------- price ---------------- */
let priceBox;
function updatePrice() {
  if (!priceBox) return;
  const charge = product.customizationCharge || 0;
  clear(priceBox).append(
    h("div", { class: "row between" }, h("span", { text: "T-shirt" }), h("span", { text: formatPrice(product.basePrice) })),
    h("div", { class: "row between" }, h("span", { text: "Customization charge" }), h("span", { text: formatPrice(charge) })),
    h("div", { class: "row between" }, h("span", { text: "Each" }), h("strong", { text: formatPrice(product.basePrice + charge) })),
    h("div", { class: "row between total", style: "border-top:1px solid #ccc;margin-top:6px;padding-top:6px" }, h("strong", { text: "Total for " + sel.qty }), h("strong", { text: formatPrice((product.basePrice + charge) * sel.qty) })));
}

/* ---------------- page ---------------- */
async function start() {
  const id = params().get("id");
  loading(app, "Loading designer...");
  try {
    product = id ? await getProduct(id) : null;
    if (!product || !product.isActive) { clear(app).append(h("div", { class: "empty" }, h("h1", { text: "Product not found" }), h("a", { class: "btn", href: "shop.html?category=custom" }, "Back to custom T-shirts"))); return; }
    if (!product.isCustomizable) { clear(app).append(h("div", { class: "empty" }, h("h1", { text: "Not customizable" }), h("p", { text: "This T-shirt cannot be customized." }), h("a", { class: "btn", href: "product.html?id=" + encodeURIComponent(product.id) }, "Back to product"))); return; }
    fabric = await loadFabric();
  } catch (e) { errorBox(app, e.userMessage || e.message || dbError(e), start); return; }

  document.title = "Design: " + product.name + " | SR CASUALS";
  sel.colour = product.colours && product.colours[0] ? product.colours[0].name : null;

  const stage = h("div", { class: "stage", id: "stage" }, makeShirtSvg(), h("canvas", { id: "c" }));
  const msg = h("div", { "aria-live": "polite" });

  /* colours */
  const swatches = h("div", { class: "row", role: "group", "aria-label": "Shirt colour" });
  (product.colours || []).forEach((c) => swatches.append(h("button", { class: "swatch", type: "button", title: c.name, "aria-label": c.name, "aria-pressed": c.name === sel.colour ? "true" : "false", style: "background:" + c.hex, onclick: (e) => {
    sel.colour = c.name; setShirtColour(c.hex);
    swatches.querySelectorAll(".swatch").forEach((b) => b.setAttribute("aria-pressed", "false")); e.currentTarget.setAttribute("aria-pressed", "true");
  } })));

  /* sizes + quantity */
  const sizeBox = h("div", { class: "opts", role: "group", "aria-label": "Size" });
  const qtyVal = h("span", { text: "1" });
  SIZES.forEach((s) => {
    const st = sizeStock(product, s);
    sizeBox.append(h("button", { class: "opt", type: "button", disabled: st <= 0, "aria-pressed": "false", onclick: (e) => {
      sel.size = s; sel.qty = clampQty(Math.min(sel.qty, st)); qtyVal.textContent = String(sel.qty); updatePrice();
      sizeBox.querySelectorAll(".opt").forEach((b) => b.setAttribute("aria-pressed", "false")); e.currentTarget.setAttribute("aria-pressed", "true");
    } }, s));
  });
  const setQty = (n) => { const max = sel.size ? Math.min(LIMITS.maxQty, sizeStock(product, sel.size)) : LIMITS.maxQty; sel.qty = Math.max(1, Math.min(n, max || 1)); qtyVal.textContent = String(sel.qty); updatePrice(); };
  const qty = h("div", { class: "qty", role: "group", "aria-label": "Quantity" },
    h("button", { type: "button", "aria-label": "Decrease quantity", onclick: () => setQty(sel.qty - 1) }, "\u2212"), qtyVal,
    h("button", { type: "button", "aria-label": "Increase quantity", onclick: () => setQty(sel.qty + 1) }, "+"));

  /* text controls */
  const txt = h("input", { class: "input", id: "txt", type: "text", maxlength: "40", value: "Your text", "aria-label": "Text" });
  const font = h("select", { class: "input", id: "font", "aria-label": "Font" }, FONTS.map((f) => h("option", { value: f, text: f })));
  const size = h("input", { class: "input", id: "fsize", type: "number", min: "10", max: "120", value: "36", "aria-label": "Font size" });
  const color = h("input", { id: "tcolor", type: "color", value: "#111111", "aria-label": "Text colour", style: "width:56px;height:46px;border:1px solid #aaa;border-radius:8px;padding:2px" });
  const bold = h("button", { class: "chip", type: "button", "aria-pressed": "true", "aria-label": "Bold", style: "font-weight:700" }, "B");
  const ital = h("button", { class: "chip", type: "button", "aria-pressed": "false", "aria-label": "Italic", style: "font-style:italic" }, "I");
  [bold, ital].forEach((b) => b.addEventListener("click", () => { b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") === "true" ? "false" : "true"); applyToSelected(); }));
  const textObj = () => { const o = canvas.getActiveObject(); return o && o.__kind === "text" ? o : null; };
  function applyToSelected() {
    const o = textObj(); if (!o) return;
    const fs = Math.max(10, Math.min(120, Number(size.value) || 36));
    o.set({ text: txt.value || " ", fontFamily: font.value, fontSize: fs, fill: color.value, fontWeight: bold.getAttribute("aria-pressed") === "true" ? "bold" : "normal", fontStyle: ital.getAttribute("aria-pressed") === "true" ? "italic" : "normal" });
    o.setCoords(); canvas.requestRenderAll();
  }
  [txt, font, size, color].forEach((el) => el.addEventListener("input", applyToSelected));
  const addText = h("button", { class: "btn", type: "button" }, "Add text");
  addText.addEventListener("click", () => {
    const t = new fabric.IText((txt.value || "Text").slice(0, 40), { fontFamily: font.value, fontSize: Math.max(10, Math.min(120, Number(size.value) || 36)), fill: color.value, textAlign: "center",
      fontWeight: bold.getAttribute("aria-pressed") === "true" ? "bold" : "normal", fontStyle: ital.getAttribute("aria-pressed") === "true" ? "italic" : "normal" });
    place(t, "text");
  });

  /* image upload */
  const file = h("input", { id: "file", type: "file", accept: "image/png,image/jpeg,image/webp", hidden: true });
  file.addEventListener("change", async () => {
    const f = file.files && file.files[0]; file.value = "";
    if (!f) return;
    showNotice(msg, "");
    if (new Set(designObjects().filter((o) => o.__kind === "image").map((o) => o.__art)).size >= LIMITS.maxArtworkImages) { showNotice(msg, `You can use up to ${LIMITS.maxArtworkImages} images. Delete one first.`); return; }
    try {
      const dataUrl = await compressImageFile(f);
      const Img = fabric.FabricImage || fabric.Image;
      const img = await Img.fromURL(dataUrl);
      img.scaleToWidth(area.width * 0.7);
      if (img.getScaledHeight() > area.height * 0.9) img.scaleToHeight(area.height * 0.9);
      artworks.push(dataUrl); img.__art = artworks.length - 1;
      place(img, "image");
    } catch (err) { showNotice(msg, err.message || "Could not use that image."); }
  });
  const addImage = h("button", { class: "btn secondary", type: "button", onclick: () => file.click() }, "Add image / logo");

  const delBtn = h("button", { class: "btn secondary", type: "button", onclick: () => { const o = canvas.getActiveObject(); if (o && o !== outline) { canvas.remove(o); canvas.discardActiveObject(); canvas.requestRenderAll(); } } }, "Delete selected");
  const clearBtn = h("button", { class: "btn secondary", type: "button", onclick: () => { if (!designObjects().length || confirm("Remove everything from the design?")) { designObjects().forEach((o) => canvas.remove(o)); canvas.discardActiveObject(); canvas.requestRenderAll(); } } }, "Clear design");
  const resetBtn = h("button", { class: "btn secondary", type: "button", onclick: () => {
    designObjects().forEach((o) => canvas.remove(o)); canvas.discardActiveObject(); artworks.length = 0;
    sel.colour = product.colours[0].name; setShirtColour(product.colours[0].hex);
    swatches.querySelectorAll(".swatch").forEach((b, i) => b.setAttribute("aria-pressed", i === 0 ? "true" : "false"));
    canvas.requestRenderAll(); showNotice(msg, "");
  } }, "Reset");

  priceBox = h("div", { class: "summary" });
  const addBtn = h("button", { class: "btn", type: "button" }, "Add to cart");
  addBtn.addEventListener("click", () => withBusy(addBtn, async () => {
    showNotice(msg, "");
    if (!sel.size) { showNotice(msg, "Choose a size."); return; }
    try {
      const design = await buildDesign();
      await addCustomToCart(user.uid, product, sel.colour, sel.size, sel.qty, design);
      showNotice(msg, "Added to your cart.", "ok");
      msg.firstChild.append(" ", h("a", { href: "cart.html", text: "View cart" }));
      try { refreshCartBadge(await countCartLines(user.uid)); } catch (e) { /* optional */ }
    } catch (err) { showNotice(msg, err.userMessage || dbError(err)); }
  }));

  clear(app).append(
    h("p", { class: "small" }, h("a", { href: "product.html?id=" + encodeURIComponent(product.id), text: "\u2190 " + product.name })),
    h("h1", { text: "Design your T-shirt" }),
    h("div", { class: "cz" },
      h("div", {}, stage, h("p", { class: "hint", style: "text-align:center", text: "Anything outside the dashed box will not be printed." })),
      h("div", { class: "stack" },
        h("div", {}, h("span", { class: "label", text: "Shirt colour" }), swatches),
        h("fieldset", {}, h("legend", { text: "Text" }),
          h("div", { class: "field" }, h("label", { for: "txt", text: "Text" }), txt),
          h("div", { class: "row" }, h("div", { style: "flex:1;min-width:140px" }, font), h("div", { style: "width:90px" }, size), color, bold, ital),
          h("div", { class: "row", style: "margin-top:10px" }, addText),
          h("p", { class: "hint", text: "Select a text on the shirt, then change the boxes above to restyle it." })),
        h("fieldset", {}, h("legend", { text: "Image" }), file, addImage, h("p", { class: "hint", text: "PNG, JPG or WebP, up to 5 MB. Large images are reduced to fit." })),
        h("div", { class: "row" }, delBtn, clearBtn, resetBtn),
        h("fieldset", {}, h("legend", { text: "Order details" }),
          h("div", {}, h("span", { class: "label", text: "Size" }), sizeBox),
          h("div", { style: "margin-top:10px" }, h("span", { class: "label", text: "Quantity" }), qty)),
        priceBox, msg, addBtn,
        h("p", { class: "hint", text: "This is a preview for reference. The store prints and checks your design by hand before confirming your order." })))
  );

  /* Fabric canvas: sized from the stage (max 340px wide) so there is room to swipe the page outside it */
  W = Math.max(240, Math.min(stage.clientWidth || 320, 340));
  H = Math.round(W * 1.1);
  stage.style.height = H + "px";
  area = { left: Math.round(W * PRINT_AREA.x), top: Math.round(H * PRINT_AREA.y), width: Math.round(W * PRINT_AREA.w), height: Math.round(H * PRINT_AREA.h) };
  setShirtColour(colourHex());
  canvas = new fabric.Canvas("c", { width: W, height: H, preserveObjectStacking: true, selection: false });
  outline = new fabric.Rect({ left: area.left, top: area.top, originX: "left", originY: "top", width: area.width, height: area.height, fill: "rgba(0,0,0,0)", stroke: "#666666", strokeDashArray: [6, 5], strokeWidth: 1.5, selectable: false, evented: false });
  canvas.add(outline);

  // keep the text boxes in step with the selected text
  const syncControls = () => {
    const o = textObj();
    if (!o) return;
    txt.value = o.text; font.value = FONTS.includes(o.fontFamily) ? o.fontFamily : FONTS[0]; size.value = String(Math.round(o.fontSize));
    color.value = /^#[0-9a-f]{6}$/i.test(o.fill) ? o.fill : "#111111";
    bold.setAttribute("aria-pressed", o.fontWeight === "bold" ? "true" : "false"); ital.setAttribute("aria-pressed", o.fontStyle === "italic" ? "true" : "false");
  };
  canvas.on("selection:created", syncControls); canvas.on("selection:updated", syncControls);
  canvas.on("text:changed", () => { const o = textObj(); if (o) txt.value = o.text; });
  updatePrice();
}

initLayout("custom");
requireLogin().then((u) => { if (u) { user = u; start(); } });
