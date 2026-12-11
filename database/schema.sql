-- Ginhawá database schema (SQLite)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS categories (
  id     INTEGER PRIMARY KEY,
  name   TEXT NOT NULL UNIQUE,
  image  TEXT
);

CREATE TABLE IF NOT EXISTS products (
  id           INTEGER PRIMARY KEY,
  name         TEXT NOT NULL,
  brand        TEXT NOT NULL,
  category     TEXT NOT NULL REFERENCES categories(name),
  price        REAL NOT NULL CHECK (price >= 0),
  was_price    REAL,
  section      TEXT,                 -- featured | new | best | shop
  badge        TEXT,
  rating       REAL NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  stock        INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  dim_h        REAL, dim_w REAL, dim_d REAL,   -- centimetres
  description  TEXT
);

CREATE TABLE IF NOT EXISTS product_colors (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  hex        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS product_images (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  position   INTEGER NOT NULL,       -- 0 = main photo
  path       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,       -- werkzeug hash, never plain text
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS cart_items (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  color      TEXT NOT NULL DEFAULT '',
  qty        INTEGER NOT NULL CHECK (qty >= 1),
  PRIMARY KEY (user_id, product_id, color)
);

CREATE TABLE IF NOT EXISTS wishlist_items (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  added_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id               TEXT PRIMARY KEY,           -- e.g. MC12345678 (same format the frontend uses)
  user_id          INTEGER NOT NULL REFERENCES users(id),
  created_at       TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'Processing',   -- Processing | Shipped | Delivered | Cancelled
  subtotal         REAL NOT NULL,
  shipping         REAL NOT NULL,
  total            REAL NOT NULL,
  shipping_method  TEXT NOT NULL,              -- standard | express
  ship_first_name  TEXT NOT NULL,
  ship_last_name   TEXT NOT NULL,
  ship_email       TEXT NOT NULL,
  ship_phone       TEXT NOT NULL,
  ship_city        TEXT NOT NULL,
  ship_barangay    TEXT NOT NULL,
  ship_zip         TEXT NOT NULL,
  payment_method   TEXT NOT NULL CHECK (payment_method IN ('card','cod')),
  card_name        TEXT,                       -- card orders only
  card_last4       TEXT                        -- last 4 digits ONLY; full number/expiry/CVC are never stored
);

CREATE TABLE IF NOT EXISTS order_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id     TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id   INTEGER NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,                  -- snapshot at purchase time
  color        TEXT NOT NULL DEFAULT '',
  qty          INTEGER NOT NULL CHECK (qty >= 1),
  unit_price   REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS cancelled_orders (
  order_id     TEXT PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  cancelled_at TEXT NOT NULL,
  cancelled_by TEXT NOT NULL                   -- 'customer:<email>' or 'admin'
);

CREATE TABLE IF NOT EXISTS reviews (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name       TEXT NOT NULL,
  bag_type   TEXT,
  rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text       TEXT NOT NULL,
  image_path TEXT,                             -- file under uploads/reviews/, not base64
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  subject    TEXT,
  message    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  email      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_orders_user       ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status     ON orders(status);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_reviews_created   ON reviews(created_at);