/* =============================================================
   Ginhawá — APPLICATION SCRIPT
   E-commerce front end. Accounts, carts, wishlists, orders, stock,
   reviews, contact messages and newsletter sign-ups are saved on the
   Flask server (see app.py) through the /api endpoints.

   Contents (search "SECTION:" to jump around):
     1.  Product database
     2.  Small utilities (format, stars, toast)
     3.  Persistent state (load/save from localStorage)
     4.  Cart logic
     5.  Wishlist logic
     6.  Auth (register / login / logout / session)
     7.  Product cards (shared renderer)
     8.  Product quick-view modal
     9.  Router (hash-based views)
     10. View renderers (home, shop, cart, wishlist, account…)
     11. Checkout flow (shipping -> payment -> review -> order)
     12. Hero slideshow
     13. Header + misc event wiring
     14. Init
   ============================================================= */

/* ------------------------------------------------------------
   SECTION 1: Product database
   Add or edit products here — every view reads from this array.
   ------------------------------------------------------------ */

/* ============================================================
   PHOTO / VIDEO / SONG CREDIT LINKS  —  PASTE YOUR PINTEREST LINKS HERE
   ------------------------------------------------------------
   HOW TO USE:
   1. Put each link between the two quote marks '' on its line,
      for example:   1: 'https://www.pinterest.com/pin/123456789/',
   2. Save the file and refresh the page. That's all.
   - A link that is left blank ('') still shows the credit label,
     but it is not clickable until you paste a link in.
   - The visitor only sees the short label (Photo credit / Video
     credit / Song credit), never the full link. It opens in a new tab.
   ============================================================ */

// (A) Product photos — shown under the picture in the product details window.
//     Each product has its own link. The number is the product ID.
const PRODUCT_CREDIT_LINKS = {
  1: 'https://ph.pinterest.com/pin/266486502948023582/',   // Alder Leather Tote
  2: 'https://ph.pinterest.com/pin/266486502947974162/',   // Ladies' Backpack
  3: 'https://ph.pinterest.com/pin/266486502948023641/',   // Sable Mini Crossbody
  5: 'https://ph.pinterest.com/pin/266486502948023665/',   // Ember Evening Clutch
  6: 'https://ph.pinterest.com/pin/266486502948023757/',   // Denali Weekend Duffel
  8: 'https://ph.pinterest.com/pin/266486502947974160/',   // Birch Daypack
  9: 'https://ph.pinterest.com/pin/266486502948023580/',   // Marlow Everyday Tote
  10: 'https://ph.pinterest.com/pin/266486502948023643/',   // Reed Crossbody Saddle
  12: 'https://ph.pinterest.com/pin/266486502948023758/',   // Otto Trail Duffel
  13: 'https://ph.pinterest.com/pin/266486502947974164/',   // Summit Trail Backpack
  14: 'https://ph.pinterest.com/pin/266486502948023583/',   // Linen Weekend Tote
  15: 'https://ph.pinterest.com/pin/266486502948023639/',   // Leather Crossbody
  16: 'https://ph.pinterest.com/pin/266486502948023667/',   // Opal Satin Clutch
  17: 'https://ph.pinterest.com/pin/266486502948023664/',   // Noir Envelope Clutch
  21: 'https://ph.pinterest.com/pin/266486502948023759/',   // Voyage Leather Duffel
  22: 'https://ph.pinterest.com/pin/266486502947974161/',   // Harbor Roll-Top Backpack
  23: 'https://ph.pinterest.com/pin/266486502947974163/',   // Leather Backpack
  25: 'https://ph.pinterest.com/pin/266486502948023581/',   // Basket Tote
  26: 'https://ph.pinterest.com/pin/266486502948023584/',   // Saturn Tote
  28: 'https://ph.pinterest.com/pin/266486502948023640/',   // Codec Leather Crossbody
  29: 'https://ph.pinterest.com/pin/266486502948023642/',   // Mini Loxley Crossbody
  31: 'https://ph.pinterest.com/pin/266486502948023668/',   // Wristlet Clutch
  32: 'https://ph.pinterest.com/pin/266486502948023666/',   // Dune Pouch Clutch
  40: 'https://ph.pinterest.com/pin/266486502948023761/',   // Gym Duffel
  41: 'https://ph.pinterest.com/pin/266486502948023760/',   // Tavern Barrel Duffel
};

// (B) Every other picture, the video and the song.
const CREDIT_LINKS = {
  heroSlide1: 'https://ph.pinterest.com/pin/266486502948024973/',        // Home banner, slide 1 (photos/hero2.png)
  heroSlide2: 'https://ph.pinterest.com/pin/266486502948024970/',        // Home banner, slide 2 (photos/hero3.png)
  heroSlide3: 'https://ph.pinterest.com/pin/266486502948024971/',        // Home banner, slide 3 (photos/hero1.png)
  categoryBackpack: 'https://ph.pinterest.com/pin/266486502947974162/',  // Popular Categories tile: Backpack
  categoryTote: 'https://ph.pinterest.com/pin/266486502948023582/',      // Popular Categories tile: Tote
  categoryCrossbody: 'https://ph.pinterest.com/pin/266486502948023641/', // Popular Categories tile: Crossbody
  categoryClutch: 'https://ph.pinterest.com/pin/266486502948023665/',    // Popular Categories tile: Clutch
  categoryDuffel: 'https://ph.pinterest.com/pin/266486502948023759/',    // Popular Categories tile: Duffel
  lifestyleCollage: 'https://ph.pinterest.com/pin/266486502948025086/',  // "Built for the day you actually have" bag picture (photos/bagzzzz.png)
  ourStoryPhoto: 'https://ph.pinterest.com/pin/266486502948025085/',     // About page "Our Story" photo (photos/ourstory.png)
  careVideo: 'https://www.youtube.com/watch?v=ZDURo0Gs174',         // Care Walkthrough video (bagvid.mp4)
  song: 'https://www.youtube.com/watch?v=U1kiwmnP0Gk&list=RDU1kiwmnP0Gk&start_radio=1'               // "A Moment of Ginhawá" song (Thousand years.mp3)
};

