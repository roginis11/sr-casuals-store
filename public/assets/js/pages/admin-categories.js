import { initLayout } from "../layout.js";
import { requireAdmin } from "../auth.js";
import { getAllCategories, getAllProducts, saveCategory, deleteCategory } from "../data.js";
import { adminTabs } from "../components.js";
import { STANDARD_CATEGORIES } from "../config.js";
import { $, h, clear, slugify, toast, errorBox, loading, dbError, showNotice, withBusy } from "../utils.js";

const app = $("#app");

async function load() {
  loading(app);
  let cats, products;
  try { [cats, products] = await Promise.all([getAllCategories(), getAllProducts()]); }
  catch (e) { errorBox(app, dbError(e), load); return; }
  const used = {}; products.forEach((p) => { used[p.categoryId] = (used[p.categoryId] || 0) + 1; });

  const msg = h("div", {});
  const missing = STANDARD_CATEGORIES.filter((s) => !cats.some((c) => c.id === s.id));
  const rows = cats.map((c) => {
    const name = h("input", { class: "input", value: c.name, maxlength: "40", "aria-label": "Name of " + c.name });
    const order = h("input", { class: "input", type: "number", value: String(c.sortOrder || 0), style: "width:80px", "aria-label": "Order" });
    const active = h("input", { type: "checkbox", checked: c.isActive, "aria-label": "Visible" });
    const save = h("button", { class: "btn sm", type: "button" }, "Save");
    save.addEventListener("click", () => withBusy(save, async () => {
      const n = name.value.trim();
      if (!n) { showNotice(msg, "Name cannot be empty."); return; }
      try { await saveCategory(c.id, { name: n, sortOrder: Math.round(Number(order.value) || 0), isActive: active.checked }); toast("Saved"); } catch (e) { showNotice(msg, dbError(e)); }
    }));
    const del = h("button", { class: "btn danger sm", type: "button" }, "Delete");
    del.addEventListener("click", () => withBusy(del, async () => {
      if (used[c.id]) { showNotice(msg, `"${c.name}" is used by ${used[c.id]} product(s). Move or delete those products first, or just hide the category.`); return; }
      if (!confirm(`Delete the category "${c.name}"?`)) return;
      try { await deleteCategory(c.id); toast("Deleted"); await load(); } catch (e) { showNotice(msg, dbError(e)); }
    }));
    return h("tr", {}, h("td", {}, name, h("div", { class: "hint", text: "id: " + c.id + " \u00B7 " + (used[c.id] || 0) + " product(s)" })), h("td", {}, order), h("td", {}, h("label", { class: "check" }, active, "Visible")), h("td", {}, h("div", { class: "row" }, save, del)));
  });

  const newName = h("input", { class: "input", maxlength: "40", placeholder: "New category name", "aria-label": "New category name" });
  const add = h("button", { class: "btn", type: "button" }, "Add category");
  add.addEventListener("click", () => withBusy(add, async () => {
    const n = newName.value.trim(); const id = slugify(n);
    if (!n || !id) { showNotice(msg, "Enter a category name."); return; }
    if (cats.some((c) => c.id === id)) { showNotice(msg, "A category with that name already exists."); return; }
    try { await saveCategory(id, { name: n, sortOrder: cats.length + 1, isActive: true }); toast("Added"); await load(); } catch (e) { showNotice(msg, dbError(e)); }
  }));

  clear(app).append(h("h1", { text: "Categories" }), adminTabs("categories"), msg);
  if (missing.length) {
    const seed = h("button", { class: "btn secondary", type: "button" }, "Create standard categories (" + missing.map((m) => m.name).join(", ") + ")");
    seed.addEventListener("click", () => withBusy(seed, async () => {
      try { for (const m of missing) await saveCategory(m.id, { name: m.name, sortOrder: m.sortOrder, isActive: true }); toast("Created"); await load(); } catch (e) { showNotice(msg, dbError(e)); }
    }));
    app.append(h("div", { class: "notice" }, h("p", { text: "The standard categories are Men's, Women's, Unisex and Custom T-shirts." }), seed));
  }
  app.append(
    cats.length ? h("div", { class: "tablewrap" }, h("table", {}, h("thead", {}, h("tr", {}, h("th", { text: "Name" }), h("th", { text: "Order" }), h("th", { text: "Shown" }), h("th", { text: "Actions" }))), h("tbody", {}, rows))) : h("p", { class: "muted", text: "No categories yet." }),
    h("h2", { style: "margin-top:20px", text: "Add a category" }), h("div", { class: "row" }, newName, add));
}

initLayout("admin");
requireAdmin(app).then((u) => { if (u) load(); });
