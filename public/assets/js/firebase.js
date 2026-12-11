/*
  SR CASUALS - Firebase initialisation (single place)
  File: public/assets/js/firebase.js

  Every later page imports Firebase from THIS file, so the SDK version is
  written in only one place (FIREBASE_VERSION below).

  Services used: Authentication (email/password) and Cloud Firestore.
  NOT used: Analytics, Storage, Functions.

  Note: ES modules only work over http/https (Firebase Hosting or a local
  server), not when a file is opened directly from the phone's file manager.
*/
import { firebaseConfig } from "./firebase-config.js";

const FIREBASE_VERSION = "13.4.0"; // latest JS SDK seen on 2026-12-08 (see docs)
const CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;

const { initializeApp } = await import(`${CDN}/firebase-app.js`);
const authLib = await import(`${CDN}/firebase-auth.js`);
const fsLib = await import(`${CDN}/firebase-firestore.js`);

export const app = initializeApp(firebaseConfig);
export const auth = authLib.getAuth(app);
export const db = fsLib.getFirestore(app);

/* ---- Authentication helpers re-exported for later phases ---- */
export const {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updateProfile
} = authLib;

/* ---- Firestore helpers re-exported for later phases ---- */
export const {
  doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc,
  collection, query, where, orderBy, limit,
  serverTimestamp, writeBatch, runTransaction, onSnapshot, getCountFromServer
} = fsLib;

/*
  Is this signed-in user an admin?
  The answer comes from Firestore: a document admins/{uid} must exist.
  The owner creates that document by hand in the Firebase console.
  This function is only for showing/hiding the interface. The REAL
  protection is in firestore.rules, which checks the same document.
*/
export async function checkIsAdmin(user) {
  if (!user) return false;
  try {
    const snap = await fsLib.getDoc(fsLib.doc(db, "admins", user.uid));
    return snap.exists();
  } catch (err) {
    return false; // rules deny or network problem: treat as not admin
  }
}