// Builds the credit label. Shows a link (opens in a new tab) once a URL is pasted above.
function creditHTML(url, label, extraClass) {
  const cls = 'photo-credit' + (extraClass ? ' ' + extraClass : '');
  let clean = String(url || '').trim();
  if (!clean) return `<span class="${cls}" title="${label}" aria-label="${label}">${label}</span>`;
  if (!/^https?:\/\//i.test(clean)) clean = 'https://' + clean;
  clean = clean.replace(/"/g, '%22').replace(/</g, '%3C').replace(/>/g, '%3E');
  return `<a class="${cls}" href="${clean}" target="_blank" rel="noopener noreferrer" title="${label}" aria-label="${label}">${label}</a>`;
}

// A pool of real bag/leather-goods photos. The first image of each
// product is its main photo (the only one shown on the product page).
const IMAGE_POOL = [
  'photos/toterbgcat.png',
  'photos/backpackrbgcat.png',
  'photos/crossbodyrbgcat.png',
  'photos/clutchrbgcat.png',
  'photos/dufrbg.png',
  'photos/daypackrbg.png',
  'photos/toterbg1.png',
  'photos/saddlerbg1.png',
  'photos/dufrbg2.png',
  'photos/duffrbg3.png',
  'photos/backpackrbg2.png',
  'photos/backpackrbg4.png',
  'photos/toterbg3.png',
  'photos/toterbg2.png',
  'photos/crossbodyrbg4.png',
  'photos/crossbodyrbg2.png',
  'photos/clutchrbg4.png',
  'photos/clutchrbg5.png',
  'photos/clutchrbg6.png',
  'photos/clutchrbg3.png',
  'photos/dufrbg5.png',
  'photos/dufrbg6.png',
  'photos/crossbodyrbg1.png',
  'photos/backpackrbg1.png',
  'photos/clutchrbg2.png',
  'photos/dufpopular.png',
  'photos/toterbg7.png'
];

function pickImages(seedIndex) {
  const n = IMAGE_POOL.length;
  return [
    IMAGE_POOL[seedIndex % n],
    IMAGE_POOL[(seedIndex + 4) % n],
    IMAGE_POOL[(seedIndex + 8) % n],
  ];
}

// Build a 3-image gallery from explicit IMAGE_POOL indices (first image = main photo)
function imagesByIndex(a, b, c) {
  return [IMAGE_POOL[a], IMAGE_POOL[b], IMAGE_POOL[c]];
}

// Every bag is sold in a single fixed size. Each product carries its own
// realistic dimensions in centimetres (height x width x depth).
function formatDimensions(dim) {
  if (!dim) return '';
  const inch = (cm) => (cm / 2.54).toFixed(1).replace(/\.0$/, '');
  return `${dim.h} \u00D7 ${dim.w} \u00D7 ${dim.d} cm (${inch(dim.h)} \u00D7 ${inch(dim.w)} \u00D7 ${inch(dim.d)} in)`;
}

const PRODUCTS = [
  { id: 1, name: 'Alder Leather Tote', brand: 'Ginhawá', category: 'Tote', price: 2480, section: 'featured',
    rating: 4.8, reviews: 214, stock: 14, dimensions: { h: 32, w: 40, d: 14 },
    colors: [{ name: 'Seal Brown', hex: '#522509' }, { name: 'Black', hex: '#1E1B18' }, { name: 'Sand', hex: '#D9C7A8' }],
    description: 'A roomy, structured tote in full-grain leather with a magnetic top closure and an interior zip pocket for the essentials.',
    images: imagesByIndex(0, 3, 6) },

  { id: 2, name: "Ladies' Backpack", brand: 'Northfield', category: 'Backpack', price: 1890, section: 'featured',
    rating: 4.6, reviews: 168, stock: 20, dimensions: { h: 44, w: 30, d: 14 },
    colors: [{  name: 'Black', hex: '#1E1B18' }, { name: 'Olive', hex: '#6B6B4F'}],
    description: 'Waxed canvas and leather trim over a padded 15" laptop sleeve — built for the daily commute and everything after it.',
    images: imagesByIndex(1, 4, 7) },

  { id: 3, name: 'Sable Mini Crossbody', brand: 'Ginhawá', category: 'Crossbody', price: 1650, section: 'featured',
    rating: 4.7, reviews: 132, stock: 9, dimensions: { h: 16, w: 21, d: 6 },
    colors: [{ name: 'Deep Sea Green', hex: '#206c49' }, { name: 'Burgundy', hex: '#6E2B2B' }],
    description: 'A compact crossbody with an adjustable strap and just enough room for a phone, cards, and keys.',
    images: imagesByIndex(2, 14, 15) },

  { id: 5, name: 'Ember Evening Clutch', brand: 'Ginhawá', category: 'Clutch', price: 1280, section: 'new', badge: 'New',
    rating: 4.5, reviews: 41, stock: 12, dimensions: { h: 15, w: 25, d: 3 },
    colors: [{ name: 'Burgundy', hex: '#6E2B2B' }, { name: 'Ivory', hex: '#EFE8DA' }],
    description: 'A slim envelope clutch with a slide-out wrist strap, finished in soft pebbled leather.',
    images: imagesByIndex(3, 6, 16) },

  { id: 6, name: 'Denali Weekend Duffel', brand: 'Northfield', category: 'Duffel', price: 2680, section: 'new', badge: 'New',
    rating: 4.7, reviews: 76, stock: 8, dimensions: { h: 33, w: 52, d: 24 },
    colors: [{ name: 'Stone', hex: '#B9AE9C' }, { name: 'Olive', hex: '#6B6B4F' }],
    description: 'Water-resistant canvas, reinforced base, and a trolley sleeve — sized for a long weekend away.',
    images: imagesByIndex(4, 7, 20) },

  { id: 8, name: 'Birch Daypack', brand: 'Northfield', category: 'Backpack', price: 1760, section: 'new', badge: 'New',
    rating: 4.6, reviews: 89, stock: 4, dimensions: { h: 40, w: 28, d: 13 },
    colors: [{ name: 'Sand', hex: '#D9C7A8' }, { name: 'Black', hex: '#1E1B18' }],
    description: 'A lightweight daypack with a quick-access front pocket and breathable mesh straps.',
    images: imagesByIndex(5, 8, 9) },

  { id: 9, name: 'Marlow Everyday Tote', brand: 'Ginhawá', category: 'Tote', price: 2320, was: 2650, section: 'best',
    rating: 4.8, reviews: 301, stock: 17, dimensions: { h: 30, w: 38, d: 13 },
    colors: [{ name: 'Black', hex: '#1E1B18' }, { name: 'Cognac', hex: '#A8703E' }],
    description: 'Our best-selling tote: an open top, flat base, and enough structure to hold its shape all day.',
    images: imagesByIndex(6, 13, 10) },

  { id: 10, name: 'Reed Crossbody Saddle', brand: 'Ferro & Co.', category: 'Crossbody', price: 1540, section: 'best',
    rating: 4.6, reviews: 145, stock: 13, dimensions: { h: 17, w: 23, d: 8 },
    colors: [{ name: 'Chestnut', hex: '#7A4B2B' }, { name: 'Cognac', hex: '#A8703E' }],
    description: 'A classic saddle-shaped crossbody with a flap closure and an antique brass buckle.',
    images: imagesByIndex(7, 22, 11) },

  { id: 12, name: 'Otto Trail Duffel', brand: 'Northfield', category: 'Duffel', price: 2450, section: 'best',
    rating: 4.5, reviews: 84, stock: 11, dimensions: { h: 36, w: 55, d: 26 },
    colors: [{ name: 'Dark Plum', hex: '#3e1c2a' }, { name: 'Black', hex: '#1E1B18' }],
    description: 'Rugged, weatherproof, and built around a wide U-shaped opening for fast packing.',
    images: imagesByIndex(8, 9, 12) },

  { id: 13, name: 'Summit Trail Backpack', brand: 'The North Face', category: 'Backpack', price: 1980, section: 'shop',
    rating: 4.5, reviews: 62, stock: 10, dimensions: { h: 48, w: 30, d: 16 },
    colors: [{ name: 'Muted Violet', hex: '#6d4e93' }, { name: 'Olive', hex: '#6B6B4F' }],
    description: 'A hiking-inspired backpack with a padded hip belt and a hydration-sleeve pocket.',
    images: imagesByIndex(23, 10, 1) },

  { id: 14, name: 'Linen Weekend Tote', brand: 'Ferro & Co.', category: 'Tote', price: 1890, section: 'shop', badge: 'New',
    rating: 4.4, reviews: 29, stock: 14, dimensions: { h: 34, w: 42, d: 14 },
    colors: [{ name: 'Ivory', hex: '#EFE8DA' }, { name: 'Sand', hex: '#D9C7A8' }],
    description: 'A soft linen-and-leather tote for easy weekends — light enough to fold flat when not in use.',
    images: imagesByIndex(12, 15, 18) },

  { id: 15, name: 'Leather Crossbody', brand: 'Ginhawá', category: 'Crossbody', price: 1180, section: 'shop', badge: 'New',
    rating: 4.3, reviews: 22, stock: 3, dimensions: { h: 12, w: 22, d: 7 },
    colors: [{ name: 'Cognac', hex: '#A8703E' }, { name: 'Black', hex: '#1E1B18' }],
    description: 'Wear it crossbody or as a belt bag — a hands-free way to carry the basics.',
    images: imagesByIndex(22, 14, 0) },

  { id: 16, name: 'Opal Satin Clutch', brand: 'Ferro & Co.', category: 'Clutch', price: 1420, section: 'shop', badge: 'New',
    rating: 4.6, reviews: 33, stock: 9, dimensions: { h: 13, w: 22, d: 4 },
    colors: [{ name: 'Powder Blue', hex: '#aee6e9' }, { name: 'Burgundy', hex: '#6E2B2B' }],
    description: 'A satin-finished evening clutch with a slim gold frame closure.',
    images: imagesByIndex(24, 25, 2) },

  { id: 17, name: 'Noir Envelope Clutch', brand: 'Ginhawá', category: 'Clutch', price: 1360, section: 'shop',
    rating: 4.7, reviews: 51, stock: 10, dimensions: { h: 15, w: 26, d: 3 },
    colors: [{ name: 'Black', hex: '#1E1B18' }],
    description: 'A minimalist envelope clutch in matte black leather. Currently sold out — more arriving soon.',
    images: imagesByIndex(19, 17, 21) },

  { id: 21, name: 'Voyage Leather Duffel', brand: 'Ginhawá', category: 'Duffel', price: 3420, section: 'shop', badge: 'New',
    rating: 4.9, reviews: 15, stock: 6, dimensions: { h: 35, w: 55, d: 26 },
    colors: [{ name: 'Jacko Bean', hex: '#413529' }, { name: 'Black', hex: '#1E1B18' }],
    description: 'Full-grain leather duffel with brass hardware and a removable shoulder strap — built to age well.',
    images: imagesByIndex(9, 12, 15) },

  /* ---- Additional styles: every category now carries exactly 6 bags ---- */

  { id: 22, name: 'Harbor Roll-Top Backpack', brand: 'Northfield', category: 'Backpack', price: 2090, section: 'shop', badge: 'New',
    rating: 4.6, reviews: 24, stock: 12, dimensions: { h: 46, w: 30, d: 14 },
    colors: [{ name: 'Olive', hex: '#6B6B4F' }, { name: 'Black', hex: '#1E1B18' }],
    description: 'A weatherproof roll-top backpack with an expandable main compartment and a padded 16\" laptop sleeve.',
    images: imagesByIndex(10) },

  { id: 23, name: 'Leather Backpack', brand: 'Ginhawá', category: 'Backpack', price: 2380, section: 'shop',
    rating: 4.8, reviews: 63, stock: 8, dimensions: { h: 42, w: 29, d: 13 },
    colors: [{ name: 'Dark Sienna', hex: '#642020' }, { name: 'Black', hex: '#1E1B18' }],
    description: 'Full-grain leather meets a clean, minimal silhouette — a polished backpack that works from the office to the weekend.',
    images: imagesByIndex(11) },

  { id: 25, name: 'Basket Tote', brand: 'Ferro & Co.', category: 'Tote', price: 2090, section: 'shop',
    rating: 4.6, reviews: 57, stock: 13, dimensions: { h: 33, w: 40, d: 15 },
    colors: [{ name: 'Muted Gold', hex: '#d1ad65' }, { name: 'Sand', hex: '#D9C7A8' }],
    description: 'A relaxed leather market tote with sturdy rolled handles and a generous open main compartment.',
    images: imagesByIndex(26) },

  { id: 26, name: 'Saturn Tote', brand: 'Northfield', category: 'Tote', price: 2260, section: 'shop', badge: 'New',
    rating: 4.5, reviews: 21, stock: 10, dimensions: { h: 29, w: 36, d: 12 },
    colors: [{ name: 'Saddle Brown', hex: '#5d2c08' }, { name: 'Stone', hex: '#B9AE9C' }],
    description: 'A structured work tote with a full zip closure, a padded laptop pocket, and a trolley-strap sleeve.',
    images: imagesByIndex(13) },

  { id: 28, name: 'Codec Leather Crossbody', brand: 'Ginhawá', category: 'Crossbody', price: 1290, section: 'shop', badge: 'New',
    rating: 4.5, reviews: 28, stock: 16, dimensions: { h: 19, w: 11, d: 4 },
    colors: [{ name: 'Saddle Brown', hex: '#5c3110' }, { name: 'Burgundy', hex: '#6E2B2B' }],
    description: 'A slim zip-top crossbody sized for a phone, cards, and keys, with an adjustable chain-and-leather strap.',
    images: imagesByIndex(14) },

  { id: 29, name: 'Mini Loxley Crossbody', brand: 'Mini Loxley', category: 'Crossbody', price: 1720, section: 'shop',
    rating: 4.7, reviews: 44, stock: 7, dimensions: { h: 15, w: 20, d: 10 },
    colors: [{ name: 'Cocoa ', hex: '#8d673c' }, { name: 'Black', hex: '#1E1B18' }],
    description: 'A boxy, padded crossbody with a quick-access top flap — a travel favorite for cameras and everyday gear.',
    images: imagesByIndex(15) },

  { id: 31, name: 'Wristlet Clutch', brand: 'Ginhawá', category: 'Clutch', price: 1190, section: 'shop', badge: 'New',
    rating: 4.4, reviews: 17, stock: 14, dimensions: { h: 12, w: 19, d: 3 },
    colors: [{ name: 'Burnt Sienna', hex: '#824326' }, { name: 'Black', hex: '#1E1B18' }],
    description: 'A zip-top wristlet clutch in soft leather, with a detachable wrist strap for easy day-to-night carry.',
    images: imagesByIndex(16) },

  { id: 32, name: 'Dune Pouch Clutch', brand: 'Ferro & Co.', category: 'Clutch', price: 1330, section: 'shop',
    rating: 4.5, reviews: 26, stock: 11, dimensions: { h: 15, w: 24, d: 6 },
    colors: [{ name: 'Bistre', hex: '#3a2214' }, { name: 'Sand', hex: '#D9C7A8' }],
    description: 'A softly gathered pouch clutch in pebbled leather, finished with a gold drawstring-style clasp.',
    images: imagesByIndex(17) },

  { id: 40, name: 'Gym Duffel', brand: 'Northfield', category: 'Duffel', price: 2290, section: 'shop',
    rating: 4.5, reviews: 48, stock: 15, dimensions: { h: 30, w: 50, d: 24 },
    colors: [{ name: 'Steel Blue', hex: '#3a4d7c' }, { name: 'Stone', hex: '#B9AE9C' }],
    description: 'A ventilated gym duffel with a separate shoe compartment and a wet-gear pocket.',
    images: imagesByIndex(20) },

  { id: 41, name: 'Tavern Barrel Duffel', brand: 'Ferro & Co.', category: 'Duffel', price: 2790, section: 'shop', badge: 'New',
    rating: 4.6, reviews: 16, stock: 8, dimensions: { h: 30, w: 50, d: 27 },
    colors: [{ name: 'Chestnut', hex: '#7A4B2B' }, { name: 'Olive', hex: '#6B6B4F' }],
    description: 'A classic barrel-shaped duffel in waxed canvas and leather, with a roomy main compartment and a padded handle.',
    images: imagesByIndex(21) },

];

// One representative image per category, for the homepage "Popular Categories" tiles
const CATEGORY_TILES = [
  { name: 'Backpack', img: IMAGE_POOL[1] },
  { name: 'Tote', img: IMAGE_POOL[0] },
  { name: 'Crossbody', img: IMAGE_POOL[2] },
  { name: 'Clutch', img: IMAGE_POOL[3] },
  { name: 'Duffel', img: IMAGE_POOL[25] },
];

function getProductById(id) {
  return PRODUCTS.find((p) => p.id === Number(id));
}

// Starter set of customer reviews shown on the Reviews view until real
// customers add their own (their submissions persist in localStorage
// alongside this seed list — see SECTION 15).
const DEFAULT_REVIEWS = [
  { id: 1, name: 'Maya S.', bagType: 'Tote', rating: 5,
    text: "The Alder Leather Tote is even better in person — it holds its shape all day and the leather is only getting richer with wear. Fits my 13\" laptop with room to spare.",
    image: null, date: '2026-08-14T09:20:00.000Z' },
  { id: 2, name: 'James R.', bagType: 'Backpack', rating: 5,
    text: "Bought the Rowan Canvas Backpack for my commute and it's been flawless — padded sleeve actually protects my laptop, and the canvas has shrugged off two rainy mornings so far.",
    image: null, date: '2026-07-29T15:05:00.000Z' },
  { id: 3, name: 'Dani K.', bagType: 'Duffel', rating: 4,
    text: 'The Denali Weekend Duffel is roomy and well-built. Only wish the shoulder strap padding were a bit thicker for longer walks through the airport, but overall very happy with it.',
    image: null, date: '2026-07-02T11:40:00.000Z' },
  { id: 4, name: 'Priya M.', bagType: 'Crossbody', rating: 5,
    text: "The Sable Mini Crossbody is the perfect size for a night out — fits my phone, cards, and lipstick with zero bulk. Adjustable strap makes it easy to wear across my body or shoulder.",
    image: null, date: '2026-06-18T18:12:00.000Z' },
];

/* ------------------------------------------------------------
   SECTION 2: Small utilities
   ------------------------------------------------------------ */
const $ = (sel, scope = document) => scope.querySelector(sel);
const $$ = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));

const formatPrice = (n) => `₱${n.toFixed(2).replace(/\.00$/, '')}`;

function starString(rating) {
  const full = Math.round(rating);
  let out = '';
  for (let i = 0; i < 5; i += 1) out += i < full ? '★' : '☆';
  return out;
}

// Basic HTML-escaping for any user-submitted text (reviews, contact form)
// before it's dropped into innerHTML.
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

// A soft leather-toned placeholder used if a product photo fails to load
const FALLBACK_IMG =
  'data:image/svg+xml;utf8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="400" height="500">
      <rect width="400" height="500" fill="#EFE6D8"/>
      <text x="50%" y="50%" font-family="sans-serif" font-size="16" fill="#9C6B3E"
            text-anchor="middle" dominant-baseline="middle">Ginhawá</text>
    </svg>`);

let toastTimer = null;
function toast(message, type = 'success') {
  const container = $('#toastContainer');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<span>${message}</span><button class="toast-close" aria-label="Dismiss">&times;</button>`;
  container.appendChild(el);
  const remove = () => el.remove();
  el.querySelector('.toast-close').addEventListener('click', remove);
  setTimeout(remove, 3800);
}

/* ------------------------------------------------------------
   SECTION 3: Persistent state (localStorage)
   ------------------------------------------------------------ */
const STORAGE_KEYS = {
  CART: 'mc_cart',
  WISHLIST: 'mc_wishlist',
  USERS: 'mc_users',
  SESSION: 'mc_session',
  ORDERS: 'mc_orders',
  STOCK: 'mc_stock',
  REVIEWS: 'mc_reviews',
};

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    return fallback;
  }
}
function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    /* localStorage unavailable — app still works for this session */
  }
}

const state = {
  cart: loadJSON(STORAGE_KEYS.CART, []),          // guests: kept in this browser until they log in
  wishlist: loadJSON(STORAGE_KEYS.WISHLIST, []),  // logged-in customers: kept on the server
  user: null,                                     // { name, email } once logged in
  orders: [],                                     // the logged-in customer's orders (from the server)
  reviews: DEFAULT_REVIEWS.slice(),               // replaced by the server's reviews on load
};

// Carts saved before sizes were removed: drop the size and merge any
// lines that now share the same product + color.
(function migrateLegacyCart() {
  if (!Array.isArray(state.cart)) { state.cart = []; return; }
  const merged = new Map();
  state.cart.forEach((line) => {
    if (!line || !getProductById(line.productId)) return;
    const key = `${line.productId}|${line.color}`;
    const existing = merged.get(key);
    if (existing) existing.qty += (line.qty || 1);
    else merged.set(key, { key, productId: line.productId, color: line.color, qty: line.qty || 1 });
  });
  state.cart = Array.from(merged.values()).map((line) => {
    const product = getProductById(line.productId);
    line.qty = Math.max(1, Math.min(line.qty, Math.max(product.stock, 1)));
    return line;
  });
  saveJSON(STORAGE_KEYS.CART, state.cart);
})();

