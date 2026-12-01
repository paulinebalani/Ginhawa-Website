"""Owner pages for Ginhawá:  /list (orders)   /reviews   /inventory

Open them on the server address, e.g. http://127.0.0.1:5000/list

Privacy: the orders page shows customers' names, phone numbers and addresses, so by default these pages
open ONLY on the computer running the server (127.0.0.1). People on your Wi-Fi who use your network address
get "403 Forbidden". Set ADMIN_ALLOW_LAN=1 if you really want them reachable from the network too.
Customer e-mail addresses and passwords are never shown.
"""
import os
from datetime import datetime, timedelta, timezone
from html import escape

from flask import Response, request

LOW_STOCK = 5
PHT = timezone(timedelta(hours=8))

CSS = """
*{box-sizing:border-box}body{margin:0;font:15px/1.45 system-ui,Segoe UI,Roboto,sans-serif;background:#f6f3ee;color:#2a2622}
header{background:#2a2622;color:#f6f3ee;padding:18px 28px;display:flex;flex-wrap:wrap;gap:12px 28px;align-items:center}
header h1{margin:0;font-size:20px;font-weight:600}
nav a{color:#d9c7a8;text-decoration:none;margin-right:18px;padding-bottom:3px}
nav a.on{color:#fff;border-bottom:2px solid #d9c7a8}
main{padding:24px 28px}
.stats{display:flex;flex-wrap:wrap;gap:14px;margin-bottom:20px}
.stat{background:#fff;border-radius:10px;padding:12px 18px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.stat b{display:block;font-size:22px}.stat span{font-size:12px;color:#7a7168;text-transform:uppercase;letter-spacing:.04em}
.wrap{overflow-x:auto;background:#fff;border-radius:10px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
table{border-collapse:collapse;width:100%;min-width:900px}
th,td{padding:10px 14px;text-align:left;vertical-align:top;border-bottom:1px solid #ece6dc}
th{background:#efe8dc;font-size:12px;text-transform:uppercase;letter-spacing:.04em;position:sticky;top:0}
tr:hover td{background:#fbf9f5}.num{text-align:right;white-space:nowrap}.nw{white-space:nowrap}
.pill{display:inline-block;padding:2px 10px;border-radius:99px;font-size:12px;font-weight:600}
.ok{background:#dff3e3;color:#1d6b32}.low{background:#fff0cc;color:#8a5a00}.out{background:#fbdcdc;color:#a02020}
.stars{color:#c8921a;letter-spacing:2px;white-space:nowrap}.muted{color:#8a8178}
.items div{white-space:nowrap}input{padding:8px 12px;border:1px solid #d6cdbf;border-radius:8px;min-width:260px;margin-bottom:14px}
img.thumb{height:56px;border-radius:6px}.empty{padding:30px;text-align:center;color:#8a8178}
"""

FILTER_JS = """
document.getElementById('q').addEventListener('input',function(){
  var q=this.value.toLowerCase();
  document.querySelectorAll('tbody tr').forEach(function(r){
    r.style.display=r.textContent.toLowerCase().indexOf(q)>-1?'':'none';});});
"""


def peso(n):
    return f"₱{n:,.2f}".replace(".00", "") if float(n).is_integer() else f"₱{n:,.2f}"


def pht(iso):
    try:
        t = datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(PHT)
        return t.strftime("%Y-%m-%d %I:%M %p")
    except (ValueError, AttributeError):
        return iso or ""


def page(title, active, stats, body, searchable=True):
    links = "".join(f'<a href="/{p}" class="{"on" if p == active else ""}">{label}</a>'
                    for p, label in (("list", "Orders"), ("reviews", "Reviews"), ("inventory", "Inventory")))
    stat_html = "".join(f'<div class="stat"><b>{escape(str(v))}</b><span>{escape(k)}</span></div>' for k, v in stats)
    search = '<input id="q" type="search" placeholder="Search this table…" autocomplete="off">' if searchable else ""
    script = f"<script>{FILTER_JS}</script>" if searchable else ""
    html = (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" '
            f'content="width=device-width,initial-scale=1"><title>{escape(title)} — Ginhawá</title>'
            f"<style>{CSS}</style></head><body><header><h1>Ginhawá · {escape(title)}</h1><nav>{links}</nav></header>"
            f'<main><div class="stats">{stat_html}</div>{search}<div class="wrap">{body}</div></main>{script}</body></html>')
    return Response(html, mimetype="text/html")


