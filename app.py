"""Ginhawá backend (Flask + SQLite).

* Serves the existing frontend files (index.html, Script.js, Style.css, photos/, ...) exactly as they are.
* Exposes a JSON API under /api backed by database/ginhawa.db and the files in data/.

Run:   python init_db.py      (once, creates + seeds the database)
       python app.py          (http://127.0.0.1:5000)
"""
import base64
import json
import os
import re
import secrets
import sqlite3
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path

from flask import Flask, abort, g, jsonify, request, send_from_directory, session
from werkzeug.security import check_password_hash, generate_password_hash

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = Path(os.environ.get("GINHAWA_FRONTEND_DIR", BASE_DIR)).resolve()
DB_PATH = BASE_DIR / "database" / "ginhawa.db"
DATA_DIR = BASE_DIR / "data"
LOG_DIR = BASE_DIR / "logs"
RECEIPT_DIR = BASE_DIR / "receipts"
UPLOAD_DIR = FRONTEND_DIR / "uploads" / "reviews"

for d in (LOG_DIR, RECEIPT_DIR, UPLOAD_DIR):
    d.mkdir(parents=True, exist_ok=True)

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
MAX_IMAGE_BYTES = 5 * 1024 * 1024
IMAGE_TYPES = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif"}

# Static files the web server may hand out (never .py, .db, .json, .sql, .txt logs ...)
PUBLIC_EXT = {".html", ".js", ".css", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".ico",
              ".mp3", ".mp4", ".pdf", ".woff", ".woff2", ".ttf"}
PRIVATE_TOP_DIRS = {"data", "database", "tools", "logs", "receipts", "venv", ".venv", "__pycache__"}


def _secret_key():
    env = os.environ.get("GINHAWA_SECRET")
    if env:
        return env
    key_file = BASE_DIR / "database" / "secret.key"
    if not key_file.exists():
        key_file.write_text(secrets.token_hex(32))
    return key_file.read_text().strip()


app = Flask(__name__, static_folder=None)
app.config.update(
    SECRET_KEY=_secret_key(),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    MAX_CONTENT_LENGTH=8 * 1024 * 1024,
)


# ---------------------------------------------------------------- helpers
def now_iso():
    t = datetime.now(timezone.utc)
    return t.strftime("%Y-%m-%dT%H:%M:%S.") + f"{t.microsecond // 1000:03d}Z"


def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH, timeout=10)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


@app.teardown_appcontext
def close_db(_exc):
    db = g.pop("db", None)
    if db is not None:
        db.close()


ORDER_STATUSES = ("Processing", "Shipped", "Delivered", "Cancelled")


def upgrade_database():
    """Bring an existing database up to date (safe to run on every start): adds the new tables and
    turns the old 'Confirmed' status into 'Processing'. A brand-new database is built by init_db.py."""
    if not DB_PATH.exists():
        return
    con = sqlite3.connect(DB_PATH)
    try:
        con.executescript((BASE_DIR / "database" / "schema.sql").read_text(encoding="utf-8"))
        con.execute("UPDATE orders SET status='Processing' WHERE status='Confirmed'")
        con.commit()
    finally:
        con.close()


upgrade_database()


def load_json(name):
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


def err(message, status=400, **extra):
    return jsonify({"error": message, **extra}), status


def body():
    return request.get_json(silent=True) or {}


def current_user():
    uid = session.get("user_id")
    if not uid:
        return None
    return get_db().execute("SELECT id, name, email FROM users WHERE id = ?", (uid,)).fetchone()


def login_required(fn):
    from functools import wraps

    @wraps(fn)
    def wrapper(*a, **kw):
        user = current_user()
        if not user:
            return err("Please log in to continue.", 401)
        return fn(user, *a, **kw)
    return wrapper


def append_line(path, text):
    with open(path, "a", encoding="utf-8") as fh:
        fh.write(text.rstrip("\n") + "\n")


def product_to_dict(db, row):
    """Same shape as the PRODUCTS objects in Script.js."""
    pid = row["id"]
    colors = [{"name": c["name"], "hex": c["hex"]} for c in
              db.execute("SELECT name, hex FROM product_colors WHERE product_id=? ORDER BY id", (pid,))]
    images = [i["path"] for i in
              db.execute("SELECT path FROM product_images WHERE product_id=? ORDER BY position", (pid,))]
    p = {
        "id": pid, "name": row["name"], "brand": row["brand"], "category": row["category"],
        "price": row["price"], "section": row["section"], "rating": row["rating"],
        "reviews": row["review_count"], "stock": row["stock"],
        "dimensions": {"h": row["dim_h"], "w": row["dim_w"], "d": row["dim_d"]},
        "colors": colors, "description": row["description"], "images": images,
    }
    if row["badge"]:
        p["badge"] = row["badge"]
    if row["was_price"] is not None:
        p["was"] = row["was_price"]
    return p


