"""End-to-end API test. Runs against a throw-away copy of the database, never your real one.
Usage: python tests/test_api.py
"""
import os, shutil, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
tmp = Path(tempfile.mkdtemp())
for d in ("data", "database"):
    shutil.copytree(ROOT / d, tmp / d)
for f in ("app.py", "init_db.py"):
    shutil.copy(ROOT / f, tmp / f)
(tmp / "database" / "ginhawa.db").unlink()
(tmp / "index.html").write_text("<html>hi</html>")
(tmp / "Script.js").write_text("//js")
sys.path.insert(0, str(tmp)); os.chdir(tmp)

from init_db import init_db
init_db()
import app as ginhawa
c = ginhawa.app.test_client()
ok = lambda cond, msg: print(("PASS " if cond else "FAIL ") + msg) or (cond or sys.exit(1))

# static + privacy
ok(c.get("/").status_code == 200, "frontend index served")
ok(c.get("/Script.js").status_code == 200, "Script.js served")
for secret in ("/database/ginhawa.db", "/app.py", "/data/products.json", "/logs/newsletter.txt", "/database/secret.key"):
    ok(c.get(secret).status_code == 404, f"{secret} is NOT downloadable")

# catalog
prods = c.get("/api/products").get_json()
ok(len(prods) == 42 and {"id","name","price","images","colors","dimensions","stock"} <= set(prods[0]), "42 products in frontend shape")
ok(len(c.get("/api/products?category=Tote").get_json()) > 0, "category filter")
ok(len(c.get("/api/categories").get_json()) == 7, "7 categories")
ok(set(c.get("/api/locations").get_json()) >= {"Batangas City", "Lipa City"}, "locations")
ok(c.get("/api/content/faq").data.startswith(b"FREQUENTLY"), "txt content endpoint")

# auth
ok(c.get("/api/cart").status_code == 401, "cart requires login")
r = c.post("/api/register", json={"name": "Ana", "email": "Ana@Example.com", "password": "secret1", "confirm": "secret1"})
ok(r.status_code == 201 and c.get("/api/me").get_json()["email"] == "ana@example.com", "register + session")
ok(c.post("/api/register", json={"name": "x", "email": "ana@example.com", "password": "secret1"}).status_code == 400, "duplicate email rejected")
hashed = ginhawa.sqlite3.connect(tmp / "database" / "ginhawa.db").execute("select password_hash from users").fetchone()[0]
ok("secret1" not in hashed and hashed.startswith(("scrypt", "pbkdf2")), "password stored hashed")
c.post("/api/logout"); ok(c.get("/api/me").get_json() is None, "logout")
ok(c.post("/api/login", json={"email": "ana@example.com", "password": "bad"}).status_code == 401, "bad login rejected")
ok(c.post("/api/login", json={"email": "ana@example.com", "password": "secret1"}).status_code == 200, "login")

# cart / wishlist
ok(len(c.put("/api/cart", json=[{"productId": 1, "color": "Black", "qty": 2}, {"productId": 1, "color": "Black", "qty": 1}]).get_json()) == 1, "cart merges duplicate lines")
ok(c.put("/api/wishlist", json=[1, 2, 2, 999]).get_json() == [1, 2], "wishlist dedupes + drops unknown ids")

# order
stock_before = c.get("/api/stock").get_json()["1"]
good_ship = {"shipFirstName": "Ana", "shipLastName": "Cruz", "shipEmail": "ana@example.com", "shipPhone": "09171234567",
             "shipCity": "City of Santo Tomas", "shipBarangay": "Poblacion", "shipZip": "4234", "shippingMethod": "standard"}
bad = c.post("/api/orders", json={"items": [{"productId": 1, "qty": 1}], "shipping": {}, "payment": {"method": "card"}})
ok(bad.status_code == 400 and "shipFirstName" in bad.get_json()["fields"], "invalid checkout rejected")
r = c.post("/api/orders", json={"items": [{"productId": 1, "color": "Black", "qty": 3, "price": 1}],
                                  "shipping": good_ship,
                                  "payment": {"method": "card", "cardName": "Ana Cruz", "cardLast4": "4242",
                                              "cardNumber": "4242424242424242", "cardCvc": "123"}})
o = r.get_json()
ok(r.status_code == 201 and o["subtotal"] == 3 * 2480 and o["shipping"] == 0 and o["total"] == 7440, "server computes totals (ignores client price)")
ok(c.get("/api/stock").get_json()["1"] == stock_before - 3, "stock decremented")
ok(c.get("/api/cart").get_json() == [], "purchased lines removed from cart")
ok((tmp / "receipts" / f'{o["id"]}.txt').exists(), "receipt .txt written")
db_dump = open(tmp / "database" / "ginhawa.db", "rb").read()
ok(b"4242424242424242" not in db_dump and b"123" not in db_dump.split(b"Ana Cruz")[-1][:40], "full card number / CVC never stored")
ok(c.post("/api/orders", json={"items": [{"productId": 1, "qty": 9999}], "shipping": good_ship, "payment": {"method": "cod"}}).status_code == 409, "over-stock order rejected")
ok(c.get("/api/stock").get_json()["1"] == stock_before - 3, "failed order leaves stock untouched")
ok(len(c.get("/api/orders").get_json()) == 1, "order history")

# reviews / contact / newsletter
tiny_png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
r = c.post("/api/reviews", json={"name": "Lea", "bagType": "Tote", "rating": 5, "text": "Great", "image": tiny_png})
ok(r.status_code == 201 and (tmp / r.get_json()["image"]).exists(), "review saved with photo as a file (not base64)")
ok(len(c.get("/api/reviews").get_json()) == 6, "reviews list (5 seed + 1)")
ok(c.post("/api/reviews", json={"name": "", "rating": 0, "text": ""}).status_code == 400, "invalid review rejected")
ok(c.post("/api/contact", json={"name": "Bo", "email": "bo@x.com", "message": "Hi\nthere"}).status_code == 201, "contact saved")
ok("Bo <bo@x.com>" in (tmp / "logs" / "contact_messages.txt").read_text(), "contact .txt log line")
ok(c.post("/api/newsletter", json={"email": "n@x.com"}).status_code == 201 and c.post("/api/newsletter", json={"email": "N@x.com"}).status_code == 200, "newsletter dedupes")
print("\nALL TESTS PASSED")
shutil.rmtree(tmp)
