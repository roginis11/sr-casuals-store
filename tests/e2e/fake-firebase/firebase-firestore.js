// TEST DOUBLE ONLY - tiny in-memory Firestore (localStorage). It does NOT enforce
// security rules; real rules are tested separately in tests/rules.test.mjs.
const KEY = "fake_firestore_v1", TS = "__ts";
const load = () => JSON.parse(localStorage.getItem(KEY) || "{}");
const save = (s) => localStorage.setItem(KEY, JSON.stringify(s));
const err = (code, m) => Object.assign(new Error(m || code), { code });
const newId = () => "d" + Math.random().toString(36).slice(2, 10);
export const serverTimestamp = () => ({ __sentinel: "ts" });
const resolveVal = (v, now) => {
  if (v && v.__sentinel === "ts") return { [TS]: now };
  if (Array.isArray(v)) return v.map((x) => resolveVal(x, now));
  if (v && typeof v === "object" && !(TS in v)) { const o = {}; for (const k in v) o[k] = resolveVal(v[k], now); return o; }
  return v;
};
const hydrate = (v) => {
  if (Array.isArray(v)) return v.map(hydrate);
  if (v && typeof v === "object") { if (TS in v) return { toMillis: () => v[TS], toDate: () => new Date(v[TS]) }; const o = {}; for (const k in v) o[k] = hydrate(v[k]); return o; }
  return v;
};
const uid = () => localStorage.getItem("fake_auth_cur");
const isAdmin = () => { const s = load(); return !!(uid() && s["admins/" + uid()]); };
export const getFirestore = () => ({ __db: true });
export function doc(a, ...segs) {
  if (a.__db) { const p = segs.join("/"); return { type: "doc", path: p, id: p.split("/").pop() }; }
  if (a.type === "col") { const id = segs[0] || newId(); return { type: "doc", path: a.path + "/" + id, id }; }
  const p = a.path + "/" + segs.join("/"); return { type: "doc", path: p, id: p.split("/").pop() };
}
export function collection(a, ...segs) {
  if (a.__db) return { type: "col", path: segs.join("/") };
  return { type: "col", path: a.path + "/" + segs.join("/") };
}
export const where = (f, op, v) => ({ f, op, v });
export const orderBy = () => ({}); export const limit = () => ({});
export const query = (col, ...cs) => ({ type: "query", col, wheres: cs.filter((c) => c.f) });
const snap = (path, data) => ({ id: path.split("/").pop(), ref: { type: "doc", path, id: path.split("/").pop() }, exists: () => data !== undefined, data: () => (data === undefined ? undefined : hydrate(JSON.parse(JSON.stringify(data)))) });
export async function getDoc(ref) {
  const s = load(); const d = s[ref.path];
  if (ref.path.startsWith("products/") && d && d.isActive !== true && !isAdmin()) throw err("permission-denied");
  return snap(ref.path, d);
}
const listDocs = (q) => {
  const col = q.type === "query" ? q.col : q; const wheres = q.type === "query" ? q.wheres : [];
  const s = load(); const out = [];
  for (const p of Object.keys(s)) {
    if (!p.startsWith(col.path + "/")) continue;
    if (p.slice(col.path.length + 1).includes("/")) continue;
    if (wheres.every((w) => s[p][w.f] === w.v)) out.push(snap(p, s[p]));
  }
  return out;
};
export async function getDocs(q) { const docs = listDocs(q); return { docs, size: docs.length, empty: !docs.length, forEach: (f) => docs.forEach(f) }; }
export async function getCountFromServer(q) { const n = listDocs(q).length; return { data: () => ({ count: n }) }; }
const applySet = (s, path, data, now) => { s[path] = resolveVal(data, now); };
const applyUpdate = (s, path, data, now) => {
  if (!s[path]) throw err("not-found", "No document to update: " + path);
  for (const [k, v] of Object.entries(data)) {
    const parts = k.split("."); let o = s[path];
    for (let i = 0; i < parts.length - 1; i++) { o[parts[i]] = o[parts[i]] || {}; o = o[parts[i]]; }
    o[parts[parts.length - 1]] = resolveVal(v, now);
  }
};
export async function setDoc(ref, data) { const s = load(); applySet(s, ref.path, data, Date.now()); save(s); }
export async function addDoc(col, data) { const r = doc(col); await setDoc(r, data); return r; }
export async function updateDoc(ref, data) { const s = load(); applyUpdate(s, ref.path, data, Date.now()); save(s); }
export async function deleteDoc(ref) { const s = load(); delete s[ref.path]; save(s); }
export function writeBatch() {
  const ops = [];
  return {
    set: (r, d) => ops.push(["set", r, d]), update: (r, d) => ops.push(["update", r, d]), delete: (r) => ops.push(["delete", r]),
    commit: async () => {
      const s = load(), now = Date.now();
      // emulate the rule: customers cannot overwrite an existing order
      for (const [t, r] of ops) if (t === "set" && r.path.startsWith("orders/") && !r.path.includes("/items/") && s[r.path] && !isAdmin()) throw err("permission-denied");
      for (const [t, r, d] of ops) { if (t === "set") applySet(s, r.path, d, now); else if (t === "update") applyUpdate(s, r.path, d, now); else delete s[r.path]; }
      save(s);
    }
  };
}
export async function runTransaction(db, fn) {
  const ops = [];
  const tx = { get: (r) => getDoc(r), update: (r, d) => ops.push(["update", r, d]), set: (r, d) => ops.push(["set", r, d]) };
  const res = await fn(tx);
  const s = load(), now = Date.now();
  for (const [t, r, d] of ops) { if (t === "set") applySet(s, r.path, d, now); else applyUpdate(s, r.path, d, now); }
  save(s); return res;
}
export const onSnapshot = () => () => {};
