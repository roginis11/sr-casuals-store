# ImageKit (product images)

Your ImageKit URL endpoint: `https://ik.imagekit.io/ei6go9abfq` (public).
Your ImageKit public key is stored in `public/assets/js/config.js` (also public).

## What the app does with ImageKit
- **Product pictures:** you upload them in the ImageKit website, then paste the URL (or a path like `/products/black-tee.jpg`) into the product form. The app accepts only addresses under your own endpoint and asks ImageKit for smaller versions on display (`?tr=w-400`).
- **Customer designs are NOT uploaded to ImageKit.** Verified from ImageKit's own client-upload description: a browser upload needs a signature made with your **private key** on a server (token + expiry). This project has no server, and the private key must never go in website code. So the design preview and compressed artwork are saved inside the order in Firestore instead.

## How to upload a product picture (works on a phone browser)
1. Log in at https://imagekit.io/dashboard.
2. Media Library > create a folder `products` > Upload.
3. Open the uploaded image, copy its URL.
4. In Admin > Products > Add product > Images, paste it.

## About the `?tr=w-400` resizing addresses
ImageKit's official documentation says a transformation can be passed as a query parameter (for example `...?tr=w-300,h-300`). So the **address format is verified**. Whether *your account* allows it (some accounts restrict or sign URLs) is **not tested**. If a resized picture does not load, the website automatically falls back to the original picture.

## Checks you must do (NOT VERIFIED by me)
- Your plan's storage/bandwidth limits and terms (imagekit.io pricing page).
- That your URL endpoint works: open `https://ik.imagekit.io/ei6go9abfq/<your-file-path>` in a browser.
- Keep the private key private. Never paste it in chat, in the repository or in `public/`.

## If you later want real uploads for customer designs
That needs a small trusted server that signs upload requests (for example a Firebase Cloud Function, which needs the Blaze billing plan - NOT VERIFIED). That is outside this internship scope.
