/*
  SL NexCart — Firebase connection (storefront)
  ─────────────────────────────────────────────
  Web app settings from your Firebase project (Firebase console → Project
  settings → Your apps). Use the SAME values in the admin panel's
  assets/js/firebase-config.js.

  No private service-account key belongs in this file. Firebase web config
  values are public identifiers; security is handled by Firestore rules
  and Firebase Authentication.

  Loaded as a plain script (not an ES module) so the storefront also works
  when index.html is opened straight from disk.
*/
window.SLNEX_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBA43en8HgUAEegzCpJEf9Psogg4qBGWhs",
  authDomain: "slnexcart-cc5ed.firebaseapp.com",
  projectId: "slnexcart-cc5ed",
  storageBucket: "slnexcart-cc5ed.firebasestorage.app",
  messagingSenderId: "9606499334",
  appId: "1:9606499334:web:77a02a3aa8b8dadb9f0787",
  measurementId: "G-9819N12LH2"
};

(function () {
  var placeholders = ["PASTE_NEW_FIREBASE_API_KEY", "PASTE_NEW_PROJECT_ID", "PASTE_NEW_MESSAGING_SENDER_ID", "PASTE_NEW_FIREBASE_APP_ID"];
  var config = window.SLNEX_FIREBASE_CONFIG || {};
  window.SLNEX_FIREBASE_READY = !placeholders.some(function (placeholder) {
    return Object.keys(config).some(function (key) {
      return String(config[key]).indexOf(placeholder) !== -1;
    });
  });
})();