// ---- Server connection --------------------------------------------------
// Throws an Error whose message is safe to show to the customer.
async function api(path, method = 'GET', body) {
  let res;
  try {
    res = await fetch('/api' + path, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new Error('Could not reach the server. Please try again.');
  }
  let data = null;
  try { data = await res.json(); } catch (err) { /* empty body */ }
  if (!res.ok) {
    const e = new Error((data && data.error) || 'Something went wrong. Please try again.');
    e.status = res.status;
    e.fields = (data && data.fields) || {};
    throw e;
  }
  return data;
}

// Logged-in customers keep cart + wishlist on the server (saved one request at a time, in order);
// guests keep them in this browser until they log in.
const syncQueue = {};
function syncToServer(path, value) {
  syncQueue[path] = (syncQueue[path] || Promise.resolve())
    .then(() => api(path, 'PUT', value))
    .catch((err) => console.warn('Could not save to the server:', err.message));
}
const saveCart = () => {
  if (state.user) syncToServer('/cart', state.cart.map((l) => ({ productId: l.productId, color: l.color, qty: l.qty })));
  else saveJSON(STORAGE_KEYS.CART, state.cart);
};
const saveWishlist = () => {
  if (state.user) syncToServer('/wishlist', state.wishlist);
  else saveJSON(STORAGE_KEYS.WISHLIST, state.wishlist);
};

function applyStock(map) {
  Object.keys(map).forEach((id) => {
    const product = getProductById(id);
    if (product) product.stock = map[id];
  });
}
async function refreshStock() {
  try { applyStock(await api('/stock')); } catch (err) { /* keep the last known numbers */ }
}

function clearGuestStorage() {
  try {
    localStorage.removeItem(STORAGE_KEYS.CART);
    localStorage.removeItem(STORAGE_KEYS.WISHLIST);
  } catch (err) { /* ignore */ }
}

// Load the logged-in customer's cart, wishlist and orders. After a login/registration the guest's
// cart and wishlist (if any) are merged into the account.
async function loadAccountData(mergeGuest) {
  const [serverCart, serverWishlist, orders] = await Promise.all([api('/cart'), api('/wishlist'), api('/orders')]);
  const cart = serverCart.map((l) => ({ key: l.key, productId: l.productId, color: l.color, qty: l.qty }));
  const wishlist = serverWishlist.slice();
  const hadGuestItems = mergeGuest && (state.cart.length > 0 || state.wishlist.length > 0);
  if (mergeGuest) {
    state.cart.forEach((g) => {
      const existing = cart.find((l) => l.key === g.key);
      if (existing) existing.qty += g.qty; else cart.push({ ...g });
    });
    state.wishlist.forEach((id) => { if (!wishlist.includes(id)) wishlist.push(id); });
  }
  state.cart = cart;
  state.wishlist = wishlist;
  state.orders = orders;
  clearGuestStorage();
  if (hadGuestItems) { saveCart(); saveWishlist(); }
}

// Runs once when the page opens: stock, reviews, and (if already logged in) the account data.
async function hydrateFromServer() {
  try {
    const [stock, reviews, me] = await Promise.all([api('/stock'), api('/reviews'), api('/me')]);
    applyStock(stock);
    state.reviews = reviews;
    state.user = me;
    if (me) await loadAccountData(false);
  } catch (err) {
    state.serverError = err.message;
  }
}

/* ------------------------------------------------------------
   SECTION 4: Cart logic
   ------------------------------------------------------------ */
const SHIPPING_FLAT = 12;
const FREE_SHIPPING_THRESHOLD = 150;
const EXPRESS_SHIPPING_RATE = 25;

// Which shipping method is currently selected at checkout ('standard' or
// 'express'). Defaults to 'standard', which reproduces the previous
// flat-rate / free-over-threshold behavior exactly.
let selectedShippingMethod = 'standard';

function computeShippingCost(subtotal, itemCount, method) {
  if (itemCount === 0) return 0;
  if (method === 'express') return EXPRESS_SHIPPING_RATE;
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FLAT;
}

function getCartQtyForProduct(productId) {
  return state.cart
    .filter((line) => line.productId === productId)
    .reduce((sum, line) => sum + line.qty, 0);
}

function addToCart(productId, opts = {}) {
  const product = getProductById(productId);
  if (!product) return false;

  if (product.stock <= 0) {
    toast(`${product.name} is currently out of stock.`, 'error');
    return false;
  }

  const already = getCartQtyForProduct(productId);
  const room = product.stock - already;
  if (room <= 0) {
    toast(`You already have all ${product.stock} available of ${product.name} in your cart.`, 'error');
    return false;
  }

  const requestedQty = opts.qty || 1;
  const addQty = Math.min(requestedQty, room);
  const color = opts.color || (product.colors[0] && product.colors[0].name) || '';
  const key = `${productId}|${color}`;

  const existingLine = state.cart.find((line) => line.key === key);
  if (existingLine) {
    existingLine.qty = Math.min(existingLine.qty + addQty, product.stock);
  } else {
    state.cart.push({ key, productId, color, qty: addQty });
  }

  saveCart();
  updateHeaderCounts();
  toast(`Added ${product.name} to your cart.`, 'success');
  if (addQty < requestedQty) {
    toast(`Only ${room} left in stock — added what we could.`, 'error');
  }
  return true;
}

function updateCartLineQty(key, nextQty) {
  const line = state.cart.find((l) => l.key === key);
  if (!line) return;
  const product = getProductById(line.productId);
  const otherLinesQty = getCartQtyForProduct(line.productId) - line.qty;
  const maxAllowed = Math.max(product.stock - otherLinesQty, 0);

  if (nextQty < 1) { removeCartLine(key); return; }

  if (nextQty > maxAllowed) {
    nextQty = maxAllowed;
    toast(`Only ${maxAllowed} of ${product.name} available.`, 'error');
  }
  if (nextQty === 0) { removeCartLine(key); return; }

  line.qty = nextQty;
  saveCart();
  updateHeaderCounts();
  renderCart();
}

function removeCartLine(key) {
  state.cart = state.cart.filter((l) => l.key !== key);
  saveCart();
  updateHeaderCounts();
  renderCart();
  toast('Removed from cart.', 'success');
}

function cartTotals() {
  const items = state.cart
    .map((line) => ({ ...line, product: getProductById(line.productId) }))
    .filter((line) => line.product);
  const subtotal = items.reduce((sum, l) => sum + l.product.price * l.qty, 0);
  const itemCount = items.reduce((sum, l) => sum + l.qty, 0);
  const shipping = itemCount === 0 ? 0 : (subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FLAT);
  const total = subtotal + shipping;
  return { items, subtotal, shipping, total, itemCount };
}

// Re-checks every cart line against the product's current stock (in case
// stock changed since the item was added) and clamps/removes as needed.
// Returns true if anything had to be adjusted, so callers can warn the user
// and block checkout when there isn't enough stock to fulfill the cart.
function validateCartAgainstStock() {
  let adjusted = false;

  // Drop lines for products that no longer exist or are fully out of stock
  const before = state.cart.length;
  state.cart = state.cart.filter((line) => {
    const product = getProductById(line.productId);
    return product && product.stock > 0;
  });
  if (state.cart.length !== before) adjusted = true;

  // Clamp each product's total requested quantity down to its current stock
  const totals = {};
  state.cart.forEach((line) => { totals[line.productId] = (totals[line.productId] || 0) + line.qty; });

  Object.keys(totals).forEach((pid) => {
    const product = getProductById(Number(pid));
    if (!product) return;
    let over = totals[pid] - product.stock;
    if (over > 0) {
      adjusted = true;
      state.cart.forEach((line) => {
        if (over <= 0 || line.productId !== Number(pid)) return;
        const reduceBy = Math.min(line.qty, over);
        line.qty -= reduceBy;
        over -= reduceBy;
      });
      state.cart = state.cart.filter((line) => line.qty > 0);
    }
  });

  if (adjusted) {
    saveCart();
    updateHeaderCounts();
  }
  return adjusted;
}

/* ------------------------------------------------------------
   Cart selection — which cart lines are checked for checkout.
   New items default to selected; unchecking an item just excludes
   it from checkout totals/placement — it is never removed from the cart.
   ------------------------------------------------------------ */
const cartSelection = new Set();     // keys currently selected
const cartSelectionSeen = new Set(); // keys already given a default once

function syncCartSelectionState() {
  const currentKeys = new Set(state.cart.map((l) => l.key));
  Array.from(cartSelection).forEach((k) => { if (!currentKeys.has(k)) cartSelection.delete(k); });
  Array.from(cartSelectionSeen).forEach((k) => { if (!currentKeys.has(k)) cartSelectionSeen.delete(k); });
  state.cart.forEach((line) => {
    if (!cartSelectionSeen.has(line.key)) {
      cartSelectionSeen.add(line.key);
      cartSelection.add(line.key); // default: selected
    }
  });
}

function setCartLineSelected(key, isSelected) {
  syncCartSelectionState();
  if (isSelected) cartSelection.add(key);
  else cartSelection.delete(key);
  renderCart();
}

function getSelectedCartLines() {
  syncCartSelectionState();
  return state.cart
    .filter((line) => cartSelection.has(line.key))
    .map((line) => ({ ...line, product: getProductById(line.productId) }))
    .filter((line) => line.product);
}

function selectedCartTotals() {
  const items = getSelectedCartLines();
  const subtotal = items.reduce((sum, l) => sum + l.product.price * l.qty, 0);
  const itemCount = items.reduce((sum, l) => sum + l.qty, 0);
  const shipping = computeShippingCost(subtotal, itemCount, selectedShippingMethod);
  const total = subtotal + shipping;
  return { items, subtotal, shipping, total, itemCount };
}

/* ------------------------------------------------------------
   SECTION 5: Wishlist logic
   ------------------------------------------------------------ */
function toggleWishlist(productId) {
  const idx = state.wishlist.indexOf(productId);
  if (idx > -1) {
    state.wishlist.splice(idx, 1);
    toast('Removed from wishlist.', 'success');
  } else {
    state.wishlist.push(productId);
    toast('Added to wishlist.', 'success');
  }
  saveWishlist();
  updateHeaderCounts();
  refreshAllWishlistButtons();
  if (location.hash === '#wishlist') renderWishlist();
}

function syncWishlistButton(btn, productId) {
  const active = state.wishlist.includes(productId);
  btn.classList.toggle('is-active', active);
  btn.setAttribute('aria-pressed', String(active));
  btn.querySelector('svg').setAttribute('fill', active ? 'currentColor' : 'none');
}

function refreshAllWishlistButtons() {
  $$('.product-wish[data-id]').forEach((btn) => syncWishlistButton(btn, Number(btn.dataset.id)));
}

function moveWishlistToCart(productId) {
  const added = addToCart(productId);
  if (added) {
    state.wishlist = state.wishlist.filter((id) => id !== productId);
    saveWishlist();
    updateHeaderCounts();
    refreshAllWishlistButtons();
    renderWishlist();
  }
}

/* ------------------------------------------------------------
   SECTION 6: Auth
   ------------------------------------------------------------ */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
let pendingRedirect = null; // where to send the user after a successful login

function getCurrentUser() {
  return state.user || null;
}

function setFieldError(fieldId, message) {
  const errorEl = document.getElementById(`${fieldId}Error`);
  if (!errorEl) return;
  errorEl.textContent = message || '';
  const fieldWrap = errorEl.closest('.field');
  if (fieldWrap) fieldWrap.classList.toggle('has-error', Boolean(message));
}

async function registerUser(name, email, password, confirm) {
  let ok = true;
  setFieldError('registerName', ''); setFieldError('registerEmail', '');
  setFieldError('registerPassword', ''); setFieldError('registerConfirm', '');

  if (!name.trim()) { setFieldError('registerName', 'Please enter your name.'); ok = false; }
  if (!EMAIL_RE.test(email)) { setFieldError('registerEmail', 'Enter a valid email address.'); ok = false; }
  if (password.length < 6) { setFieldError('registerPassword', 'Use at least 6 characters.'); ok = false; }
  if (confirm !== password) { setFieldError('registerConfirm', 'Passwords do not match.'); ok = false; }

  if (!ok) return false;

  try {
    state.user = await api('/register', 'POST', { name: name.trim(), email, password, confirm });
  } catch (err) {
    const f = err.fields || {};
    if (f.name) setFieldError('registerName', f.name);
    if (f.email) setFieldError('registerEmail', f.email);
    if (f.password) setFieldError('registerPassword', f.password);
    if (f.confirm) setFieldError('registerConfirm', f.confirm);
    if (!Object.keys(f).length) toast(err.message, 'error');
    return false;
  }
  try { await loadAccountData(true); } catch (err) { console.warn(err.message); }
  updateHeaderCounts();
  refreshAllWishlistButtons();
  toast(`Welcome, ${name.trim()}!`, 'success');
  return true;
}

async function loginUser(email, password) {
  let ok = true;
  setFieldError('loginEmail', ''); setFieldError('loginPassword', '');

  if (!EMAIL_RE.test(email)) { setFieldError('loginEmail', 'Enter a valid email address.'); ok = false; }
  if (!password) { setFieldError('loginPassword', 'Enter your password.'); ok = false; }
  if (!ok) return false;

  try {
    state.user = await api('/login', 'POST', { email, password });
  } catch (err) {
    if (err.status === 401) setFieldError('loginPassword', 'Incorrect email or password.');
    toast(err.message, 'error');
    return false;
  }
  try { await loadAccountData(true); } catch (err) { console.warn(err.message); }
  updateHeaderCounts();
  refreshAllWishlistButtons();
  toast(`Welcome back, ${state.user.name}!`, 'success');
  return true;
}

async function logoutUser() {
  try { await api('/logout', 'POST', {}); } catch (err) { /* sign out on this device anyway */ }
  state.user = null;
  state.cart = [];
  state.wishlist = [];
  state.orders = [];
  cartSelection.clear();
  cartSelectionSeen.clear();
  clearGuestStorage();
  updateHeaderCounts();
  refreshAllWishlistButtons();
  toast('Logged out.', 'success');
  location.hash = 'home';
}

function requireLoginOrRedirect(viewName) {
  if (getCurrentUser()) return true;
  pendingRedirect = viewName;
  toast('Please log in to continue.', 'error');
  location.hash = 'login';
  return false;
}

/* ------------------------------------------------------------
   SECTION 7: Product cards (shared by home / shop / wishlist)
   ------------------------------------------------------------ */
function renderProductCard(product, opts = {}) {
  const card = document.createElement('article');
  card.className = 'product-card' + (product.stock <= 0 ? ' is-out-of-stock' : '');
  card.dataset.id = product.id;

  // Stock takes priority in the badge slot: out-of-stock or low-stock
  // messaging is shown before a merchandising badge (New / Sale).
  let badgeLabel = '';
  if (product.stock <= 0) badgeLabel = 'Out of Stock';
  else if (product.stock <= 5) badgeLabel = `Only ${product.stock} left`;
  else if (product.badge) badgeLabel = product.badge;
  else if (product.was) badgeLabel = 'Sale';

  card.innerHTML = `
    <div class="product-media" data-open-modal="${product.id}">
      ${badgeLabel ? `<span class="product-tag">${badgeLabel}</span>` : ''}
      <img src="${product.images[0]}" alt="${product.name}, a ${product.category.toLowerCase()} bag by ${product.brand}" loading="lazy" />
      <div class="product-actions-bottom">
        <button class="product-wish" type="button" data-id="${product.id}" aria-label="Toggle wishlist for ${product.name}" aria-pressed="false">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7-4.35-9.5-8.8C.7 8 2 4.5 5.4 4c2-.3 3.7.7 4.6 2.2C10.9 4.7 12.6 3.7 14.6 4c3.4.5 4.7 4 3.9 7.2C16 15.65 12 20 12 20Z"/></svg>
        </button>
        <button class="product-quickadd" type="button" data-quickadd="${product.id}" aria-label="Add ${product.name} to cart" ${product.stock <= 0 ? 'disabled' : ''}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 8h12l-1.2 11.2a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>
        </button>
      </div>
    </div>
    <p class="product-brand">${product.brand}</p>
    <h3 class="product-name product-name-link" data-open-modal="${product.id}">${product.name}</h3>
    <div class="product-rating"><span class="stars">${starString(product.rating)}</span><span>${product.rating.toFixed(1)} (${product.reviews})</span></div>
    <p class="product-price">${product.was ? `<span class="was">${formatPrice(product.was)}</span>` : ''}${formatPrice(product.price)}</p>
    ${opts.showMoveToCart ? `<button class="btn btn-ghost-dark btn-block" type="button" data-move="${product.id}" style="margin-top:10px;">Move to Cart</button>` : ''}
  `;

  const img = card.querySelector('img');
  img.addEventListener('error', () => { img.src = FALLBACK_IMG; }, { once: true });

  $$('[data-open-modal]', card).forEach((el) => {
    el.addEventListener('click', () => { location.hash = `product/${product.id}`; });
  });

  const wishBtn = card.querySelector('.product-wish');
  syncWishlistButton(wishBtn, product.id);
  wishBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleWishlist(product.id); });

  const quickAddBtn = card.querySelector('.product-quickadd');
  quickAddBtn.addEventListener('click', (e) => { e.stopPropagation(); addToCart(product.id); });

  if (opts.showMoveToCart) {
    card.querySelector('[data-move]').addEventListener('click', (e) => {
      e.stopPropagation();
      moveWishlistToCart(product.id);
    });
  }

  return card;
}

