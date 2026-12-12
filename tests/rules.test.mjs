/*
  Firestore Security Rules tests - run against the Firebase EMULATOR.
  STATUS: written but NOT YET RUN by the author (the build environment had no
  internet / emulator). Run them on a computer, or a phone terminal if it works:
      cd tests && npm install && npm test
  Needs Node.js and Java (the Firestore emulator uses Java).
*/
import { readFileSync } from "node:fs";
import { before, after, beforeEach, describe, it } from "node:test";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, writeBatch, serverTimestamp } from "firebase/firestore";

let env;
const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");

before(async () => { env = await initializeTestEnvironment({ projectId: "sr-casuals-test", firestore: { rules } }); });
after(async () => { await env.cleanup(); });

const guest = () => env.unauthenticatedContext().firestore();
const user = (uid) => env.authenticatedContext(uid, { email: uid + "@test.local" }).firestore();

const sizes = { S: { available: true, stock: 5 }, M: { available: true, stock: 3 }, L: { available: true, stock: 0 }, XL: { available: true, stock: 0 }, XXL: { available: true, stock: 0 } };
const product = (over = {}) => ({ name: "Tee", categoryId: "mens", basePrice: 499, isActive: true, isCustomizable: false, customizationCharge: 0, colours: [{ name: "Black", hex: "#111111" }], sizes, images: [], ...over });
const order = (uid, over = {}) => ({ userId: uid, orderNumber: "SRC-TEST-0001", status: "Pending", customer: { fullName: "A", phone: "9876543210", email: uid + "@test.local" },
  shippingAddress: { line1: "x", line2: "", city: "c", state: "s", pincode: "636001" }, paymentMethod: "COD", itemsSubtotal: 998, customizationTotal: 0, deliveryCharge: 0, total: 998,
  stockDeducted: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...over });
const item = (over = {}) => ({ productId: "p1", productName: "Tee", colour: "Black", size: "M", quantity: 2, unitPrice: 499, customizationCharge: 0, lineTotal: 998, isCustom: false, ...over });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users/adminX"), { fullName: "Admin", email: "adminX@test.local", createdAt: new Date(), isAdmin: true });
    await setDoc(doc(db, "categories/mens"), { name: "Men's", isActive: true });
    await setDoc(doc(db, "categories/old"), { name: "Old", isActive: false });
    await setDoc(doc(db, "products/p1"), product());
    await setDoc(doc(db, "products/p2"), product({ name: "Hidden", isActive: false }));
    await setDoc(doc(db, "users/custA"), { fullName: "A", email: "custA@test.local", createdAt: new Date(), isAdmin: false });
    await setDoc(doc(db, "users/custA/cartItems/c1"), { productId: "p1", productName: "Tee", colour: "Black", size: "M", quantity: 1, unitPrice: 499, isCustom: false });
    await setDoc(doc(db, "orders/o1"), { ...order("custA"), createdAt: new Date(), updatedAt: new Date() });
    await setDoc(doc(db, "orders/o1/items/i1"), item());
  });
});

describe("products and categories", () => {
  it("guest can read an active product", () => assertSucceeds(getDoc(doc(guest(), "products/p1"))));
  it("guest cannot read a hidden product", () => assertFails(getDoc(doc(guest(), "products/p2"))));
  it("guest can list active products with the isActive filter", () => assertSucceeds(getDocs(query(collection(guest(), "products"), where("isActive", "==", true)))));
  it("guest cannot list ALL products", () => assertFails(getDocs(collection(guest(), "products"))));
  it("guest can read an active category, not a hidden one", async () => {
    await assertSucceeds(getDoc(doc(guest(), "categories/mens")));
    await assertFails(getDoc(doc(guest(), "categories/old")));
  });
  it("customer cannot create, change or delete products", async () => {
    await assertFails(setDoc(doc(user("custA"), "products/pX"), product()));
    await assertFails(updateDoc(doc(user("custA"), "products/p1"), { basePrice: 1 }));
    await assertFails(updateDoc(doc(user("custA"), "products/p1"), { "sizes.M.stock": 999 }));
    await assertFails(deleteDoc(doc(user("custA"), "products/p1")));
  });
  it("customer cannot write categories", () => assertFails(setDoc(doc(user("custA"), "categories/x"), { name: "X", isActive: true })));
  it("admin can create, update, delete products and categories", async () => {
    const a = user("adminX");
    await assertSucceeds(setDoc(doc(a, "products/pX"), product()));
    await assertSucceeds(updateDoc(doc(a, "products/p1"), { basePrice: 450 }));
    await assertSucceeds(deleteDoc(doc(a, "products/p1")));
    await assertSucceeds(setDoc(doc(a, "categories/x"), { name: "X", isActive: true }));
    await assertSucceeds(getDoc(doc(a, "products/p2")));
  });
  it("admin cannot save a product with a negative price", () => assertFails(setDoc(doc(user("adminX"), "products/pY"), product({ basePrice: -5 }))));
});