def order_to_dict(db, row):
    items = [{"productId": i["product_id"], "name": i["product_name"], "color": i["color"],
              "qty": i["qty"], "price": i["unit_price"]}
             for i in db.execute("SELECT * FROM order_items WHERE order_id=? ORDER BY id", (row["id"],))]
    payment = {"method": row["payment_method"]}
    if row["payment_method"] == "card":
        payment["cardName"] = row["card_name"]
        payment["cardLast4"] = row["card_last4"]
    return {
        "id": row["id"], "userEmail": db.execute("SELECT email FROM users WHERE id=?", (row["user_id"],)).fetchone()["email"],
        "date": row["created_at"], "status": row["status"], "items": items,
        "subtotal": row["subtotal"], "shipping": row["shipping"], "total": row["total"],
        "shippingInfo": {
            "shipFirstName": row["ship_first_name"], "shipLastName": row["ship_last_name"],
            "shipFullName": f'{row["ship_first_name"]} {row["ship_last_name"]}',
            "shipEmail": row["ship_email"], "shipPhone": row["ship_phone"],
            "shipCity": row["ship_city"], "shipBarangay": row["ship_barangay"], "shipZip": row["ship_zip"],
            "shippingMethod": row["shipping_method"],
        },
        "payment": payment,
    }


def review_to_dict(row):
    return {"id": row["id"], "name": row["name"], "bagType": row["bag_type"] or "", "rating": row["rating"],
            "text": row["text"], "image": row["image_path"], "date": row["created_at"]}


# ---------------------------------------------------------------- catalog / static data
@app.get("/api/products")
def api_products():
    db = get_db()
    category = request.args.get("category")
    sql, args = "SELECT * FROM products", []
    if category and category.lower() != "all":
        sql += " WHERE category = ?"
        args.append(category)
    sql += " ORDER BY id"
    return jsonify([product_to_dict(db, r) for r in db.execute(sql, args)])


@app.get("/api/products/<int:pid>")
def api_product(pid):
    db = get_db()
    row = db.execute("SELECT * FROM products WHERE id=?", (pid,)).fetchone()
    return jsonify(product_to_dict(db, row)) if row else err("Product not found.", 404)


@app.get("/api/stock")
def api_stock():
    return jsonify({str(r["id"]): r["stock"] for r in get_db().execute("SELECT id, stock FROM products")})


@app.get("/api/categories")
def api_categories():
    return jsonify([{"name": r["name"], "img": r["image"]} for r in
                    get_db().execute("SELECT name, image FROM categories ORDER BY id")])


@app.get("/api/locations")
def api_locations():
    return jsonify(load_json("batangas-locations.json"))


@app.get("/api/config")
def api_config():
    return jsonify(load_json("config.json"))


@app.get("/api/compare")
def api_compare():
    return jsonify(load_json("compare-bags.json"))


@app.get("/api/content/<name>")
def api_content(name):
    if name not in {"about", "faq", "shipping", "returns"}:
        return err("Unknown content page.", 404)
    return (DATA_DIR / "content" / f"{name}.txt").read_text(encoding="utf-8"), 200, {"Content-Type": "text/plain; charset=utf-8"}


# ---------------------------------------------------------------- auth
@app.post("/api/register")
def api_register():
    data = body()
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    confirm = data.get("confirm", password)
    errors = {}
    if not name:
        errors["name"] = "Please enter your name."
    if not EMAIL_RE.match(email):
        errors["email"] = "Enter a valid email address."
    if len(password) < 6:
        errors["password"] = "Use at least 6 characters."
    if confirm != password:
        errors["confirm"] = "Passwords do not match."
    db = get_db()
    if "email" not in errors and db.execute("SELECT 1 FROM users WHERE email=?", (email,)).fetchone():
        errors["email"] = "An account with this email already exists."
    if errors:
        return err("Please fix the highlighted fields.", 400, fields=errors)
    cur = db.execute("INSERT INTO users (name, email, password_hash) VALUES (?,?,?)",
                     (name, email, generate_password_hash(password)))
    db.commit()
    session.clear()
    session["user_id"] = cur.lastrowid
    return jsonify({"name": name, "email": email}), 201


