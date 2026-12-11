/*
  SR CASUALS - authentication and access checks.
  Customers and admin use the same login. Admin = a document admins/{uid}
  created by the owner in the Firebase console. The page checks below only
  decide what to SHOW; Firestore Security Rules are the real protection.
*/
import {
  auth, db, doc, getDoc, setDoc, serverTimestamp, checkIsAdmin,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
  updateProfile, sendPasswordResetEmail
} from "./firebase.js";
import { clear, h } from "./utils.js";

export async function getUser() {
  await auth.authStateReady();
  return auth.currentUser;
}

let adminUid = null;
let adminValue = false;
export async function isAdmin(user) {
  if (!user) return false;
  if (adminUid === user.uid) return adminValue;
  adminValue = await checkIsAdmin(user);
  adminUid = user.uid;
  return adminValue;
}

export function friendlyAuthError(err) {
  const code = err && err.code ? String(err.code) : "";
  const map = {
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/wrong-password": "Email or password is incorrect.",
    "auth/user-not-found": "Email or password is incorrect.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/email-already-in-use": "An account with this email already exists. Try logging in.",
    "auth/weak-password": "Password is too weak. Use at least 6 characters.",
    "auth/network-request-failed": "Network problem. Check your internet connection and try again.",
    "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
    "auth/operation-not-allowed": "Email/password sign-in is not enabled in Firebase yet.",
    "auth/user-disabled": "This account has been disabled."
  };
  return map[code] || "Could not complete that. Please try again.";
}

// Make sure a users/{uid} profile exists (creates it if the first attempt failed earlier).
export async function ensureProfile(user, fullName, phone) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return;
  const data = {
    fullName: (fullName || user.displayName || (user.email || "Customer").split("@")[0]).slice(0, 80),
    email: user.email,
    createdAt: serverTimestamp()
  };
  if (phone) data.phone = phone;
  await setDoc(ref, data);
}

export async function register({ fullName, email, password, phone }) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  try { await updateProfile(cred.user, { displayName: fullName.trim() }); } catch (e) { /* not critical */ }
  await ensureProfile(cred.user, fullName.trim(), phone && phone.trim());
  return cred.user;
}

export async function login(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  try { await ensureProfile(cred.user); } catch (e) { /* profile can be created later */ }
  return cred.user;
}

export function logout() { return signOut(auth); }
export function resetPassword(email) { return sendPasswordResetEmail(auth, email.trim()); }

// Only allow redirects to pages inside this site.
export function safeNext(value) {
  if (typeof value !== "string") return "index.html";
  if (!/^[a-z0-9_\-]+\.html(\?[a-zA-Z0-9_=&%\-.]*)?$/i.test(value)) return "index.html";
  return value;
}

export function goToLogin() {
  let here = location.pathname.split("/").pop() || "index.html";
  if (!here.includes(".")) here += ".html"; // works even if the host hides ".html"
  const next = safeNext(here + location.search);
  location.replace("login.html?next=" + encodeURIComponent(next));
}

// Pages for signed-in customers. Returns the user or null (after redirecting).
export async function requireLogin() {
  const user = await getUser();
  if (!user) { goToLogin(); return null; }
  return user;
}

// Admin pages. Returns the user, or null after showing "no access".
export async function requireAdmin(mainEl) {
  const user = await getUser();
  if (!user) { goToLogin(); return null; }
  if (!(await isAdmin(user))) {
    clear(mainEl).append(
      h("div", { class: "notice error", role: "alert" },
        h("h1", { text: "No access" }),
        h("p", { text: "This area is only for the store owner." }),
        h("a", { class: "btn", href: "index.html" }, "Back to store"))
    );
    return null;
  }
  return user;
}
