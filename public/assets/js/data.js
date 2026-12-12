/*
  SR CASUALS - all Firestore reads/writes live here.
  Query rules to remember (Firestore rules are not filters):
   - public product/category queries MUST include where("isActive","==",true)
   - customer order queries MUST include where("userId","==",uid)
  No composite indexes are needed because every query uses one filter only and
  sorting is done in the browser.
*/
import {
  db, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where,
  serverTimestamp, writeBatch, runTransaction, getCountFromServer
} from "./firebase.js";
import { SIZES, LIMITS, NEXT_STATUS } from "./config.js";
import { sizeStock, orderTotals, lineTotal } from "./pricing.js";

function fail(message) { const e = new Error(message); e.userMessage = message; return e; }
const ms = (ts) => (ts && typeof ts.toMillis === "function" ? ts.toMillis() : Date.now());
const withId = (d) => ({ id: d.id, ...d.data() });

/* ---------------- categories ---------------- */
export async function getActiveCategories() {
  const snap = await getDocs(query(collection(db, "categories"), where("isActive", "==", true)));
  return snap.docs.map(withId).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
}
export async function getAllCategories() { // admin
  const snap = await getDocs(collection(db, "categories"));
  return snap.docs.map(withId).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
}
export async function saveCategory(id, { name, sortOrder, isActive }) {
  await setDoc(doc(db, "categories", id), { name, slug: id, sortOrder, isActive });
}
export async function deleteCategory(id) { await deleteDoc(doc(db, "categories", id)); }

/* ---------------- products ---------------- */
export async function getActiveProducts() {
  const snap = await getDocs(query(collection(db, "products"), where("isActive", "==", true)));
  return snap.docs.map(withId).sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
}
export async function getAllProducts() { // admin
  const snap = await getDocs(collection(db, "products"));
  return snap.docs.map(withId).sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
}
export async function getProduct(id) {
  try {
    const snap = await getDoc(doc(db, "products", id));
    return snap.exists() ? withId(snap) : null;
  } catch (err) {
    if (err && String(err.code).includes("permission-denied")) return null; // inactive products are hidden by the rules
    throw err;
  }
}
export async function createProduct(data) {
  const ref = doc(collection(db, "products"));
  await setDoc(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return ref.id;
}
export async function updateProduct(id, data) {
  await updateDoc(doc(db, "products", id), { ...data, updatedAt: serverTimestamp() });
}
export async function deleteProduct(id) { await deleteDoc(doc(db, "products", id)); }

/* ---------------- profile ---------------- */
export async function getProfile(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists() ? snap.data() : null;
}
export async function saveProfile(uid, { fullName, phone, defaultAddress }) {
  const data = { fullName: fullName.trim() };
  data.phone = (phone || "").trim();
  if (defaultAddress) data.defaultAddress = defaultAddress;
  await updateDoc(doc(db, "users", uid), data);
}

/* ---------------- cart: users/{uid}/cartItems ---------------- */
const cartCol = (uid) => collection(db, "users", uid, "cartItems");

export async function getCart(uid) {
  const snap = await getDocs(cartCol(uid));
  return snap.docs.map(withId).sort((a, b) => ms(a.addedAt) - ms(b.addedAt));
}
export async function countCartLines(uid) {
  const snap = await getCountFromServer(cartCol(uid));
  return snap.data().count;
}

const lineId = (productId, colour, size) =>
  `${productId}__${colour.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 20)}__${size}`;

// Plain (not customized) item: same product/colour/size increases the quantity.
export async function addPlainToCart(uid, product, colour, size, quantity) {
  if (!SIZES.includes(size)) throw fail("Choose a size.");
  const stock = sizeStock(product, size);
  if (stock <= 0) throw fail("That size is out of stock.");
  const id = lineId(product.id, colour, size);
  const ref = doc(cartCol(uid), id);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    const q = Math.min(existing.data().quantity + quantity, LIMITS.maxQty, stock);
    await updateDoc(ref, { quantity: q, unitPrice: product.basePrice });
    return;
  }
  const lines = await countCartLines(uid);
  if (lines >= LIMITS.maxCartLines) throw fail(`Your cart can hold up to ${LIMITS.maxCartLines} different items. Place an order or remove something first.`);
  const item = {
    productId: product.id, productName: product.name, colour, size,
    quantity: Math.min(quantity, stock), unitPrice: product.basePrice, isCustom: false, addedAt: serverTimestamp()
  };
  if (product.images && product.images[0]) item.imageUrl = product.images[0];
  await setDoc(ref, item);
}

