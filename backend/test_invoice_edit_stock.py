"""Editing a bill that has already taken stock takes only the added or increased units.

Starts its own server on a throwaway SQLite database (see test_manual_stock_entry.py),
so it never touches the database in .env. Run:  ./venv/bin/python test_invoice_edit_stock.py
"""
import shutil
import sqlite3
import sys
import tempfile
from datetime import date

import test_manual_stock_entry as harness
from test_manual_stock_entry import ADMIN, FUTURE, LATER, PAST, SOON, check


def run(db_path):
    status, login = harness.call("POST", "/auth/login", {"username": ADMIN[0], "password": ADMIN[1]})
    check("admin can sign in", status == 200, login)
    api = lambda m, p, b=None: harness.call(m, p, b, login["access_token"])

    def medicine(name, batches):
        first, *rest = batches
        status, med = api("POST", "/pharmacy/medicines", {
            "name": name, "category": "Antibiotic", "dosage_form": "Tablet", "strength": "500mg",
            "pack_size": 10, "batch_number": first[0], "expiry_date": first[1], "quantity": first[2],
            "purchase_price": 60, "mrp": 100, "selling_price": 100,
        })
        check(f"medicine {name} created", status == 201, med)
        for number, expiry, qty in rest:
            status, res = api("POST", f"/pharmacy/medicines/{med['id']}/batches", {
                "batch_number": number, "expiry_date": expiry, "quantity": qty, "batch_quantity": qty,
                "purchase_price": 60, "mrp": 100, "selling_price": 100,
            })
            check(f"batch {number} added", status == 201, res)
        return med["id"]

    def stock(mid):
        return {b["batch_number"]: b["batch_quantity"] for b in api("GET", f"/pharmacy/medicines/{mid}")[1]["batches"]}

    def ledger(mid):
        rows = api("GET", f"/pharmacy/movements?medicine_id={mid}")[1]
        return [r for r in rows if not r["movement_type"].startswith("Stock In")]

    def line(line_id, mid, qty, **extra):
        return {"id": line_id, "medicine_id": mid, "description": "Tablets", "category": "Medicines",
                "quantity": qty, "unit_type": "unit", "units_to_deduct": qty, "unitPrice": 10, "discount": 0,
                "total": qty * 10, **extra}

    consult = {"id": 900, "description": "Consultation", "category": "Consultation", "quantity": 1,
               "unitPrice": 500, "discount": 0, "total": 500}

    def create(items, status_="Paid"):
        status, inv = api("POST", "/billing/", {
            "date": date.today().isoformat(), "patientName": "Edit Test", "patientPhone": "+91 90000 00001",
            "items": items, "status": status_, "amountPaid": 0,
        })
        check("bill created", status == 201, inv)
        return inv

    def put(inv, items, **extra):
        return api("PUT", f"/billing/{inv['id']}", {"items": items, **extra})

    a = medicine("Alphacillin", [("A-SOON", SOON, 10), ("A-LATE", FUTURE, 20), ("A-OLD", LATER, 50)])
    b = medicine("Betacillin", [("B-1", FUTURE, 30)])
    # Manual entry refuses a past expiry, so age one batch directly: earliest of all, and expired.
    with sqlite3.connect(db_path) as con:
        con.execute("UPDATE medicine_batches SET expiry_date=? WHERE batch_number='A-OLD'", (PAST,))

    print("\n-- add a medicine to a bill that already took stock")
    inv = create([line(1, a, 4)])
    check("create takes 4 from the earliest unexpired batch", stock(a) == {"A-SOON": 6, "A-LATE": 20, "A-OLD": 50}, stock(a))
    status, inv2 = put(inv, inv["items"] + [line(2, b, 5)])
    check("save succeeds", status == 200, inv2)
    check("the added medicine is deducted", stock(b) == {"B-1": 25}, stock(b))
    check("the old line is not deducted again", stock(a) == {"A-SOON": 6, "A-LATE": 20, "A-OLD": 50}, stock(a))
    check("one movement per deduction", [m["quantity_change"] for m in ledger(a)] == [-4]
          and [m["quantity_change"] for m in ledger(b)] == [-5], (ledger(a), ledger(b)))

    status, same = put(inv, inv2["items"])
    status, same = put(inv, same["items"], notes="resaved")
    check("saving again takes nothing", status == 200 and stock(b) == {"B-1": 25} and len(ledger(b)) == 1, stock(b))
    stripped = [{k: v for k, v in it.items() if k != "deducted_batches"} for it in same["items"]]
    status, same = put(inv, stripped)
    check("a client that drops the batch records changes nothing",
          status == 200 and stock(a)["A-SOON"] == 6 and all(it.get("deducted_batches") for it in same["items"]), same)

    print("\n-- increase a line: extra units only, FEFO, expired skipped")
    items = [dict(it) for it in same["items"]]
    items[0].update(quantity=15, units_to_deduct=15, total=150)
    status, more = put(inv, items)
    check("save succeeds", status == 200, more)
    check("11 more: 6 from A-SOON then 5 from A-LATE, expired untouched",
          stock(a) == {"A-SOON": 0, "A-LATE": 15, "A-OLD": 50}, stock(a))
    check("line records add up to 15", sum(d["quantity"] for d in more["items"][0]["deducted_batches"]) == 15
          and more["items"][0]["units"] == 15, more["items"][0])
    check("movements are -4, -6, -5", sorted(m["quantity_change"] for m in ledger(a)) == [-6, -5, -4], ledger(a))

    print("\n-- refused edits change nothing")
    items = [dict(it) for it in more["items"]]
    items[0].update(quantity=40, units_to_deduct=40, total=400)
    status, res = put(inv, items)
    check("more than the unexpired stock is refused", status == 400, res)
    status, res = put(inv, more["items"] + [line(3, a, 1, batch_number="A-OLD")])
    check("an expired batch is refused", status == 400, res)
    check("stock unchanged, never below zero", stock(a) == {"A-SOON": 0, "A-LATE": 15, "A-OLD": 50}
          and len(ledger(a)) == 3, stock(a))

    print("\n-- reduce then restore the quantity; remove and re-add in one save")
    items = [dict(it) for it in more["items"]]
    items[0].update(quantity=10, units_to_deduct=10, total=100)
    status, less = put(inv, items)
    items = [dict(it) for it in less["items"]]
    items[0].update(quantity=15, units_to_deduct=15, total=150)
    status, back = put(inv, items)
    check("back to 15 takes nothing more", status == 200 and stock(a)["A-LATE"] == 15, stock(a))
    status, swapped = put(inv, [back["items"][0], line(77, b, 8)])
    check("re-added line takes only the 3 extra units", status == 200 and stock(b) == {"B-1": 22}, stock(b))

    print("\n-- cancel returns exactly what was taken")
    status, res = api("POST", f"/billing/{inv['id']}/cancel", {"reason": "test"})
    check("cancelled", status == 200, res)
    check("all stock back", stock(a) == {"A-SOON": 10, "A-LATE": 20, "A-OLD": 50} and stock(b) == {"B-1": 30}, (stock(a), stock(b)))
    status, res = put(inv, swapped["items"], payment_status="Cancelled")
    check("editing a cancelled bill takes nothing", status == 200 and stock(b) == {"B-1": 30}, (status, stock(b)))

    print("\n-- packs, drafts and bills that had no medicine")
    inv = create([consult])
    status, res = put(inv, inv["items"] + [line(5, b, 1, unit_type="strip", units_to_deduct=10, unitPrice=100, total=100)])
    check("first medicine on a consultation bill takes one strip", status == 200 and stock(b) == {"B-1": 20}, (res, stock(b)))
    status, res = put(inv, res["items"] + [line(6, b, 2)])
    check("a second line of the same medicine takes its own 2", status == 200 and stock(b) == {"B-1": 18}, stock(b))
    draft = create([line(1, b, 3)], "Draft")
    status, res = put(draft, draft["items"] + [line(2, b, 1)])
    check("editing a draft takes nothing", status == 200 and stock(b) == {"B-1": 18}, stock(b))
    status, res = put(draft, res["items"], payment_status="Pending")
    check("confirming it takes the whole bill once", status == 200 and stock(b) == {"B-1": 14}, stock(b))


if __name__ == "__main__":
    tmp = tempfile.mkdtemp(prefix="clinic-invoice-edit-")
    port = harness.free_port()
    harness.BASE = f"http://127.0.0.1:{port}/api/v1"
    server = harness.start_server(tmp, port)
    try:
        run(f"{tmp}/test.db")
    except BaseException:
        print(open(f"{tmp}/server.log").read()[-3000:])
        raise
    finally:
        server.terminate()
        server.wait(timeout=20)
        shutil.rmtree(tmp, ignore_errors=True)
    failed = harness.checks.count(False)
    print(f"\n{len(harness.checks) - failed}/{len(harness.checks)} checks passed")
    sys.exit(1 if failed else 0)
