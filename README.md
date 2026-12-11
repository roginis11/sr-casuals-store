# SR CASUALS - STYLE THAT SPEAKS.

T-shirt store for one owner: customers browse, customize and order (Cash on Delivery);
the owner manages products, stock and orders. HTML + CSS + vanilla JavaScript,
Firebase Authentication + Cloud Firestore, Firebase Hosting, ImageKit for product pictures,
Fabric.js for the 2D designer. No build step, no framework.

**Status: reviewed and fixed build. NOT deployed. NOT tested on a real phone, with the real Fabric.js, or against real Firebase. Firestore rules tests are written but NOT RUN.** (Not "production-ready" until those are done.)
Read `docs/TEST_REPORT.md` for exactly what was and was not tested.

## What is in the box

| Area | Pages |
|---|---|
| Customer | `index.html` home, `shop.html` browse/search/filter, `product.html`, `customize.html` (designer), `cart.html`, `checkout.html` (COD), `orders.html`, `profile.html`, `login.html` (login + register) |
| Admin | `admin.html` dashboard, `admin-products.html`, `admin-categories.html`, `admin-orders.html` |
| Other | `404.html`, `firestore.rules`, `firebase.json`, `.github/workflows/deploy-hosting.yml` (optional) |

## Folder tree

```
sr-casuals/
|-- README.md
|-- firebase.json  .firebaserc  firestore.rules  firestore.indexes.json
|-- .github/workflows/deploy-hosting.yml    optional auto-deploy
|-- docs/
|   |-- ANDROID_GUIDE.md        Beginner steps: Termux commands, preview (read first)
|   |-- FABRIC_SETUP.md         Designer library: addresses, verify, self-host
|   |-- PHONE_TEST_CHECKLIST.md 20-step designer test for your phone
|   |-- REVIEW_FIXES.md         What the review changed
|   |-- FIREBASE_SETUP.md       Console steps, rules, first admin
|   |-- IMAGEKIT_SETUP.md       Product images + why customer uploads are stored differently
|   |-- ADMIN_GUIDE.md          Owner's first-day checklist
|   |-- TEST_REPORT.md          What was tested, results, what was NOT tested
|   |-- RULES_TEST_PLAN.md      Manual Rules Playground checks + known limits
|   |-- DEPLOYMENT_ANDROID.md   GitHub Action deploy details
|   |-- DESIGN_AND_WIREFRAMES.md  Early design notes (see note at top)
|   `-- PHASE2_VERIFICATION.md  Service checks from Phase 2 (see note at top)
|-- tests/
|   |-- static-check.mjs   syntax, imports, links, secrets, query-rule checks (node)
|   |-- verify-fabric.mjs  checks Fabric.js addresses (needs internet)       (node)
|   |-- unit.test.mjs      pricing, validation, ImageKit URL rules      (node --test)
|   |-- e2e/run.py         browser tests with a FAKE Firebase           (python + playwright; fake Firebase + fake Fabric)
|   `-- rules.test.mjs     Firestore rules tests for the emulator       (needs Node + Java)
`-- public/                 <- the website (this folder is deployed)
    |-- *.html
    `-- assets/
        |-- css/style.css
        |-- img/  logo-full.png logo-header.png logo-mark.png favicon.png
        `-- js/
            |-- firebase-config.js   your public Firebase web config
            |-- firebase.js          Firebase start-up (Auth + Firestore, SDK 13.4.0)
            |-- config.js            sizes, statuses, limits, ImageKit public values
            |-- pricing.js           pure price/validation functions (unit tested)
            |-- data.js              ALL Firestore reads/writes
            |-- auth.js  layout.js  components.js  utils.js  images.js  fabric-loader.js
            `-- pages/               one script per page
```

## Rules of this project

- No Firebase Storage, no Firebase Analytics, no paid service, no framework, no backend server.
- Prices are whole rupees. Delivery charge is 0. COD only. No customer cancellation.
- Security = Firestore Security Rules + Firebase Authentication. Hidden buttons are not security.
- Never put a service-account key, the ImageKit **private** key or any password in `public/` or in Git.

## First time setup (short version)

1. `docs/FIREBASE_SETUP.md`: enable Email/Password, create Firestore (production mode), paste `firestore.rules`, publish.
2. Create your admin entry in the Firebase console (same document).
3. `docs/ANDROID_GUIDE.md`: Termux commands, run checks, preview locally. Deployment waits for your approval.
4. `docs/ADMIN_GUIDE.md`: create categories, add your first product, place a test order.
5. Run the tests in `docs/TEST_REPORT.md` section "Do these yourself".

## Known limitations (honest list)

- **Customer designs:** ImageKit cannot take safe browser uploads without a server that holds the private key, so a customer's design (preview + compressed artwork) is stored inside the order in Firestore. Artwork is shrunk (about 1000 px, 220 KB max). It is good for the owner to see and reprint by hand, **not guaranteed print-quality**.
- **Price tampering:** a technically skilled customer could send an altered order price. Rules cannot re-check prices from products. The admin screen compares every order with current prices and blocks Confirm until the owner accepts any difference.
- **Stock:** changes only when the admin confirms/cancels, so two customers can order the last item.
- **Designer:** front side only; no undo/redo; Fabric.js 7.4.0 from a CDN or your own copy (`docs/FABRIC_SETUP.md`); CDN addresses unverified; not yet tested on a phone (`docs/PHONE_TEST_CHECKLIST.md`).
- **Not built (out of scope):** online payment, shipping/courier API, email/SMS, AI, 3D, analytics, bulk orders, back-side design.
