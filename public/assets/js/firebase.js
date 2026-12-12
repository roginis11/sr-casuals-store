
import { firebaseConfig } from "./firebase-config.js";

const FIREBASE_VERSION = "13.4.0";
const CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;

const { initializeApp } = await import(`${CDN}/firebase-app.js`);
const authLib = await import(`${CDN}/firebase-auth.js`);
const fsLib = await import(`${CDN}/firebase-firestore.js`);

export const app = initializeApp(firebaseConfig);
export const auth = authLib.getAuth(app);
export const db = fsLib.getFirestore(app);

export const {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updateProfile
} = authLib;

export const {
  doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc,
  collection, query, where, orderBy, limit,
  serverTimestamp, writeBatch, runTransaction, onSnapshot, getCountFromServer
} = fsLib;

// Admin status is stored in users/{uid}.isAdmin.
export async function checkIsAdmin(user) {
  if (!user) return false;

  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    return snap.exists() && snap.data().isAdmin === true;
  } catch (err) {
    console.error("Admin check failed:", err);
    return false;
  }
}