@app.post("/api/login")
def api_login():
    data = body()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    row = get_db().execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
    if not row or not check_password_hash(row["password_hash"], password):
        return err("Incorrect email or password.", 401)
    session.clear()
    session["user_id"] = row["id"]
    return jsonify({"name": row["name"], "email": row["email"]})


@app.post("/api/logout")
def api_logout():
    session.clear()
    return jsonify({"ok": True})


@app.get("/api/me")
def api_me():
    user = current_user()
    return jsonify({"name": user["name"], "email": user["email"]} if user else None)


# ---------------------------------------------------------------- cart & wishlist (per account)
def read_cart(db, user_id):
    return [{"key": f'{r["product_id"]}|{r["color"]}', "productId": r["product_id"], "color": r["color"], "qty": r["qty"]}
            for r in db.execute("SELECT * FROM cart_items WHERE user_id=? ORDER BY rowid", (user_id,))]


@app.get("/api/cart")
@login_required
def api_cart_get(user):
    return jsonify(read_cart(get_db(), user["id"]))


@app.put("/api/cart")
@login_required
def api_cart_put(user):
    """Replace the whole cart: body = [{productId, color, qty}, ...]"""
    lines = request.get_json(silent=True)
    if not isinstance(lines, list):
        return err("Expected a list of cart lines.")
    db = get_db()
    merged = {}
    for line in lines:
        try:
            pid, qty = int(line["productId"]), int(line.get("qty", 1))
        except (KeyError, TypeError, ValueError):
            return err("Invalid cart line.")
        color = str(line.get("color", ""))
        product = db.execute("SELECT stock FROM products WHERE id=?", (pid,)).fetchone()
        if not product:
            continue                                   # product no longer exists: drop it
        key = (pid, color)
        merged[key] = merged.get(key, 0) + max(1, qty)
        merged[key] = min(merged[key], max(product["stock"], 1))
    db.execute("DELETE FROM cart_items WHERE user_id=?", (user["id"],))
    db.executemany("INSERT INTO cart_items (user_id, product_id, color, qty) VALUES (?,?,?,?)",
                   [(user["id"], pid, color, qty) for (pid, color), qty in merged.items()])
    db.commit()
    return jsonify(read_cart(db, user["id"]))


@app.get("/api/wishlist")
@login_required
def api_wishlist_get(user):
    return jsonify([r["product_id"] for r in get_db().execute(
        "SELECT product_id FROM wishlist_items WHERE user_id=? ORDER BY added_at", (user["id"],))])


@app.put("/api/wishlist")
@login_required
def api_wishlist_put(user):
    """Replace the wishlist: body = [productId, ...]"""
    ids = request.get_json(silent=True)
    if not isinstance(ids, list):
        return err("Expected a list of product ids.")
    db = get_db()
    valid = []
    for raw in ids:
        try:
            pid = int(raw)
        except (TypeError, ValueError):
            continue
        if pid not in valid and db.execute("SELECT 1 FROM products WHERE id=?", (pid,)).fetchone():
            valid.append(pid)
    db.execute("DELETE FROM wishlist_items WHERE user_id=?", (user["id"],))
    db.executemany("INSERT INTO wishlist_items (user_id, product_id) VALUES (?,?)", [(user["id"], p) for p in valid])
    db.commit()
    return jsonify(valid)


# ---------------------------------------------------------------- orders
def shipping_cost(subtotal, item_count, method):
    cfg = load_json("config.json")["shipping"]
    if item_count == 0:
        return 0
    if method == "express":
        return cfg["express_rate"]
    return 0 if subtotal >= cfg["free_shipping_threshold"] else cfg["standard_rate"]


