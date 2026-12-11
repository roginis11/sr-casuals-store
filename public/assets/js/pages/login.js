import { initLayout } from "../layout.js";
import { getUser, login, register, logout, resetPassword, friendlyAuthError, safeNext } from "../auth.js";
import { validateRegister } from "../pricing.js";
import { $, h, clear, params, showNotice, withBusy } from "../utils.js";

const app = $("#app");
const next = safeNext(params().get("next") || "index.html");

function field(id, label, attrs = {}, hint) {
  return h("div", { class: "field" },
    h("label", { for: id, text: label }),
    h("input", { class: "input", id, name: id, ...attrs }),
    hint ? h("div", { class: "hint", text: hint }) : null,
    h("div", { class: "err", id: id + "-err", "aria-live": "polite" }));
}
const setErrors = (form, errors) => {
  form.querySelectorAll(".err").forEach((e) => (e.textContent = ""));
  for (const [k, v] of Object.entries(errors)) { const el = form.querySelector("#" + k + "-err"); if (el) el.textContent = v; }
};

function loginForm() {
  const form = h("form", { novalidate: "", class: "stack" },
    field("email", "Email", { type: "email", autocomplete: "email", required: "" }),
    field("password", "Password", { type: "password", autocomplete: "current-password", required: "" }),
    h("button", { class: "btn", type: "submit" }, "Log in"),
    h("button", { class: "btn secondary", type: "button", id: "forgot" }, "Forgot password?"));
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    withBusy(btn, async () => {
      showNotice(form, "");
      const email = form.email.value.trim(), password = form.password.value;
      const errs = {};
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = "Enter a valid email address.";
      if (!password) errs.password = "Enter your password.";
      setErrors(form, errs);
      if (Object.keys(errs).length) return;
      try { await login(email, password); location.href = next; }
      catch (err) { showNotice(form, friendlyAuthError(err)); }
    });
  });
  form.querySelector("#forgot").addEventListener("click", (ev) => withBusy(ev.currentTarget, async () => {
    showNotice(form, "");
    const email = form.email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErrors(form, { email: "Type your email above first." }); return; }
    try { await resetPassword(email); showNotice(form, "If an account exists for that email, a reset link has been sent.", "ok"); }
    catch (err) { showNotice(form, friendlyAuthError(err)); }
  }));
  return form;
}

function registerForm() {
  const form = h("form", { novalidate: "", class: "stack" },
    field("fullName", "Full name", { type: "text", autocomplete: "name", maxlength: "80", required: "" }),
    field("email", "Email", { type: "email", autocomplete: "email", required: "" }),
    field("phone", "Phone (optional)", { type: "tel", autocomplete: "tel", maxlength: "20" }),
    field("password", "Password", { type: "password", autocomplete: "new-password", required: "" }, "At least 6 characters."),
    field("password2", "Confirm password", { type: "password", autocomplete: "new-password", required: "" }),
    h("button", { class: "btn", type: "submit" }, "Create account"));
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    withBusy(btn, async () => {
      showNotice(form, "");
      const v = { fullName: form.fullName.value, email: form.email.value, phone: form.phone.value, password: form.password.value, password2: form.password2.value };
      const errs = validateRegister(v);
      setErrors(form, errs);
      if (Object.keys(errs).length) return;
      try { await register(v); location.href = next; }
      catch (err) { showNotice(form, friendlyAuthError(err)); }
    });
  });
  return form;
}

async function start() {
  const user = await getUser();
  if (user) {
    clear(app).append(h("div", { class: "stack" }, h("h1", { text: "You are logged in" }), h("p", { text: "Signed in as " + user.email }),
      h("div", { class: "row" }, h("a", { class: "btn", href: next }, "Continue"),
        h("button", { class: "btn secondary", type: "button", onclick: async () => { await logout(); location.reload(); } }, "Log out"))));
    return;
  }
  const box = h("div", {});
  const tabBtn = (key, text) => h("button", { class: "chip", type: "button", "aria-pressed": "false", "data-tab": key, onclick: () => show(key) }, text);
  const tabs = h("div", { class: "chips", role: "group", "aria-label": "Login or register" }, tabBtn("login", "Log in"), tabBtn("register", "Create account"));
  function show(key) {
    tabs.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.tab === key ? "true" : "false"));
    clear(box).append(key === "login" ? loginForm() : registerForm());
  }
  clear(app).append(h("div", { style: "max-width:440px;margin:0 auto" }, h("h1", { text: "Welcome" }), tabs, box));
  show(params().get("tab") === "register" ? "register" : "login");
}

initLayout("login");
start();
