> **Update (full build):** image hosting is now **ImageKit**, not Cloudinary. Read `docs/IMAGEKIT_SETUP.md`. The Firebase and Fabric.js findings below still apply (Fabric.js newest version found: 7.4.0; the CDN path is unconfirmed).

# Phase 2 verification record

Date checked: **2026-12-08**. Method: web search of official pages. I (Claude)
could only read what search returned; I did not log in to any console, create
any account, or run anything on a phone. Anything marked NOT VERIFIED must be
checked by you.

## A. Verified from official sources

| Item | What was found | Source | Status |
|---|---|---|---|
| Firebase JS SDK version | 13.4.0 is the latest release (16 Nov 2026) | firebase.google.com/support/release-notes/js | VERIFIED (as read in search results) |
| Firebase CLI | v15.37.0 listed as latest | firebase.google.com/support/releases | VERIFIED |
| Firebase plans | Spark (no card) and Blaze (pay-as-you-go) | firebase.google.com/docs/projects/billing/firebase-pricing-plans | VERIFIED |
| Firestore free quota (Standard edition) | 1 GiB stored, 50,000 reads/day, 20,000 writes/day, 20,000 deletes/day, 10 GiB/month outbound; resets daily | firebase.google.com/docs/firestore/quotas | VERIFIED |
| Hosting storage on Spark | 10 GB no-cost storage listed. Transfer limits not read: check the pricing page | firebase.google.com/pricing | PARTLY VERIFIED |
| Authentication | Email/password is a no-cost feature | firebase.google.com/pricing | VERIFIED (limits NOT checked) |
| Cloud Storage on Spark | Pricing table shows "Not applicable" on the no-cost plan, matching your decision to avoid Firebase Storage | firebase.google.com/pricing | VERIFIED (read from a table; do not rely on it) |
| Rules lookup limits | exists()/get()/getAfter(): 10 per single request, 20 per batched write; some calls cached | firebase.google.com/docs/firestore/quotas | VERIFIED |
| *(HISTORICAL - Cloudinary is no longer used)* Cloudinary Free plan | 25 monthly credits (1 credit = 1,000 transformations or 1 GB storage or 1 GB bandwidth); no card needed; limits are soft | cloudinary.com/documentation/billing_and_plans | VERIFIED |
| *(HISTORICAL - not used)* Cloudinary unsigned uploads | Exist; use a preset created in the Console; anyone who knows the preset name can upload under its rules, so restrict it | cloudinary.com docs and a 2026 API guide (secondary) | PARTLY VERIFIED |
| Fabric.js licence | MIT | github.com/fabricjs/fabric.js | VERIFIED |
| Fabric.js version | 7.4.0 (May 2026) is the newest release I found; 7.x is described as basically 6.x | fabricjs.com docs, release mirror | PARTLY VERIFIED - check for newer |
| Fabric.js security | An SVG-export XSS (CVE-2026-27013) affects versions before 7.2.0; 7.4.0 notes another security fix. So do not use old versions | Mend.io database, release notes | VERIFIED (secondary sources) |
| GitHub Action for Hosting | FirebaseExtended/action-hosting-deploy@v0; needs a service-account JSON key stored as a GitHub secret | github.com/FirebaseExtended/action-hosting-deploy | VERIFIED |

## B. NOT VERIFIED - you must check

| Item | Why | How to check |
|---|---|---|
| Hosting data-transfer allowance on Spark | Not read | firebase.google.com/pricing, Hosting row |
| Authentication monthly limits on your plan | Not read | Same pricing page, Authentication rows |
| *(HISTORICAL)* Cloudinary upload limits | Not applicable any more | none |
| ImageKit plan limits and terms | Not read | imagekit.io pricing page and terms |
| Fabric.js CDN path `fabric@7.4.0/dist/index.js` | Path used by the 6.x README; 7.x not confirmed | Open `editor-test.html`; it tells you if Fabric failed to load |
| Fabric.js touch behaviour on your phone | Needs a real device | Run the checklist on `editor-test.html` |
| Newer Fabric.js than 7.4.0 | Search may be out of date | npmjs.com/package/fabric |
| Termux + firebase-tools on current Android | Not verified; no reliable current guide found | Treat as optional and unverified |
| Console screen names (Authentication, Firestore) | Consoles change | Follow closest matching labels |

## C. Competitor observations (Bewakoof, Qikink, Printful, Printify)

NOT OBSERVED. I did not visit these sites, so no feature is claimed. Fill the
table yourself using the method in the Phase 1 document, section 7. Record the
date and page address for each cell.

| Aspect | Bewakoof | Qikink | Printful | Printify |
|---|---|---|---|---|
| Product page (sizes, colours, stock) | | | | |
| Design tool (upload, text, position) | | | | |
| Printable area shown | | | | |
| Mockup style | | | | |
| Checkout steps | | | | |
| Order status wording | | | | |

## D. Decisions that follow from verification

1. Use Firebase JS SDK **13.4.0** from the official gstatic CDN, set in one file (`firebase.js`).
2. Use **Fabric.js 7.4.0** (MIT) for the trial; pin an exact version, never "latest".
3. Do not use Firebase Storage or Analytics. *(Historical decision, replaced: image hosting is now ImageKit.)*.
4. Orders and their items are saved in **one batched write**, limited to about 15 items, because of the 20-lookup limit per batch.
5. Firestore location and plan: stay on Spark until a feature truly needs more.
