import { initLayout } from "../layout.js";
import { requireAdmin } from "../auth.js";
import { getCounts, getAllOrders } from "../data.js";
import { adminTabs } from "../components.js";
import { $, h, clear, errorBox, dbError } from "../utils.js";

const app = $("#app");

async function load(user) {
  clear(app).append(
    h("section", { class: "admin-welcome" },
      h("div", { class: "admin-eyebrow", text: "SR CASUALS · STORE MANAGEMENT" }),
      h("h1", { text: "Admin dashboard" }),
      h("p", { class: "muted", text: "A clear overview of your store, products and customer orders." })
    ),
    adminTabs("dash"),
    h("div", { class: "loading", text: "Loading store overview..." })
  );
  try {
    const [c, orders] = await Promise.all([getCounts(), getAllOrders()]);
    const stat = (value, label, detail, icon) => h("article", { class: "stat admin-stat" },
      h("span", { class: "admin-stat-icon", "aria-hidden": "true", text: icon }),
      h("b", { text: String(value) }),
      h("strong", { text: label }),
      h("small", { class: "muted", text: detail })
    );
    const quick = (href, title, description, symbol) => h("a", { class: "admin-action", href },
      h("span", { class: "admin-action-icon", "aria-hidden": "true", text: symbol }),
      h("span", {}, h("strong", { text: title }), h("small", { class: "muted", text: description })),
      h("span", { class: "admin-action-arrow", "aria-hidden": "true", text: "↗" })
    );
    app.lastChild.replaceWith(
      h("section", { class: "stats admin-stats", "aria-label": "Store statistics" },
        stat(c.products, "Products", "In your catalogue", "▦"),
        stat(c.orders, "Total orders", "Customer orders received", "▤"),
        stat(c.pending, "Pending orders", "Waiting for your attention", "◷")
      ),
      h("section", { class: "admin-chart-section", "aria-label": "Order status overview" },
        h("div", { class: "admin-section-heading" },
          h("h2", { text: "Order status overview" }),
          h("p", { class: "muted", text: "A live breakdown of customer orders by their current status." })
        ),
        (() => {
          const statuses = ["Pending", "Confirmed", "Processing", "Shipped", "Delivered", "Cancelled"];
          const total = orders.length;
          const rows = statuses.map((status) => {
            const count = orders.filter((order) => order.status === status).length;
            const percent = total ? Math.round((count / total) * 100) : 0;
            return h("div", { class: "status-chart-row" },
              h("div", { class: "status-chart-meta" },
                h("span", { class: "status-chart-label", text: status }),
                h("strong", { text: String(count) })
              ),
              h("div", { class: "status-chart-track", role: "img", "aria-label": `${status}: ${count} orders (${percent}%)` },
                h("span", { class: "status-chart-fill status-" + status.toLowerCase(), style: `width:${percent}%` })
              )
            );
          });
          return h("div", { class: "admin-status-chart" },
            h("div", { class: "status-chart-total" },
              h("strong", { text: String(total) }),
              h("span", { class: "muted", text: "Total orders" })
            ),
            ...rows
          );
        })()
      ),
      h("section", { class: "admin-quick-section" },
        h("div", { class: "admin-section-heading" }, h("h2", { text: "Quick actions" }), h("p", { class: "muted", text: "Manage the important parts of your store." })),
        h("div", { class: "admin-actions" },
          quick("admin-orders.html", "Manage orders", "Review and update customer orders", "▤"),
          quick("admin-products.html", "Manage products", "Add products, prices and stock", "▦"),
          quick("admin-categories.html", "Manage categories", "Organise your shop collections", "◫")
        )
      ),
      h("p", { class: "admin-account muted", text: "Signed in as " + user.email })
    );
  } catch (e) { errorBox(app, dbError(e), () => load(user)); }
}

initLayout("admin");
requireAdmin(app).then((u) => { if (u) load(u); });
