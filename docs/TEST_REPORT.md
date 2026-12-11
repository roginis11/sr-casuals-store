# Test report (what was really tested)

Review date: 2026-12-09. Environment: build sandbox with **no internet**, headless Chromium 158, Node 22, Java 21, **no Firebase CLI / emulator installed**.

## 1. Results table

| # | Test | Command | Result |
|---|---|---|---|
| 1 | Static check: syntax of 24 JS files, named imports exist, HTML links/scripts/images exist, internal page links exist, no private-key patterns, admin-only data functions used only by admin pages, no unfiltered public collection reads, `isActive` and `userId` filters present | `node tests/static-check.mjs` | **PASS** |
| 2 | Unit tests (16): totals, line-total formula, stock labels, quantity clamp, search, checkout/register/profile/product validation, ImageKit URL safety, image-source safety, status workflow | `node --test tests/unit.test.mjs` | **16/16 PASS** |
| 3 | Browser tests (65 checks), real headless Chromium at 360 px, **fake in-memory Firebase and a fake Fabric stand-in** | `python3 tests/e2e/run.py` | **65/65 PASS** |
| 4 | Firestore rules tests (30 written) | `cd tests && npm install && npm test` | **NOT RUN** (no emulator here) |
| 5 | Fabric.js addresses really work | `node tests/verify-fabric.mjs` | **NOT RUN / NOT VERIFIED** (ran here: "fetch failed", no internet) |
| 6 | Designer with the REAL Fabric.js (touch, resize/rotate, clipping) | `docs/PHONE_TEST_CHECKLIST.md` | **NOT TESTED** |
| 7 | Real Firebase Authentication / Firestore / Hosting | - | **NOT TESTED** |
| 8 | Real Android phone / Chrome | - | **NOT TESTED** |
| 9 | ImageKit with your real files and resizing | - | **NOT TESTED** (format verified in ImageKit docs) |
| 10 | Deployment | - | **NOT DONE** |

Counts changed from the previous report because tests were added, not removed: unit 14 -> 16 (image-source safety), browser 53 -> 65 (designer flow with a fake Fabric), static checks got 3 new rules. The rules test count is **30**, not 38 as the earlier report said (that was a counting mistake in the report; the test file always had 30).

## 2. What the 65 browser checks cover
Public pages, hidden products, category filter, search, empty state, guest redirects (safe `next` links), registration + profile without any role field, cart (size required, stock cap, quantity changes), checkout validation, order saved as Pending/COD/delivery 0 with snapshots and cart emptied, order history, profile, customers blocked from admin pages, customer isolation, wrong-password message, admin dashboard counts, admin order details, Confirm deducts stock once, Cancel restores it once, categories, product form validation and ImageKit-only images, hide/show product, image compression in a real browser, no horizontal scroll at 360 px, no unexpected JavaScript errors, **and** the designer's own glue code with a fake Fabric: login needed, size needed, empty design refused, price shown, design + preview + artwork + elements saved into the cart item, size limit, cart preview, order item copy, customer sees preview, admin sees preview, text details and artwork download, stage and canvas line up, friendly error when Fabric cannot load.

**Limits of these tests:** the fake Firebase does not enforce rules; the fake Fabric proves nothing about real Fabric behaviour (touch, handles, clipping, real export).

## 3. Rules tests: NOT RUN (exact steps)
Needs: Node.js 18+, Java 17+ (Java 21 is present here), internet for the first install.
```
cd tests
npm install
npm test
```
`npm test` runs `firebase emulators:exec --only firestore ... node --test rules.test.mjs`. Package versions are `latest` (not pinned; if `npm install` complains about peer versions use `npm install --legacy-peer-deps`). Until this passes, the rules are an **untested draft**.
Manual alternative: `docs/RULES_TEST_PLAN.md` in the Firebase Rules Playground.

## 4. Do these yourself (in this order)
1. `node tests/verify-fabric.mjs --download` (internet needed) - then `docs/FABRIC_SETUP.md`.
2. Publish `firestore.rules`; run the rules tests (section 3) or the Playground checks.
3. Preview with Termux (`docs/ANDROID_GUIDE.md`) against your real Firebase; register, add a product, place a test order.
4. Run `docs/PHONE_TEST_CHECKLIST.md` for the designer.
5. As admin: Confirm, Cancel; check stock numbers each time.
6. Try to break it: open `admin.html` as a customer; open another customer's order link; log out in another tab during checkout.
7. Tell me the results; only then decide on deployment.

## 5. Issues found and fixed in this review
| Issue | Fix |
|---|---|
| Fabric.js 7 (the first CDN choice) defaults object origin to *center*; the dashed print box and the clip box were positioned assuming *left/top*, so the print area would have been misaligned | Origins set explicitly (`originX: "left"`, `originY: "top"`) |
| Text editing in Fabric 7 anchors by text alignment | Text created with `textAlign: "center"` |
| Stage border added 2 px so the canvas was slightly taller than the shirt picture | Border replaced by an outline (no size change); alignment checked in browser test |
| With Hosting `cleanUrls: true` the "log in then return" link would have lost its page name | `cleanUrls` set to `false` (links use `.html`) and `goToLogin` made robust either way |
| Loader gave a generic error and accepted any `fabric` global | Loader checks for the needed Fabric parts, tries next address, logs the list of failures, shows a useful message |
| If ImageKit refuses a resized address the picture would be blank | Pictures fall back to the original address once |
| Stale Cloudinary text in `firebase-config.js` and `FIREBASE_SETUP.md` | Replaced by ImageKit wording; remaining Cloudinary mentions in `PHASE2_VERIFICATION.md` are labelled historical |
| Test report said 38 rules tests | Corrected to 30 |
| Nothing stopped a customer page from importing admin-only functions or reading a whole collection | New static checks for both |

## 6. Remaining risks
- Rules untested; real Firebase untested; real Fabric untested on a phone (see section 1).
- CDN addresses unverified; mitigation: your own copy in `public/assets/vendor/`.
- A skilled customer can alter an order price (rules cannot recompute prices); admin must check the price differences shown before confirming.
- Stock changes only on confirm/cancel; two customers can order the last item.
- Customer design artwork is reduced (about 1000 px, 220 KB); not print-quality guaranteed.
- No Content-Security-Policy header yet (untestable offline; a wrong one could break sign-in).
- Firestore document-size limit: a design is limited to about 700 KB in code; kept under the 1 MiB limit by checks.
