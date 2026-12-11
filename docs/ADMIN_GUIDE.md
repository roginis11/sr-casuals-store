# Owner's first-day checklist

1. Finish `docs/FIREBASE_SETUP.md` (sign-in on, Firestore created, rules published, your admin document created).
2. Open the website, **Login / Register**, create your own account (same email as the admin account).
3. After logging in you will see **Admin** in the menu. If not: the `admins/{your UID}` document is missing or wrong.
4. **Admin > Categories:** press "Create standard categories" (Men's, Women's, Unisex, Custom T-shirts).
5. Upload your product pictures in ImageKit (`docs/IMAGEKIT_SETUP.md`).
6. **Admin > Products > Add product:** name, category, price (whole rupees), colours, sizes + stock, images. Tick *Customizable* and set the customization charge for T-shirts customers may design.
7. Look at the shop as a customer (another browser/private tab). Place a test order, then in **Admin > Orders**:
   - Pending: check the customer details, the design preview/artwork, the price and stock lines, then **Confirm order** (stock is deducted once).
   - Then Processing, Shipped, Delivered. You can cancel before Shipped (stock is returned).
8. Delete your test order data in the Firebase console when finished testing, and restore any stock you changed.

Tips
- Hide a product (button *Hide*) instead of deleting it when it sells out for a while.
- If the order screen says prices changed, decide whether to honour the old price. You must tick the box to confirm.
- Customer artwork: use "Download artwork" on the order, and check the quality before printing.
