/*
  Static project check (no browser, no network).
  1. Every JavaScript file passes a syntax check.
  2. Every named import points to a file that exports that name.
  3. Every local link/script/image in the HTML pages exists.
  Run:  node tests/static-check.mjs
*/
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
let failures = 0;
const fail = (m) => { failures++; console.log("FAIL:", m); };

function walk(dir, out = []) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    fs.statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
}
const files = walk(root);
const tempDir = path.join(path.dirname(fileURLToPath(import.meta.url)), ".tmp");
fs.mkdirSync(tempDir, { recursive: true });
const js = files.filter((f) => f.endsWith(".js"));
const html = files.filter((f) => f.endsWith(".html"));

function exportsOf(src) {
  const names = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function|const|let|class)\s+([A-Za-z0-9_$]+)/g)) names.add(m[1]);
  for (const m of src.matchAll(/export\s+const\s*\{([^}]*)\}\s*=/g)) m[1].split(",").map((s) => s.trim().split(":").pop().trim()).filter(Boolean).forEach((n) => names.add(n));
  for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) m[1].split(",").map((s) => s.trim().split(/\s+as\s+/).pop()).filter(Boolean).forEach((n) => names.add(n));
  return names;
}

// 1. syntax
for (const f of js) {
  const tmp = path.join(tempDir, "sc_" + path.basename(f) + ".mjs");
  fs.copyFileSync(f, tmp);
  try { execFileSync("node", ["--check", tmp], { stdio: "pipe" }); } catch (e) { fail("syntax error in " + path.relative(root, f) + "\n" + e.stderr); }
}

// 2. imports
for (const f of js) {
  const src = fs.readFileSync(f, "utf8");
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']([^"']+)["']/g)) {
    const spec = m[2];
    if (!spec.startsWith(".")) continue;
    const target = path.resolve(path.dirname(f), spec);
    if (!fs.existsSync(target)) { fail(`${path.relative(root, f)} imports missing file ${spec}`); continue; }
    const ex = exportsOf(fs.readFileSync(target, "utf8"));
    for (const n of m[1].split(",").map((s) => s.trim().split(/\s+as\s+/)[0]).filter(Boolean)) {
      if (!ex.has(n)) fail(`${path.relative(root, f)} imports "${n}" but ${spec} does not export it`);
    }
  }
}

// 3. html references
for (const f of html) {
  const src = fs.readFileSync(f, "utf8");
  for (const m of src.matchAll(/(?:src|href)="([^"#?]+)(?:[?#][^"]*)?"/g)) {
    const ref = m[1];
    if (/^(https?:|mailto:|tel:|data:)/.test(ref)) continue;
    const target = ref.startsWith("/") ? path.join(root, ref) : path.resolve(path.dirname(f), ref);
    if (!fs.existsSync(target)) fail(`${path.relative(root, f)} references missing ${ref}`);
  }
}

// 4. internal links built in JS
const known = new Set(html.map((f) => path.basename(f)));
for (const f of js) {
  const src = fs.readFileSync(f, "utf8");
  for (const m of src.matchAll(/["'`]([a-z\-]+\.html)(?:\?[^"'`]*)?["'`]/g)) {
    if (!known.has(m[1])) fail(`${path.relative(root, f)} links to missing page ${m[1]}`);
  }
}

// 5. secrets scan
for (const f of [...js, ...html]) {
  const src = fs.readFileSync(f, "utf8");
  if (/private_key|BEGIN PRIVATE KEY|private_[A-Za-z0-9+/=]{16,}|"type"\s*:\s*"service_account"/.test(src)) fail("possible secret in " + path.relative(root, f));
}


// 6. admin-only data functions must only be used by admin pages (rules would refuse them for customers)
const ADMIN_ONLY = ["getAllProducts", "getAllCategories", "getAllOrders", "getCounts", "checkOrderItems", "changeOrderStatus", "createProduct", "updateProduct", "deleteProduct", "saveCategory", "deleteCategory"];
for (const f of js) {
  const rel = path.relative(root, f);
  if (rel.endsWith("data.js") || path.basename(f).startsWith("admin")) continue;
  const src = fs.readFileSync(f, "utf8");
  for (const name of ADMIN_ONLY) if (new RegExp("\\b" + name + "\\b").test(src)) fail(`${rel} uses admin-only function ${name}`);
}

// 7. every unfiltered collection read in data.js must be in an admin-only function
{
  const src = fs.readFileSync(path.join(root, "assets/js/data.js"), "utf8");
  const fns = src.split(/\nexport (?:async )?function /).slice(1);
  for (const fn of fns) {
    const name = fn.slice(0, fn.indexOf("("));
    const unfiltered = /getDocs\(collection\(db, "(products|categories|orders)"\)\)/.test(fn);
    if (unfiltered && !ADMIN_ONLY.includes(name)) fail(`data.js function ${name} reads a whole collection but is not admin-only`);
  }
  if (!/where\("isActive", "==", true\)/.test(src)) fail("data.js is missing the isActive filter for public reads");
  if (!/where\("userId", "==", uid\)/.test(src)) fail("data.js is missing the userId filter for customer orders");
}

console.log(`${js.length} JS files, ${html.length} HTML files checked.`);
console.log(failures ? `${failures} problem(s) found.` : "PASS: static checks all passed.");
process.exit(failures ? 1 : 0);
