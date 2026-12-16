"""End-to-end test of deleting and archiving a medicine batch, over HTTP.

Starts its own server on a throwaway SQLite database in a temporary folder, so it never
reads or writes the database in .env. Run:  ./venv/bin/python test_batch_delete.py
"""
import os
import shutil
import sqlite3
import sys
import tempfile

import test_manual_stock_entry as t

check = t.check


def run(db_path):
    status, login = t.call("POST", "/auth/login", {"username": t.ADMIN[0], "password": t.ADMIN[1]})
    check("admin can sign in", status == 200, login)
    token = login["access_token"]
    api = lambda m, p, b=None: t.call(m, p, b, token)

    def stored(med_id):
        # The saved row itself: GET recomputes these figures and would hide a stale row.
        with sqlite3.connect(db_path) as con:
            return con.execute(
                "select stock_qty, free_qty, batch_no from medicines where id = ?", (med_id,)
            ).fetchone()

    def movements(med_id):
        return api("GET", f"/pharmacy/movements?medicine_id={med_id}")[1]

    status, med = api("POST", "/pharmacy/medicines", {
        "name": "Deletocillin", "category": "Antibiotic", "dosage_form": "Tablet", "pack_size": 10,
        "batch_number": "KEEP", "expiry_date": t.FUTURE, "pack_quantity": 10, "free_quantity": 30,
        "purchase_price": 60, "mrp": 105,
    })
    check("medicine created", status == 201, med)
    mid = med["id"]
    for number, packs, free in (("WRONG", 14, 40), ("OLD", 2, 5)):
        status, res = api("POST", f"/pharmacy/medicines/{mid}/batches", {
            "batch_number": number, "expiry_date": t.LATER, "pack_quantity": packs,
            "free_quantity": free, "purchase_price": 90, "mrp": 150,
        })
        check(f"batch {number} added", status in (200, 201), res)
    batches = {b["batch_number"]: b for b in api("GET", f"/pharmacy/medicines/{mid}")[1]["batches"]}
    check("starting stock: 260 paid + 75 free",
          sum(b["batch_quantity"] for b in batches.values()) == 260
          and sum(b["free_quantity"] for b in batches.values()) == 75, batches)
    before = len(movements(mid))
    path = lambda n: f"/pharmacy/medicines/{mid}/batches/{batches[n]['id']}"

    print("\n-- permanent delete")
    status, res = api("DELETE", path("WRONG") + "?permanent=true")
    check("deleted", status == 200, res)
    check("saved stock leaves out the deleted batch and free units", stored(mid)[:2] == (120, 35), stored(mid))
    check("saved batch number is a remaining batch", stored(mid)[2] == "KEEP", stored(mid))
    mv = movements(mid)
    row = next((m for m in mv if m["movement_type"] == "Batch Deleted"), None)
    check("one movement written", len(mv) == before + 1 and row, mv)
    check("movement removes paid + free units",
          row and (row["previous_stock"], row["quantity_change"], row["new_stock"]) == (335, -180, 155)
          and row["batch_no"] == "WRONG", row)

    print("\n-- archive")
    status, res = api("DELETE", path("OLD"))
    check("archived", status == 200, res)
    check("saved stock leaves out the archived units", stored(mid)[:2] == (100, 30), stored(mid))
    row = next((m for m in movements(mid) if m["movement_type"] == "Batch Archived"), None)
    check("archive movement written",
          row and (row["previous_stock"], row["quantity_change"], row["new_stock"]) == (155, -25, 130), row)
    count = len(movements(mid))
    status, res = api("DELETE", path("OLD"))
    check("archiving an empty batch writes no movement", status == 200 and len(movements(mid)) == count, res)

    print("\n-- deleting every batch")
    api("DELETE", path("OLD") + "?permanent=true")
    status, res = api("DELETE", path("KEEP") + "?permanent=true")
    check("last batch deleted", status == 200, res)
    check("medicine is left with no stock and no batch number", stored(mid) == (0, 0, None), stored(mid))


if __name__ == "__main__":
    tmp = tempfile.mkdtemp(prefix="batch-delete-test-")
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