def write_receipt(order):
    lines = [
        "GINHAWÁ — ORDER RECEIPT", "=" * 40,
        f'Order:   {order["id"]}', f'Date:    {order["date"]}', f'Status:  {order["status"]}',
        f'Account: {order["userEmail"]}', "",
        "SHIP TO",
        f'  {order["shippingInfo"]["shipFullName"]}',
        f'  {order["shippingInfo"]["shipBarangay"]}, {order["shippingInfo"]["shipCity"]} {order["shippingInfo"]["shipZip"]}',
        f'  {order["shippingInfo"]["shipPhone"]} | {order["shippingInfo"]["shipEmail"]}',
        f'  Method: {order["shippingInfo"]["shippingMethod"]}', "",
        "ITEMS",
    ]
    for it in order["items"]:
        color = f' ({it["color"]})' if it["color"] else ""
        lines.append(f'  {it["qty"]} x {it["name"]}{color} @ P{it["price"]:,.2f} = P{it["qty"] * it["price"]:,.2f}')
    pay = order["payment"]
    pay_line = "Cash on Delivery" if pay["method"] == "cod" else f'Card ending {pay.get("cardLast4")}'
    lines += ["", f'Subtotal: P{order["subtotal"]:,.2f}', f'Shipping: P{order["shipping"]:,.2f}',
              f'TOTAL:    P{order["total"]:,.2f}', f"Payment:  {pay_line}", ""]
    (RECEIPT_DIR / f'{order["id"]}.txt').write_text("\n".join(lines), encoding="utf-8")


