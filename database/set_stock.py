import sqlite3
db = sqlite3.connect("database/ginhawa.db")   # change this path if your file is elsewhere

# product ID : new stock
changes = {
    17: 10,
    13: 10,
}

for product_id, new_stock in changes.items():
    db.execute("UPDATE products SET stock = ? WHERE id = ?", (new_stock, product_id))
db.commit()

for row in db.execute("SELECT id, name, stock FROM products ORDER BY id"):
    print(row)