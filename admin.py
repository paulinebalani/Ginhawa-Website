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

from flask import Response, jsonify, request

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


# ---------------------------------------------------------------- order database (orders page)


def _pht_dt(iso):
    try:
        return datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(PHT)
    except (ValueError, AttributeError):
        return None


def pht_date(iso):
    t = _pht_dt(iso)
    return t.strftime("%Y-%m-%d") if t else ""


def pht_time(iso):
    t = _pht_dt(iso)
    return t.strftime("%I:%M %p") if t else ""


def cancel_note(row):
    """'Cancelled by customer · 2026-12-11 03:20 PM' for a cancelled_orders row, else ''."""
    if not row:
        return ""
    who = "customer" if str(row["cancelled_by"]).startswith("customer:") else "admin"
    return f'Cancelled by {who} · {pht(row["cancelled_at"])}'


ORDERS_CSS = """
.stat.processing b{color:#8a5a00}.stat.shipped b{color:#1d4f9a}.stat.delivered b{color:#1d6b32}.stat.cancelled b{color:#a02020}
.filters{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-end;background:#fff;border-radius:10px;padding:14px 16px;margin-bottom:16px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.filters label{display:flex;flex-direction:column;gap:5px;font-size:11px;color:#7a7168;text-transform:uppercase;letter-spacing:.05em;font-weight:600}
.filters input,.filters select{padding:9px 12px;border:1px solid #d6cdbf;border-radius:8px;font:inherit;font-size:14px;background:#fff;color:#2a2622;min-width:160px;margin:0;text-transform:none;letter-spacing:0;font-weight:400}
.filters input:focus,.filters select:focus{outline:2px solid #d9c7a8;border-color:#b79b6b}
.filters .grow{flex:1 1 260px}.filters .grow input{width:100%}
.filters label[hidden]{display:none}
.btn-clear{padding:9px 16px;border:1px solid #d6cdbf;border-radius:8px;background:#fff;color:#2a2622;cursor:pointer;font:inherit;font-size:14px}
.btn-clear:hover{background:#efe8dc}
.count{margin-left:auto;font-size:13px;color:#7a7168;align-self:center}
.status-select{padding:6px 10px;border:0;border-radius:99px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;min-width:122px}
.status-select:disabled{cursor:not-allowed;opacity:.85}
.s-processing{background:#fff0cc;color:#8a5a00}.s-shipped{background:#dbeafe;color:#1d4f9a}
.s-delivered{background:#dff3e3;color:#1d6b32}.s-cancelled{background:#fbdcdc;color:#a02020}
.cancel-note{font-size:12px;color:#a02020;margin-top:6px;max-width:190px}.cancel-note:empty{display:none}
#flash{position:fixed;bottom:24px;right:24px;background:#2a2622;color:#fff;padding:12px 18px;border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.25);opacity:0;transform:translateY(8px);transition:.25s;pointer-events:none;max-width:320px;font-size:14px}
#flash.show{opacity:1;transform:none}#flash.bad{background:#a02020}
table#ordersTable{min-width:1100px}
"""

ORDERS_JS = """
(function(){
  var rows=[].slice.call(document.querySelectorAll('#ordersTable tbody tr'));
  var $=function(id){return document.getElementById(id)};
  var q=$('q'),pay=$('fPay'),st=$('fStatus'),dt=$('fDate'),day=$('fDay'),count=$('count'),noMatch=$('noMatch');
  var today=document.body.getAttribute('data-today');
  function addDays(s,n){var d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
  function inRange(d){
    switch(dt.value){
      case 'today':return d===today;
      case 'yesterday':return d===addDays(today,-1);
      case '7':return d>=addDays(today,-6)&&d<=today;
      case '30':return d>=addDays(today,-29)&&d<=today;
      case 'month':return d.slice(0,7)===today.slice(0,7);
      case 'pick':return !day.value||d===day.value;
      default:return true;}
  }
  function money(n){return '\\u20b1'+(Number.isInteger(n)?n.toLocaleString('en-US'):n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}))}
  function stats(){
    var c={Processing:0,Shipped:0,Delivered:0,Cancelled:0},sales=0;
    rows.forEach(function(r){var s=r.getAttribute('data-status');c[s]++;if(s!=='Cancelled')sales+=parseFloat(r.getAttribute('data-total'))});
    Object.keys(c).forEach(function(k){$('stat-'+k).textContent=c[k]});
    $('stat-sales').textContent=money(sales);
  }
  function apply(){
    var term=q.value.trim().toLowerCase(),shown=0;
    day.parentNode.hidden=dt.value!=='pick';
    rows.forEach(function(r){
      var ok=(!term||r.getAttribute('data-search').indexOf(term)>-1)
        &&(!pay.value||r.getAttribute('data-payment')===pay.value)
        &&(!st.value||r.getAttribute('data-status')===st.value)
        &&inRange(r.getAttribute('data-date'));
      r.style.display=ok?'':'none';if(ok)shown++;});
    count.textContent='Showing '+shown+' of '+rows.length+' orders';
    if(noMatch)noMatch.hidden=shown!==0;
  }
  [q,day].forEach(function(e){e.addEventListener('input',apply)});
  [pay,st,dt].forEach(function(e){e.addEventListener('change',apply)});
  $('clear').addEventListener('click',function(){q.value='';pay.value='';st.value='';dt.value='all';day.value='';apply()});

  var flashEl=$('flash'),flashTimer;
  function flash(msg,bad){flashEl.textContent=msg;flashEl.className='show'+(bad?' bad':'');clearTimeout(flashTimer);flashTimer=setTimeout(function(){flashEl.className=''},3200)}

  rows.forEach(function(tr){
    var sel=tr.querySelector('.status-select');
    sel.setAttribute('data-prev',sel.value);
    sel.addEventListener('change',function(){
      var id=tr.getAttribute('data-id'),next=sel.value,prev=sel.getAttribute('data-prev');
      if(next==='Cancelled'&&!confirm('Cancel order '+id+'?\\n\\nThe items go back into stock and a cancelled order cannot be changed again.')){sel.value=prev;return}
      sel.disabled=true;
      fetch('/admin/orders/'+encodeURIComponent(id)+'/status',{method:'POST',credentials:'same-origin',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({status:next})})
      .then(function(r){return r.json().then(function(d){return{ok:r.ok,code:r.status,d:d}})})
      .then(function(res){
        if(!res.ok)throw new Error(res.d.error||'Could not update the status.');
        var s=res.d.status;
        tr.setAttribute('data-status',s);sel.value=s;sel.setAttribute('data-prev',s);
        sel.className='status-select s-'+s.toLowerCase();
        sel.disabled=(s==='Cancelled');
        [].forEach.call(sel.options,function(o){o.disabled=(o.value==='Cancelled'&&s==='Delivered')});
        tr.querySelector('.cancel-note').textContent=res.d.note||'';
        stats();apply();flash('Order '+id+' is now '+s+'.');
      })
      .catch(function(err){sel.value=prev;sel.disabled=(prev==='Cancelled');flash(err.message,true)});
    });
  });
  apply();
})();
"""