describe("admin access", () => {
  it("admin flag grants admin access", async () => {
    await assertSucceeds(getDoc(doc(user("adminX"), "products/p2")));
    await assertSucceeds(getDoc(doc(user("adminX"), "users/custA")));
  });

  it("customers cannot grant themselves admin access", async () => {
    await assertFails(updateDoc(doc(user("custA"), "users/custA"), {
      isAdmin: true
    }));
  });

  it("customers cannot change another user's admin flag", async () => {
    await assertFails(updateDoc(doc(user("custA"), "users/adminX"), {
      isAdmin: false
    }));
  });

  it("nobody can create an admin profile from the client", async () => {
    await assertFails(setDoc(doc(user("custB"), "users/custB"), {
      fullName: "B",
      email: "custB@test.local",
      createdAt: serverTimestamp(),
      isAdmin: true
    }));
  });
});

describe("users and cart", () => {
  const profile = (extra = {}) => ({ fullName: "B", email: "custB@test.local", createdAt: serverTimestamp(), isAdmin: false, ...extra });
  it("owner reads own profile; others cannot", async () => {
    await assertSucceeds(getDoc(doc(user("custA"), "users/custA")));
    await assertFails(getDoc(doc(user("custB"), "users/custA")));
    await assertFails(getDoc(doc(guest(), "users/custA")));
  });
  it("admin can read a profile but a customer cannot list users", async () => {
    await assertSucceeds(getDoc(doc(user("adminX"), "users/custA")));
    await assertFails(getDocs(collection(user("custA"), "users")));
  });
  it("customer can create own valid profile", () => assertSucceeds(setDoc(doc(user("custB"), "users/custB"), profile())));
  it("customer cannot add a role / isAdmin field", async () => {
    await assertFails(setDoc(doc(user("custB"), "users/custB"), profile({ role: "admin" })));
    await assertFails(setDoc(doc(user("custB"), "users/custB"), profile({ isAdmin: true })));
    await assertFails(updateDoc(doc(user("custA"), "users/custA"), { role: "admin" }));
  });
  it("customer cannot create a profile for another uid or with another email", async () => {
    await assertFails(setDoc(doc(user("custB"), "users/custC"), profile()));
    await assertFails(setDoc(doc(user("custB"), "users/custB"), profile({ email: "other@x.com" })));
  });
  it("customer can edit own name/phone but not email or createdAt", async () => {
    await assertSucceeds(updateDoc(doc(user("custA"), "users/custA"), { fullName: "New", phone: "9876543210" }));
    await assertFails(updateDoc(doc(user("custA"), "users/custA"), { email: "x@y.com" }));
    await assertFails(updateDoc(doc(user("custA"), "users/custA"), { createdAt: new Date(0) }));
  });
  it("cart is private to its owner", async () => {
    await assertSucceeds(getDoc(doc(user("custA"), "users/custA/cartItems/c1")));
    await assertFails(getDoc(doc(user("custB"), "users/custA/cartItems/c1")));
    await assertFails(getDoc(doc(user("adminX"), "users/custA/cartItems/c1")));
  });
  it("cart accepts valid items and rejects bad quantity/size/extra fields", async () => {
    const c = (o = {}) => ({ productId: "p1", productName: "Tee", colour: "Black", size: "M", quantity: 2, unitPrice: 499, isCustom: false, ...o });
    await assertSucceeds(setDoc(doc(user("custA"), "users/custA/cartItems/c2"), c()));
    await assertFails(setDoc(doc(user("custA"), "users/custA/cartItems/c3"), c({ quantity: 0 })));
    await assertFails(setDoc(doc(user("custA"), "users/custA/cartItems/c4"), c({ quantity: 99 })));
    await assertFails(setDoc(doc(user("custA"), "users/custA/cartItems/c5"), c({ size: "XXXL" })));
    await assertFails(setDoc(doc(user("custA"), "users/custA/cartItems/c6"), c({ hacked: true })));
  });
});

