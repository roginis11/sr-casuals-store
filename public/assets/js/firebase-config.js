/*
  SR CASUALS - Firebase web configuration
  File: public/assets/js/firebase-config.js

  These values were copied from the Firebase console (Project settings >
  Your apps > Web app) for the project "sr-casuals".

  IMPORTANT - what this file is and is not:
  - This is PUBLIC configuration. It only tells the browser WHICH Firebase
    project to talk to. It is not a password.
  - Real protection comes from Firestore Security Rules (firestore.rules)
    and Firebase Authentication, not from hiding this file.
  - NEVER put a service-account JSON key, a private key, or the ImageKit
    PRIVATE key in this file or anywhere in the public/ folder.

  Firebase Analytics is intentionally NOT used. The measurementId below is
  kept only because it is part of the config Firebase generated; nothing in
  the app loads or depends on Analytics.

  Firebase Storage is intentionally NOT used. Product images are hosted on
  ImageKit (see docs/IMAGEKIT_SETUP.md) and customer design previews are kept
  inside Firestore orders. The storageBucket value below is kept only because
  it is part of the generated config; nothing loads or uses it.
*/
export const firebaseConfig = {
  apiKey: "AIzaSyCrxun5IzKX_JuPSuQHZHOeu6mgV3z5u1I",
  authDomain: "sr-casuals.firebaseapp.com",
  projectId: "sr-casuals",
  storageBucket: "sr-casuals.firebasestorage.app",
  messagingSenderId: "1026370675896",
  appId: "1:1026370675896:web:68d344cae3dba7fa9fc04d",
  measurementId: "G-EVNL7C3K7L"
};