def orders_page(total_orders, sales, counts, table, statuses, today, has_rows):
    links = "".join(f'<a href="/{p}" class="{"on" if p == "list" else ""}">{label}</a>'
                    for p, label in (("list", "Orders"), ("reviews", "Reviews"), ("inventory", "Inventory")))
    stats = [("total", "Orders", total_orders), ("sales", "Sales (excl. cancelled)", peso(sales))]
    stats += [(s, s, counts[s]) for s in statuses]
    stat_html = "".join(
        f'<div class="stat {k.lower()}"><b id="stat-{escape(k)}">{escape(str(v))}</b><span>{escape(label)}</span></div>'
        for k, label, v in stats)
    filters = ""
    if has_rows:
        status_opts = "".join(f'<option value="{s}">{s}</option>' for s in statuses)
        filters = (
            '<div class="filters">'
            '<label class="grow">Search<input id="q" type="search" placeholder="Customer name or order ID…" autocomplete="off"></label>'
            '<label>Payment method<select id="fPay"><option value="">All payment methods</option>'
            '<option value="cod">Cash on Delivery</option><option value="card">Credit / Debit Card</option></select></label>'
            f'<label>Order status<select id="fStatus"><option value="">All statuses</option>{status_opts}</select></label>'
            '<label>Order date<select id="fDate"><option value="all">All dates</option><option value="today">Today</option>'
            '<option value="yesterday">Yesterday</option><option value="7">Last 7 days</option>'
            '<option value="30">Last 30 days</option><option value="month">This month</option>'
            '<option value="pick">Specific date…</option></select></label>'
            '<label hidden>Date<input id="fDay" type="date"></label>'
            '<button type="button" class="btn-clear" id="clear">Clear filters</button>'
            '<span class="count" id="count"></span></div>')
    script = f"<script>{ORDERS_JS}</script>" if has_rows else ""
    html = (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" '
            f'content="width=device-width,initial-scale=1"><title>Orders — Ginhawá</title>'
            f"<style>{CSS}{ORDERS_CSS}</style></head><body data-today=\"{today}\"><header><h1>Ginhawá · Orders</h1><nav>{links}</nav></header>"
            f'<main><div class="stats">{stat_html}</div>{filters}<div class="wrap">{table}</div></main>'
            f'<div id="flash" role="status"></div>{script}</body></html>')
    return Response(html, mimetype="text/html")


