/*
  SR CASUALS - small DOM helpers. Text is always inserted with textContent
  (never innerHTML), so user-supplied text cannot inject HTML or scripts.
*/
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

// h("div", { class: "x", onclick: fn }, "text", childNode, ...)
export function h(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (k === "value") node.value = v;
    else if (k === "checked") node.checked = !!v;
    else if (k === "disabled") node.disabled = !!v;
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return node;
}

export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

export function formatPrice(n) {
  const v = Number(n) || 0;
  return "\u20B9" + v.toLocaleString("en-IN");
}

export function toDate(ts) {
  if (!ts) return new Date();
  if (typeof ts.toDate === "function") return ts.toDate();
  return new Date(ts);
}
export function formatDate(ts) {
  return toDate(ts).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function slugify(text) {
  return String(text).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

export function debounce(fn, ms = 250) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export function params() { return new URLSearchParams(location.search); }

export function toast(message, type = "info") {
  let box = document.getElementById("toasts");
  if (!box) { box = h("div", { id: "toasts", "aria-live": "polite" }); document.body.append(box); }
  const t = h("div", { class: "toast" + (type === "error" ? " error" : ""), text: message });
  box.append(t);
  setTimeout(() => t.remove(), type === "error" ? 6000 : 3000);
}

// A notice box inside a container (replaces earlier content of that notice)
export function showNotice(container, message, type = "error") {
  const old = container.querySelector(":scope > .notice[data-auto]");
  if (old) old.remove();
  if (!message) return;
  container.prepend(h("div", { class: "notice " + type, "data-auto": "1", role: type === "error" ? "alert" : "status", text: message }));
}

export function loading(container, text = "Loading...") {
  clear(container).append(h("div", { class: "loading", text }));
}
export function empty(container, text, linkText, href) {
  clear(container).append(h("div", { class: "empty" }, h("p", { text }), linkText ? h("a", { class: "btn", href }, linkText) : null));
}
export function errorBox(container, text, retry) {
  clear(container).append(h("div", { class: "notice error", role: "alert" }, h("p", { text }), retry ? h("button", { class: "btn secondary sm", type: "button", onclick: retry }, "Try again") : null));
}

// Disable a button while an async action runs; prevents double taps.
export async function withBusy(btn, fn) {
  if (btn.disabled) return;
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Please wait...";
  try { return await fn(); }
  finally { btn.disabled = false; btn.textContent = label; }
}

// Only allow images we created (data URLs) or ImageKit https URLs.
export function safeImageSrc(src) {
  if (typeof src !== "string") return "";
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src)) return src;
  if (src.startsWith("https://ik.imagekit.io/")) return src;
  return "";
}

// Friendly message for Firestore/Firebase errors
export function dbError(err) {
  const code = err && err.code ? String(err.code) : "";
  if (code.includes("permission-denied")) return "You do not have permission to do that.";
  if (code.includes("unavailable") || code.includes("network")) return "Network problem. Check your internet connection and try again.";
  if (code.includes("failed-precondition")) return "This action needs a database index or the data changed. Try again.";
  if (err && err.userMessage) return err.userMessage;
  return "Something went wrong. Please try again.";
}
