import { initLayout } from "../layout.js";
import { requireAdmin } from "../auth.js";
import { getCounts } from "../data.js";
import { adminTabs } from "../components.js";
import { $, h, clear, errorBox, dbError } from "../utils.js";

const app = $("#app");

async function load(user) {
  clear(app).append(h("h1", { text: "Admin dashboard" }), adminTabs("dash"), h("div", { class: "loading", text: "Loading..." }));
  try {
    const c = await getCounts();
    app.lastChild.replaceWith(h("div", {},
      h("div", { class: "stats" },
        h("div", { class: "stat" }, h("b", { text: String(c.products) }), "Products"),
        h("div", { class: "stat" }, h("b", { text: String(c.orders) }), "Orders"),
        h("div", { class: "stat" }, h("b", { text: String(c.pending) }), "Pending orders")),
      h("div", { class: "row" },
        h("a", { class: "btn", href: "admin-orders.html" }, "Manage orders"),
        h("a", { class: "btn secondary", href: "admin-products.html" }, "Manage products"),
        h("a", { class: "btn secondary", href: "admin-categories.html" }, "Manage categories")),
      h("p", { class: "hint", text: "Signed in as " + user.email })));
  } catch (e) { errorBox(app, dbError(e), () => load(user)); }
}

initLayout("admin");
requireAdmin(app).then((u) => { if (u) load(u); });
