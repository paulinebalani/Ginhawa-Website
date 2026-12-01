# Ginhawá backend

Flask + SQLite backend for the Ginhawá bag store. **The frontend files (`index.html`, `Script.js`,
`Style.css`) are not modified** — this folder is added next to them.

## Setup

1. Put everything in this folder **in the same folder as `index.html`, `Script.js`, `Style.css`, `photos/`**, etc.
2. `pip install -r requirements.txt`
3. `python init_db.py` — creates and seeds `database/ginhawa.db` (use `--reset` to rebuild from scratch; this deletes orders/users)
4. `python app.py` → open http://127.0.0.1:5000

(Frontend in a different folder? set `GINHAWA_FRONTEND_DIR=/path/to/frontend`.)

## Important: the frontend is not wired to the API yet

Because the frontend must stay unchanged, `Script.js` still saves everything in the browser's `localStorage`
and still uses its own hardcoded arrays. The server serves the site exactly as before, and the API below is ready
and tested, but nothing calls it until `Script.js` is updated to use `fetch('/api/...')`.

## Files

| Path | Purpose |
|---|---|
| `data/products.json` | 42 products (extracted from `PRODUCTS`) |
| `data/categories.json` | 7 categories + tile images |
| `data/reviews-seed.json` | 5 starter reviews |
| `data/batangas-locations.json` | 5 cities → 294 barangays |
| `data/config.json` | shipping rates, free-shipping threshold, store info, promo marquee, hero slides |
| `data/compare-bags.json` | Compare Bags table rows |
| `data/content/*.txt` | About, FAQ, Shipping, Returns copy |
| `database/schema.sql` | table definitions |
| `database/ginhawa.db` | SQLite database (seeded, no users/orders yet) |
| `logs/contact_messages.txt`, `logs/newsletter.txt` | append-only logs written by the API |
| `receipts/<orderId>.txt` | one receipt per order, written by the API |
| `app.py`, `init_db.py` | server and database builder |
| `tools/` | re-extract the JSON/txt files from the frontend if you edit it later |
| `tests/test_api.py` | end-to-end tests (run on a temporary DB copy) |

Re-extract after editing the frontend:
`node tools/extract_data.js Script.js index.html data` and `python tools/extract_content.py index.html data/content`
then `python init_db.py --reset`.

## Database tables

`categories`, `products`, `product_colors`, `product_images`, `users`, `cart_items`, `wishlist_items`,
`orders`, `order_items`, `reviews`, `contact_messages`, `newsletter_subscribers`.

## API

| Method & path | Notes |
|---|---|
| `GET /api/products[?category=Tote]`, `GET /api/products/<id>` | same shape as `PRODUCTS` in `Script.js` |
| `GET /api/stock` | `{productId: stock}` |
| `GET /api/categories`, `/api/locations`, `/api/config`, `/api/compare`, `/api/content/<about\|faq\|shipping\|returns>` | |
| `POST /api/register` `{name,email,password,confirm}` · `POST /api/login` `{email,password}` · `POST /api/logout` · `GET /api/me` | cookie session, hashed passwords |
| `GET/PUT /api/cart` | PUT replaces the cart: `[{productId,color,qty}]` (login required) |
| `GET/PUT /api/wishlist` | PUT replaces: `[productId,…]` (login required) |
| `POST /api/orders` `{items,shipping,payment}` · `GET /api/orders` | login required; see below |
| `GET/POST /api/reviews` | POST `{name,bagType,rating,text,image(data URL, optional)}`; photos saved to `uploads/reviews/` |
| `POST /api/contact` `{name,email,subject,message}` · `POST /api/newsletter` `{email}` | saved to DB **and** `.txt` log |

## Security notes

* Passwords are hashed (Werkzeug). The old frontend only `btoa()`-encoded them.
* Orders: the server recomputes prices, shipping and totals from the database and decrements stock in one
  transaction; prices sent by the browser are ignored. Over-stock orders return 409 and change nothing.
* Cards: only the name on card and the **last 4 digits** are stored. The full number, expiry and CVC are never
  read or saved. Cash on Delivery stores no card data.
* `.py`, `.db`, `.json`, `.sql`, logs, and receipts are not downloadable through the web server.
* Before putting this online: run behind a real WSGI server (gunicorn/waitress) over HTTPS, set `GINHAWA_SECRET`,
  and add rate limiting/CSRF protection.
