/*
  SR CASUALS - header, navigation and footer shared by every page.
  The "Admin" link is only shown to admins as a convenience. It is not a
  security check: Firestore rules protect the data.
*/
import { getUser, isAdmin, logout } from "./auth.js";
import { countCartLines } from "./data.js";
import { h, clear, toast } from "./utils.js";

export async function initLayout(active) {
  const header = document.getElementById("site-header");
  const footer = document.getElementById("site-footer");
  if (footer) {
    clear(footer).append(
      h("footer", { class: "site-footer" }, h("div", { class: "wrap row between" },
        h("div", {}, h("strong", { text: "SR CASUALS" }), " \u2013 STYLE THAT SPEAKS.", h("br"), h("span", { class: "muted", text: "Cash on Delivery only." })),
        h("div", { class: "muted", text: "\u00A9 " + new Date().getFullYear() + " SR CASUALS" })))
    );
  }
  if (!header) return;

  const link = (href, text, key) => h("li", {}, h("a", { href, "aria-current": active === key ? "page" : null }, text));
  const ul = h("ul", {});
  ul.append(link("index.html", "Home", "home"), link("shop.html", "Shop", "shop"), link("shop.html?category=custom", "Custom T-shirts", "custom"));
  const cartA = h("a", { href: "cart.html", "aria-current": active === "cart" ? "page" : null }, "Cart");
  const cartBadge = h("span", { class: "badge hidden", "aria-label": "items in cart" });
  cartA.append(cartBadge);
  ul.append(h("li", {}, cartA));

  const nav = h("nav", { class: "nav", id: "siteNav", "aria-label": "Main menu" }, ul);
  const btn = h("button", { class: "menu-btn", type: "button", "aria-expanded": "false", "aria-controls": "siteNav" }, "Menu");
  btn.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  });

  clear(header).append(
    h("header", { class: "site-header" }, h("div", { class: "wrap header-row" },
      h("a", { class: "brand", href: "index.html", "aria-label": "SR CASUALS home" },
        h("img", { src: "assets/img/logo-header.png", alt: "SR CASUALS", width: "80", height: "45" })),
      btn, nav))
  );

  // Account links depend on login state
  try {
    const user = await getUser();
    if (user) {
      ul.append(link("orders.html", "My orders", "orders"), link("profile.html", "Profile", "profile"));
      if (await isAdmin(user)) ul.append(link("admin.html", "Admin", "admin"));
      const out = h("button", { class: "link", type: "button" }, "Logout");
      out.addEventListener("click", async () => {
        try { await logout(); location.href = "index.html"; } catch (e) { toast("Could not log out. Try again.", "error"); }
      });
      ul.append(h("li", {}, out));
      try {
        const n = await countCartLines(user.uid);
        if (n > 0) { cartBadge.textContent = String(n); cartBadge.classList.remove("hidden"); }
      } catch (e) { /* cart count is optional */ }
    } else {
      ul.append(link("login.html", "Login / Register", "login"));
    }
  } catch (e) {
    ul.append(link("login.html", "Login / Register", "login"));
  }
}

export function refreshCartBadge(count) {
  const b = document.querySelector("#site-header .badge");
  if (!b) return;
  if (count > 0) { b.textContent = String(count); b.classList.remove("hidden"); } else b.classList.add("hidden");
}
