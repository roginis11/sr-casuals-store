/*
  SR CASUALS - image helpers.

  1) ImageKit URLs (admin product images). The admin uploads in the ImageKit
     dashboard and pastes the URL. We only accept URLs under our own endpoint.
  2) Customer artwork: validated and compressed in the browser, then stored
     inside the design data (see docs/IMAGEKIT_SETUP.md for why).
*/
import { IMAGEKIT, LIMITS } from "./config.js";

// Accepts a full ImageKit URL or a path like /products/shirt.jpg. Returns a clean URL or null.
export function normalizeImageKitUrl(input) {
  let s = String(input || "").trim();
  if (!s) return null;
  if (s.startsWith("/") && !s.startsWith("//")) s = IMAGEKIT.urlEndpoint + s;
  let u;
  try { u = new URL(s); } catch (e) { return null; }
  if (u.protocol !== "https:") return null;
  if (!(u.origin + u.pathname).startsWith(IMAGEKIT.urlEndpoint + "/")) return null;
  if (/[\s<>"']/.test(s)) return null;
  u.search = "";   // drop transformations; they are added when displaying
  u.hash = "";
  return u.toString();
}

// Resize on delivery using ImageKit's URL transformation (smaller, faster images).
export function ikResize(url, width) {
  if (typeof url !== "string" || !url.startsWith(IMAGEKIT.urlEndpoint + "/")) return url;
  return url + (url.includes("?") ? "&" : "?") + "tr=w-" + Math.round(width);
}

export function dataUrlBytes(dataUrl) {
  const i = dataUrl.indexOf(",");
  return Math.floor((dataUrl.length - i - 1) * 0.75);
}

const ALLOWED = ["image/png", "image/jpeg", "image/webp"];

export function validateImageFile(file) {
  if (!file) return "No file chosen.";
  if (!ALLOWED.includes(file.type)) return "Only PNG, JPG or WebP images are allowed.";
  if (file.size > LIMITS.maxUploadBytes) return "That image is larger than 5 MB. Choose a smaller one.";
  return "";
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That file is not a readable image.")); };
    img.src = url;
  });
}

/*
  Shrink an image so it can be stored with the order. PNG stays PNG (keeps
  transparent logos); other types become JPEG. The size is reduced step by
  step until it fits under maxBytes. Returns a data URL.
*/
export async function compressImageFile(file, maxBytes = LIMITS.maxArtworkStoredBytes) {
  const problem = validateImageFile(file);
  if (problem) throw new Error(problem);
  const img = await loadImage(file);
  const keepPng = file.type === "image/png";
  const sides = [1000, 800, 640, 500, 400, 320, 240];
  for (const side of sides) {
    const scale = Math.min(1, side / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const hgt = Math.max(1, Math.round(img.height * scale));
    const c = document.createElement("canvas");
    c.width = w; c.height = hgt;
    const ctx = c.getContext("2d");
    if (!keepPng) { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, hgt); }
    ctx.drawImage(img, 0, 0, w, hgt);
    const out = keepPng ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.85);
    if (dataUrlBytes(out) <= maxBytes) return out;
    if (!keepPng) {
      const lower = c.toDataURL("image/jpeg", 0.65);
      if (dataUrlBytes(lower) <= maxBytes) return lower;
    }
  }
  throw new Error("This image is too detailed to store. Try a simpler or smaller image.");
}
