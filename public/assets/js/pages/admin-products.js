import { initLayout } from "../layout.js";
import { requireAdmin } from "../auth.js";
import { getAllCategories, getAllProducts, createProduct, updateProduct, deleteProduct } from "../data.js";
import { adminTabs } from "../components.js";
import { validateProduct, totalStock } from "../pricing.js";
import { normalizeImageKitUrl, ikResize } from "../images.js";
import { SIZES } from "../config.js";
import { $, h, clear, formatPrice, toast, errorBox, loading, dbError, showNotice, withBusy } from "../utils.js";

const app = $("#app");
let categories = [], products = [];

async function load() {
  loading(app);
  try { [categories, products] = await Promise.all([getAllCategories(), getAllProducts()]); }
  catch (e) { errorBox(app, dbError(e), load); return; }
  showList();
}

function showList() {
  const catName = (id) => (categories.find((c) => c.id === id) || {}).name || id;
  const msg = h("div", {});
  const rows = products.map((p) => {
    const toggle = h("button", { class: "btn secondary sm", type: "button" }, p.isActive ? "Hide" : "Show");
    toggle.addEventListener("click", () => withBusy(toggle, async () => {
      try { await updateProduct(p.id, { isActive: !p.isActive }); toast(p.isActive ? "Hidden from shop" : "Now visible"); await load(); } catch (e) { showNotice(msg, dbError(e)); }
    }));
    const del = h("button", { class: "btn danger sm", type: "button" }, "Delete");
    del.addEventListener("click", () => withBusy(del, async () => {
      if (!confirm(`Delete "${p.name}" permanently? Past orders keep their own copy of the details.`)) return;
      try { await deleteProduct(p.id); toast("Deleted"); await load(); } catch (e) { showNotice(msg, dbError(e)); }
    }));
    return h("tr", {}, h("td", {}, h("strong", { text: p.name }), h("div", { class: "hint", text: p.isCustomizable ? "Customizable" : "Ready-made" })),
      h("td", { text: catName(p.categoryId) }), h("td", { text: formatPrice(p.basePrice) }), h("td", { text: String(totalStock(p)) }),
      h("td", {}, h("span", { class: "tag" + (p.isActive ? "" : " out"), text: p.isActive ? "Visible" : "Hidden" })),
      h("td", {}, h("div", { class: "row" }, h("button", { class: "btn sm", type: "button", onclick: () => showForm(p) }, "Edit"), toggle, del)));
  });
  clear(app).append(h("h1", { text: "Products" }), adminTabs("products"), msg,
    h("div", { class: "row", style: "margin-bottom:12px" }, h("button", { class: "btn", type: "button", onclick: () => showForm(null) }, "Add product")),
    products.length ? h("div", { class: "tablewrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["Product", "Category", "Price", "Stock", "Status", "Actions"].map((t) => h("th", { text: t })))), h("tbody", {}, rows)))
      : h("p", { class: "muted", text: "No products yet. Add your first product." }));
}

function showForm(p) {
  const editing = !!p;
  if (!categories.length) {
    clear(app).append(h("h1", { text: "Products" }), adminTabs("products"), h("div", { class: "notice warn" }, h("p", { text: "Create the categories first." }), h("a", { class: "btn", href: "admin-categories.html" }, "Go to categories")));
    return;
  }
  const msg = h("div", {});
  const name = h("input", { class: "input", id: "name", maxlength: "100", value: p ? p.name : "" });
  const cat = h("select", { class: "input", id: "cat" }, h("option", { value: "", text: "Choose..." }), categories.map((c) => h("option", { value: c.id, text: c.name + (c.isActive ? "" : " (hidden)"), selected: p && p.categoryId === c.id })));
  const desc = h("textarea", { class: "input", id: "desc", maxlength: "2000" }); desc.value = p ? (p.description || "") : "";
  const price = h("input", { class: "input", id: "price", type: "number", min: "0", step: "1", inputmode: "numeric", value: p ? String(p.basePrice) : "" });
  const active = h("input", { type: "checkbox", id: "active", checked: p ? p.isActive : true });
  const custom = h("input", { type: "checkbox", id: "custom", checked: p ? p.isCustomizable : false });
  const charge = h("input", { class: "input", id: "charge", type: "number", min: "0", step: "1", inputmode: "numeric", value: p ? String(p.customizationCharge || 0) : "0" });
  const chargeBox = h("div", { class: "field" }, h("label", { for: "charge", text: "Customization charge (\u20B9, flat per T-shirt)" }), charge);
  const syncCharge = () => chargeBox.classList.toggle("hidden", !custom.checked);
  custom.addEventListener("change", syncCharge); syncCharge();

  // colours
  const colourRows = h("div", {});
  const addColour = (c = { name: "", hex: "#111111" }) => {
    const row = h("div", { class: "row", style: "margin-bottom:8px", "data-colour": "1" },
      h("input", { class: "input", style: "flex:1;min-width:140px", placeholder: "Colour name (e.g. Black)", maxlength: "30", value: c.name, "aria-label": "Colour name" }),
      h("input", { type: "color", value: c.hex, "aria-label": "Colour", style: "width:56px;height:46px;border:1px solid #aaa;border-radius:8px;padding:2px" }),
      h("button", { class: "btn danger sm", type: "button", onclick: () => row.remove() }, "Remove"));
    colourRows.append(row);
  };
  (p && p.colours && p.colours.length ? p.colours : [{ name: "Black", hex: "#111111" }]).forEach(addColour);

  // sizes
  const sizeInputs = {};
  const sizeRows = SIZES.map((s) => {
    const d = (p && p.sizes && p.sizes[s]) || { available: true, stock: 0 };
    const av = h("input", { type: "checkbox", checked: d.available, "aria-label": "Size " + s + " available" });
    const st = h("input", { class: "input", type: "number", min: "0", step: "1", inputmode: "numeric", value: String(d.stock || 0), style: "width:110px", "aria-label": "Stock for size " + s });
    sizeInputs[s] = { av, st };
    return h("tr", {}, h("td", { text: s }), h("td", {}, h("label", { class: "check" }, av, "Available")), h("td", {}, st));
  });

  // images (ImageKit URLs)
  const imageRows = h("div", {});
  const addImage = (url = "") => {
    const input = h("input", { class: "input", style: "flex:1;min-width:180px", placeholder: "https://ik.imagekit.io/ei6go9abfq/products/shirt.jpg or /products/shirt.jpg", value: url, "aria-label": "Image URL" });
    const thumb = h("img", { alt: "", style: "width:56px;height:56px;object-fit:cover;border-radius:6px;background:#f5f5f5" });
    const refresh = () => { const u = normalizeImageKitUrl(input.value); if (u) thumb.src = ikResize(u, 112); else thumb.removeAttribute("src"); };
    input.addEventListener("change", refresh); refresh();
    const row = h("div", { class: "row", style: "margin-bottom:8px", "data-image": "1" }, thumb, input, h("button", { class: "btn danger sm", type: "button", onclick: () => row.remove() }, "Remove"));
    imageRows.append(row);
  };
  ((p && p.images) || []).forEach(addImage);
  if (!p || !(p.images || []).length) addImage("");

  const save = h("button", { class: "btn", type: "submit" }, editing ? "Save changes" : "Create product");
  const form = h("form", { novalidate: "", class: "stack", style: "max-width:640px" },
    h("div", { class: "field" }, h("label", { for: "name", text: "Product name" }), name),
    h("div", { class: "field" }, h("label", { for: "cat", text: "Category" }), cat),
    h("div", { class: "field" }, h("label", { for: "desc", text: "Description" }), desc),
    h("div", { class: "field" }, h("label", { for: "price", text: "Base price (\u20B9, whole number)" }), price),
    h("label", { class: "check" }, active, "Visible in the shop"),
    h("label", { class: "check" }, custom, "Customizable (customers can design this T-shirt)"),
    chargeBox,
    h("fieldset", {}, h("legend", { text: "Colours" }), colourRows, h("button", { class: "btn secondary sm", type: "button", onclick: () => addColour() }, "Add colour")),
    h("fieldset", {}, h("legend", { text: "Sizes and stock" }), h("table", {}, h("thead", {}, h("tr", {}, h("th", { text: "Size" }), h("th", { text: "Sell?" }), h("th", { text: "Stock" }))), h("tbody", {}, sizeRows))),
    h("fieldset", {}, h("legend", { text: "Images" }),
      h("p", { class: "hint" }, "Upload the pictures in your ", h("a", { href: "https://imagekit.io/dashboard", target: "_blank", rel: "noopener", text: "ImageKit dashboard" }), " (Media Library), then paste each image URL or path here. Only images from your own ImageKit account are accepted. The first image is the main picture."),
      imageRows, h("button", { class: "btn secondary sm", type: "button", onclick: () => addImage("") }, "Add another image")),
    msg,
    h("div", { class: "row" }, save, h("button", { class: "btn secondary", type: "button", onclick: showList }, "Cancel")));

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    withBusy(save, async () => {
      showNotice(msg, "");
      const num = (el) => (el.value.trim() === "" ? NaN : Number(el.value));
      const colours = Array.from(colourRows.querySelectorAll("[data-colour]")).map((r) => { const i = r.querySelectorAll("input"); return { name: i[0].value.trim(), hex: i[1].value }; });
      const sizes = {}; SIZES.forEach((s) => { sizes[s] = { available: sizeInputs[s].av.checked, stock: num(sizeInputs[s].st) }; });
      const values = { name: name.value, categoryId: cat.value, description: desc.value, basePrice: num(price), isActive: active.checked, isCustomizable: custom.checked, customizationCharge: custom.checked ? num(charge) : 0, colours, sizes };
      const errs = validateProduct(values);
      const images = []; let badImage = false;
      imageRows.querySelectorAll("[data-image] input").forEach((i) => { if (!i.value.trim()) return; const u = normalizeImageKitUrl(i.value); if (u) { if (!images.includes(u)) images.push(u); } else badImage = true; });
      if (badImage) errs.images = "One image address is not valid. Use an image from https://ik.imagekit.io/ei6go9abfq/.";
      if (images.length > 8) errs.images = "Use at most 8 images.";
      if (Object.keys(errs).length) { showNotice(msg, Object.values(errs).join(" ")); msg.scrollIntoView({ block: "center" }); return; }
      const data = { ...values, name: values.name.trim(), description: values.description.trim(), images };
      try {
        if (editing) await updateProduct(p.id, data); else await createProduct(data);
        toast(editing ? "Product saved" : "Product created");
        await load();
      } catch (e) { showNotice(msg, dbError(e)); }
    });
  });
  clear(app).append(h("h1", { text: editing ? "Edit product" : "Add product" }), adminTabs("products"), form);
}

initLayout("admin");
requireAdmin(app).then((u) => { if (u) load(); });