function renderGrid(targetId, items, opts = {}) {
  const grid = document.getElementById(targetId);
  if (!grid) return;
  grid.innerHTML = '';
  items.forEach((p) => grid.appendChild(renderProductCard(p, opts)));
}

/* ------------------------------------------------------------
   SECTION 8: Product quick-view modal
   ------------------------------------------------------------ */
let currentModalProduct = null;
let modalState = { color: '', qty: 1 };
let previousHash = 'home';
// Set when the product modal is closed, so the view that reappears keeps the
// page at the same scroll position instead of jumping back to the top.
let pendingScrollRestore = null;

function openProductModal(id) {
  const product = getProductById(id);
  if (!product) { toast('That product could not be found.', 'error'); return; }
  currentModalProduct = product;
  modalState = { color: (product.colors[0] && product.colors[0].name) || '', qty: 1 };
  renderModalBody();
  $('#productModal').hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeProductModal() {
  $('#productModal').hidden = true;
  document.body.style.overflow = '';
  currentModalProduct = null;
  if (location.hash.startsWith('#product/')) {
    pendingScrollRestore = { view: previousHash, y: window.scrollY };
    location.hash = previousHash;
  }
}

function renderModalBody() {
  const p = currentModalProduct;
  if (!p) return;
  const stockMsg = p.stock <= 0 ? 'Out of stock' : (p.stock <= 5 ? `Only ${p.stock} left in stock` : `${p.stock} in stock`);
  const stockClass = p.stock <= 0 ? 'is-out' : (p.stock <= 5 ? 'is-low' : '');
  const body = $('#modalBody');

  body.innerHTML = `
    <div class="modal-gallery">
      <div class="modal-gallery-stack">
        <div class="modal-gallery-main"><img src="${p.images[0]}" alt="${p.name}" id="modalMainImg" /></div>
        ${creditHTML(PRODUCT_CREDIT_LINKS[p.id], 'Photo credit', 'photo-credit-block')}
      </div>
    </div>
    <div class="modal-details">
      <p class="product-brand">${p.brand}</p>
      <h2 id="modalProductName">${p.name}</h2>
      <div class="product-rating"><span class="stars">${starString(p.rating)}</span><span>${p.rating.toFixed(1)} (${p.reviews} reviews)</span></div>
      <p class="modal-price">${p.was ? `<span class="was">${formatPrice(p.was)}</span>` : ''}${formatPrice(p.price)}</p>
      <p class="modal-stock ${stockClass}">${stockMsg}</p>
      <p class="modal-description">${p.description}</p>
      <div class="modal-option-group modal-dimensions-group">
        <span>Dimensions</span>
        <p class="modal-dimensions" id="modalDimensions">${formatDimensions(p.dimensions)}</p>
        <p class="modal-dimensions-note">Height \u00D7 Width \u00D7 Depth &middot; One fixed size</p>
      </div>
      <div class="modal-qty-row">
        <span>Quantity</span>
        <div class="qty-stepper">
          <button type="button" id="modalQtyMinus" aria-label="Decrease quantity">&minus;</button>
          <input type="text" id="modalQtyInput" inputmode="numeric" value="${modalState.qty}" aria-label="Quantity" />
          <button type="button" id="modalQtyPlus" aria-label="Increase quantity">+</button>
        </div>
      </div>
      <div class="modal-actions">
        <button class="btn btn-ghost-dark" id="modalAddToCart" type="button" ${p.stock <= 0 ? 'disabled' : ''}>Add to Cart</button>
        <button class="btn btn-primary" id="modalBuyNow" type="button" ${p.stock <= 0 ? 'disabled' : ''}>Buy Now</button>
      </div>
    </div>
  `;

  const qtyInput = $('#modalQtyInput', body);
  const maxQty = Math.max(p.stock, 1);
  $('#modalQtyMinus', body).addEventListener('click', () => {
    modalState.qty = Math.max(1, modalState.qty - 1);
    qtyInput.value = modalState.qty;
  });
  $('#modalQtyPlus', body).addEventListener('click', () => {
    modalState.qty = Math.min(maxQty, modalState.qty + 1);
    qtyInput.value = modalState.qty;
  });
  qtyInput.addEventListener('change', () => {
    let v = parseInt(qtyInput.value, 10);
    if (Number.isNaN(v) || v < 1) v = 1;
    v = Math.min(v, maxQty);
    modalState.qty = v;
    qtyInput.value = v;
  });

  const addBtn = $('#modalAddToCart', body);
  if (addBtn) addBtn.addEventListener('click', () => {
    addToCart(p.id, { color: modalState.color, qty: modalState.qty });
  });
  const buyBtn = $('#modalBuyNow', body);
  if (buyBtn) buyBtn.addEventListener('click', () => {
    const added = addToCart(p.id, { color: modalState.color, qty: modalState.qty });
    if (added) {
      closeProductModal();
      requireLoginOrRedirect('checkout') && (location.hash = 'checkout');
    }
  });
}

/* ------------------------------------------------------------
   SECTION 9: Router
   ------------------------------------------------------------ */
const KNOWN_VIEWS = [
  'home', 'shop', 'cart', 'wishlist', 'login', 'register', 'account', 'checkout', 'orders', 'confirmation',
  'about', 'compare', 'reviews', 'faq', 'contact', 'shipping', 'returns',
];
const LOGIN_REQUIRED_VIEWS = ['checkout', 'orders', 'account'];
let lastOrder = null;

function showView(name) {
  $$('.view').forEach((v) => v.classList.remove('is-active'));
  const el = document.getElementById(`view-${name}`);
  if (el) el.classList.add('is-active');
  previousHash = name;

  // Wayfinding + nav chrome — kept in sync with whichever view is active
  $('#backHomeBar').hidden = (name === 'home');
  $$('.primary-nav a[href]').forEach((a) => {
    a.classList.toggle('is-active', a.getAttribute('href') === `#${name}`);
  });
  $('#primaryNav').classList.remove('is-open');
  $('#hamburgerBtn').setAttribute('aria-expanded', 'false');
  $('#categoryPanel').classList.remove('is-open');
  $('#categoriesToggle').setAttribute('aria-expanded', 'false');

  // Returning from the product modal to the same view: stay where we were.
  if (pendingScrollRestore && pendingScrollRestore.view === name) return;
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function renderRoute() {
  const hash = (location.hash || '#home').slice(1);

  if (hash.startsWith('product/')) {
    const id = Number(hash.split('/')[1]);
    openProductModal(id);
    return;
  }

  if (!KNOWN_VIEWS.includes(hash)) return; // e.g. #lifestyle-anchor — let the browser scroll normally

  // Closing a product via the browser Back button should also keep the scroll position
  if (!$('#productModal').hidden && hash === previousHash && !pendingScrollRestore) {
    pendingScrollRestore = { view: hash, y: window.scrollY };
  }
  $('#productModal').hidden = true; // close any open modal when switching views
  document.body.style.overflow = '';

  if (LOGIN_REQUIRED_VIEWS.includes(hash) && !getCurrentUser()) {
    pendingRedirect = hash;
    toast('Please log in to continue.', 'error');
    if (location.hash !== '#login') location.hash = 'login';
    return;
  }

  if (hash === 'confirmation' && !lastOrder) {
    location.hash = 'home';
    return;
  }

  showView(hash);

  switch (hash) {
    case 'home': renderHome(); break;
    case 'shop': renderShop(); break;
    case 'cart': renderCart(); break;
    case 'wishlist': renderWishlist(); break;
    case 'account': renderAccount(); syncOrderStatuses(); break;
    case 'checkout': renderCheckoutEntry(); break;
    case 'orders': renderOrders(); syncOrderStatuses(); break;
    case 'confirmation': renderConfirmationView(lastOrder); break;
    case 'reviews': renderReviews(); break;
    default: break;
  }

  if (pendingScrollRestore) {
    const restore = pendingScrollRestore;
    pendingScrollRestore = null;
    if (restore.view === hash) window.scrollTo({ top: restore.y, left: 0, behavior: 'instant' });
  }
}

function goTo(view) {
  if (location.hash === `#${view}`) renderRoute();
  else location.hash = view;
}

/* ------------------------------------------------------------
   SECTION 10: View renderers
   ------------------------------------------------------------ */

// ---- Home ----
function renderHome() {
  renderGrid('featuredGrid', PRODUCTS.filter((p) => p.section === 'featured'));
  renderGrid('newArrivalsGrid', PRODUCTS.filter((p) => p.section === 'new'));
  renderGrid('bestSellersGrid', PRODUCTS.filter((p) => p.section === 'best'));

  const categoryGrid = $('#categoryGrid');
  if (categoryGrid && !categoryGrid.dataset.rendered) {
    CATEGORY_TILES.forEach((cat) => {
      const el = document.createElement('a');
      el.href = '#shop';
      el.className = 'category-card';
      el.innerHTML = `<img src="${cat.img}" alt="${cat.name} bags" loading="lazy" /><span class="category-card-label">${cat.name}</span>`;
      el.querySelector('img').addEventListener('error', (e) => { e.target.src = FALLBACK_IMG; }, { once: true });
      el.addEventListener('click', (e) => {
        e.preventDefault();
        setCategoryFilter(cat.name);
        goTo('shop');
      });
      const item = document.createElement('div');
      item.className = 'category-item';
      item.appendChild(el);
      item.insertAdjacentHTML('beforeend', creditHTML(CREDIT_LINKS['category' + cat.name], 'Photo credit', 'photo-credit-block'));
      categoryGrid.appendChild(item);
    });
    categoryGrid.dataset.rendered = 'true';
  }
}

// ---- Shop ----
const shopState = { category: 'all', query: '', sort: 'featured' };

function setCategoryFilter(category) {
  shopState.category = category;
  shopState.query = '';
  $('#searchInput').value = '';
  $('#searchClear').hidden = true;
  syncCategoryPills();
}

function syncCategoryPills() {
  $$('.cat-pill').forEach((pill) => pill.classList.toggle('is-active', pill.dataset.category === shopState.category));
}

function getFilteredSortedProducts() {
  let list = PRODUCTS.slice();
  if (shopState.category !== 'all') list = list.filter((p) => p.category === shopState.category);
  if (shopState.query) {
    const q = shopState.query.toLowerCase();
    list = list.filter((p) => p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  }
  switch (shopState.sort) {
    case 'price-asc': list = list.sort((a, b) => a.price - b.price); break;
    case 'price-desc': list = list.sort((a, b) => b.price - a.price); break;
    case 'rating': list = list.sort((a, b) => b.rating - a.rating); break;
    case 'newest': list = list.sort((a, b) => b.id - a.id); break;
    default: break; // featured order = declaration order
  }
  return list;
}

function renderShop() {
  syncCategoryPills();
  $('#sortSelect').value = shopState.sort;

  const results = getFilteredSortedProducts();
  const titleBits = [];
  if (shopState.category !== 'all') titleBits.push(shopState.category);
  if (shopState.query) titleBits.push(`“${shopState.query}”`);
  $('#shopTitle').textContent = titleBits.length ? titleBits.join(' — ') : 'Shop All Bags';
  $('#shopActiveFilter').textContent = `${results.length} result${results.length === 1 ? '' : 's'}`;
  $('#shopMeta').textContent = shopState.category === 'all' && !shopState.query
    ? 'Showing every style.'
    : 'Refine with a category pill, the search bar, or the sort menu.';

  renderGrid('shopGrid', results);
  $('#shopEmpty').hidden = results.length > 0;
  $('#shopGrid').style.display = results.length > 0 ? '' : 'none';
}

// ---- Cart ----
function renderCart() {
  syncCartSelectionState();
  const { items: allItems } = cartTotals();
  const { subtotal, shipping, total } = selectedCartTotals();
  const cartItemsEl = $('#cartItems');
  const layout = $('#cartLayout');
  const empty = $('#cartEmpty');

  if (allItems.length === 0) {
    layout.style.display = 'none';
    empty.hidden = false;
    return;
  }
  layout.style.display = '';
  empty.hidden = true;

  cartItemsEl.innerHTML = '';
  allItems.forEach((line) => {
    const row = document.createElement('div');
    row.className = 'cart-line';
    row.innerHTML = `
      <div class="cart-line-controls">
        <button class="product-wish" type="button" data-id="${line.productId}" aria-label="Toggle wishlist for ${line.product.name}" aria-pressed="false">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7-4.35-9.5-8.8C.7 8 2 4.5 5.4 4c2-.3 3.7.7 4.6 2.2C10.9 4.7 12.6 3.7 14.6 4c3.4.5 4.7 4 3.9 7.2C16 15.65 12 20 12 20Z"/></svg>
        </button>
        <input type="checkbox" class="cart-line-select" data-key="${line.key}" ${cartSelection.has(line.key) ? 'checked' : ''} aria-label="Select ${line.product.name} for checkout" />
      </div>
      <div class="cart-line-media"><img src="${line.product.images[0]}" alt="${line.product.name}" /></div>
      <div class="cart-line-info">
        <p class="product-brand">${line.product.brand}</p>
        <h3 class="product-name">${line.product.name}</h3>
        <p class="cart-line-options">${line.color}</p>
        <div class="cart-line-actions">
          <div class="qty-stepper">
            <button type="button" data-qty-minus aria-label="Decrease quantity">&minus;</button>
            <input type="text" value="${line.qty}" inputmode="numeric" data-qty-input aria-label="Quantity" />
            <button type="button" data-qty-plus aria-label="Increase quantity">+</button>
          </div>
          <button type="button" class="cart-line-remove" data-remove>Remove</button>
        </div>
      </div>
      <div class="cart-line-price">${formatPrice(line.product.price * line.qty)}</div>
    `;
    row.querySelector('img').addEventListener('error', (e) => { e.target.src = FALLBACK_IMG; }, { once: true });

    const wishBtn = row.querySelector('.product-wish');
    syncWishlistButton(wishBtn, line.productId);
    wishBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleWishlist(line.productId); });

    row.querySelector('.cart-line-select').addEventListener('change', (e) => {
      setCartLineSelected(line.key, e.target.checked);
    });

    row.querySelector('[data-qty-minus]').addEventListener('click', () => updateCartLineQty(line.key, line.qty - 1));
    row.querySelector('[data-qty-plus]').addEventListener('click', () => updateCartLineQty(line.key, line.qty + 1));
    row.querySelector('[data-qty-input]').addEventListener('change', (e) => {
      let v = parseInt(e.target.value, 10);
      if (Number.isNaN(v)) v = line.qty;
      updateCartLineQty(line.key, v);
    });
    row.querySelector('[data-remove]').addEventListener('click', () => removeCartLine(line.key));
    cartItemsEl.appendChild(row);
  });

  $('#cartSubtotal').textContent = formatPrice(subtotal);
  $('#cartShipping').textContent = shipping === 0 ? 'Free' : formatPrice(shipping);
  $('#cartTotal').textContent = formatPrice(total);
  $('#cartShippingNote').textContent = shipping === 0
    ? 'You qualify for free shipping!'
    : `Free shipping on orders over ${formatPrice(FREE_SHIPPING_THRESHOLD)}.`;
}

// ---- Wishlist ----
function renderWishlist() {
  const items = state.wishlist.map((id) => getProductById(id)).filter(Boolean);
  $('#wishlistEmpty').hidden = items.length > 0;
  $('#wishlistGrid').style.display = items.length > 0 ? '' : 'none';
  renderGrid('wishlistGrid', items, { showMoveToCart: true });
}

// ---- Account ----
function renderAccount() {
  const user = getCurrentUser();
  if (!user) return;
  $('#accountInfo').innerHTML = `
    <p class="account-name">${user.name}</p>
    <p class="account-email">${user.email}</p>
    <p class="account-meta">${state.orders.filter((o) => o.userEmail === user.email).length} order(s) placed · ${state.wishlist.length} item(s) saved</p>
  `;
  renderAccountOrders(user);
}

// Order History section shown on the My Account page. Orders are read from the
// persisted order store, so they remain available after leaving checkout.
function renderAccountOrders(user) {
  const list = $('#accountOrdersList');
  const empty = $('#accountOrdersEmpty');
  if (!list || !empty) return;
  const myOrders = state.orders
    .filter((o) => o.userEmail === user.email)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  empty.hidden = myOrders.length > 0;
  list.style.display = myOrders.length > 0 ? '' : 'none';
  list.innerHTML = '';

  myOrders.forEach((order) => {
    const s = order.shippingInfo || {};
    const p = order.payment || {};
    const paymentLabel = p.method === 'card'
      ? `Card ending in ${p.cardLast4}`
      : (p.method === 'paypal' ? 'PayPal' : 'Cash on Delivery');
    const shipMethod = s.shippingMethod === 'express' ? 'Express Shipping' : 'Standard Shipping';
    const card = document.createElement('article');
    card.className = 'order-card';
    card.innerHTML = `
      <div class="order-card-head">
        <h3>Order ${order.id}</h3>
        ${orderStatusBadge(order)}
      </div>
      <p class="order-date">${new Date(order.date).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</p>
      <p class="order-items-preview">${order.items.reduce((sum, i) => sum + i.qty, 0)} item(s)</p>
      <p class="order-total">Total: ${formatPrice(order.total)}</p>
      ${cancelOrderHtml(order)}
      <details class="order-details">
        <summary>View order details</summary>
        <div class="order-details-body">
          <div class="order-details-block">
            <h4>Items</h4>
            ${order.items.map((i) => `
              <div class="review-item-row">
                <span>${i.name} (${i.color}${i.size ? ', ' + i.size : ''}) × ${i.qty}</span>
                <span>${formatPrice(i.price * i.qty)}</span>
              </div>
            `).join('')}
            <div class="review-item-row"><span>Subtotal</span><span>${formatPrice(order.subtotal)}</span></div>
            <div class="review-item-row"><span>Shipping</span><span>${order.shipping === 0 ? 'Free' : formatPrice(order.shipping)}</span></div>
            <div class="review-item-row" style="font-weight:700;"><span>Total</span><span>${formatPrice(order.total)}</span></div>
          </div>
          <div class="order-details-block">
            <h4>Shipping To</h4>
            <p>${shippingToHtml(s, p)}</p>
            <p>${shipMethod}</p>
          </div>
          <div class="order-details-block">
            <h4>Payment</h4>
            <p>${paymentLabel}</p>
          </div>
        </div>
      </details>
    `;
    bindOrderCancel(card, order);
    list.appendChild(card);
  });
}

// ---- Orders ----
function renderOrders() {
  const user = getCurrentUser();
  const myOrders = state.orders
    .filter((o) => o.userEmail === (user && user.email))
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  $('#ordersEmpty').hidden = myOrders.length > 0;
  const list = $('#ordersList');
  list.style.display = myOrders.length > 0 ? '' : 'none';
  list.innerHTML = '';

  myOrders.forEach((order) => {
    const card = document.createElement('article');
    card.className = 'order-card';
    const previewNames = order.items.slice(0, 2).map((i) => i.name).join(', ');
    const more = order.items.length > 2 ? ` +${order.items.length - 2} more` : '';
    card.innerHTML = `
      <div class="order-card-head">
        <h3>Order ${order.id}</h3>
        ${orderStatusBadge(order)}
      </div>
      <p class="order-date">${new Date(order.date).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</p>
      <p class="order-items-preview">${previewNames}${more} · ${order.items.reduce((s, i) => s + i.qty, 0)} item(s)</p>
      <p class="order-total">Total: ${formatPrice(order.total)}</p>
      ${cancelOrderHtml(order)}
    `;
    bindOrderCancel(card, order);
    list.appendChild(card);
  });
}

// Status badge for an order card; a delivered order is highlighted with a check mark.
function orderStatusBadge(order) {
  if (order.status === 'Delivered') return '<span class="order-status order-status-delivered">&#10003; Delivered</span>';
  return `<span class="order-status">${order.status}</span>`;
}

// Cancel button for an order card: active while the order is Processing, disabled once it has
// shipped (or been delivered), and not shown for orders that are already cancelled.
function cancelOrderHtml(order) {
  if (order.status === 'Cancelled') return '';
  if (order.status === 'Processing') {
    return `<button type="button" class="btn btn-ghost-dark order-cancel-btn" data-cancel-order="${order.id}">Cancel Order</button>`;
  }
  const why = order.status === 'Shipped'
    ? 'This order has shipped and can no longer be cancelled.'
    : 'This order can no longer be cancelled.';
  return `<button type="button" class="btn btn-ghost-dark order-cancel-btn" disabled title="${why}">Cancel Order</button>`;
}

function bindOrderCancel(card, order) {
  const btn = card.querySelector('[data-cancel-order]');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    if (!window.confirm(`Cancel order ${order.id}? This can't be undone.`)) return;
    btn.disabled = true;
    try {
      const updated = await api(`/orders/${encodeURIComponent(order.id)}/cancel`, 'POST', {});
      const idx = state.orders.findIndex((o) => o.id === updated.id);
      if (idx > -1) state.orders[idx] = updated;
      toast('Your order has been cancelled.', 'success');
    } catch (err) {
      toast(err.message, 'error');
      if (err.status === 401) {
        state.user = null;
        requireLoginOrRedirect('orders');
        return;
      }
      try { state.orders = await api('/orders'); } catch (e) { /* keep what we have */ }
    }
    await refreshStock();
    rerenderOrders();
  });
}

