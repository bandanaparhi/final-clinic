"""End-to-end test that batch edits, stock adjustments and imports save paid stock as
stock_qty, with free units kept apart in free_qty.

Starts its own server on a throwaway SQLite database in a temporary folder, so it never
reads or writes the database in .env. Run:  ./venv/bin/python test_stock_recalculation.py
"""
import json
import os
import shutil
import sqlite3
import sys
import tempfile
import urllib.request

import test_manual_stock_entry as t

check = t.check


def upload_csv(text, token):
    boundary = "stock-test-boundary"
    body = (
        f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="stock.csv"\r\n'
        f"Content-Type: text/csv\r\n\r\n{text}\r\n--{boundary}--\r\n"
    ).encode()
    request = urllib.request.Request(
        t.BASE + "/pharmacy/import", method="POST", data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}", "Authorization": f"Bearer {token}"},
    )
    with urllib.request.urlopen(request, timeout=30) as res:
        return res.status, json.loads(res.read())


def run(db_path):
    status, login = t.call("POST", "/auth/login", {"username": t.ADMIN[0], "password": t.ADMIN[1]})
    check("admin can sign in", status == 200, login)
    token = login["access_token"]
    api = lambda m, p, b=None: t.call(m, p, b, token)

    def stored(where, value):
        # The saved row itself: GET recomputes these figures and would hide a wrong row.
        with sqlite3.connect(db_path) as con:
            return con.execute(f"select stock_qty, free_qty from medicines where {where} = ?", (value,)).fetchone()

    status, med = api("POST", "/pharmacy/medicines", {
        "name": "Recalcillin", "category": "Antibiotic", "dosage_form": "Tablet", "pack_size": 10,
        "batch_number": "R-1", "expiry_date": t.FUTURE, "pack_quantity": 10, "free_quantity": 30,
        "purchase_price": 60, "mrp": 105,
    })
    check("medicine created", status == 201, med)
    mid = med["id"]
    bid = med["batches"][0]["id"]
    check("starts at 100 paid + 30 free", stored("id", mid) == (100, 30), stored("id", mid))

    print("\n-- batch edit")
    status, res = api("PUT", f"/pharmacy/medicines/{mid}/batches/{bid}", {"batch_quantity": 120})
    check("batch edited", status == 200, res)
    check("saves 120 paid + 30 free", stored("id", mid) == (120, 30), stored("id", mid))

    print("\n-- stock adjustment")
    adjust = lambda n: api("POST", "/pharmacy/stock-adjustment",
                           {"medicine_id": mid, "batch_id": bid, "quantity_change": n, "reason": "Count"})
    status, res = adjust(20)
    check("units added", status == 200, res)
    check("saves 140 paid + 30 free", stored("id", mid) == (140, 30), stored("id", mid))
    status, res = adjust(-10)
    check("units removed (free first)", status == 200, res)
    check("saves 140 paid + 20 free", stored("id", mid) == (140, 20), stored("id", mid))

    print("\n-- import")
    header = "Medicine Name,Batch,Available Stock,Free Qty,Pack Size,Cost,MRP\n"
    status, res = upload_csv(header + "Importocillin,I-1,50,10,10,40,80\nRecalcillin,R-2,60,15,10,60,105", token)
    check("file imported", status == 200 and res.get("success"), res)
    check("new medicine saves 50 paid + 10 free", stored("name", "Importocillin") == (50, 10), stored("name", "Importocillin"))
    check("new batch on existing medicine saves 200 paid + 35 free", stored("id", mid) == (200, 35), stored("id", mid))


if __name__ == "__main__":
    tmp = tempfile.mkdtemp(prefix="stock-recalc-test-")
    port = t.free_port()
    t.BASE = f"http://127.0.0.1:{port}/api/v1"
    server = t.start_server(tmp, port)
    try:
        run(os.path.join(tmp, "test.db"))
    finally:
        server.terminate()
        server.wait(timeout=15)
        shutil.rmtree(tmp, ignore_errors=True)
    print(f"\n{sum(t.checks)}/{len(t.checks)} checks passed")
    sys.exit(0 if all(t.checks) else 1)
