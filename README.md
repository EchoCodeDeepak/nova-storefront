# NOVA Botanicals — E-commerce Storefront UI

A complete, responsive e-commerce front-end template for a botanical skincare & home-scent brand.
It is built on the design system from Google Stitch (same colours, type, spacing and components).

**23 screens**: Home, Shop All, Category, Search, Product, Cart, Checkout, Order Success, Login, Register,
Account Dashboard, Addresses, Profile, My Orders, Order Details, Order Tracking, Wishlist, About, Contact,
FAQ, Privacy, Terms and 404. Open `pages.html` to see the index of every screen.

## What works in the demo

It runs entirely in the browser and saves everything to `localStorage`. There is no backend.

- Cart drawer, quantity steppers, remove with **undo**, free-shipping progress bar
- Coupons: `NOVA10` (10% off) and `WELCOME200` (₹200 off above ₹1,499)
- Shop filters (category, collection, price, stock) that sync to the URL, sorting, and a mobile filter drawer
- Live search overlay (press `/`), search results, and a no-results state
- Product variants, gallery (swipe on mobile), PIN-code delivery check, reviews, and a sticky mobile add-to-bag bar
- Checkout with inline validation, delivery and payment methods, a gift note and a mobile order summary
- Login / register (**any email + 6-character password**, or the "Use demo" button) and a password strength meter
- Orders with status filters, order cancellation, and a courier tracking timeline
- Loading skeletons, empty states, error states and toasts throughout

Reset the demo at any time from **pages.html → Reset demo data**.

## Project structure

```
index.html … 404.html     One file per screen (shared header/footer are injected by JS)
assets/css/nova.css       Compiled Tailwind CSS (committed, so no build is needed to host)
assets/js/data.js         Products, categories, FAQs, demo orders  ← edit content here
assets/js/core.js         Cart, wishlist, auth, header/footer, drawers, search, product card, validation
assets/js/pages.js        Page-specific behaviour (one function per page)
assets/images/            Optimised product photography
src/input.css             Tailwind source + component classes (.btn-primary, .card, .chip…)
tailwind.config.js        Design tokens from Stitch (colours, type scale, radii, spacing)
```

## Editing

The site is plain HTML, so you can edit any `.html` file directly. If you add **new Tailwind classes**, rebuild the CSS:

```bash
npm install        # first time only
npm run dev        # watches and rebuilds CSS while you edit
npm run build      # minified production build
```

Preview locally with `npm run serve` (or any static server), then open http://localhost:5173.

## Connecting a real backend later

Replace the arrays in `assets/js/data.js` with API calls. Then swap the methods of `cart`, `auth` and `orders` in `core.js`:
they are the only places that read or write data. The UI code doesn't need to change.

## Deploy

The site is static, so it can be hosted anywhere: GitHub Pages, Netlify, Vercel or Cloudflare Pages. All paths are relative.