function rerenderOrders() {
  const user = getCurrentUser();
  if (!user) return;
  renderAccountOrders(user);
  renderOrders();
}

// Statuses are changed by the store owner, so pick up any change when the customer opens
// Order History or My Account.
async function syncOrderStatuses() {
  if (!getCurrentUser()) return;
  const before = JSON.stringify(state.orders.map((o) => [o.id, o.status]));
  try { state.orders = await api('/orders'); } catch (err) { return; }
  if (JSON.stringify(state.orders.map((o) => [o.id, o.status])) !== before) rerenderOrders();
}

/* ------------------------------------------------------------
   SECTION 11: Checkout flow
   ------------------------------------------------------------ */
let checkoutStep = 'shipping';
const checkoutData = {
  shipping: null,
  payment: null,
};

// "Shipping To" lines for the review step and order history. Orders saved
// before the address/country fields were removed still show them.
function shippingToHtml(s, payment) {
  const p = payment || {};
  const lines = [s.shipFullName];
  if (s.shipAddress) lines.push(s.shipAddress);
  if (s.shipBarangay) {
    lines.push(`${s.shipBarangay}, ${s.shipCity} ${s.shipZip}`);
  } else {
    // orders placed before the Barangay field replaced State / Province
    if (p.barangay || p.city) lines.push([p.barangay, p.city].filter(Boolean).join(', '));
    lines.push(`${s.shipCity}, ${s.shipState} ${s.shipZip}`);
  }
  if (s.shipCountry) lines.push(s.shipCountry);
  return lines.join('<br>');
}

function renderCheckoutEntry() {
  if (validateCartAgainstStock()) {
    toast('Some items in your cart exceeded available stock and were adjusted.', 'error');
    renderCart();
  }
  const { itemCount } = selectedCartTotals();
  if (itemCount === 0) {
    toast('Select at least one item in your cart to checkout.', 'error');
    location.hash = 'cart';
    return;
  }
  prefillCheckoutForms();
  renderCheckoutSummary();
  updateShippingOptionPrices();
  showCheckoutStep(checkoutStep);
}

// Keeps the per-method price shown next to each Shipping Method radio in
// sync with the current cart subtotal (e.g. "Free" once the free-shipping
// threshold is reached on Standard, while Express always shows its flat rate).
function updateShippingOptionPrices() {
  const { subtotal, itemCount } = selectedCartTotals();
  const standardCost = computeShippingCost(subtotal, itemCount, 'standard');
  const expressCost = computeShippingCost(subtotal, itemCount, 'express');
  const stdEl = $('#shipStandardPrice');
  const expEl = $('#shipExpressPrice');
  if (stdEl) stdEl.textContent = standardCost === 0 ? 'Free' : formatPrice(standardCost);
  if (expEl) expEl.textContent = formatPrice(expressCost);
}

function prefillCheckoutForms() {
  const user = getCurrentUser();
  if (user && !$('#shipFirstName').value && !$('#shipLastName').value) {
    const parts = user.name.trim().split(/\s+/);
    $('#shipLastName').value = parts.length > 1 ? parts.pop() : '';
    $('#shipFirstName').value = parts.join(' ');
  }
  if (user && !$('#shipEmail').value) $('#shipEmail').value = user.email;
}

function renderCheckoutSummary() {
  const { items, subtotal, shipping, total } = selectedCartTotals();
  const wrap = $('#checkoutSummaryItems');
  wrap.innerHTML = items.map((l) => `
    <div class="summary-item-row">
      <span>${l.product.name} × ${l.qty}</span>
      <span>${formatPrice(l.product.price * l.qty)}</span>
    </div>
  `).join('');
  $('#checkoutSubtotal').textContent = formatPrice(subtotal);
  $('#checkoutShipping').textContent = shipping === 0 ? 'Free' : formatPrice(shipping);
  $('#checkoutTotal').textContent = formatPrice(total);
}

function showCheckoutStep(name) {
  checkoutStep = name;
  const order = ['shipping', 'payment', 'review'];
  order.forEach((s) => {
    document.getElementById(`step${s.charAt(0).toUpperCase() + s.slice(1)}`).classList.toggle('is-active', s === name);
  });
  $$('#stepIndicator .step').forEach((li) => {
    const s = li.dataset.step;
    li.classList.toggle('is-active', s === name);
    li.classList.toggle('is-done', order.indexOf(s) < order.indexOf(name));
  });
  if (name === 'review') renderReviewStep();
}

function validateShippingForm() {
  const fields = {
    shipFirstName: $('#shipFirstName').value.trim(),
    shipLastName: $('#shipLastName').value.trim(),
    shipEmail: $('#shipEmail').value.trim(),
    shipPhone: $('#shipPhone').value.trim(),
    shipCity: $('#shipCity').value.trim(),
    shipBarangay: $('#shipBarangay').value.trim(),
    shipZip: $('#shipZip').value.trim(),
    shippingMethod: $('input[name="shippingMethod"]:checked').value,
  };
  let ok = true;
  Object.keys(fields).forEach((id) => setFieldError(id, ''));

  if (!fields.shipFirstName) { setFieldError('shipFirstName', 'First name is required.'); ok = false; }
  if (!fields.shipLastName) { setFieldError('shipLastName', 'Last name is required.'); ok = false; }
  if (!EMAIL_RE.test(fields.shipEmail)) { setFieldError('shipEmail', 'Enter a valid email address.'); ok = false; }
  if (fields.shipPhone.replace(/\D/g, '').length < 7) { setFieldError('shipPhone', 'Enter a valid phone number.'); ok = false; }
  if (!fields.shipCity) { setFieldError('shipCity', 'City is required.'); ok = false; }
  if (!fields.shipBarangay) { setFieldError('shipBarangay', 'Barangay is required.'); ok = false; }
  if (!fields.shipZip) { setFieldError('shipZip', 'Postal code is required.'); ok = false; }

  if (ok) {
    fields.shipFullName = `${fields.shipFirstName} ${fields.shipLastName}`; // kept for review / order records
    checkoutData.shipping = fields;
  }
  return ok;
}

