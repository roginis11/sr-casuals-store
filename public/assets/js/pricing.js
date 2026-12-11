/*
  SR CASUALS - pure helper functions (no browser or Firebase code here, so they
  can be unit tested with Node). Prices are whole rupees on purpose: this avoids
  decimal rounding problems and matches the Firestore rule that checks totals.
*/
import { SIZES, LIMITS } from "./config.js";

export function isWholeNumber(n) {
  return typeof n === "number" && Number.isFinite(n) && Number.isInteger(n);
}

export function lineTotal(unitPrice, customizationCharge, quantity) {
  return (unitPrice + customizationCharge) * quantity;
}

// lines: [{ unitPrice, customizationCharge, quantity }]
export function orderTotals(lines) {
  let itemsSubtotal = 0;
  let customizationTotal = 0;
  for (const l of lines) {
    itemsSubtotal += l.unitPrice * l.quantity;
    customizationTotal += (l.customizationCharge || 0) * l.quantity;
  }
  const deliveryCharge = 0;
  return { itemsSubtotal, customizationTotal, deliveryCharge, total: itemsSubtotal + customizationTotal + deliveryCharge };
}

export function sizeStock(product, size) {
  const s = product && product.sizes && product.sizes[size];
  if (!s || !s.available) return 0;
  return Number.isInteger(s.stock) && s.stock > 0 ? s.stock : 0;
}

export function totalStock(product) {
  return SIZES.reduce((sum, s) => sum + sizeStock(product, s), 0);
}

export function stockLabel(product) {
  const t = totalStock(product);
  if (t <= 0) return "Out of stock";
  if (t <= LIMITS.lowStock) return "Low stock";
  return "In stock";
}

export function clampQty(q) {
  const n = Math.floor(Number(q));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(n, LIMITS.maxQty);
}

export function matchesSearch(product, text) {
  const t = String(text || "").trim().toLowerCase();
  if (!t) return true;
  return String(product.name || "").toLowerCase().includes(t);
}

/* ---------- form validation (returns an object of field -> message) ---------- */

export function validateCheckout(v) {
  const e = {};
  const name = (v.fullName || "").trim();
  const phone = (v.phone || "").trim();
  const digits = phone.replace(/[^0-9]/g, "");
  if (name.length < 2 || name.length > 80) e.fullName = "Enter your full name (2 to 80 characters).";
  if (!/^[0-9 +()-]+$/.test(phone) || digits.length < 10 || digits.length > 15 || phone.length > 20) e.phone = "Enter a valid phone number (10 to 15 digits).";
  if (!(v.line1 || "").trim() || v.line1.trim().length > 120) e.line1 = "Enter your house / street address.";
  if ((v.line2 || "").length > 120) e.line2 = "Address line 2 is too long.";
  if (!(v.city || "").trim() || v.city.trim().length > 60) e.city = "Enter your city.";
  if (!(v.state || "").trim() || v.state.trim().length > 60) e.state = "Enter your state.";
  if (!/^[0-9]{6}$/.test((v.pincode || "").trim())) e.pincode = "Enter a 6-digit PIN code.";
  return e;
}

export function validateProfile(v) {
  const e = {};
  const name = (v.fullName || "").trim();
  const phone = (v.phone || "").trim();
  if (name.length < 1 || name.length > 80) e.fullName = "Enter your name (1 to 80 characters).";
  if (phone && (!/^[0-9 +()-]+$/.test(phone) || phone.length > 20)) e.phone = "Enter a valid phone number.";
  return e;
}

export function validateRegister(v) {
  const e = {};
  if ((v.fullName || "").trim().length < 2 || v.fullName.trim().length > 80) e.fullName = "Enter your name (2 to 80 characters).";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((v.email || "").trim())) e.email = "Enter a valid email address.";
  if ((v.password || "").length < 6) e.password = "Password must be at least 6 characters.";
  if (v.password !== v.password2) e.password2 = "Passwords do not match.";
  if (v.phone && (!/^[0-9 +()-]+$/.test(v.phone.trim()) || v.phone.trim().length > 20)) e.phone = "Enter a valid phone number.";
  return e;
}

// v: values from the admin product form
export function validateProduct(v) {
  const e = {};
  if (!(v.name || "").trim() || v.name.trim().length > 100) e.name = "Enter a product name (up to 100 characters).";
  if (!v.categoryId) e.categoryId = "Choose a category.";
  if (!isWholeNumber(v.basePrice) || v.basePrice < 0 || v.basePrice > 1000000) e.basePrice = "Enter the base price as a whole number of rupees.";
  if (v.isCustomizable) {
    if (!isWholeNumber(v.customizationCharge) || v.customizationCharge < 0 || v.customizationCharge > 1000000) e.customizationCharge = "Enter the customization charge as a whole number (0 or more).";
  }
  if ((v.description || "").length > 2000) e.description = "Description is too long (2000 characters).";
  if (!Array.isArray(v.colours) || v.colours.length < 1) e.colours = "Add at least one colour.";
  else {
    const names = new Set();
    for (const c of v.colours) {
      if (!c.name || !c.name.trim() || c.name.length > 30 || !/^#[0-9a-fA-F]{6}$/.test(c.hex || "")) { e.colours = "Each colour needs a name (up to 30 characters) and a colour."; break; }
      const k = c.name.trim().toLowerCase();
      if (names.has(k)) { e.colours = "Colour names must be different."; break; }
      names.add(k);
    }
  }
  let anySize = false;
  for (const s of SIZES) {
    const d = (v.sizes || {})[s];
    if (!d) { e.sizes = "Size data is missing."; break; }
    if (!isWholeNumber(d.stock) || d.stock < 0 || d.stock > 100000) { e.sizes = "Stock must be a whole number (0 or more) for every size."; break; }
    if (d.available) anySize = true;
  }
  if (!e.sizes && !anySize) e.sizes = "Make at least one size available.";
  return e;
}