describe("orders", () => {
  it("customer can place an order with its items in one batch", async () => {
    const db = user("custB"); const b = writeBatch(db);
    b.set(doc(db, "orders/oNew"), order("custB"));
    b.set(doc(db, "orders/oNew/items/i1"), item());
    await assertSucceeds(b.commit());
  });
  it("order with wrong status, owner, payment, delivery charge or total is refused", async () => {
    const db = user("custB");
    for (const over of [{ status: "Confirmed" }, { userId: "custA" }, { paymentMethod: "Card" }, { deliveryCharge: 50, total: 1048 }, { total: 1 }, { stockDeducted: true }]) {
      await assertFails(setDoc(doc(db, "orders/oBad"), order("custB", over)));
    }
  });
  it("an item cannot be added to an existing order (not in the same batch)", () => assertFails(setDoc(doc(user("custA"), "orders/o1/items/i9"), item())));
  it("an item cannot be added to someone else's new order", async () => {
    const db = user("custB"); const b = writeBatch(db); b.set(doc(db, "orders/oB"), order("custB"));
    await assertSucceeds(b.commit());
    await assertFails(setDoc(doc(user("custA"), "orders/oB/items/i1"), item()));
  });
  it("item with wrong line total is refused", async () => {
    const db = user("custB"); const b = writeBatch(db);
    b.set(doc(db, "orders/oNew"), order("custB")); b.set(doc(db, "orders/oNew/items/i1"), item({ lineTotal: 1 }));
    await assertFails(b.commit());
  });
  it("customer reads own orders and items only", async () => {
    await assertSucceeds(getDoc(doc(user("custA"), "orders/o1")));
    await assertSucceeds(getDocs(query(collection(user("custA"), "orders"), where("userId", "==", "custA"))));
    await assertSucceeds(getDocs(collection(user("custA"), "orders/o1/items")));
    await assertFails(getDoc(doc(user("custB"), "orders/o1")));
    await assertFails(getDocs(collection(user("custB"), "orders/o1/items")));
    await assertFails(getDocs(collection(user("custA"), "orders")));
    await assertFails(getDoc(doc(guest(), "orders/o1")));
  });
  it("customer cannot update or delete orders or items", async () => {
    await assertFails(updateDoc(doc(user("custA"), "orders/o1"), { status: "Confirmed" }));
    await assertFails(updateDoc(doc(user("custA"), "orders/o1"), { total: 1 }));
    await assertFails(deleteDoc(doc(user("custA"), "orders/o1")));
    await assertFails(updateDoc(doc(user("custA"), "orders/o1/items/i1"), { unitPrice: 1 }));
  });
  it("admin reads all orders and items", async () => {
    await assertSucceeds(getDocs(collection(user("adminX"), "orders")));
    await assertSucceeds(getDoc(doc(user("adminX"), "orders/o1")));
    await assertSucceeds(getDocs(collection(user("adminX"), "orders/o1/items")));
  });
  it("admin may change only status fields and must follow valid transitions", async () => {
    const a = user("adminX");
    const ref = doc(a, "orders/o1");

    // Pending cannot skip directly to Shipped.
    await assertFails(updateDoc(ref, {
      status: "Shipped",
      stockDeducted: true,
      updatedAt: serverTimestamp()
    }));

    // Pending -> Confirmed.
    await assertSucceeds(updateDoc(ref, {
      status: "Confirmed",
      stockDeducted: true,
      updatedAt: serverTimestamp()
    }));

    // Confirmed -> Processing.
    await assertSucceeds(updateDoc(ref, {
      status: "Processing",
      stockDeducted: true,
      updatedAt: serverTimestamp()
    }));

    // Processing -> Shipped.
    await assertSucceeds(updateDoc(ref, {
      status: "Shipped",
      stockDeducted: true,
      updatedAt: serverTimestamp()
    }));

    // Shipped -> Delivered.
    await assertSucceeds(updateDoc(ref, {
      status: "Delivered",
      stockDeducted: true,
      updatedAt: serverTimestamp()
    }));

    // Delivered cannot move backwards or be cancelled.
    await assertFails(updateDoc(ref, {
      status: "Cancelled",
      stockDeducted: true,
      updatedAt: serverTimestamp()
    }));

    // Other order fields remain protected.
    await assertFails(updateDoc(ref, {
      total: 1,
      updatedAt: serverTimestamp()
    }));

    await assertFails(updateDoc(ref, {
      userId: "adminX",
      updatedAt: serverTimestamp()
    }));

    await assertFails(updateDoc(ref, {
      status: "Teleported",
      updatedAt: serverTimestamp()
    }));

    await assertFails(updateDoc(ref, {
      status: "Pending"
    }));
  });
  it("nobody can delete orders or change items, even an admin", async () => {
    await assertFails(deleteDoc(doc(user("adminX"), "orders/o1")));
    await assertFails(updateDoc(doc(user("adminX"), "orders/o1/items/i1"), { quantity: 9 }));
    await assertFails(deleteDoc(doc(user("adminX"), "orders/o1/items/i1")));
  });
});

describe("default deny", () => {
  it("unknown collections are refused", async () => {
    await assertFails(getDoc(doc(user("adminX"), "secrets/x")));
    await assertFails(setDoc(doc(user("adminX"), "secrets/x"), { a: 1 }));
  });
});