function validatePaymentForm() {
  const method = $('input[name="paymentMethod"]:checked').value;
  let ok = true;
  ['cardName', 'cardNumber', 'cardExpiry', 'cardCvc'].forEach((id) => setFieldError(id, ''));

  const payment = { method };

  if (method === 'card') {
    const cardName = $('#cardName').value.trim();
    const cardNumber = $('#cardNumber').value.replace(/\s+/g, '');
    const cardExpiry = $('#cardExpiry').value.trim();
    const cardCvc = $('#cardCvc').value.trim();

    if (!cardName) { setFieldError('cardName', 'Name on card is required.'); ok = false; }
    if (!/^\d{13,19}$/.test(cardNumber)) { setFieldError('cardNumber', 'Enter a valid card number.'); ok = false; }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry)) { setFieldError('cardExpiry', 'Use MM/YY format.'); ok = false; }
    if (!/^\d{3,4}$/.test(cardCvc)) { setFieldError('cardCvc', 'Enter a valid CVC.'); ok = false; }

    if (ok) {
      payment.cardName = cardName;
      payment.cardLast4 = cardNumber.slice(-4);
    }
  }

  if (ok) checkoutData.payment = payment;
  return ok;
}

function renderReviewStep() {
  const s = checkoutData.shipping;
  const p = checkoutData.payment;
  const { items, subtotal, shipping, total } = selectedCartTotals();

  const shippingMethodLabel = s.shippingMethod === 'express'
    ? 'Express Shipping (1–2 business days)'
    : 'Standard Shipping (3–5 business days)';

  $('#reviewShipping').innerHTML = `
    <h3>Shipping To</h3>
    <p>${shippingToHtml(s, p)}</p>
    <p>${s.shipEmail} · ${s.shipPhone}</p>
    <p>${shippingMethodLabel}</p>
  `;

  const paymentLabel = p.method === 'card'
    ? `Card ending in ${p.cardLast4}`
    : 'Cash on Delivery';
  $('#reviewPayment').innerHTML = `<h3>Payment</h3><p>${paymentLabel}</p>`;

  $('#reviewItems').innerHTML = `
    <h3>Items</h3>
    ${items.map((l) => `
      <div class="review-item-row">
        <span>${l.product.name} (${l.color}) × ${l.qty}</span>
        <span>${formatPrice(l.product.price * l.qty)}</span>
      </div>
    `).join('')}
    <div class="review-item-row"><span>Subtotal</span><span>${formatPrice(subtotal)}</span></div>
    <div class="review-item-row"><span>Shipping</span><span>${shipping === 0 ? 'Free' : formatPrice(shipping)}</span></div>
    <div class="review-item-row" style="font-weight:700;"><span>Total</span><span>${formatPrice(total)}</span></div>
  `;
}

function placeOrder() {
  // Final stock check — prevents checkout from completing if any item in the
  // cart now exceeds what's actually available (e.g. stock changed since it
  // was added).
  if (validateCartAgainstStock()) {
    toast('Stock changed for one or more items — your order was not placed. Please review your cart.', 'error');
    renderCheckoutSummary();
    if (checkoutStep === 'review') renderReviewStep();
    return;
  }

  const { items, subtotal, shipping, total, itemCount } = selectedCartTotals();
  if (itemCount === 0) {
    toast('Select at least one item in your cart to checkout.', 'error');
    location.hash = 'cart';
    return;
  }

  const btn = $('#placeOrderBtn');
  btn.classList.add('is-loading');
  btn.disabled = true;

  (async () => {
    let order;
    try {
      order = await api('/orders', 'POST', {
        items: items.map((l) => ({ productId: l.productId, color: l.color, qty: l.qty })),
        shipping: checkoutData.shipping,
        payment: checkoutData.payment,
      });
    } catch (err) {
      btn.classList.remove('is-loading');
      btn.disabled = false;
      if (err.status === 401) {
        state.user = null;
        requireLoginOrRedirect('checkout');
        return;
      }
      await refreshStock();
      if (err.status === 409) {
        validateCartAgainstStock();
        renderCheckoutSummary();
        if (checkoutStep === 'review') renderReviewStep();
      }
      toast(err.message, 'error');
      return;
    }

    // The server has already saved the order and lowered the stock.
    state.orders.push(order);
    await refreshStock();

    // Only remove the purchased (selected) lines — anything left unselected
    // stays in the cart.
    const purchasedKeys = new Set(items.map((l) => l.key));
    state.cart = state.cart.filter((l) => !purchasedKeys.has(l.key));
    purchasedKeys.forEach((k) => { cartSelection.delete(k); cartSelectionSeen.delete(k); });
    saveCart();
    updateHeaderCounts();

    lastOrder = order;
    checkoutStep = 'shipping';
    checkoutData.shipping = null;
    checkoutData.payment = null;
    btn.classList.remove('is-loading');
    btn.disabled = false;

    toast('Order placed! Check your confirmation below.', 'success');
    location.hash = 'confirmation';
  })();
}

function renderConfirmationView(order) {
  if (!order) return;
  const el = $('#confirmationContent');
  el.innerHTML = `
    <div class="confirmation-icon">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 13l4 4L19 7"/></svg>
    </div>
    <h1>Thank you — your order is confirmed</h1>
    <p class="confirmation-order-id">Order ${order.id}</p>
    <p>A confirmation has been prepared for ${order.shippingInfo.shipEmail}. Here's a quick recap:</p>
    <div class="confirmation-summary">
      ${order.items.map((i) => `
        <div class="review-item-row">
          <span>${i.name} (${i.color}${i.size ? ', ' + i.size : ''}) × ${i.qty}</span>
          <span>${formatPrice(i.price * i.qty)}</span>
        </div>
      `).join('')}
      <div class="review-item-row"><span>Subtotal</span><span>${formatPrice(order.subtotal)}</span></div>
      <div class="review-item-row"><span>Shipping</span><span>${order.shipping === 0 ? 'Free' : formatPrice(order.shipping)}</span></div>
      <div class="review-item-row" style="font-weight:700;"><span>Total</span><span>${formatPrice(order.total)}</span></div>
    </div>
    <pre class="ascii-bag" aria-hidden="true"> 
    Ginhawá    
     </pre>
    <p class="ascii-bag-caption">Packed with care, just for you.</p>
    <div class="confirmation-actions">
      <a href="#home" class="btn btn-primary">Continue Shopping</a>
      <a href="#orders" class="btn btn-ghost-dark">View Order History</a>
    </div>
  `;
}

/* ------------------------------------------------------------
   SECTION 12: Hero slideshow
   ------------------------------------------------------------ */
function initHeroSlideshow() {
  const slides = $$('.hero-slide');
  const dotsWrap = $('#heroDots');
  if (!slides.length || !dotsWrap) return;
  let current = 0;
  let timer;

  slides.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.className = 'hero-dot' + (i === 0 ? ' is-active' : '');
    dot.setAttribute('aria-label', `Go to slide ${i + 1}`);
    dot.addEventListener('click', () => goToSlide(i));
    dotsWrap.appendChild(dot);
  });
  const dots = Array.from(dotsWrap.children);

  function goToSlide(index) {
    slides[current].classList.remove('is-active');
    dots[current].classList.remove('is-active');
    current = (index + slides.length) % slides.length;
    slides[current].classList.add('is-active');
    dots[current].classList.add('is-active');
    restart();
  }
  function restart() {
    clearInterval(timer);
    timer = setInterval(() => goToSlide(current + 1), 5500);
  }

  $('#heroNext').addEventListener('click', () => goToSlide(current + 1));
  $('#heroPrev').addEventListener('click', () => goToSlide(current - 1));
  restart();
}

/* ------------------------------------------------------------
   SECTION 13: Header + misc event wiring
   ------------------------------------------------------------ */
function updateHeaderCounts() {
  const wishEl = $('#wishlistCount');
  const cartEl = $('#cartCount');
  const wishCount = state.wishlist.length;
  const cartCount = state.cart.reduce((s, l) => s + l.qty, 0);

  wishEl.textContent = wishCount;
  wishCount > 0 ? wishEl.removeAttribute('data-zero') : wishEl.setAttribute('data-zero', '');

  cartEl.textContent = cartCount;
  cartCount > 0 ? cartEl.removeAttribute('data-zero') : cartEl.setAttribute('data-zero', '');
}

function initHeaderAndGlobalEvents() {
  // Search toggle + live filtering
  const searchToggleBtn = $('#searchToggleBtn');
  const searchBar = $('#searchBar');
  const searchInput = $('#searchInput');
  const searchClear = $('#searchClear');

  searchToggleBtn.addEventListener('click', () => {
    const isOpen = searchBar.classList.toggle('is-open');
    searchToggleBtn.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) setTimeout(() => searchInput.focus(), 200);
  });

  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim();
    searchClear.hidden = q.length === 0;
    shopState.query = q;
    shopState.category = 'all';
    syncCategoryPills();
    goTo('shop');
  });
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    searchClear.hidden = true;
    shopState.query = '';
    goTo('shop');
    searchInput.focus();
  });

  // Hamburger menu — toggles the primary nav drawer on mobile/tablet
  const hamburgerBtn = $('#hamburgerBtn');
  const primaryNav = $('#primaryNav');
  hamburgerBtn.addEventListener('click', () => {
    const isOpen = primaryNav.classList.toggle('is-open');
    hamburgerBtn.setAttribute('aria-expanded', String(isOpen));
  });

  // Categories dropdown — a single toggle reveals the category pills
  const categoriesToggle = $('#categoriesToggle');
  const categoryPanel = $('#categoryPanel');
  categoriesToggle.addEventListener('click', () => {
    const isOpen = categoryPanel.classList.toggle('is-open');
    categoriesToggle.setAttribute('aria-expanded', String(isOpen));
  });

  // Category list — touch/trackpad scroll natively; this adds mouse drag and
  // vertical-wheel support so desktop mouse users can slide it left and right
  const categoryList = $('#categoryList');
  if (categoryList) {
    let isDown = false, moved = false, startX = 0, startScroll = 0;

    categoryList.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (window.matchMedia('(max-width: 900px)').matches) return; // list is vertical on small screens
      isDown = true;
      moved = false;
      startX = e.clientX;
      startScroll = categoryList.scrollLeft;
    });
    window.addEventListener('pointermove', (e) => {
      if (!isDown) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 5) {
        moved = true;
        categoryList.style.scrollBehavior = 'auto';
        categoryList.style.userSelect = 'none';
      }
      if (moved) categoryList.scrollLeft = startScroll - dx;
    });
    const endDrag = () => {
      if (!isDown) return;
      isDown = false;
      categoryList.style.scrollBehavior = '';
      categoryList.style.userSelect = '';
      setTimeout(() => { moved = false; }, 0);
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    // Swallow the click that ends a drag so it doesn't select a category
    categoryList.addEventListener('click', (e) => {
      if (moved) { e.preventDefault(); e.stopPropagation(); }
    }, true);

    // Mouse wheel (vertical) scrolls the list sideways; at either end, the page scrolls as usual
    categoryList.addEventListener('wheel', (e) => {
      if (e.deltaX !== 0 || e.shiftKey) return;
      const max = categoryList.scrollWidth - categoryList.clientWidth;
      if (max <= 0) return;
      const atStart = categoryList.scrollLeft <= 0 && e.deltaY < 0;
      const atEnd = categoryList.scrollLeft >= max - 1 && e.deltaY > 0;
      if (atStart || atEnd) return;
      e.preventDefault();
      categoryList.scrollBy({ left: e.deltaY * (e.deltaMode === 1 ? 16 : 1), behavior: 'auto' });
    }, { passive: false });
  }

  // Skip to footer — small floating button, smooth-scrolls to the footer
  const skipToFooterBtn = $('#skipToFooterBtn');
  if (skipToFooterBtn) {
    skipToFooterBtn.addEventListener('click', () => {
      $('#siteFooter').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  // Category pills (persistent in the header, control the Shop view)
  $$('.cat-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      setCategoryFilter(pill.dataset.category);
      categoryPanel.classList.remove('is-open');
      categoriesToggle.setAttribute('aria-expanded', 'false');
      goTo('shop');
    });
  });

  // Every "Shop" link/button (nav "Shop", "Explore Collection", "Start
  // Shopping", etc.) shows products from all categories, even if a category
  // was selected earlier. Category tiles and pills keep their own filtering.
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest('a[href="#shop"]');
    if (!link || link.classList.contains('category-card')) return;
    e.preventDefault();
    setCategoryFilter('all');
    goTo('shop');
  });

  // Sort select (Shop view)
  $('#sortSelect').addEventListener('change', (e) => {
    shopState.sort = e.target.value;
    renderShop();
  });
  $('#shopResetBtn').addEventListener('click', () => {
    setCategoryFilter('all');
    renderShop();
  });

  // Header icon buttons
  $('#brandLink').addEventListener('click', (e) => { e.preventDefault(); goTo('home'); });
  $('#accountBtn').addEventListener('click', () => goTo(getCurrentUser() ? 'account' : 'login'));
  $('#wishlistBtn').addEventListener('click', () => goTo('wishlist'));
  $('#cartBtn').addEventListener('click', () => goTo('cart'));

  // Footer social icons link out to the real platforms (see index.html);
  // no JS interception needed — the browser handles the navigation.

  // Back-to-top
  const backToTop = $('#backToTop');
  window.addEventListener('scroll', () => {
    backToTop.classList.toggle('is-visible', window.scrollY > 480);
  }, { passive: true });
  backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  // Scroll-reveal for section headings (home view)
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.2 });
  $$('.section-head').forEach((el) => revealObserver.observe(el));

  // Product modal close (button, overlay click, Escape key)
  $('#modalCloseBtn').addEventListener('click', closeProductModal);
  $('#productModal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeProductModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#productModal').hidden) closeProductModal();

    // Checkout flow: on the final Review step there's no <form> to submit,
    // so pressing Enter wouldn't otherwise do anything. Make it behave like
    // clicking "Place Order". (On the earlier Shipping/Payment steps, Enter
    // already submits those forms natively via their submit buttons.)
    if (e.key === 'Enter' && e.target.tagName.toLowerCase() !== 'textarea') {
      const checkoutView = $('#view-checkout');
      if (checkoutView && checkoutView.classList.contains('is-active') && checkoutStep === 'review') {
        e.preventDefault();
        const placeOrderBtn = $('#placeOrderBtn');
        if (placeOrderBtn && !placeOrderBtn.disabled) placeOrder();
      }
    }
  });

  // Auth forms
  $('#loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = $('#loginSubmitBtn');
    btn.classList.add('is-loading'); btn.disabled = true;
    setTimeout(async () => {
      const ok = await loginUser($('#loginEmail').value.trim(), $('#loginPassword').value);
      btn.classList.remove('is-loading'); btn.disabled = false;
      if (ok) {
        $('#loginForm').reset();
        const target = pendingRedirect || 'home';
        pendingRedirect = null;
        if (location.hash === `#${target}`) renderRoute();
        else location.hash = target;
      }
    }, 500);
  });

  $('#registerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = $('#registerSubmitBtn');
    btn.classList.add('is-loading'); btn.disabled = true;
    setTimeout(async () => {
      const ok = await registerUser(
        $('#registerName').value, $('#registerEmail').value,
        $('#registerPassword').value, $('#registerConfirm').value,
      );
      btn.classList.remove('is-loading'); btn.disabled = false;
      if (ok) {
        $('#registerForm').reset();
        const target = pendingRedirect || 'home';
        pendingRedirect = null;
        location.hash = target;
        if (location.hash === `#${target}`) renderRoute();
      }
    }, 500);
  });

  $('#logoutBtn').addEventListener('click', logoutUser);

  // Checkout — shipping step
  $('#stepShipping').addEventListener('submit', (e) => {
    e.preventDefault();
    if (validateShippingForm()) showCheckoutStep('payment');
    else toast('Please fix the highlighted fields.', 'error');
  });

  // Checkout — shipping method
  $$('input[name="shippingMethod"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      $$('#shippingOptions .payment-option').forEach((label) => label.classList.toggle('is-active', label.querySelector('input').checked));
      selectedShippingMethod = $('input[name="shippingMethod"]:checked').value;
      renderCheckoutSummary();
    });
  });

  // Checkout — payment step
  $$('input[name="paymentMethod"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      $$('.payment-option').forEach((label) => label.classList.toggle('is-active', label.querySelector('input').checked));
      const selected = $('input[name="paymentMethod"]:checked').value;
      $('#cardFields').style.display = selected === 'card' ? '' : 'none';
    });
  });
  $('#stepPayment').addEventListener('submit', (e) => {
    e.preventDefault();
    if (validatePaymentForm()) showCheckoutStep('review');
    else toast('Please fix the highlighted fields.', 'error');
  });

  // Checkout — back buttons
  $$('[data-checkout-back]').forEach((btn) => {
    btn.addEventListener('click', () => showCheckoutStep(btn.dataset.checkoutBack));
  });

  // Checkout — cart button
  $('#checkoutBtn').addEventListener('click', () => {
    if (cartTotals().itemCount === 0) { toast('Your cart is empty.', 'error'); return; }
    if (selectedCartTotals().itemCount === 0) { toast('Select at least one item in your cart to checkout.', 'error'); return; }
    goTo('checkout');
  });

  // Checkout — place order
  $('#placeOrderBtn').addEventListener('click', placeOrder);

  // Hash-based routing
  window.addEventListener('hashchange', renderRoute);
}

