> **Update (full build):** an automated version of most of these checks is in `tests/rules.test.mjs` (needs the Firebase emulator; NOT YET RUN). Run these manual Playground checks too.

# Firestore rules: test plan and known limitations

**The rules in `firestore.rules` are a DRAFT. They have not been run in the
Rules Playground by anyone. Do not call them secure until the tests below pass.**

## 1. How to use the Rules Playground (console)
1. Firebase console > Firestore Database > **Rules** tab > **Rules Playground**.
2. Choose the request type (get / list / create / update / delete) and type the path.
3. Toggle **Authenticated** on and enter a test UID (any text, e.g. `custA`), or off for a guest.
4. For tests that use data, tick **Firestore data** or paste the document body where the playground allows.
5. Click **Run**. Compare with the "Expected" column. Record Pass/Fail.

Set-up for tests that need an admin: temporarily create `admins/adminX` in the
console (then delete it after testing). For order tests create sample documents
in the console only while testing, then delete them.

## 2. Test cases

| # | Request | As | Expected |
|---|---|---|---|
| R1 | get `products/p1` where isActive = true | guest | Allow |
| R2 | get `products/p2` where isActive = false | guest | **Deny** |
| R3 | create `products/pX` with valid fields | customer `custA` | **Deny** |
| R4 | create `products/pX` with valid fields | admin `adminX` | Allow |
| R5 | update `products/p1` changing stock/basePrice | customer | **Deny** |
| R6 | get `admins/custA` | `custA` | Deny (no such doc is fine) / Allow only if doc exists |
| R7 | get `admins/adminX` | `custA` | **Deny** |
| R8 | create / update `admins/custA` | `custA` | **Deny** |
| R9 | create `admins/custA` | admin `adminX` | **Deny** (console only) |
| R10 | get `users/custA` | `custA` | Allow |
| R11 | get `users/custA` | `custB` | **Deny** |
| R12 | create `users/custA` with a `role` field | `custA` | **Deny** |
| R13 | create `users/custA` valid (fullName, email = token email, createdAt = server time) | `custA` | Allow |
| R14 | list `users` | customer | **Deny** |
| R15 | create `users/custA/cartItems/c1` valid | `custA` | Allow |
| R16 | get `users/custA/cartItems/c1` | `custB` | **Deny** |
| R17 | create cart item with quantity 0 or 99 | `custA` | **Deny** |
| R18 | create `orders/o1` with userId = custA, status Pending, paymentMethod COD, stockDeducted false, deliveryCharge 0, matching totals, createdAt/updatedAt = server time | `custA` | Allow (together with its items; see R22) |
| R19 | same but status = Confirmed | `custA` | **Deny** |
| R20 | same but userId = custB | `custA` | **Deny** |
| R21 | same but paymentMethod = Card | `custA` | **Deny** |
| R22 | create `orders/o1/items/i1` alone (order not in same batch) | `custA` | **Deny** (Playground may not simulate batches; test this in the app in Phase 3) |
| R23 | update `orders/o1` status | `custA` | **Deny** |
| R24 | update `orders/o1` status to Confirmed + stockDeducted + updatedAt | admin | Allow |
| R25 | update `orders/o1` changing `total` | admin | **Deny** |
| R26 | update `orders/o1` status to "Shipping" (not in list) | admin | **Deny** |
| R27 | get `orders/o1` | `custB` | **Deny** |
| R28 | get `orders/o1` | admin | Allow |
| R29 | delete anything in `orders` | admin | **Deny** |
| R30 | read any unlisted path, e.g. `secrets/x` | anyone | **Deny** |

## 3. Known limitations and the smallest safe corrections

| Issue | Explanation | Handling |
|---|---|---|
| **Price tampering** | A customer's browser sends the order prices. Rules cannot look up every item's product price and recompute totals. The rules only check totals are internally consistent. | Phase 1 already accepts this: the admin compares ordered price with current price before pressing Confirm. A later upgrade could use Cloud Functions (needs Blaze plan: not verified). |
| **Stock** | Customers can never write stock. Stock is changed by the admin when confirming. Two customers can order the last item. | Admin checks stock when confirming (as in Phase 1). |
| **Order items in one batch** | Phase 1 allowed items as a subcollection. To stop items being added to old orders, the rules require each item to be written in the same batch as its order (`createdAt == request.time`). This changes how the app must save orders (use `writeBatch`) but not the data model. | Smallest correction, no scope change. |
| **Lookup limits** | A batched write may use 20 rule lookups. Each item uses 1 (some may be cached). | Cap an order at about 15 lines in Phase 3. |
| **Query constraints** | Rules are not filters. Guest product queries must include `where("isActive","==",true)`; customer order queries must include `where("userId","==",uid)`. | Follow in Phase 3/4 code. Missing filters give "permission denied". |
| **Public stock numbers** | Product documents (including stock per size) are readable by anyone. | Acceptable for this store. |
| **Admin status changes** | An admin can set any valid status in any order (no state machine). | Acceptable; one trusted admin. |
| **Composite indexes** | Queries with `where` + `orderBy` need an index. | Firestore shows an error with a link to create it. |
| **No server-side email check** | Rules check `request.auth.token.email` only for the profile email. | Fine. |
| **Cart prices** | Cart `unitPrice` is display-only and client-supplied. | Orders re-read current prices in Phase 3 before saving. |

## 4. When can the rules be called "tested"?
When R1-R30 have been run and any Fail has been fixed, and Phase 3 and Phase 4
have repeated the access tests (Phase 1 test cases T-16 to T-18) from the real app.
