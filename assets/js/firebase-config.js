/*
  SL NexCart — Firebase connection (storefront)
  ─────────────────────────────────────────────
  Replace the placeholder values below with the web app settings from your
  NEW Firebase project (Firebase console → Project settings → Your apps).

  Use the SAME values in the admin panel's assets/js/firebase-config.js.
  No private service-account key belongs in this file. Firebase web config
  values are public identifiers; security is handled by Firestore rules
  and Firebase Authentication.

  Loaded as a plain script (not an ES module) so the storefront also works
  when index.html is opened straight from disk.
*/
window.SLNEX_FIREBASE_CONFIG = {
  apiKey: "AIzaSyCckjrclaV5HVdnE9R4p_lK8FGBC1fApWw",
  authDomain: "slnexcart-e2269.firebaseapp.com",
  projectId: "slnexcart-e2269",
  storageBucket: "slnexcart-e2269.firebasestorage.app",
  messagingSenderId: "181649900362",
  appId: "1:181649900362:web:156099353a8047d0ad77b3"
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