/* ------------------------------------------------------------
   SECTION 15: Customer Reviews (ratings, submission, photo upload)
   ------------------------------------------------------------ */
function computeReviewStats() {
  const total = state.reviews.length;
  const avg = total ? state.reviews.reduce((sum, r) => sum + r.rating, 0) / total : 0;
  const counts = [0, 0, 0, 0, 0]; // index 0 => 1-star count ... index 4 => 5-star count
  state.reviews.forEach((r) => { counts[r.rating - 1] += 1; });
  return { total, avg, counts };
}

function renderReviewsSummary() {
  const { total, avg, counts } = computeReviewStats();
  const el = $('#reviewsSummary');
  if (!el) return;
  el.innerHTML = `
    <div class="reviews-summary-score">
      <span class="reviews-summary-avg">${avg.toFixed(1)}</span>
      <span class="stars">${starString(avg)}</span>
      <span class="reviews-summary-count">${total} review${total === 1 ? '' : 's'}</span>
    </div>
    <div class="reviews-summary-bars">
      ${[5, 4, 3, 2, 1].map((n) => {
        const count = counts[n - 1];
        const pct = total ? Math.round((count / total) * 100) : 0;
        return `
          <div class="rating-bar-row">
            <span>${n}★</span>
            <div class="rating-bar"><div class="rating-bar-fill" style="width:${pct}%"></div></div>
            <span>${count}</span>
          </div>`;
      }).join('')}
    </div>
  `;
}

function renderReviews() {
  renderReviewsSummary();
  const list = $('#reviewsList');
  if (!list) return;
  const sorted = state.reviews.slice().sort((a, b) => new Date(b.date) - new Date(a.date));
  list.innerHTML = sorted.map((r) => `
    <article class="review-card">
      <div class="review-card-head">
        <p class="review-card-name">${escapeHtml(r.name)}</p>
        <p class="review-card-meta">
          <span class="stars">${starString(r.rating)}</span>
          ${r.bagType ? `· ${escapeHtml(r.bagType)}` : ''}
          · ${new Date(r.date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
        </p>
      </div>
      <p class="review-card-text">${escapeHtml(r.text)}</p>
      ${r.image ? `<img class="review-card-image" src="${r.image}" alt="Photo submitted with ${escapeHtml(r.name)}'s review" />` : ''}
    </article>
  `).join('');
}

let reviewImageData = null;

function initReviewsForm() {
  const form = $('#reviewForm');
  if (!form) return;

  const ratingWrap = $('#reviewRatingInput');
  const ratingButtons = $$('.star-input', ratingWrap);
  const ratingValueInput = $('#reviewRatingValue');

  ratingButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      ratingValueInput.value = btn.dataset.rating;
      ratingButtons.forEach((b) => {
        b.classList.toggle('is-filled', Number(b.dataset.rating) <= Number(btn.dataset.rating));
      });
      setFieldError('reviewRating', '');
    });
  });

  const fileInput = $('#reviewImage');
  const previewWrap = $('#reviewImagePreview');
  const previewImg = $('#reviewImagePreviewImg');

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Please choose an image file.', 'error');
      fileInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      reviewImageData = reader.result;
      previewImg.src = reviewImageData;
      previewWrap.hidden = false;
    };
    reader.readAsDataURL(file);
  });

  $('#reviewImageRemove').addEventListener('click', () => {
    reviewImageData = null;
    fileInput.value = '';
    previewWrap.hidden = true;
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let ok = true;
    setFieldError('reviewName', ''); setFieldError('reviewText', ''); setFieldError('reviewRating', '');

    const name = $('#reviewName').value.trim();
    const bagType = $('#reviewBagType').value;
    const rating = Number(ratingValueInput.value);
    const text = $('#reviewText').value.trim();

    if (!name) { setFieldError('reviewName', 'Please enter your name.'); ok = false; }
    if (!rating) { setFieldError('reviewRating', 'Please select a star rating.'); ok = false; }
    if (!text) { setFieldError('reviewText', 'Please share a few words about your experience.'); ok = false; }
    if (!ok) return;

    const btn = $('#reviewSubmitBtn');
    btn.classList.add('is-loading'); btn.disabled = true;

    setTimeout(async () => {
      try {
        const saved = await api('/reviews', 'POST', { name, bagType, rating, text, image: reviewImageData });
        state.reviews.push(saved);
      } catch (err) {
        btn.classList.remove('is-loading'); btn.disabled = false;
        toast(err.message, 'error');
        return;
      }

      btn.classList.remove('is-loading'); btn.disabled = false;
      form.reset();
      ratingButtons.forEach((b) => b.classList.remove('is-filled'));
      ratingValueInput.value = '0';
      reviewImageData = null;
      previewWrap.hidden = true;

      renderReviews();
      toast('Thank you for your review!', 'success');
    }, 500);
  });
}

/* ------------------------------------------------------------
   SECTION 16: Compare Bags / Contact / Shipping / Newsletter
   ------------------------------------------------------------ */
function initCompareView() {
  const btn = $('#compareToggleBtn');
  const wrap = $('#compareTableWrap');
  if (!btn || !wrap) return;
  btn.addEventListener('click', () => {
    const isHidden = wrap.classList.toggle('is-hidden');
    btn.textContent = isHidden ? 'Show Table' : 'Hide Table';
    btn.setAttribute('aria-expanded', String(!isHidden));
  });
}

function initContactForm() {
  const form = $('#contactForm');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let ok = true;
    ['contactName', 'contactEmail', 'contactMessage'].forEach((id) => setFieldError(id, ''));

    const name = $('#contactName').value.trim();
    const email = $('#contactEmail').value.trim();
    const message = $('#contactMessage').value.trim();

    if (!name) { setFieldError('contactName', 'Please enter your name.'); ok = false; }
    if (!EMAIL_RE.test(email)) { setFieldError('contactEmail', 'Enter a valid email address.'); ok = false; }
    if (!message) { setFieldError('contactMessage', 'Please enter a message.'); ok = false; }
    if (!ok) return;

    const btn = $('#contactSubmitBtn');
    btn.classList.add('is-loading'); btn.disabled = true;
    setTimeout(async () => {
      try {
        await api('/contact', 'POST', { name, email, subject: $('#contactSubject').value, message });
      } catch (err) {
        btn.classList.remove('is-loading'); btn.disabled = false;
        toast(err.message, 'error');
        return;
      }
      btn.classList.remove('is-loading'); btn.disabled = false;
      form.reset();
      toast('Message sent — we will get back to you soon.', 'success');
    }, 600);
  });
}

function initNewsletterForm() {
  const form = $('#newsletterForm');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const emailInput = $('#newsletterEmail');
    const email = emailInput.value.trim();
    setFieldError('newsletterEmail', '');

    if (!EMAIL_RE.test(email)) {
      setFieldError('newsletterEmail', 'Enter a valid email address.');
      return;
    }

    const btn = $('#newsletterSubmitBtn');
    btn.classList.add('is-loading'); btn.disabled = true;
    setTimeout(async () => {
      try {
        await api('/newsletter', 'POST', { email });
      } catch (err) {
        btn.classList.remove('is-loading'); btn.disabled = false;
        toast(err.message, 'error');
        return;
      }
      btn.classList.remove('is-loading'); btn.disabled = false;
      form.reset();
      toast(`Subscribed! Look out for updates at ${email}.`, 'success');
    }, 500);
  });
}

// Keep the Shipping Information page's flat-rate/free-shipping copy in
// sync with the actual checkout constants, rather than hardcoding them twice.
function initShippingInfoText() {
  const flatEl = $('#shippingFlatRateText');
  const thresholdEl = $('#freeShippingThresholdText');
  if (flatEl) flatEl.textContent = formatPrice(SHIPPING_FLAT);
  if (thresholdEl) thresholdEl.textContent = formatPrice(FREE_SHIPPING_THRESHOLD);
}

/* ------------------------------------------------------------
   Photo / video / song credits (links are set at the top of this file)
   ------------------------------------------------------------ */
function initPhotoCredits() {
  // Fixed credits placed in index.html with a data-credit="key" attribute
  $$('[data-credit]').forEach((el) => {
    el.innerHTML = creditHTML(CREDIT_LINKS[el.dataset.credit], el.dataset.creditLabel || 'Photo credit');
  });

  // Home banner: one credit that follows whichever slide is showing
  const heroCredit = $('#heroCredit');
  const slides = $$('.hero-slide');
  if (!heroCredit || !slides.length) return;
  let shown = -1;
  function syncHeroCredit() {
    let idx = slides.findIndex((s) => s.classList.contains('is-active'));
    if (idx < 0) idx = 0;
    if (idx === shown) return;
    shown = idx;
    heroCredit.innerHTML = creditHTML(CREDIT_LINKS['heroSlide' + (idx + 1)], 'Photo credit');
  }
  syncHeroCredit();
  const observer = new MutationObserver(syncHeroCredit);
  slides.forEach((s) => observer.observe(s, { attributes: true, attributeFilter: ['class'] }));
}

/* ------------------------------------------------------------
   SECTION 17: "A Moment of Ginhawá" audio chime toggle
   ------------------------------------------------------------ */
function initChimeAudio() {
  const btn = $('#chimeToggle');
  const audio = $('#chimeAudio');
  if (!btn || !audio) return;
  const iconPlay = $('.icon-play', btn);
  const iconPause = $('.icon-pause', btn);

  btn.addEventListener('click', () => {
    if (audio.paused) {
      audio.play().catch(() => toast('Audio could not be played.', 'error'));
    } else {
      audio.pause();
    }
  });
  audio.addEventListener('play', () => {
    btn.setAttribute('aria-pressed', 'true');
    btn.setAttribute('aria-label', 'Pause the chime');
    iconPlay.hidden = true;
    iconPause.hidden = false;
  });
  audio.addEventListener('pause', () => {
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Play a moment of ginhawá');
    iconPlay.hidden = false;
    iconPause.hidden = true;
  });
  audio.addEventListener('ended', () => {
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Play a moment of ginhawá');
    iconPlay.hidden = false;
    iconPause.hidden = true;
  });
}

/* ------------------------------------------------------------
   SECTION 19: Bag Care & Storage Guide — expand/collapse toggles
   Each panel (PDF or video) has one toggle button that grows the
   embedded iframe taller and swaps its icon + aria-expanded state.
   ------------------------------------------------------------ */
