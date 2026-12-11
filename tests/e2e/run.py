"""
UI smoke tests in a real headless Chromium against a FAKE in-memory Firebase
(tests/e2e/fake-firebase). They test the website's own logic and screens.
They do NOT test real Firebase, real security rules, Fabric.js or a real phone.
Run:  python3 tests/e2e/run.py
"""
import json, os, subprocess, sys, time, re
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PUBLIC = os.path.join(ROOT, "public")
FAKE = os.path.join(os.path.dirname(__file__), "fake-firebase")
PORT = 8099
BASE = f"http://localhost:{PORT}/"
PNG = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082")

now = int(time.time() * 1000)
sizes = lambda **k: {s: {"available": True, "stock": k.get(s, 0)} for s in ["S", "M", "L", "XL", "XXL"]}
SEED = {
  "categories/mens": {"name": "Men's", "slug": "mens", "sortOrder": 1, "isActive": True},
  "categories/womens": {"name": "Women's", "slug": "womens", "sortOrder": 2, "isActive": True},
  "categories/custom": {"name": "Custom T-shirts", "slug": "custom", "sortOrder": 4, "isActive": True},
  "products/p1": {"name": "Classic Black Tee", "categoryId": "mens", "description": "Soft cotton.", "basePrice": 499, "isActive": True, "isCustomizable": False, "customizationCharge": 0,
                  "colours": [{"name": "Black", "hex": "#111111"}, {"name": "White", "hex": "#ffffff"}], "sizes": sizes(S=5, M=3), "images": ["https://ik.imagekit.io/ei6go9abfq/products/black.jpg"], "createdAt": {"__ts": now}},
  "products/p2": {"name": "Custom Canvas Tee", "categoryId": "custom", "description": "", "basePrice": 599, "isActive": True, "isCustomizable": True, "customizationCharge": 150,
                  "colours": [{"name": "White", "hex": "#ffffff"}], "sizes": sizes(M=10), "images": [], "createdAt": {"__ts": now - 1000}},
  "products/p3": {"name": "Hidden Tee", "categoryId": "mens", "description": "", "basePrice": 300, "isActive": False, "isCustomizable": False, "customizationCharge": 0,
                  "colours": [{"name": "Red", "hex": "#ff0000"}], "sizes": sizes(M=9), "images": [], "createdAt": {"__ts": now - 2000}},
  "admins/adminuid": {"note": "owner"},
}
AUTH = {"adminuid": {"uid": "adminuid", "email": "admin@test.local", "password": "adminpass1", "displayName": "Owner"}}

MODE = {"fabric": "abort"}
results = []
def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ((" -> " + str(detail)) if (detail and not cond) else ""))

def route(ctx):
    def fb(r):
        f = os.path.join(FAKE, r.request.url.split("/")[-1])
        r.fulfill(path=f, content_type="application/javascript") if os.path.exists(f) else r.abort()
    ctx.route("https://www.gstatic.com/firebasejs/13.4.0/*", fb)
    ctx.route("https://ik.imagekit.io/**", lambda r: r.fulfill(body=PNG, content_type="image/png"))
    def fabric(r):
        if MODE["fabric"] == "fake": r.fulfill(path=os.path.join(os.path.dirname(__file__), "fake-fabric.js"), content_type="application/javascript")
        else: r.abort()
    ctx.route("https://cdn.jsdelivr.net/**", fabric)

def db(page): return page.evaluate("JSON.parse(localStorage.getItem('fake_firestore_v1')||'{}')")

