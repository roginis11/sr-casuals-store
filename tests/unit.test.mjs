/*
  Unit tests for pure logic (pricing, validation, image URL rules).
  Run:  node --test tests/unit.test.mjs
*/
import test from "node:test";
import assert from "node:assert/strict";
import { orderTotals, lineTotal, sizeStock, totalStock, stockLabel, clampQty, matchesSearch,
  validateCheckout, validateRegister, validateProduct, validateProfile } from "../public/assets/js/pricing.js";
import { normalizeImageKitUrl, ikResize, dataUrlBytes } from "../public/assets/js/images.js";
import { NEXT_STATUS, ORDER_STATUSES } from "../public/assets/js/config.js";
import { safeImageSrc } from "../public/assets/js/utils.js";

const product = (over = {}) => ({ name: "Tee", categoryId: "mens", basePrice: 499, isActive: true, isCustomizable: true, customizationCharge: 150,
  colours: [{ name: "Black", hex: "#111111" }],
  sizes: { S: { available: true, stock: 5 }, M: { available: true, stock: 0 }, L: { available: false, stock: 9 }, XL: { available: true, stock: 2 }, XXL: { available: true, stock: 1 } }, ...over });

test("order totals add items, customization and zero delivery", () => {
  const t = orderTotals([{ unitPrice: 500, customizationCharge: 0, quantity: 2 }, { unitPrice: 500, customizationCharge: 150, quantity: 3 }]);
  assert.deepEqual(t, { itemsSubtotal: 2500, customizationTotal: 450, deliveryCharge: 0, total: 2950 });
});
test("line total matches the Firestore rule formula", () => assert.equal(lineTotal(500, 150, 3), (500 + 150) * 3));
test("stock: unavailable size and zero stock count as 0", () => {
  const p = product();
  assert.equal(sizeStock(p, "S"), 5); assert.equal(sizeStock(p, "M"), 0); assert.equal(sizeStock(p, "L"), 0);
  assert.equal(totalStock(p), 8);
});
test("stock labels", () => {
  assert.equal(stockLabel(product()), "In stock");
  assert.equal(stockLabel(product({ sizes: { S: { available: true, stock: 2 } } })), "Low stock");
  assert.equal(stockLabel(product({ sizes: { S: { available: true, stock: 0 } } })), "Out of stock");
});
test("quantity is clamped to 1..20", () => { assert.equal(clampQty(0), 1); assert.equal(clampQty("abc"), 1); assert.equal(clampQty(99), 20); assert.equal(clampQty(3.7), 3); });
test("search by name, case-insensitive", () => { assert.ok(matchesSearch({ name: "Black Polo Tee" }, "polo")); assert.ok(!matchesSearch({ name: "Black Polo Tee" }, "hoodie")); assert.ok(matchesSearch({ name: "x" }, "")); });

test("checkout validation", () => {
  const ok = { fullName: "Asha K", phone: "9876543210", line1: "12 Main Road", line2: "", city: "Salem", state: "Tamil Nadu", pincode: "636001" };
  assert.deepEqual(validateCheckout(ok), {});
  const bad = validateCheckout({ ...ok, phone: "123", pincode: "12", fullName: "A", line1: "" });
  assert.ok(bad.phone && bad.pincode && bad.fullName && bad.line1);
});
test("register validation", () => {
  assert.deepEqual(validateRegister({ fullName: "Asha K", email: "a@b.co", password: "secret1", password2: "secret1" }), {});
  const e = validateRegister({ fullName: "", email: "nope", password: "123", password2: "124" });
  assert.ok(e.fullName && e.email && e.password && e.password2);
});
test("profile validation", () => { assert.deepEqual(validateProfile({ fullName: "A", phone: "" }), {}); assert.ok(validateProfile({ fullName: "", phone: "abc" }).fullName); });

test("product validation accepts a good product", () => assert.deepEqual(validateProduct(product()), {}));
test("product validation rejects bad price, decimals, missing colour, no sizes", () => {
  assert.ok(validateProduct(product({ basePrice: 499.5 })).basePrice);
  assert.ok(validateProduct(product({ basePrice: NaN })).basePrice);
  assert.ok(validateProduct(product({ basePrice: -1 })).basePrice);
  assert.ok(validateProduct(product({ colours: [] })).colours);
  assert.ok(validateProduct(product({ colours: [{ name: "A", hex: "#111111" }, { name: "a", hex: "#222222" }] })).colours);
  assert.ok(validateProduct(product({ isCustomizable: true, customizationCharge: NaN })).customizationCharge);
  const none = product(); for (const s of Object.keys(none.sizes)) none.sizes[s].available = false;
  assert.ok(validateProduct(none).sizes);
  const neg = product(); neg.sizes.S.stock = -1; assert.ok(validateProduct(neg).sizes);
});

test("ImageKit URL rules", () => {
  const base = "https://ik.imagekit.io/ei6go9abfq";
  assert.equal(normalizeImageKitUrl("/products/a.jpg"), base + "/products/a.jpg");
  assert.equal(normalizeImageKitUrl(base + "/x.png?tr=w-100"), base + "/x.png");
  assert.equal(normalizeImageKitUrl("https://ik.imagekit.io/otheraccount/x.png"), null);
  assert.equal(normalizeImageKitUrl("http://ik.imagekit.io/ei6go9abfq/x.png"), null);
  assert.equal(normalizeImageKitUrl("https://evil.example/ik.imagekit.io/ei6go9abfq/x.png"), null);
  assert.equal(normalizeImageKitUrl("//evil.example/x.png"), null);
  assert.equal(normalizeImageKitUrl("javascript:alert(1)"), null);
  assert.equal(normalizeImageKitUrl(""), null);
  assert.equal(ikResize(base + "/a.jpg", 300), base + "/a.jpg?tr=w-300");
  assert.equal(ikResize("https://other/a.jpg", 300), "https://other/a.jpg");
});
test("data URL size estimate", () => assert.equal(dataUrlBytes("data:image/png;base64," + "A".repeat(400)), 300));
test("status workflow has no way back and cancel only before shipping", () => {
  for (const s of ORDER_STATUSES) assert.ok(s in NEXT_STATUS);
  assert.deepEqual(NEXT_STATUS.Delivered, []); assert.deepEqual(NEXT_STATUS.Cancelled, []);
  assert.ok(!NEXT_STATUS.Shipped.includes("Cancelled")); assert.ok(NEXT_STATUS.Processing.includes("Cancelled"));
});

test("safeImageSrc allows only our data images and ImageKit https", () => {
  assert.equal(safeImageSrc("data:image/png;base64,AAAA"), "data:image/png;base64,AAAA");
  assert.equal(safeImageSrc("data:image/svg+xml;base64,AAAA"), "");
  assert.equal(safeImageSrc("data:text/html;base64,AAAA"), "");
  assert.equal(safeImageSrc("javascript:alert(1)"), "");
  assert.equal(safeImageSrc("https://evil.example/x.png"), "");
  assert.equal(safeImageSrc("https://ik.imagekit.io/ei6go9abfq/a.jpg"), "https://ik.imagekit.io/ei6go9abfq/a.jpg");
  assert.equal(safeImageSrc(null), "");
});
test("safeImageSrc handles a 700 KB design image quickly", () => {
  const big = "data:image/png;base64," + "A".repeat(700 * 1024);
  const t = Date.now(); assert.equal(safeImageSrc(big), big); assert.ok(Date.now() - t < 500);
});
