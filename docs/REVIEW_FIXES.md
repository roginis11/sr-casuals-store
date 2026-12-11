# Changes made in the review (2026-12-09)

Changed files
- `public/assets/js/pages/customize.js` - explicit origins for print box/clip, text alignment
- `public/assets/js/fabric-loader.js` - API check, fallbacks, useful error
- `public/assets/js/config.js` - local Fabric copy tried first, pinned CDN list kept (ImageKit values untouched)
- `public/assets/js/components.js`, `pages/product.js` - image fallback if a resized ImageKit address fails
- `public/assets/js/auth.js` - login redirect works with or without `.html`
- `public/assets/js/firebase-config.js` - comments only (values unchanged)
- `public/assets/css/style.css` - stage border -> outline
- `firebase.json` - `cleanUrls: false`
- `tests/static-check.mjs`, `tests/unit.test.mjs`, `tests/e2e/run.py` (+ `tests/e2e/fake-fabric.js`), new `tests/verify-fabric.mjs`
- Docs: `README.md`, `TEST_REPORT.md`, `ANDROID_GUIDE.md`, `DEPLOYMENT_ANDROID.md`, `IMAGEKIT_SETUP.md`, `FIREBASE_SETUP.md`, `PHASE2_VERIFICATION.md`; new `FABRIC_SETUP.md`, `PHONE_TEST_CHECKLIST.md`, `REVIEW_FIXES.md`

Not changed on purpose: `firestore.rules` (reviewed, not weakened), `tests/rules.test.mjs`, Firebase config values, ImageKit endpoint/public key, business rules, folder structure.