def register(app, get_db, cancel_order, order_statuses):
    allow_lan = os.environ.get("ADMIN_ALLOW_LAN") == "1"

    def no_store(resp):
        resp.headers["Cache-Control"] = "no-store"
        return resp

    @app.before_request
    def _owner_only():
        p = request.path.rstrip("/")
        guarded = p in ("/list", "/reviews", "/inventory") or p.startswith("/admin/")
        if guarded and not allow_lan:
            if request.remote_addr not in ("127.0.0.1", "::1"):
                return Response("403 Forbidden — this page can only be opened on the computer running the server.",
                                status=403, mimetype="text/plain")

    # ------------------------------------------------------------ order database
    @app.get("/list", strict_slashes=False)
    def admin_orders():
        db = get_db()
        orders = db.execute("SELECT * FROM orders ORDER BY created_at DESC").fetchall()
        cancels = {c["order_id"]: c for c in db.execute("SELECT * FROM cancelled_orders")}
        rows = []
        for o in orders:
            items = db.execute("SELECT * FROM order_items WHERE order_id=? ORDER BY id", (o["id"],)).fetchall()
            item_html = "".join(
                f'<div>{i["qty"]} × {escape(i["product_name"])}'
                f'{" (" + escape(i["color"]) + ")" if i["color"] else ""} <span class="muted">@ {peso(i["unit_price"])}</span></div>'
                for i in items)
            if o["payment_method"] == "card":
                pay = f'Credit / Debit Card<br><span class="muted">{escape(o["card_name"] or "")} · ****{escape(o["card_last4"] or "")}</span>'
            else:
                pay = "Cash on Delivery"
            status = o["status"] if o["status"] in order_statuses else "Processing"
            note = cancel_note(cancels.get(o["id"]))
            options = "".join(
                f'<option value="{s}"{" selected" if s == status else ""}'
                f'{" disabled" if (s == "Cancelled" and status == "Delivered") else ""}>{s}</option>'
                for s in order_statuses)
            locked = " disabled" if status == "Cancelled" else ""
            first, last = o["ship_first_name"], o["ship_last_name"]
            search = f'{o["id"]} {first} {last}'.lower()
            rows.append(
                f'<tr data-id="{escape(o["id"])}" data-status="{status}" data-payment="{escape(o["payment_method"])}" '
                f'data-date="{pht_date(o["created_at"])}" data-total="{o["total"]}" data-search="{escape(search)}">'
                f'<td class="nw"><b>{escape(o["id"])}</b></td>'
                f'<td class="nw">{pht_date(o["created_at"])}<br><span class="muted">{pht_time(o["created_at"])}</span></td>'
                f'<td><b>{escape(first)} {escape(last)}</b><br><span class="muted">{escape(o["ship_phone"])}</span></td>'
                f'<td>{escape(o["ship_barangay"])}, {escape(o["ship_city"])} {escape(o["ship_zip"])}'
                f'<br><span class="muted">{escape(o["shipping_method"].title())} shipping</span></td>'
                f'<td class="items">{item_html}</td><td>{pay}</td>'
                f'<td class="num"><b>{peso(o["total"])}</b><br><span class="muted">{peso(o["subtotal"])} + {peso(o["shipping"])} ship</span></td>'
                f'<td class="status-cell"><select class="status-select s-{status.lower()}" aria-label="Order status"{locked}>{options}</select>'
                f'<div class="cancel-note">{escape(note)}</div></td></tr>')
        head = ("<tr><th>Order #</th><th>Placed (PHT)</th><th>Customer</th><th>Deliver to</th><th>Items</th>"
                "<th>Payment</th><th class='num'>Total</th><th>Status</th></tr>")
        table = (f'<table id="ordersTable"><thead>{head}</thead><tbody>{"".join(rows)}</tbody></table>'
                 '<div class="empty" id="noMatch" hidden>No orders match your filters.</div>') if rows \
            else '<div class="empty">No orders yet.</div>'
        counts = {s: sum(1 for o in orders if o["status"] == s) for s in order_statuses}
        sales = sum(o["total"] for o in orders if o["status"] != "Cancelled")
        return no_store(orders_page(len(orders), sales, counts, table, order_statuses,
                                    datetime.now(PHT).strftime("%Y-%m-%d"), bool(rows)))

    @app.post("/admin/orders/<order_id>/status")
    def admin_set_status(order_id):
        new = str((request.get_json(silent=True) or {}).get("status", "")).strip()
        if new not in order_statuses:
            return jsonify({"error": "Unknown status."}), 400
        db = get_db()
        row = db.execute("SELECT status FROM orders WHERE id=?", (order_id,)).fetchone()
        if not row:
            return jsonify({"error": "Order not found."}), 404
        current = row["status"]
        if current == new:
            pass
        elif current == "Cancelled":
            return jsonify({"error": "A cancelled order can't be changed.", "status": current}), 409
        elif new == "Cancelled" and current not in ("Processing", "Shipped"):
            return jsonify({"error": f"A {current.lower()} order can't be cancelled.", "status": current}), 409
        elif new == "Cancelled":
            db.execute("BEGIN IMMEDIATE")
            try:
                if not cancel_order(db, order_id, "admin", ("Processing", "Shipped")):
                    db.rollback()
                    return jsonify({"error": "This order can't be cancelled any more.", "status": current}), 409
                db.commit()
            except Exception:
                db.rollback()
                raise
        else:
            db.execute("UPDATE orders SET status=? WHERE id=? AND status != 'Cancelled'", (new, order_id))
            db.commit()
        final = db.execute("SELECT status FROM orders WHERE id=?", (order_id,)).fetchone()["status"]
        cancel = db.execute("SELECT * FROM cancelled_orders WHERE order_id=?", (order_id,)).fetchone()
        return jsonify({"status": final, "note": cancel_note(cancel)})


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