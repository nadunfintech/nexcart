# SL NexCart — Main Storefront

A fast, responsive resell-products storefront for Sinhala customers.
No customer login, no services, no apps, no credits and no old admin panel.

## What is included
- Premium responsive homepage with loading screen
- Category filters, search and product sorting
- Product detail gallery with multiple images
- Full order form with a required WhatsApp number and a required second contact number
- Saved customer details for repeat orders
- WhatsApp order handoff (message template is controlled in the admin)
- Firestore-backed catalogue with a local cache for fast repeat visits
- Bundled preview catalogue so the design can be viewed before Firebase is connected

## Deploy (existing SL NexCart Netlify site)
1. Open the current SL NexCart site on Netlify.
2. Go to **Deploys → Deploy manually**.
3. Drag the **contents of this folder** into Netlify (not the outer folder).
4. Publish and hard-refresh the live site once.

## Connect the new Firebase account
1. Create a new Firebase project.
2. Add a Web App in **Project settings → General**.
3. Copy the new Firebase web config into:
   `assets/js/firebase-config.js`
4. Use the exact same config in the admin panel's `assets/js/firebase-config.js`.
5. Enable **Cloud Firestore**.
6. Publish the rules in `firestore.rules` (also included in the admin folder).
7. Add the main Netlify domain and the admin Netlify domain in
   **Firebase Console → Authentication → Settings → Authorized domains**.
8. Add at least one product through the admin. The public site will update
   automatically from Firestore.

The old Firebase project values are deliberately not present in this build.

## Preview before connecting
If Firebase is not configured, the storefront shows the bundled sample catalogue
and a small “Preview data” chip. Once the new config is in place, live products
replace it automatically.

## Image links
The admin accepts direct image URLs such as:
- `https://i.postimg.cc/....jpg`
- `https://images.unsplash.com/....jpg`
- Google Drive share links (converted by the admin to direct view links)
- Dropbox share links (converted to raw links)

The first image in the list is the product cover.

## Important files
- `index.html` — storefront shell
- `assets/css/style.css` — full design system
- `assets/js/app.js` — catalogue, gallery and order flow
- `assets/js/demo-data.js` — safe public preview catalogue
- `assets/js/firebase-config.js` — new Firebase web config
- `firestore.rules` — security rules for the new Firebase project
- `netlify.toml` — static deploy headers

## Notes
- The main site reads only public product fields. Resell price, source group,
  resell search name and internal notes are never included in public product documents.
- Orders are written to the `orders` collection and only an authenticated admin
  can read them.
- Public order creation is validated by Firestore rules.

For the full first-time setup and the list of details requested from the shop owner,
read the project-level `README.md` and `CONNECTION-REQUEST.md`.