// Customized item: always its own line. design = saved design data (see customizer.js)
export async function addCustomToCart(uid, product, colour, size, quantity, design) {
  const stock = sizeStock(product, size);
  if (stock <= 0) throw fail("That size is out of stock.");
  if (!product.isCustomizable) throw fail("This product cannot be customized.");
  const lines = await countCartLines(uid);
  if (lines >= LIMITS.maxCartLines) throw fail(`Your cart can hold up to ${LIMITS.maxCartLines} different items.`);
  const ref = doc(cartCol(uid));
  await setDoc(ref, {
    productId: product.id, productName: product.name, colour, size,
    quantity: Math.min(quantity, stock), unitPrice: product.basePrice,
    isCustom: true, customizationCharge: product.customizationCharge || 0,
    design, addedAt: serverTimestamp()
  });
}

export async function setCartQuantity(uid, itemId, quantity) {
  await updateDoc(doc(cartCol(uid), itemId), { quantity });
}
export async function removeCartItem(uid, itemId) { await deleteDoc(doc(cartCol(uid), itemId)); }

/* ---------------- placing an order ---------------- */
export function makeOrderNumber() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
  return `SRC-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${rand}`;
}
export function newOrderRef() { return doc(collection(db, "orders")); }

/*
  Re-reads every product, checks it is still active, the size is in stock and
  uses the CURRENT price (cart prices are never trusted). Saves the order and
  all its items in ONE batch (required by firestore.rules) and removes the
  cart items in the same batch, so the cart is cleared only if the order saved.
*/
export async function placeOrder({ user, orderRef, orderNumber, contact, address, cartItems }) {
  if (!cartItems.length) throw fail("Your cart is empty.");
  if (cartItems.length > LIMITS.maxCartLines) throw fail(`An order can have up to ${LIMITS.maxCartLines} items.`);

  const ids = [...new Set(cartItems.map((c) => c.productId))];
  const products = {};
  await Promise.all(ids.map(async (pid) => { products[pid] = await getProduct(pid); }));

  const need = {};
  const lines = [];
  for (const c of cartItems) {
    const p = products[c.productId];
    if (!p || !p.isActive) throw fail(`"${c.productName}" is no longer available. Remove it from your cart.`);
    if (!p.colours || !p.colours.some((x) => x.name === c.colour)) throw fail(`The colour "${c.colour}" of "${c.productName}" is no longer available. Remove it from your cart.`);
    const key = c.productId + "|" + c.size;
    need[key] = (need[key] || 0) + c.quantity;
    if (sizeStock(p, c.size) < need[key]) throw fail(`Not enough stock for "${c.productName}" in size ${c.size}. Please change the quantity.`);
    if (c.isCustom && !p.isCustomizable) throw fail(`"${c.productName}" can no longer be customized. Remove it from your cart.`);
    const charge = c.isCustom ? (p.customizationCharge || 0) : 0;
    lines.push({ cart: c, unitPrice: p.basePrice, customizationCharge: charge, quantity: c.quantity, product: p });
  }

  const totals = orderTotals(lines);
  const batch = writeBatch(db);
  batch.set(orderRef, {
    userId: user.uid,
    orderNumber,
    status: "Pending",
    customer: { fullName: contact.fullName.trim(), phone: contact.phone.trim(), email: user.email },
    shippingAddress: {
      line1: address.line1.trim(), line2: (address.line2 || "").trim(),
      city: address.city.trim(), state: address.state.trim(), pincode: address.pincode.trim()
    },
    paymentMethod: "COD",
    itemsSubtotal: totals.itemsSubtotal,
    customizationTotal: totals.customizationTotal,
    deliveryCharge: 0,
    total: totals.total,
    stockDeducted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  for (const l of lines) {
    const item = {
      productId: l.cart.productId, productName: l.product.name, colour: l.cart.colour, size: l.cart.size,
      quantity: l.quantity, unitPrice: l.unitPrice, customizationCharge: l.customizationCharge,
      lineTotal: lineTotal(l.unitPrice, l.customizationCharge, l.quantity), isCustom: !!l.cart.isCustom
    };
    if (l.product.images && l.product.images[0]) item.imageUrl = l.product.images[0];
    if (l.cart.isCustom && l.cart.design) item.design = l.cart.design;
    batch.set(doc(collection(orderRef, "items")), item);
    batch.delete(doc(cartCol(user.uid), l.cart.id));
  }
  try {
    await batch.commit();
  } catch (err) {
    // A retry after a lost response: if the order already exists, treat it as success.
    try {
      const again = await getDoc(orderRef);
      if (again.exists()) return { orderId: orderRef.id, orderNumber, total: totals.total };
    } catch (e) { /* ignore */ }
    throw err;
  }
  return { orderId: orderRef.id, orderNumber, total: totals.total };
}

/* ---------------- orders (customer) ---------------- */
export async function getMyOrders(uid) {
  const snap = await getDocs(query(collection(db, "orders"), where("userId", "==", uid)));
  return snap.docs.map(withId).sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
}
export async function getOrderItems(orderId) {
  const snap = await getDocs(collection(db, "orders", orderId, "items"));
  return snap.docs.map(withId);
}

/* ---------------- orders (admin) ---------------- */
export async function getAllOrders() {
  const snap = await getDocs(collection(db, "orders"));
  return snap.docs.map(withId).sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
}

export async function getCounts() {
  const [p, o, pend] = await Promise.all([
    getCountFromServer(collection(db, "products")),
    getCountFromServer(collection(db, "orders")),
    getCountFromServer(query(collection(db, "orders"), where("status", "==", "Pending")))
  ]);
  return { products: p.data().count, orders: o.data().count, pending: pend.data().count };
}

/*
  Compare the order with what is in the shop NOW. Used by the admin before
  confirming: price changes, inactive/deleted products and low stock.
*/
export async function checkOrderItems(items) {
  const ids = [...new Set(items.map((i) => i.productId))];
  const products = {};
  await Promise.all(ids.map(async (pid) => {
    const s = await getDoc(doc(db, "products", pid));
    products[pid] = s.exists() ? withId(s) : null;
  }));
  const need = {};
  for (const i of items) need[i.productId + "|" + i.size] = (need[i.productId + "|" + i.size] || 0) + i.quantity;
  return items.map((i) => {
    const p = products[i.productId];
    const stock = p ? sizeStock(p, i.size) : 0;
    return {
      item: i,
      exists: !!p,
      active: !!p && !!p.isActive,
      currentPrice: p ? p.basePrice : null,
      currentCharge: p ? (p.customizationCharge || 0) : null,
      priceChanged: !!p && (p.basePrice !== i.unitPrice || (i.isCustom && (p.customizationCharge || 0) !== i.customizationCharge)),
      stock,
      needed: need[i.productId + "|" + i.size],
      stockOk: !!p && stock >= need[i.productId + "|" + i.size]
    };
  });
}

/*
  Change an order's status. In ONE transaction:
   - Pending -> Confirmed: stock is deducted (once; stockDeducted flag).
   - Cancelled before Shipped: stock is restored if it was deducted (once).
  Other changes only change the status.
*/
export async function changeOrderStatus(orderId, newStatus, options = {}) {
  const orderRef = doc(db, "orders", orderId);
  const itemsSnap = await getDocs(collection(orderRef, "items"));
  const items = itemsSnap.docs.map((d) => d.data());

  if (!items.length && newStatus === "Confirmed") {
    throw fail("This order has no items and cannot be confirmed.");
  }

  const acceptPriceChange = options.acceptPriceChange === true;

  await runTransaction(db, async (tx) => {
    const oSnap = await tx.get(orderRef);
    if (!oSnap.exists()) throw fail("Order not found.");

    const o = oSnap.data();

    if (!(NEXT_STATUS[o.status] || []).includes(newStatus)) {
      throw fail(`An order that is ${o.status} cannot be changed to ${newStatus}.`);
    }

    const deduct = newStatus === "Confirmed" && !o.stockDeducted;
    const restore = newStatus === "Cancelled" && o.stockDeducted === true;

    const changes = {};
    if (deduct || restore) {
      const sign = deduct ? -1 : 1;

      for (const i of items) {
        if (!i.productId || !i.size || !Number.isInteger(i.quantity) || i.quantity < 1) {
          throw fail("An order item contains invalid product, size, or quantity data.");
        }

        changes[i.productId] = changes[i.productId] || {};
        changes[i.productId][i.size] =
          (changes[i.productId][i.size] || 0) + sign * i.quantity;
      }
    }

    const pids = [...new Set([
      ...items.map((i) => i.productId),
      ...Object.keys(changes)
    ])];

    const pSnaps = [];
    for (const pid of pids) {
      pSnaps.push(await tx.get(doc(db, "products", pid)));
    }

    const productMap = new Map(pids.map((pid, idx) => [pid, pSnaps[idx]]));

    if (deduct) {
      for (const i of items) {
        const snap = productMap.get(i.productId);

        if (!snap || !snap.exists()) {
          throw fail("A product in this order no longer exists. Cannot confirm.");
        }

        const p = snap.data();

        if (p.isActive !== true) {
          throw fail(`"${p.name || i.productName}" is no longer active. Cannot confirm.`);
        }

        if (!p.sizes?.[i.size] || p.sizes[i.size].available !== true) {
          throw fail(`Size ${i.size} of "${p.name || i.productName}" is unavailable.`);
        }

        if (i.isCustom && p.isCustomizable !== true) {
          throw fail(`"${p.name || i.productName}" can no longer be customized.`);
        }

        const currentPrice = p.basePrice;
        const currentCharge = p.customizationCharge || 0;
        const priceChanged =
          currentPrice !== i.unitPrice ||
          (i.isCustom && currentCharge !== i.customizationCharge);

        if (priceChanged && !acceptPriceChange) {
          throw fail("The product price changed. Review the latest price and explicitly accept the difference before confirming.");
        }
      }
    }

    const writes = [];

    for (const pid of Object.keys(changes)) {
      const snap = productMap.get(pid);

      if (!snap || !snap.exists()) {
        if (deduct) {
          throw fail("A product in this order no longer exists. Cannot confirm.");
        }
        continue;
      }

      const p = snap.data();
      const upd = {};

      for (const [size, delta] of Object.entries(changes[pid])) {
        const cur = Number.isInteger(p.sizes?.[size]?.stock)
          ? p.sizes[size].stock
          : 0;

        if (deduct && p.sizes?.[size]?.available !== true) {
          throw fail(`Size ${size} of "${p.name}" is unavailable.`);
        }

        const next = cur + delta;

        if (next < 0) {
          throw fail(`Not enough stock for "${p.name}" size ${size} (have ${cur}).`);
        }

        upd[`sizes.${size}.stock`] = next;
      }

      upd.updatedAt = serverTimestamp();
      writes.push([snap.ref, upd]);
    }

    for (const [ref, upd] of writes) {
      tx.update(ref, upd);
    }

    tx.update(orderRef, {
      status: newStatus,
      stockDeducted: deduct ? true : restore ? false : (o.stockDeducted === true),
      updatedAt: serverTimestamp()
    });
  });
}
