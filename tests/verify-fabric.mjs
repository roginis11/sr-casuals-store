/*
  Checks the Fabric.js addresses listed in public/assets/js/config.js.
  For each https address: downloads it, checks the HTTP status and that the file
  really looks like Fabric.js (contains Canvas, IText, Rect and a version/global).
  Run on a device WITH internet:   node tests/verify-fabric.mjs
  To also save the first good file for self-hosting (recommended):
                                    node tests/verify-fabric.mjs --download
  (saves public/assets/vendor/fabric.min.js)
  Needs Node.js 18 or newer (built-in fetch).
*/
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FABRIC_URLS } from "../public/assets/js/config.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wantDownload = process.argv.includes("--download");
let good = null, failures = 0;

for (const url of FABRIC_URLS) {
  if (!url.startsWith("https://")) {
    const local = path.join(root, "public", url);
    console.log(`${fs.existsSync(local) ? "FOUND   " : "MISSING "} ${url}  (optional local copy)`);
    continue;
  }
  try {
    const res = await fetch(url);
    const text = await res.text();
    const looksRight = /\bIText\b/.test(text) && /\bCanvas\b/.test(text) && /\bRect\b/.test(text) && /fabric/i.test(text);
    const version = (text.match(/version\s*[=:]\s*["'](\d+\.\d+\.\d+)["']/) || [])[1] || "not found in file";
    console.log(`${res.ok && looksRight ? "OK      " : "PROBLEM "} ${url}\n          status ${res.status}, ${(text.length / 1024).toFixed(0)} KB, content-type ${res.headers.get("content-type")}, looks like Fabric.js: ${looksRight}, version text: ${version}`);
    if (res.ok && looksRight) { if (!good) good = { url, text }; } else failures++;
  } catch (e) {
    failures++;
    console.log(`ERROR    ${url}\n          ${e.message}`);
  }
}
if (wantDownload && good) {
  const dir = path.join(root, "public/assets/vendor");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "fabric.min.js"), good.text);
  console.log(`\nSaved ${good.url} -> public/assets/vendor/fabric.min.js`);
}
console.log(good ? "\nAt least one address works." : "\nNo address could be verified. Check your internet connection and the URLs.");
process.exit(good ? 0 : 1);