function initCareGuide() {
  $$('.care-guide-toggle').forEach((btn) => {
    const panel = document.getElementById(btn.dataset.target);
    if (!panel) return;
    const iconExpand = $('.icon-expand', btn);
    const iconCollapse = $('.icon-collapse', btn);

    btn.addEventListener('click', () => {
      const isExpanded = panel.classList.toggle('is-expanded');
      btn.setAttribute('aria-expanded', String(isExpanded));
      if (iconExpand) iconExpand.hidden = isExpanded;
      if (iconCollapse) iconCollapse.hidden = !isExpanded;
      if (isExpanded) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });
}

/* ------------------------------------------------------------
   SECTION 21: Care video — autoplay on open + play/pause toggle
   The video panel's iframe uses srcdoc, so its <video> is same-
   origin and fully scriptable. Every time the page (or the
   iframe) loads, the video starts playing (muted, as browsers
   require for autoplay); the button lets the visitor pause or
   resume it, with the icon swapping to reflect the current state.
   ------------------------------------------------------------ */
function initCareVideoPlayback() {
  const btn = $('#careVideoPlayToggle');
  const frame = $('#careVideoFrame');
  if (!btn || !frame) return;
  const iconPlay = $('.icon-play', btn);
  const iconPause = $('.icon-pause', btn);

  function syncButton(video) {
    const playing = !video.paused && !video.ended;
    btn.setAttribute('aria-pressed', String(playing));
    btn.setAttribute('aria-label', playing ? 'Pause the care video' : 'Play the care video');
    if (iconPlay) iconPlay.hidden = playing;
    if (iconPause) iconPause.hidden = !playing;
  }

  function wireVideo() {
    let video = null;
    try { video = frame.contentDocument && frame.contentDocument.getElementById('careVideo'); }
    catch (err) { video = null; }
    if (!video) { btn.disabled = true; return; }

    video.play().catch(() => {}); // autoplay every time the site/panel loads
    syncButton(video);
    video.addEventListener('play', () => syncButton(video));
    video.addEventListener('pause', () => syncButton(video));
    video.addEventListener('ended', () => syncButton(video));

    btn.onclick = () => {
      if (video.paused || video.ended) video.play().catch(() => {});
      else video.pause();
    };
  }

  if (frame.contentDocument && frame.contentDocument.readyState === 'complete') wireVideo();
  frame.addEventListener('load', wireVideo);
}

/* ------------------------------------------------------------
   Homepage "Built for the day you actually have" — interactive bag map.
   Clicking a bag opens the shop filtered to that bag's category; hovering
   (or keyboard-focusing) a bag lifts it smoothly. The <area> coordinates
   are authored for the 1536 x 1024 photo and rescaled to the size it is
   currently displayed at, so the map works on every screen size.
   ------------------------------------------------------------ */
function initLifestyleMap() {
  const img = $('#lifestyleMapImg');
  const map = $('#lifestyleBagsMap');
  if (!img || !map) return;
  const NATURAL_W = 1536;
  const areas = Array.from(map.querySelectorAll('area'));
  areas.forEach((a) => { a.dataset.coords = a.getAttribute('coords'); });

  function scaleAreas() {
    const ratio = img.clientWidth / NATURAL_W;
    if (!ratio) return;
    areas.forEach((a) => {
      a.setAttribute('coords', a.dataset.coords.split(',').map((n) => Math.round(Number(n) * ratio)).join(','));
    });
  }
  scaleAreas();
  img.addEventListener('load', scaleAreas);
  window.addEventListener('resize', scaleAreas);
  if ('ResizeObserver' in window) new ResizeObserver(scaleAreas).observe(img);

  const setHover = (bag, on) => {
    const layer = $(`.lifestyle-bag[data-bag="${bag}"]`);
    if (layer) layer.classList.toggle('is-hovered', on);
  };
  areas.forEach((a) => {
    const bag = a.dataset.bag;
    a.addEventListener('mouseover', () => setHover(bag, true));
    a.addEventListener('mouseout', () => setHover(bag, false));
    a.addEventListener('focus', () => setHover(bag, true));
    a.addEventListener('blur', () => setHover(bag, false));
    a.addEventListener('click', (e) => {
      e.preventDefault();
      setHover(bag, false);
      setCategoryFilter(a.dataset.category);
      goTo('shop');
    });
  });
  img.addEventListener('mouseleave', () => $$('.lifestyle-bag.is-hovered').forEach((el) => el.classList.remove('is-hovered')));
}

/* ------------------------------------------------------------
   SECTION 20: Checkout shipping step — Batangas city + barangay lists
   Both fields are type-or-pick inputs backed by <datalist>s, so the
   browser shows matching suggestions as the customer types. Both
   are required and sit side by side in Shipping Information; for the
   cities below, the barangay options belong to that city only.
   ------------------------------------------------------------ */
const BATANGAS_LOCATIONS = {
  "Batangas City": [
    "Alangilan",
    "Balagtas",
    "Balete",
    "Banaba Center",
    "Banaba Kanluran",
    "Banaba Silangan",
    "Banaba Ibaba",
    "Bilogo",
    "Maapas",
    "Bolbok",
    "Bukal",
    "Calicanto",
    "Catandala",
    "Concepcion",
    "Conde Itaas",
    "Conde Labak",
    "Cuta",
    "Dalig",
    "Dela Paz",
    "Dela Paz Pulot Aplaya",
    "Dela Paz Pulot Itaas",
    "Domoclay",
    "Dumantay",
    "Gulod Itaas",
    "Gulod Labak",
    "Haligue Kanluran",
    "Haligue Silangan",
    "Ilihan",
    "Kumba",
    "Kumintang Ibaba",
    "Kumintang Ilaya",
    "Libjo",
    "Liponpon (Isla Verde)",
    "Mahabang Dahilig",
    "Mahabang Parang",
    "Mahacot Silangan",
    "Mahacot Kanluran",
    "Malalim",
    "Malibayo",
    "Malitam",
    "Maruclap",
    "Mabacong",
    "Pagkilatan",
    "Paharang Kanluran",
    "Paharang Silangan",
    "Pallocan Silangan",
    "Pallocan Kanluran",
    "Pinamucan",
    "Pinamucan Ibaba",
    "Pinamucan Silangan",
    "Barangay 1",
    "Barangay 2",
    "Barangay 3",
    "Barangay 4",
    "Barangay 5",
    "Barangay 6",
    "Barangay 7",
    "Barangay 8",
    "Barangay 9",
    "Barangay 10",
    "Barangay 11",
    "Barangay 12",
    "Barangay 13",
    "Barangay 14",
    "Barangay 15",
    "Barangay 16",
    "Barangay 17",
    "Barangay 18",
    "Barangay 19",
    "Barangay 20",
    "Barangay 21",
    "Barangay 22",
    "Barangay 23",
    "Barangay 24",
    "Sampaga",
    "San Agapito (Isla Verde)",
    "San Agustin Kanluran (Isla Verde)",
    "San Agustin Silangan (Isla Verde)",
    "San Andres (Isla Verde)",
    "San Antonio (Isla Verde)",
    "San Isidro",
    "San Jose Sico",
    "San Miguel",
    "San Pedro",
    "Santa Clara",
    "Santa Rita Aplaya",
    "Santa Rita Karsada",
    "Santo Domingo",
    "Santo Niño",
    "Simlong",
    "Sirang Lupa",
    "Sorosoro Ibaba",
    "Sorosoro Ilaya",
    "Sorosoro Karsada",
    "Tabangao Aplaya",
    "Tabangao Ambulong",
    "Tabangao Dao",
    "Talahib Pandayan",
    "Talahib Payapa",
    "Talumpok Kanluran",
    "Talumpok Silangan",
    "Tinga Itaas",
    "Tinga Labak",
    "Tulo",
    "Wawa"
  ],
  "City of Calaca": [
    "Bagong Tubig",
    "Baclas",
    "Balimbing",
    "Bambang",
    "Barangay 1",
    "Barangay 2",
    "Barangay 3",
    "Barangay 4",
    "Barangay 5",
    "Barangay 6",
    "Bisaya",
    "Cahil",
    "Caluangan",
    "Calantas",
    "Camastilisan",
    "Coral Ni Lopez",
    "Coral Ni Bacal",
    "Dacanlao",
    "Dila",
    "Loma",
    "Lumbang Calzada",
    "Lumbang Na Bata",
    "Lumbang Na Matanda",
    "Madalunot",
    "Makina",
    "Matipok",
    "Munting Coral",
    "Niyugan",
    "Pantay",
    "Puting Bato West",
    "Puting Kahoy",
    "Puting Bato East",
    "Quisumbing",
    "Salong",
    "Sinisian",
    "Taklang Anak",
    "Talisay",
    "Tamayo",
    "Timbain"
  ],
  "Lipa City": [
    "Adya",
    "Anilao",
    "Anilao-Labac",
    "Antipolo Del Norte",
    "Antipolo Del Sur",
    "Bagong Pook",
    "San Sebastian",
    "Balintawak",
    "Banaybanay",
    "Bolbok",
    "Bugtong na Pulo",
    "Bulacnin",
    "Bulaklakan",
    "Calamias",
    "Cumba",
    "Dagatan",
    "Duhatan",
    "Halang",
    "Inosloban",
    "Kayumanggi",
    "Latag",
    "Lodlod",
    "Lumbang",
    "Mabini",
    "Malagonlong",
    "Malitlit",
    "Marauoy",
    "Mataas Na Lupa",
    "Munting Pulo",
    "Pagolingin Bata",
    "Pagolingin East",
    "Pagolingin West",
    "Pangao",
    "Pinagkawitan",
    "Pinagtongulan",
    "Plaridel",
    "Poblacion Barangay 1",
    "Poblacion Barangay 2",
    "Poblacion Barangay 3",
    "Poblacion Barangay 4",
    "Poblacion Barangay 5",
    "Poblacion Barangay 6",
    "Poblacion Barangay 7",
    "Poblacion Barangay 8",
    "Poblacion Barangay 9",
    "Poblacion Barangay 9-A",
    "Poblacion Barangay 10",
    "Poblacion Barangay 11",
    "Barangay 12",
    "Pusil",
    "Quezon",
    "Rizal",
    "Sabang",
    "Sampaguita",
    "San Benito",
    "San Carlos",
    "San Celestino",
    "San Francisco",
    "San Guillermo",
    "San Jose",
    "San Lucas",
    "San Salvador",
    "Sapac",
    "Sico",
    "Santo Niño",
    "Santo Toribio",
    "Talisay",
    "Tambo",
    "Tangob",
    "Tanguay",
    "Tibig",
    "Tipacan"
  ],
  "City of Santo Tomas": [
    "Barangay I",
    "Barangay II",
    "Barangay III",
    "Barangay IV",
    "San Agustin",
    "San Antonio",
    "San Bartolome",
    "San Felix",
    "San Fernando",
    "San Francisco",
    "San Isidro Norte",
    "San Isidro Sur",
    "San Joaquin",
    "San Jose",
    "San Juan",
    "San Luis",
    "San Miguel",
    "San Pablo",
    "San Pedro",
    "San Rafael",
    "San Roque",
    "San Vicente",
    "Santa Ana",
    "Santa Anastacia",
    "Santa Clara",
    "Santa Cruz",
    "Santa Elena",
    "Santa Maria",
    "Santiago",
    "Santa Teresita"
  ],
  "Tanauan City": [
    "Altura Bata",
    "Altura Matanda",
    "Altura-South",
    "Ambulong",
    "Banadero",
    "Bagbag",
    "Bagumbayan",
    "Balele",
    "Banjo East",
    "Banjo Laurel",
    "Bilog-bilog",
    "Boot",
    "Cale",
    "Darasa",
    "Pagaspas",
    "Gonzales",
    "Hidalgo",
    "Janopol",
    "Janopol Oriental",
    "Laurel",
    "Luyos",
    "Mabini",
    "Malaking Pulo",
    "Maria Paz",
    "Maugat",
    "Montaña",
    "Natatas",
    "Pantay Matanda",
    "Pantay Bata",
    "Poblacion Barangay 1",
    "Poblacion Barangay 2",
    "Poblacion Barangay 3",
    "Poblacion Barangay 4",
    "Poblacion Barangay 5",
    "Poblacion Barangay 6",
    "Poblacion Barangay 7",
    "Sala",
    "Sambat",
    "San Jose",
    "Santol",
    "Santor",
    "Sulpoc",
    "Suplang",
    "Talaga",
    "Tinurik",
    "Trapiche",
    "Ulango",
    "Wawa"
  ]
};

// Wires one city input + barangay input pair to the lists above.
function initLocationPicker(opts) {
  const cityInput = $(`#${opts.cityId}`);
  const barangayInput = $(`#${opts.barangayId}`);
  const cityList = $(`#${opts.cityListId}`);
  const barangayList = $(`#${opts.barangayListId}`);
  if (!cityInput || !barangayInput || !cityList || !barangayList) return;

  const findCanonical = (list, value) => {
    const v = value.trim().toLowerCase();
    return v ? (list.find((name) => name.toLowerCase() === v) || null) : null;
  };
  const fillList = (datalist, names) => {
    datalist.innerHTML = '';
    names.forEach((name) => {
      const opt = document.createElement('option');
      opt.value = name;
      datalist.appendChild(opt);
    });
  };

  const cityNames = Object.keys(BATANGAS_LOCATIONS);
  fillList(cityList, cityNames);

  // With no listed city chosen yet, the barangay list offers every barangay
  // (each name once); choosing a city narrows it to that city's barangays.
  const allBarangays = [];
  cityNames.forEach((name) => {
    BATANGAS_LOCATIONS[name].forEach((b) => { if (!allBarangays.includes(b)) allBarangays.push(b); });
  });
  fillList(barangayList, allBarangays);

  let activeCity = null;
  function syncBarangays() {
    const city = findCanonical(cityNames, cityInput.value);
    if (city === activeCity) return;
    activeCity = city;
    if (city) {
      fillList(barangayList, BATANGAS_LOCATIONS[city]);
      // keep an already-chosen barangay only if it belongs to this city
      if (!findCanonical(BATANGAS_LOCATIONS[city], barangayInput.value)) barangayInput.value = '';
    } else {
      fillList(barangayList, allBarangays);
    }
  }

  cityInput.addEventListener('input', syncBarangays);
  cityInput.addEventListener('change', () => {
    const city = findCanonical(cityNames, cityInput.value);
    if (city) cityInput.value = city; // keep the exact spelling of the list
    syncBarangays();
  });
  barangayInput.addEventListener('change', () => {
    const names = activeCity ? BATANGAS_LOCATIONS[activeCity] : allBarangays;
    const match = findCanonical(names, barangayInput.value);
    if (match) barangayInput.value = match;
  });
}

function initCheckoutLocationPicker() {
  // Shipping Information: City + Barangay (barangay always visible beside the city)
  initLocationPicker({
    cityId: 'shipCity', barangayId: 'shipBarangay',
    cityListId: 'shipCityList', barangayListId: 'shipBarangayList',
  });
}

/* ------------------------------------------------------------
   SECTION 14: Init
   ------------------------------------------------------------ */
document.addEventListener('DOMContentLoaded', async () => {
  await hydrateFromServer();
  updateHeaderCounts();
  initHeaderAndGlobalEvents();
  initHeroSlideshow();
  initCompareView();
  initReviewsForm();
  initContactForm();
  initNewsletterForm();
  initShippingInfoText();
  initChimeAudio();
  initCareGuide();
  initCareVideoPlayback();
  initCheckoutLocationPicker();
  initLifestyleMap();
  initPhotoCredits();
  renderHome();
  renderRoute();
  if (state.serverError) toast(state.serverError, 'error');
});