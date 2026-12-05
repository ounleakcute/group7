# Bloom Shop — React E-commerce Website

A responsive e-commerce storefront built with React + Vite. The project is branded **Bloom Shop** and keeps the existing GitHub Pages base path `/sreyleak/`.

## Features
- Responsive desktop, tablet, and mobile layout
- Product catalogue from DummyJSON API with local fallback products
- Search, category filters, sorting, ratings, and product detail modal
- Shopping cart with quantity controls and localStorage persistence
- Wishlist saved in localStorage
- Demo checkout flow (no real payment is collected)
- Optional Firebase integration: anonymous authentication and Firestore order records
- Production build with Vite

## Run locally
1. Install Node.js (LTS).
2. Extract this ZIP and open the project folder in a terminal.
3. Run:

   ```bash
   npm install
   npm run dev
   ```

4. Open the local URL printed by Vite.

## Build release files
Run:

```bash
npm run build
npm run preview
```

Vite creates the production website in the `dist/` folder. Upload the contents of `dist/` to your hosting provider.

## Firebase setup (optional)
1. Create a project at https://console.firebase.google.com/
2. Add a Web App to the Firebase project.
3. Enable **Authentication → Sign-in method → Anonymous**.
4. Create a **Cloud Firestore** database.
5. Copy `.env.example` to `.env` and fill in the Firebase Web App config values.
6. Restart the dev server.

The app writes demo orders to the `orders` collection when Firebase is configured. Configure Firestore security rules before using this for real customers. Suggested starting rule for a classroom demo only (not production):

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /orders/{orderId} {
      allow create: if request.auth != null;
      allow read, update, delete: if false;
    }
  }
}
```

## GitHub Pages deployment
The Vite base path is already set to `/sreyleak/` for the existing repository. To deploy:

```bash
npm install
npm run deploy
```

In GitHub, open **Settings → Pages** and ensure the site is served from the `gh-pages` branch.

If deploying to a different repository or domain, update `base` in `vite.config.js` first.

## Important before real launch
This is a polished class-project/demo storefront. It does not process real payments, calculate shipping/tax, or provide production order management. Add a trusted payment provider and production Firebase security rules before accepting real customer orders.