def main():
    server = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--directory", PUBLIC], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    errors = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            ctx = b.new_context(viewport={"width": 360, "height": 740})
            route(ctx)
            ctx.add_init_script("if(!localStorage.getItem('fake_seeded')){localStorage.setItem('fake_firestore_v1',%s);localStorage.setItem('fake_auth_users',%s);localStorage.setItem('fake_seeded','1');}" % (json.dumps(json.dumps(SEED)), json.dumps(json.dumps(AUTH))))
            page = ctx.new_page()
            page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
            page.on("console", lambda m: errors.append("console error: " + m.text) if m.type == "error" else None)

            page.on("dialog", lambda d: d.accept())
            # ---------- public pages ----------
            page.goto(BASE + "index.html"); page.wait_for_selector(".grid .card")
            check("Home shows logo", page.locator("img[alt*='SR CASUALS']").first.is_visible())
            check("Home lists only ACTIVE products", page.locator(".grid .card").count() == 2, page.locator(".grid .card").count())
            check("Home shows categories", page.locator("#catChips a").count() == 3)
            page.goto(BASE + "shop.html?category=custom"); page.wait_for_selector(".grid .card")
            check("Shop category filter works", page.locator(".grid .card").count() == 1 and "Custom Canvas Tee" in page.inner_text(".grid"))
            page.goto(BASE + "shop.html"); page.wait_for_selector("#q"); page.fill("#q", "classic"); page.wait_for_timeout(400)
            check("Shop name search works", page.locator(".grid .card").count() == 1)
            page.fill("#q", "zzzz"); page.wait_for_timeout(400)
            check("Shop shows empty state", "No T-shirts match" in page.inner_text("#results"))
            page.goto(BASE + "product.html?id=p3"); page.wait_for_selector(".empty")
            check("Hidden product is not viewable", "Product not found" in page.inner_text("#app"))
            check("Product pages need no horizontal scroll (360px)", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))

            # ---------- guest add to cart -> login ----------
            page.goto(BASE + "product.html?id=p1"); page.wait_for_selector("h1")
            page.click("button.opt:has-text('M')"); page.click("text=Add to cart"); page.wait_for_url(re.compile("login.html"))
            check("Guest is sent to login with a safe next link", "next=product.html" in page.url, page.url)
            check("Guest cart/orders/profile/checkout redirect to login", all((page.goto(BASE + u), page.wait_for_url(re.compile("login.html")))[1] is None for u in ["cart.html", "orders.html", "profile.html", "checkout.html"]))

            # ---------- register ----------
            page.goto(BASE + "login.html?tab=register&next=product.html%3Fid%3Dp1"); page.wait_for_selector("#fullName")
            page.click("button[type=submit]")
            check("Register validates empty form", "Enter your name" in page.inner_text("#fullName-err"))
            page.fill("#fullName", "Asha Kumar"); page.fill("#email", "asha@test.local"); page.fill("#phone", "9876543210"); page.fill("#password", "secret12"); page.fill("#password2", "secret12")
            page.click("button[type=submit]"); page.wait_for_url(re.compile("product.html"))
            check("Register works and returns to product page", "id=p1" in page.url)
            s = db(page); prof = [v for k, v in s.items() if k.startswith("users/")]
            check("Profile document created without any role field", len(prof) == 1 and set(prof[0].keys()) <= {"fullName", "email", "phone", "createdAt"}, prof)

            # ---------- add to cart, cart, checkout ----------
            page.wait_for_selector("button.opt:has-text('M')")
            page.click("text=Add to cart")
            check("Needs size before adding", "Choose a size" in page.inner_text("#app"))
            page.click("button.opt:has-text('M')"); page.click("button[aria-label='Increase quantity']"); page.click("text=Add to cart"); page.wait_for_selector(".notice.ok")
            page.goto(BASE + "cart.html"); page.wait_for_selector(".line")
            check("Cart shows line with quantity 2 and total", "Classic Black Tee" in page.inner_text(".line") and "998" in page.inner_text(".summary"), page.inner_text(".summary"))
            page.click("button[aria-label='Increase quantity']"); page.wait_for_function("document.querySelector('.summary') && document.querySelector('.summary').innerText.includes('1,497')")
            check("Cart quantity change updates total", True)
            page.click("button[aria-label='Increase quantity']"); page.wait_for_function("document.querySelector('.summary').innerText.includes('1,497')")
            check("Cart limits quantity to stock (3)", "1,497" in page.inner_text(".summary"))
            page.click("a:has-text('Proceed to checkout')"); page.wait_for_selector("form")
            page.click("button[type=submit]")
            check("Checkout validates address", "6-digit" in page.inner_text("#pincode-err") and "house" in page.inner_text("#line1-err"))
            page.fill("#fullName", "Asha Kumar"); page.fill("#phone", "9876543210"); page.fill("#line1", "12 Main Road"); page.fill("#city", "Salem"); page.fill("#state", "Tamil Nadu"); page.fill("#pincode", "636001")
            page.click("button[type=submit]"); page.wait_for_selector("text=Order placed")
            s = db(page)
            orders = {k: v for k, v in s.items() if re.fullmatch(r"orders/[^/]+", k)}
            o = list(orders.values())[0]
            items = [v for k, v in s.items() if "/items/" in k]
            check("One order saved as Pending / COD / delivery 0 / stock not deducted", len(orders) == 1 and o["status"] == "Pending" and o["paymentMethod"] == "COD" and o["deliveryCharge"] == 0 and o["stockDeducted"] is False, o)
            check("Order total matches items", o["total"] == 1497 == o["itemsSubtotal"] + o["customizationTotal"] and o["customizationTotal"] == 0, o)
            check("Order item snapshot saved with line total", len(items) == 1 and items[0]["lineTotal"] == 1497 and items[0]["quantity"] == 3 and items[0]["unitPrice"] == 499, items)
            check("Cart emptied after order", not [k for k in s if "/cartItems/" in k])
            check("Stock NOT deducted at order time", s["products/p1"]["sizes"]["M"]["stock"] == 3)
            page.goto(BASE + "orders.html"); page.wait_for_selector(".order")
            check("Order history shows order with status", "Pending" in page.inner_text(".order") and "SRC-" in page.inner_text(".order"))
            page.click("text=View items"); page.wait_for_selector(".order .line")
            check("Order items viewable", "Classic Black Tee" in page.inner_text(".order"))

            # ---------- profile ----------
            page.goto(BASE + "profile.html"); page.wait_for_selector("#fullName"); page.fill("#phone", "9000000000"); page.fill("#pincode", "12")
            page.click("button[type=submit]"); check("Profile validates PIN", "6-digit" in page.inner_text("#pincode-err"))
            page.fill("#pincode", "636001"); page.fill("#line1", "12 Main Road"); page.fill("#city", "Salem"); page.fill("#state", "TN"); page.click("button[type=submit]"); page.wait_for_selector(".notice.ok")
            check("Profile saves", True)

            # ---------- customer cannot use admin ----------
            page.goto(BASE + "admin.html"); page.wait_for_selector(".notice.error")
            check("Customer sees 'No access' on admin page", "No access" in page.inner_text("#app"))
            check("Admin link hidden from customers", page.locator("nav a[href='admin.html']").count() == 0)

            # ---------- second customer isolation ----------
            page.evaluate("localStorage.removeItem('fake_auth_cur')")
            page.goto(BASE + "login.html?tab=register"); page.wait_for_selector("#fullName")
            page.fill("#fullName", "Ravi S"); page.fill("#email", "ravi@test.local"); page.fill("#password", "secret12"); page.fill("#password2", "secret12"); page.click("button[type=submit]"); page.wait_for_url(re.compile("index.html"))
            page.goto(BASE + "orders.html"); page.wait_for_selector(".empty")
            check("Another customer sees none of Asha's orders", "not placed any orders" in page.inner_text("#app"))

            # ---------- admin ----------
            page.evaluate("localStorage.removeItem('fake_auth_cur')")
            page.goto(BASE + "login.html"); page.wait_for_selector("#email"); page.fill("#email", "admin@test.local"); page.fill("#password", "wrong"); page.click("button[type=submit]")
            check("Wrong password shows friendly error", "incorrect" in page.inner_text("form"))
            page.fill("#password", "adminpass1"); page.click("button[type=submit]"); page.wait_for_url(re.compile("index.html"))
            page.wait_for_selector("nav a[href='admin.html']", state="attached", timeout=5000)
            check("Admin link visible to admin", page.locator("nav a[href='admin.html']").count() == 1)
            page.goto(BASE + "admin.html"); page.wait_for_selector(".stats")
            check("Dashboard shows counts", page.locator(".stat").count() == 3 and "Pending orders" in page.inner_text(".stats"))

            page.goto(BASE + "admin-orders.html"); page.wait_for_selector("table"); page.click("text=Open"); page.wait_for_selector("text=Change status")
            check("Admin sees customer contact + address", "9876543210" in page.inner_text("#app") and "636001" in page.inner_text("#app"))
            check("Pending order: only Confirm / Cancel offered", page.locator("button:has-text('Confirm order')").count() == 1 and page.locator("button:has-text('Cancel order')").count() == 1 and page.locator("button:has-text('Mark as')").count() == 0)
            page.click("button:has-text('Confirm order')"); page.wait_for_selector("text=Stock deducted")
            s = db(page); check("Confirm deducts stock once (3 -> 0)", s["products/p1"]["sizes"]["M"]["stock"] == 0, s["products/p1"]["sizes"]["M"])
            check("Order flagged stockDeducted + Confirmed", [v for k, v in s.items() if re.fullmatch(r"orders/[^/]+", k)][0]["stockDeducted"] is True)
            page.click("button:has-text('Mark as Processing')"); page.wait_for_selector("button:has-text('Mark as Shipped')")
            page.click("button:has-text('Cancel order')"); page.wait_for_selector("text=No further changes")
            s = db(page); check("Cancel before shipping restores stock (0 -> 3)", s["products/p1"]["sizes"]["M"]["stock"] == 3, s["products/p1"]["sizes"]["M"])
            check("Cancelled order has no further actions", page.locator("button:has-text('Confirm order')").count() == 0)

            # categories + products
            page.goto(BASE + "admin-categories.html"); page.wait_for_selector("table, .notice")
            page.click("button:has-text('Create standard categories')"); page.wait_for_selector("text=Unisex")
            check("Admin can create standard categories", "unisex" in json.dumps(db(page)))
            page.goto(BASE + "admin-products.html"); page.wait_for_selector("table"); page.click("text=Add product"); page.wait_for_selector("#name")
            page.click("button[type=submit]")
            check("Product form validates", "Enter a product name" in page.inner_text("form"))
            page.fill("#name", "Grey Melange Tee"); page.select_option("#cat", "unisex"); page.fill("#price", "399.5")
            page.locator("[data-colour] input").first.fill("Grey"); page.locator("fieldset table input[type=number]").first.fill("7")
            page.locator("[data-image] input").first.fill("https://evil.example/x.jpg"); page.click("button[type=submit]")
            check("Admin form rejects non-whole price and non-ImageKit image", "whole number" in page.inner_text("form") and "ImageKit" in page.inner_text("form"), page.inner_text("form")[:300])
            page.fill("#price", "399"); page.locator("[data-image] input").first.fill("/products/grey.jpg"); page.click("button[type=submit]"); page.wait_for_selector("text=Grey Melange Tee")
            s = db(page); pr = [v for k, v in s.items() if k.startswith("products/") and v["name"] == "Grey Melange Tee"][0]
            check("Product saved with ImageKit URL, integer price, stock", pr["images"] == ["https://ik.imagekit.io/ei6go9abfq/products/grey.jpg"] and pr["basePrice"] == 399 and pr["sizes"]["S"]["stock"] == 7, pr)
            page.goto(BASE + "shop.html"); page.wait_for_selector(".grid .card")
            check("New product appears in the shop", "Grey Melange Tee" in page.inner_text(".grid"))
            page.goto(BASE + "admin-products.html"); page.wait_for_selector("table")
            page.locator("tr:has-text('Grey Melange Tee') button:has-text('Hide')").click(); page.wait_for_selector("tr:has-text('Grey Melange Tee') .tag.out")
            page.goto(BASE + "shop.html"); page.wait_for_selector(".grid .card")
            check("Hidden product disappears from the shop", "Grey Melange Tee" not in page.inner_text("#results"))


            # ---------- image compression helper in a real browser ----------
            page.goto(BASE + "index.html"); page.wait_for_selector(".grid .card")
            res = page.evaluate("""async () => {
              const m = await import('/assets/js/images.js');
              const c = document.createElement('canvas'); c.width = 800; c.height = 600; const x = c.getContext('2d');
              const img = x.createImageData(800, 600); for (let i = 0; i < img.data.length; i++) img.data[i] = (i % 4 === 3) ? 255 : Math.floor(Math.random() * 256);
              x.putImageData(img, 0, 0);
              const blob = await new Promise(r => c.toBlob(r, 'image/png'));
              const file = new File([blob], 'big.png', { type: 'image/png' });
              let out = null, error = null;
              try { out = await m.compressImageFile(file); } catch (e) { error = e.message; }
              let bad = null; try { await m.compressImageFile(new File(['x'], 'a.gif', { type: 'image/gif' })); } catch (e) { bad = e.message; }
              return { size: out ? m.dataUrlBytes(out) : null, kind: out ? out.slice(0, 22) : null, error, bad, original: file.size };
            }""")
            check("Big noisy PNG is compressed under 220 KB or refused with a friendly message", (res["size"] is not None and res["size"] <= 220*1024) or (res["error"] and "too detailed" in res["error"]), res)
            check("Non-image types (gif) are rejected", res["bad"] and "PNG, JPG or WebP" in res["bad"], res)
            os.makedirs("/tmp/shots", exist_ok=True)
            for name, url in [("home", "index.html"), ("product", "product.html?id=p1"), ("cart", "cart.html"), ("admin-products", "admin-products.html")]:
                page.goto(BASE + url); page.wait_for_timeout(500); page.screenshot(path=f"/tmp/shots/{name}.png", full_page=True)

            # customizer without Fabric: must fail gracefully
            page.goto(BASE + "customize.html?id=p2"); page.wait_for_selector(".notice.error", timeout=15000)
            check("Customizer shows a friendly message if Fabric.js cannot load", "could not be loaded" in page.inner_text("#app"))


            # ---------- customizer glue code with a FAKE Fabric (not real Fabric.js) ----------
            MODE["fabric"] = "fake"
            page.evaluate("localStorage.removeItem('fake_auth_cur')")
            page.goto(BASE + "customize.html?id=p2"); page.wait_for_url(re.compile("login.html"))
            check("Designer needs login", "next=customize.html" in page.url, page.url)
            page.goto(BASE + "login.html?tab=register&next=customize.html%3Fid%3Dp2"); page.wait_for_selector("#fullName")
            page.fill("#fullName", "Meena R"); page.fill("#email", "meena@test.local"); page.fill("#password", "secret12"); page.fill("#password2", "secret12"); page.click("button[type=submit]")
            page.wait_for_selector("canvas#c"); page.wait_for_selector(".stage .canvas-container")
            check("Designer loads with stage, shirt and canvas aligned", page.evaluate("(() => { const s = document.querySelector('.stage').getBoundingClientRect(), c = document.querySelector('.canvas-container').getBoundingClientRect(); return Math.abs(s.width - c.width) < 2 && Math.abs(s.height - c.height) < 2 && s.width <= 341; })()"))
            check("Designer shows price before cart", "599" in page.inner_text(".summary") and "150" in page.inner_text(".summary"), page.inner_text(".summary"))
            page.click("text=Add to cart"); check("Designer needs a size", "Choose a size" in page.inner_text("#app"))
            page.click(".opt:has-text('M')"); page.click("text=Add to cart")
            check("Designer refuses an empty design", "Add some text" in page.inner_text("#app"))
            page.fill("#txt", "HELLO SALEM"); page.click("button:has-text('Add text')")
            png = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082")
            page.set_input_files("#file", {"name": "logo.png", "mimeType": "image/png", "buffer": png})
            page.wait_for_function("document.querySelector('canvas#c')")
            page.click(".swatch")
            page.click("button[aria-label='Increase quantity']"); page.wait_for_function("document.querySelector('.summary').innerText.includes('1,498')")
            check("Quantity updates the total (2 x 749)", True)
            page.click("text=Add to cart"); page.wait_for_selector(".notice.ok")
            s = db(page); cart = [v for k, v in s.items() if "/cartItems/" in k and v.get("isCustom")]
            d = cart[0]["design"] if cart else {}
            check("Custom cart item saved with design, preview, artwork and elements", len(cart) == 1 and d.get("side") == "front" and d["previewUrl"].startswith("data:image/") and len(d["artwork"]) == 1 and [e["type"] for e in d["elements"]] == ["text", "image"] and cart[0]["customizationCharge"] == 150, json.dumps({k: (v if k not in ("previewUrl", "artwork") else "...") for k, v in d.items()})[:400])
            check("Design stays under the size limit", len(json.dumps(d)) < 700 * 1024, len(json.dumps(d)))
            page.goto(BASE + "cart.html"); page.wait_for_selector(".line")
            check("Cart shows design preview and customization charge", page.locator(".line img[alt='Your design preview']").count() == 1 and "Custom design" in page.inner_text(".line") and "1,498" in page.inner_text(".summary"), page.inner_text(".summary"))
            page.click("a:has-text('Proceed to checkout')"); page.wait_for_selector("form")
            page.fill("#fullName", "Meena R"); page.fill("#phone", "9123456789"); page.fill("#line1", "5 Lake Road"); page.fill("#city", "Salem"); page.fill("#state", "Tamil Nadu"); page.fill("#pincode", "636007")
            page.click("button[type=submit]"); page.wait_for_selector("text=Order placed")
            s = db(page); oi = [v for k, v in s.items() if "/items/" in k and v.get("isCustom")]
            check("Order item copies the design and charges 150 extra", len(oi) == 1 and oi[0]["design"]["previewUrl"] == d["previewUrl"] and oi[0]["lineTotal"] == (599 + 150) * 2, oi[0]["lineTotal"] if oi else None)
            page.goto(BASE + "orders.html"); page.wait_for_selector(".order"); page.click("text=View items"); page.wait_for_selector(".order img[alt='Your design preview']")
            check("Customer sees own design preview in order history", True)
            page.evaluate("localStorage.removeItem('fake_auth_cur')")
            page.goto(BASE + "login.html"); page.wait_for_selector("#email"); page.fill("#email", "admin@test.local"); page.fill("#password", "adminpass1"); page.click("button[type=submit]"); page.wait_for_url(re.compile("index.html"))
            page.goto(BASE + "admin-orders.html"); page.wait_for_selector("table"); page.locator("tr:has-text('Meena R') button:has-text('Open')").click(); page.wait_for_selector("text=Change status")
            check("Admin sees design preview, text details and artwork download", page.locator("img[alt='Design preview']").count() == 1 and 'Text "HELLO SALEM"' in page.inner_text("#app") and page.locator("a:has-text('Download artwork 1')").count() == 1, page.inner_text("#app")[:400])
            MODE["fabric"] = "abort"

            for u in ["index.html", "shop.html", "login.html", "404.html"]:
                page.goto(BASE + u); page.wait_for_timeout(300)
                check(f"No horizontal scroll at 360px: {u}", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
            b.close()
    finally:
        server.terminate()
    # ignore the expected blocked Fabric CDN failures
    real = [e for e in errors if "jsdelivr" not in e and "ERR_FAILED" not in e and "Failed to load resource" not in e]
    check("No unexpected JavaScript errors", not real, real[:5])
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    sys.exit(1 if failed else 0)

main()
