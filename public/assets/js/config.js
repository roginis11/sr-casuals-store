/*
  SR CASUALS - application settings (public values only)
  File: public/assets/js/config.js
*/
export const SIZES = ["S", "M", "L", "XL", "XXL"];

export const STANDARD_CATEGORIES = [
  { id: "mens", name: "Men's", sortOrder: 1 },
  { id: "womens", name: "Women's", sortOrder: 2 },
  { id: "unisex", name: "Unisex", sortOrder: 3 },
  { id: "custom", name: "Custom T-shirts", sortOrder: 4 }
];

export const ORDER_STATUSES = ["Pending", "Confirmed", "Processing", "Shipped", "Delivered", "Cancelled"];

// Which status changes the admin screen offers. (Firestore rules accept any
// valid status from an admin; this table keeps the normal workflow.)
export const NEXT_STATUS = {
  Pending: ["Confirmed", "Cancelled"],
  Confirmed: ["Processing", "Cancelled"],
  Processing: ["Shipped", "Cancelled"],
  Shipped: ["Delivered"],
  Delivered: [],
  Cancelled: []
};

export const LIMITS = {
  maxCartLines: 15,          // Firestore rules allow a limited number of lookups per batch
  maxQty: 20,                // matches firestore.rules
  lowStock: 3,
  maxUploadBytes: 5 * 1024 * 1024,   // customer image file size limit
  maxArtworkStoredBytes: 220 * 1024, // each stored artwork image after compression
  maxDesignStoredBytes: 700 * 1024,  // whole design must stay well under Firestore's 1 MiB document limit
  maxArtworkImages: 2
};

/*
  ImageKit (public values only).
  - urlEndpoint and publicKey are PUBLIC.
  - The ImageKit PRIVATE key must never appear anywhere in this project.
  - Browser uploads to ImageKit need a signature made with the private key on a
    server, so this app does not upload to ImageKit from the browser. Admin
    product images are uploaded in the ImageKit dashboard and pasted here as URLs
    (see docs/IMAGEKIT_SETUP.md). The public key is kept for a future
    server-assisted upload.
*/
export const IMAGEKIT = {
  urlEndpoint: "https://ik.imagekit.io/ei6go9abfq",
  publicKey: "public_QdeQhUK8Frfh88mHDme/dqRFn8M="
};

// Printable area on the front of the T-shirt, as fractions of the editor canvas.
export const PRINT_AREA = { x: 0.28, y: 0.22, w: 0.44, h: 0.46 };

// Fabric.js: first working address wins. A copy in assets/vendor/ (optional, see
// docs/FABRIC_SETUP.md) is tried first, then pinned CDN versions. No "latest" tags.
export const FABRIC_URLS = [
  "assets/vendor/fabric.min.js",
  "https://cdn.jsdelivr.net/npm/fabric@7.4.0/dist/index.min.js",
  "https://cdn.jsdelivr.net/npm/fabric@7.4.0/dist/index.js",
  "https://cdn.jsdelivr.net/npm/fabric@6.4.3/dist/index.js"
];