def register(app, get_db):
    allow_lan = os.environ.get("ADMIN_ALLOW_LAN") == "1"

    @app.before_request
    def _owner_only():
        if request.path.rstrip("/") in ("/list", "/reviews", "/inventory") and not allow_lan:
            if request.remote_addr not in ("127.0.0.1", "::1"):
                return Response("403 Forbidden — this page can only be opened on the computer running the server.",
                                status=403, mimetype="text/plain")

    @app.get("/list", strict_slashes=False)
    def admin_orders():
        db = get_db()
        orders = db.execute("SELECT * FROM orders ORDER BY created_at DESC").fetchall()
        rows = []
        for o in orders:
            items = db.execute("SELECT * FROM order_items WHERE order_id=? ORDER BY id", (o["id"],)).fetchall()
            item_html = "".join(
                f'<div>{i["qty"]} × {escape(i["product_name"])}'
                f'{" (" + escape(i["color"]) + ")" if i["color"] else ""} <span class="muted">@ {peso(i["unit_price"])}</span></div>'
                for i in items)
            if o["payment_method"] == "card":
                pay = f'Card<br><span class="muted">{escape(o["card_name"] or "")} · ****{escape(o["card_last4"] or "")}</span>'
            else:
                pay = "Cash on Delivery"
            rows.append(
                f'<tr><td class="nw"><b>{escape(o["id"])}</b></td><td class="nw">{pht(o["created_at"])}</td>'
                f'<td>{escape(o["status"])}</td>'
                f'<td class="nw">{escape(o["ship_first_name"])} {escape(o["ship_last_name"])}</td>'
                f'<td class="nw">{escape(o["ship_phone"])}</td><td>{escape(o["ship_city"])}</td>'
                f'<td>{escape(o["ship_barangay"])}</td><td>{escape(o["ship_zip"])}</td>'
                f'<td class="nw">{escape(o["shipping_method"].title())}</td><td>{pay}</td>'
                f'<td class="items">{item_html}</td><td class="num">{peso(o["subtotal"])}</td>'
                f'<td class="num">{peso(o["shipping"])}</td><td class="num"><b>{peso(o["total"])}</b></td></tr>')
        head = ("<tr><th>Order #</th><th>Date (PHT)</th><th>Status</th><th>Customer</th><th>Phone</th><th>City</th>"
                "<th>Barangay</th><th>Postal</th><th>Shipping</th><th>Payment</th><th>Items</th>"
                "<th class='num'>Subtotal</th><th class='num'>Shipping fee</th><th class='num'>Total</th></tr>")
        body = (f"<table><thead>{head}</thead><tbody>{''.join(rows)}</tbody></table>" if rows
                else '<div class="empty">No orders yet.</div>')
        revenue = sum(o["total"] for o in orders)
        return page("Orders", "list", [("Orders", len(orders)), ("Total sales", peso(revenue))], body, bool(rows))

    @app.get("/reviews", strict_slashes=False)
    def admin_reviews():
        rows_db = get_db().execute("SELECT * FROM reviews ORDER BY created_at DESC").fetchall()
        rows = []
        for r in rows_db:
            photo = (f'<a href="/{escape(r["image_path"])}" target="_blank"><img class="thumb" src="/{escape(r["image_path"])}" alt=""></a>'
                     if r["image_path"] else '<span class="muted">—</span>')
            rows.append(
                f'<tr><td class="nw">{pht(r["created_at"])}</td><td class="nw">{escape(r["name"])}</td>'
                f'<td>{escape(r["bag_type"] or "—")}</td>'
                f'<td class="stars">{"★" * r["rating"]}{"☆" * (5 - r["rating"])}</td>'
                f'<td>{escape(r["text"])}</td><td>{photo}</td></tr>')
        head = "<tr><th>Date (PHT)</th><th>Name</th><th>Bag type</th><th>Rating</th><th>Review</th><th>Photo</th></tr>"
        body = (f"<table><thead>{head}</thead><tbody>{''.join(rows)}</tbody></table>" if rows
                else '<div class="empty">No reviews yet.</div>')
        avg = sum(r["rating"] for r in rows_db) / len(rows_db) if rows_db else 0
        return page("Reviews", "reviews", [("Reviews", len(rows_db)), ("Average rating", f"{avg:.1f} / 5")], body, bool(rows))

    @app.get("/inventory", strict_slashes=False)
    def admin_inventory():
        prods = get_db().execute("SELECT * FROM products ORDER BY category, name").fetchall()
        rows = []
        for p in prods:
            if p["stock"] == 0:
                status = '<span class="pill out">Out of stock</span>'
            elif p["stock"] <= LOW_STOCK:
                status = '<span class="pill low">Low stock</span>'
            else:
                status = '<span class="pill ok">In stock</span>'
            rows.append(
                f'<tr><td>{p["id"]}</td><td>{escape(p["name"])}</td><td>{escape(p["category"])}</td>'
                f'<td>{escape(p["brand"])}</td><td class="num">{peso(p["price"])}</td>'
                f'<td class="num"><b>{p["stock"]}</b></td><td>{status}</td></tr>')
        head = ("<tr><th>ID</th><th>Product</th><th>Category</th><th>Brand</th><th class='num'>Price</th>"
                "<th class='num'>In stock</th><th>Status</th></tr>")
        body = f"<table><thead>{head}</thead><tbody>{''.join(rows)}</tbody></table>"
        stats = [("Products", len(prods)), ("Total units", sum(p["stock"] for p in prods)),
                 (f"Low stock (≤{LOW_STOCK})", sum(1 for p in prods if 0 < p["stock"] <= LOW_STOCK)),
                 ("Out of stock", sum(1 for p in prods if p["stock"] == 0))]
        return page("Inventory", "inventory", stats, body)
