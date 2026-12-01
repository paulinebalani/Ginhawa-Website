"""Create database/ginhawa.db from schema.sql and seed it from the JSON files in data/.

Usage:  python init_db.py            (creates the DB if missing, never overwrites data)
        python init_db.py --reset    (deletes and rebuilds the DB from scratch)
"""
import json
import sqlite3
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent
DB_PATH = BASE / "database" / "ginhawa.db"
SCHEMA = BASE / "database" / "schema.sql"
DATA = BASE / "data"


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def init_db(reset=False):
    if reset and DB_PATH.exists():
        DB_PATH.unlink()
    fresh = not DB_PATH.exists()
    con = sqlite3.connect(DB_PATH)
    con.execute("PRAGMA foreign_keys = ON")
    con.executescript(SCHEMA.read_text(encoding="utf-8"))

    if fresh or con.execute("SELECT COUNT(*) FROM products").fetchone()[0] == 0:
        for c in load("categories.json"):
            con.execute("INSERT OR IGNORE INTO categories (id, name, image) VALUES (?,?,?)",
                        (c["id"], c["name"], c.get("image")))

        for p in load("products.json"):
            d = p.get("dimensions") or {}
            con.execute(
                """INSERT INTO products (id, name, brand, category, price, was_price, section, badge,
                       rating, review_count, stock, dim_h, dim_w, dim_d, description)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (p["id"], p["name"], p["brand"], p["category"], p["price"], p.get("was"),
                 p.get("section"), p.get("badge"), p.get("rating", 0), p.get("reviews", 0),
                 p.get("stock", 0), d.get("h"), d.get("w"), d.get("d"), p.get("description")))
            for col in p.get("colors", []):
                con.execute("INSERT INTO product_colors (product_id, name, hex) VALUES (?,?,?)",
                            (p["id"], col["name"], col["hex"]))
            for pos, path in enumerate(p.get("images", [])):
                con.execute("INSERT INTO product_images (product_id, position, path) VALUES (?,?,?)",
                            (p["id"], pos, path))

    if con.execute("SELECT COUNT(*) FROM reviews").fetchone()[0] == 0:
        for r in load("reviews-seed.json"):
            con.execute(
                "INSERT INTO reviews (name, bag_type, rating, text, image_path, created_at) VALUES (?,?,?,?,?,?)",
                (r["name"], r.get("bagType"), r["rating"], r["text"], None, r["date"]))

    con.commit()
    con.close()
    print(f"Database ready: {DB_PATH}")


if __name__ == "__main__":
    init_db(reset="--reset" in sys.argv)
