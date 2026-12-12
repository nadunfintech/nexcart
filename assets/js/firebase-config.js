/*
  SL NexCart — Firebase connection
  ─────────────────────────────────────────────
  Replace the placeholder values below with the web app settings from your
  NEW Firebase project (Firebase console → Project settings → Your apps).

  Use exactly the SAME block in:
    1) main-site/assets/js/firebase-config.js
    2) admin-panel/assets/js/firebase-config.js

  No private service-account key belongs in this file. Firebase web config
  values are public identifiers; security is handled by Firestore rules
  and Firebase Authentication.
*/
export const firebaseConfig = {
  apiKey: "PASTE_NEW_FIREBASE_API_KEY",
  authDomain: "PASTE_NEW_PROJECT_ID.firebaseapp.com",
  projectId: "PASTE_NEW_PROJECT_ID",
  storageBucket: "PASTE_NEW_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "PASTE_NEW_MESSAGING_SENDER_ID",
  appId: "PASTE_NEW_FIREBASE_APP_ID"
};

const placeholders = ["PASTE_NEW_FIREBASE_API_KEY","PASTE_NEW_PROJECT_ID","PASTE_NEW_MESSAGING_SENDER_ID","PASTE_NEW_FIREBASE_APP_ID"];

export const isFirebaseConfigured = !placeholders.some((p) =>
  Object.values(firebaseConfig).some((v) => String(v).includes(p))
);