@app.post("/api/orders")
@login_required
def api_place_order(user):
    """body = {items:[{productId,color,qty}], shipping:{...}, payment:{method, cardName, cardLast4}}
    Prices, totals and stock are all decided here on the server; the client's numbers are ignored."""
    data = body()
    ship, pay, items_in = data.get("shipping") or {}, data.get("payment") or {}, data.get("items") or []

    fields = {k: str(ship.get(k, "")).strip() for k in
              ("shipFirstName", "shipLastName", "shipEmail", "shipPhone", "shipCity", "shipBarangay", "shipZip")}
    method = ship.get("shippingMethod", "standard")
    errors = {}
    for k, label in (("shipFirstName", "First name"), ("shipLastName", "Last name"), ("shipCity", "City"),
                     ("shipBarangay", "Barangay"), ("shipZip", "Postal code")):
        if not fields[k]:
            errors[k] = f"{label} is required."
    if not EMAIL_RE.match(fields["shipEmail"]):
        errors["shipEmail"] = "Enter a valid email address."
    if len(re.sub(r"\D", "", fields["shipPhone"])) < 7:
        errors["shipPhone"] = "Enter a valid phone number."
    if method not in ("standard", "express"):
        errors["shippingMethod"] = "Choose standard or express shipping."

    pay_method = pay.get("method")
    card_name = card_last4 = None
    if pay_method not in ("card", "cod"):
        errors["paymentMethod"] = "Choose a payment method."
    elif pay_method == "card":
        card_name = str(pay.get("cardName", "")).strip()
        card_last4 = str(pay.get("cardLast4", "")).strip()
        if not card_name:
            errors["cardName"] = "Name on card is required."
        if not re.fullmatch(r"\d{4}", card_last4):
            errors["cardLast4"] = "Only the last 4 digits of the card are accepted."
        # Full card number / expiry / CVC are deliberately never read or stored.
    if not isinstance(items_in, list) or not items_in:
        errors["items"] = "Select at least one item to check out."
    if errors:
        return err("Please fix the highlighted fields.", 400, fields=errors)

    db = get_db()
    db.execute("BEGIN IMMEDIATE")
    try:
        wanted = {}
        for line in items_in:
            try:
                key = (int(line["productId"]), str(line.get("color", "")))
                wanted[key] = wanted.get(key, 0) + max(1, int(line.get("qty", 1)))
            except (KeyError, TypeError, ValueError):
                db.rollback()
                return err("Invalid item in order.")

        order_items, subtotal = [], 0
        for (pid, color), qty in wanted.items():
            prod = db.execute("SELECT * FROM products WHERE id=?", (pid,)).fetchone()
            if not prod:
                db.rollback()
                return err("A product in your cart no longer exists.", 409)
            cur = db.execute("UPDATE products SET stock = stock - ? WHERE id=? AND stock >= ?", (qty, pid, qty))
            if cur.rowcount == 0:
                db.rollback()
                return err(f'Not enough stock for "{prod["name"]}".', 409, productId=pid, available=prod["stock"])
            order_items.append((pid, prod["name"], color, qty, prod["price"]))
            subtotal += prod["price"] * qty

        item_count = sum(i[3] for i in order_items)
        ship_cost = shipping_cost(subtotal, item_count, method)
        total = subtotal + ship_cost

        while True:
            order_id = f"MC{str(int(time.time() * 1000))[-8:]}"
            if not db.execute("SELECT 1 FROM orders WHERE id=?", (order_id,)).fetchone():
                break
        created = now_iso()
        db.execute(
            """INSERT INTO orders (id, user_id, created_at, status, subtotal, shipping, total, shipping_method,
                   ship_first_name, ship_last_name, ship_email, ship_phone, ship_city, ship_barangay, ship_zip,
                   payment_method, card_name, card_last4)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (order_id, user["id"], created, "Processing", subtotal, ship_cost, total, method,
             fields["shipFirstName"], fields["shipLastName"], fields["shipEmail"], fields["shipPhone"],
             fields["shipCity"], fields["shipBarangay"], fields["shipZip"], pay_method, card_name, card_last4))
        db.executemany("INSERT INTO order_items (order_id, product_id, product_name, color, qty, unit_price) VALUES (?,?,?,?,?,?)",
                       [(order_id, *i) for i in order_items])
        # purchased lines leave the saved cart; anything unselected stays
        db.executemany("DELETE FROM cart_items WHERE user_id=? AND product_id=? AND color=?",
                       [(user["id"], pid, color) for (pid, color) in wanted])
        db.commit()
    except Exception:
        db.rollback()
        raise

    order = order_to_dict(db, db.execute("SELECT * FROM orders WHERE id=?", (order_id,)).fetchone())
    write_receipt(order)
    return jsonify(order), 201


@app.get("/api/orders")
@login_required
def api_orders(user):
    db = get_db()
    rows = db.execute("SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC", (user["id"],)).fetchall()
    return jsonify([order_to_dict(db, r) for r in rows])


def cancel_order(db, order_id, cancelled_by, allowed_from):
    """Mark an order Cancelled, put its items back in stock and record the cancellation.
    Only works while the order is still in one of the `allowed_from` statuses. Caller commits."""
    marks = ",".join("?" * len(allowed_from))
    cur = db.execute(f"UPDATE orders SET status='Cancelled' WHERE id=? AND status IN ({marks})",
                     (order_id, *allowed_from))
    if cur.rowcount == 0:
        return False
    for item in db.execute("SELECT product_id, qty FROM order_items WHERE order_id=?", (order_id,)).fetchall():
        db.execute("UPDATE products SET stock = stock + ? WHERE id=?", (item["qty"], item["product_id"]))
    db.execute("INSERT OR REPLACE INTO cancelled_orders (order_id, cancelled_at, cancelled_by) VALUES (?,?,?)",
               (order_id, now_iso(), cancelled_by))
    return True


@app.post("/api/orders/<order_id>/cancel")
@login_required
def api_cancel_order(user, order_id):
    """A customer may cancel their own order only while it is still Processing."""
    db = get_db()
    row = db.execute("SELECT * FROM orders WHERE id=? AND user_id=?", (order_id, user["id"])).fetchone()
    if not row:
        return err("Order not found.", 404)
    if row["status"] != "Processing":
        if row["status"] == "Cancelled":
            return err("This order has already been cancelled.", 409, orderStatus=row["status"])
        return err(f'This order is already {row["status"].lower()} and can no longer be cancelled.', 409,
                   orderStatus=row["status"])
    db.execute("BEGIN IMMEDIATE")
    try:
        if not cancel_order(db, order_id, f'customer:{user["email"]}', ("Processing",)):
            db.rollback()
            return err("This order can no longer be cancelled.", 409)
        db.commit()
    except Exception:
        db.rollback()
        raise
    return jsonify(order_to_dict(db, db.execute("SELECT * FROM orders WHERE id=?", (order_id,)).fetchone()))


# ---------------------------------------------------------------- reviews
def save_review_image(data_url):
    m = re.fullmatch(r"data:(image/[a-z+]+);base64,([A-Za-z0-9+/=\s]+)", data_url or "")
    if not m or m.group(1) not in IMAGE_TYPES:
        return None
    raw = base64.b64decode(m.group(2))
    if len(raw) > MAX_IMAGE_BYTES:
        raise ValueError("Photo is too large (max 5 MB).")
    name = f"{uuid.uuid4().hex}.{IMAGE_TYPES[m.group(1)]}"
    (UPLOAD_DIR / name).write_bytes(raw)
    return f"uploads/reviews/{name}"


@app.get("/api/reviews")
def api_reviews_get():
    rows = get_db().execute("SELECT * FROM reviews ORDER BY created_at DESC").fetchall()
    return jsonify([review_to_dict(r) for r in rows])


@app.post("/api/reviews")
def api_reviews_post():
    data = body()
    name = str(data.get("name", "")).strip()
    text = str(data.get("text", "")).strip()
    bag_type = str(data.get("bagType", "")).strip()
    try:
        rating = int(data.get("rating", 0))
    except (TypeError, ValueError):
        rating = 0
    errors = {}
    if not name:
        errors["name"] = "Please enter your name."
    if not 1 <= rating <= 5:
        errors["rating"] = "Please select a star rating."
    if not text:
        errors["text"] = "Please share a few words about your experience."
    db = get_db()
    if bag_type and not db.execute("SELECT 1 FROM categories WHERE name=?", (bag_type,)).fetchone():
        errors["bagType"] = "Unknown bag type."
    if errors:
        return err("Please fix the highlighted fields.", 400, fields=errors)
    try:
        image_path = save_review_image(data.get("image")) if data.get("image") else None
    except ValueError as exc:
        return err(str(exc), 413)
    user = current_user()
    cur = db.execute("INSERT INTO reviews (user_id, name, bag_type, rating, text, image_path, created_at) VALUES (?,?,?,?,?,?,?)",
                     (user["id"] if user else None, name, bag_type or None, rating, text, image_path, now_iso()))
    db.commit()
    return jsonify(review_to_dict(db.execute("SELECT * FROM reviews WHERE id=?", (cur.lastrowid,)).fetchone())), 201


# ---------------------------------------------------------------- contact & newsletter
@app.post("/api/contact")
def api_contact():
    data = body()
    name, email = str(data.get("name", "")).strip(), str(data.get("email", "")).strip()
    subject = str(data.get("subject", "")).strip() or "General inquiry"
    message = str(data.get("message", "")).strip()
    errors = {}
    if not name:
        errors["name"] = "Please enter your name."
    if not EMAIL_RE.match(email):
        errors["email"] = "Enter a valid email address."
    if not message:
        errors["message"] = "Please enter a message."
    if errors:
        return err("Please fix the highlighted fields.", 400, fields=errors)
    db = get_db()
    db.execute("INSERT INTO contact_messages (name, email, subject, message) VALUES (?,?,?,?)", (name, email, subject, message))
    db.commit()
    flat = " ".join(message.split())
    append_line(LOG_DIR / "contact_messages.txt", f"[{now_iso()}] {name} <{email}> | {subject} | {flat}")
    return jsonify({"ok": True}), 201


@app.post("/api/newsletter")
def api_newsletter():
    email = str(body().get("email", "")).strip().lower()
    if not EMAIL_RE.match(email):
        return err("Enter a valid email address.", 400, fields={"email": "Enter a valid email address."})
    db = get_db()
    cur = db.execute("INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)", (email,))
    db.commit()
    if cur.rowcount:
        append_line(LOG_DIR / "newsletter.txt", f"[{now_iso()}] {email}")
    return jsonify({"ok": True, "already_subscribed": cur.rowcount == 0}), 201 if cur.rowcount else 200


# ---------------------------------------------------------------- owner pages: /list  /reviews  /inventory
import admin  # noqa: E402  (see admin.py)
admin.register(app, get_db, cancel_order, ORDER_STATUSES)


# ---------------------------------------------------------------- frontend files (served untouched)
@app.get("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.get("/<path:filename>")
def frontend_file(filename):
    parts = Path(filename).parts
    if (parts and parts[0] in PRIVATE_TOP_DIRS) or ".." in parts or Path(filename).suffix.lower() not in PUBLIC_EXT:
        abort(404)
    return send_from_directory(FRONTEND_DIR, filename)


@app.errorhandler(404)
def not_found(_e):
    if request.path.startswith("/api/"):
        return err("Not found.", 404)
    return "Not found", 404


def lan_ip():
    """Best-effort local-network (Wi-Fi/LAN) address of this computer."""
    import socket
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))      # no packet is actually sent
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


if __name__ == "__main__":
    if not DB_PATH.exists():
        from init_db import init_db
        init_db()
    port = int(os.environ.get("PORT", 5000))
    # 0.0.0.0 = listen on every network adapter, so other devices on the same Wi-Fi/router can connect.
    # Set HOST=127.0.0.1 to make the site reachable from this computer only.
    host = os.environ.get("HOST", "0.0.0.0")
    print("\n  Ginhawá is running:")
    print(f"    This computer:         http://127.0.0.1:{port}")
    if host == "0.0.0.0":
        print(f"    Same Wi-Fi / network:  http://{lan_ip()}:{port}   <-- share this address")
    print("    (press Ctrl+C to stop)\n")
    app.run(host=host, port=port, debug=False)