import sqlite3
from pathlib import Path

here = Path(__file__).resolve().parent
db_path = next((p for p in (here / "ginhawa.db", here / "database" / "ginhawa.db") if p.exists()), None)
if db_path is None:
    raise SystemExit("Could not find ginhawa.db next to this script or in a 'database' folder.")
print("Using database:", db_path)

db = sqlite3.connect(db_path)

# product ID : new stock
changes = {
    17: 10,
    13: 10,
    8: 10,
    15: 10

}

for product_id, new_stock in changes.items():
    cur = db.execute("UPDATE products SET stock = ? WHERE id = ?", (new_stock, product_id))
    print(f"Product {product_id}: {cur.rowcount} row updated")
db.commit()

for row in db.execute("SELECT id, name, stock FROM products ORDER BY id"):
    print(row)