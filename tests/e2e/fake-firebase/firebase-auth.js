// TEST DOUBLE ONLY - in-memory email/password auth stored in localStorage.
const USERS = "fake_auth_users", CUR = "fake_auth_cur";
const users = () => JSON.parse(localStorage.getItem(USERS) || "{}");
const saveUsers = (u) => localStorage.setItem(USERS, JSON.stringify(u));
const listeners = [];
const err = (code) => Object.assign(new Error(code), { code });
const current = () => { const id = localStorage.getItem(CUR); const u = id && users()[id]; return u ? { uid: u.uid, email: u.email, displayName: u.displayName || null } : null; };
const auth = { get currentUser() { return current(); }, authStateReady: async () => {} };
const notify = () => listeners.forEach((cb) => cb(current()));
export const getAuth = () => auth;
export async function createUserWithEmailAndPassword(a, email, password) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw err("auth/invalid-email");
  if (password.length < 6) throw err("auth/weak-password");
  const all = users();
  if (Object.values(all).some((u) => u.email === email.toLowerCase())) throw err("auth/email-already-in-use");
  const uid = "u" + (Object.keys(all).length + 1) + Math.random().toString(36).slice(2, 6);
  all[uid] = { uid, email: email.toLowerCase(), password }; saveUsers(all);
  localStorage.setItem(CUR, uid); notify();
  return { user: current() };
}
export async function signInWithEmailAndPassword(a, email, password) {
  const u = Object.values(users()).find((x) => x.email === email.toLowerCase() && x.password === password);
  if (!u) throw err("auth/invalid-credential");
  localStorage.setItem(CUR, u.uid); notify();
  return { user: current() };
}
export async function signOut() { localStorage.removeItem(CUR); notify(); }
export function onAuthStateChanged(a, cb) { listeners.push(cb); Promise.resolve().then(() => cb(current())); return () => listeners.splice(listeners.indexOf(cb), 1); }
export async function sendPasswordResetEmail() {}
export async function updateProfile(user, p) { const all = users(); if (all[user.uid]) { all[user.uid].displayName = p.displayName; saveUsers(all); } }
