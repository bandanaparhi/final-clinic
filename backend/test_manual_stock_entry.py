"""End-to-end test of manual medicine / stock entry, over HTTP.

Starts its own server on a throwaway SQLite database in a temporary folder, so it never
reads or writes the database in .env. Run:  ./venv/bin/python test_manual_stock_entry.py
"""
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
ADMIN = ("admin@clinic.test", "Test-Admin-Pass-123")
RECEPTION = ("reception@clinic.test", "Test-Desk-Pass-123")
FUTURE = (date.today() + timedelta(days=400)).isoformat()
LATER = (date.today() + timedelta(days=700)).isoformat()
SOON = (date.today() + timedelta(days=30)).isoformat()
PAST = (date.today() - timedelta(days=5)).isoformat()

checks = []


def check(name, condition, info=""):
    checks.append(bool(condition))
    print(f"{'PASS' if condition else 'FAIL'}  {name}" + ("" if condition else f"  -> {info}"))


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def start_server(tmp, port):
    env = {
        **os.environ,
        "DATABASE_URL": f"sqlite:///{tmp}/test.db",
        "INITIAL_SUPER_ADMIN_USERNAME": ADMIN[0],
        "INITIAL_SUPER_ADMIN_EMAIL": ADMIN[0],
        "INITIAL_SUPER_ADMIN_PASSWORD": ADMIN[1],
        "SECRET_KEY": "test-only-secret-key-not-used-anywhere-else-0123456789",
    }
    url = subprocess.run(
        [sys.executable, "-c", "from app.core.config import settings; print(settings.DATABASE_URL)"],
        cwd=HERE, env=env, capture_output=True, text=True, check=True,
    ).stdout.strip()
    if not url.startswith("sqlite:///" + tmp):
        raise SystemExit("Refusing to run: the server would not use the temporary database.")
    log = open(os.path.join(tmp, "server.log"), "w")
    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", str(port),
         "--timeout-graceful-shutdown", "3"],
        cwd=HERE, env=env, stdout=log, stderr=subprocess.STDOUT,
    )
    for _ in range(900):  # first start seeds the database
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{port}/health", timeout=1)
            return proc
        except Exception:
            time.sleep(0.2)
    proc.terminate()
    raise SystemExit(open(os.path.join(tmp, "server.log")).read()[-3000:])


def call(method, path, body=None, token=None):
    request = urllib.request.Request(
        BASE + path, method=method, data=None if body is None else json.dumps(body).encode(),
        headers={"Content-Type": "application/json", **({"Authorization": f"Bearer {token}"} if token else {})},
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as res:
            return res.status, json.loads(res.read() or b"null")
    except urllib.error.HTTPError as err:
        raw = err.read()
        try:
            return err.code, json.loads(raw)
        except ValueError:
            return err.code, raw.decode()


def run():
    status, login = call("POST", "/auth/login", {"username": ADMIN[0], "password": ADMIN[1]})
    check("admin can sign in", status == 200, login)
    token = login["access_token"]
    api = lambda m, p, b=None: call(m, p, b, token)

    def medicine(med_id):
        return api("GET", f"/pharmacy/medicines/{med_id}")[1]

    def batch(med_id, number):
        return next(b for b in medicine(med_id)["batches"] if b["batch_number"] == number)

    def movements(med_id):
        return api("GET", f"/pharmacy/movements?medicine_id={med_id}")[1]

    invoices_before = len(api("GET", "/billing/")[1])
    payments_before = len(api("GET", "/billing/payments")[1])

    print("\n-- new medicine, no purchase bill")
    new = {
        "name": "Testocillin", "generic_name": "Amoxicillin", "manufacturer": "Acme Labs",
        "category": "Antibiotic", "dosage_form": "Tablet", "strength": "500mg", "pack_size": 10,
        "batch_number": "B-001", "expiry_date": FUTURE, "pack_quantity": 5, "unit_quantity": 3,
        "purchase_price": 60, "mrp": 105, "selling_price": 100, "gst_rate": 5,
        "min_stock_level": 15, "client_txn_id": "txn-new-1",
    }
    status, med = api("POST", "/pharmacy/medicines", new)
    check("created without bill or invoice number", status == 201, med)
    mid = med["id"]
    check("5 packs of 10 + 3 = 53 units", med["stock_qty"] == 53, med["stock_qty"])
    check("manufacturer and generic name saved", med["manufacturer"] == "Acme Labs" and med["generic_name"] == "Amoxicillin")
    b1 = batch(mid, "B-001")
    check("batch holds per-pack prices and GST",
          (b1["purchase_price"], b1["mrp"], b1["selling_price"], b1["gst_rate"]) == (60, 105, 100, 5), b1)
    pot = b1["potential"]
    check("purchase value = 53 x 60/10", pot["purchase_value"] == 318.0, pot)
    check("MRP value = 53 x 105/10", pot["mrp_value"] == 556.5, pot)
    check("potential profit = MRP ex GST - cost ex GST", pot["potential_profit"] == 227.14, pot)
    mv = movements(mid)
    check("ledger: one Manual Entry row", len(mv) == 1 and mv[0]["movement_type"] == "Stock In (Manual Entry)", mv)
    check("ledger: 0 -> 53 by the signed-in user",
          (mv[0]["previous_stock"], mv[0]["quantity_change"], mv[0]["new_stock"]) == (0, 53, 53)
          and mv[0]["reference_no"] == "MANUAL-ENTRY" and bool(mv[0]["performed_by"]), mv[0])
    audit = api("GET", f"/pharmacy/medicines/{mid}/audit-trail")[1]
    row = next((a for a in audit if a["action"] == "Manual Entry"), None)
    check("audit row has user, batch and stock", row and row["batch_number"] == "B-001"
          and row["new_stock"] == 53 and row["user_id"], audit)

    print("\n-- repeated submissions")
    status, again = api("POST", "/pharmacy/medicines", new)
    check("same form again returns the same medicine", status == 201 and again["id"] == mid, again)
    check("stock unchanged", medicine(mid)["stock_qty"] == 53 and len(movements(mid)) == 1)
    status, res = api("POST", "/pharmacy/medicines", {**new, "pack_quantity": 9})
    check("same form id with different values is refused", status == 409, res)

    print("\n-- duplicate medicines")
    dup = {**new, "name": "  testocillin ", "strength": "500 MG", "batch_number": "B-X", "client_txn_id": "txn-dup"}
    status, res = api("POST", "/pharmacy/medicines", dup)
    check("same name/strength/form is refused with the existing ID", status == 409 and mid in str(res), res)
    status, res = api("POST", "/pharmacy/medicines",
                      {**dup, "name": "Testocillin 500mg", "strength": "", "client_txn_id": "txn-dup2"})
    check("strength written inside the name still matches", status == 409, res)
    status, other = api("POST", "/pharmacy/medicines",
                        {**dup, "strength": "250mg", "pack_size": 15, "pack_quantity": 2, "unit_quantity": 0,
                         "client_txn_id": "txn-250"})
    check("another strength is a separate medicine (pack of 15 -> 30 units)",
          status == 201 and other["stock_qty"] == 30, other)

    print("\n-- existing medicine: stock in")
    top_up = {"medicine_id": mid, "batch_no": "b-001", "pack_quantity": 2, "client_txn_id": "txn-in-1"}
    with ThreadPoolExecutor(6) as pool:
        results = list(pool.map(lambda _: api("POST", "/pharmacy/stock-in", top_up), range(6)))
    check("6 simultaneous submits all succeed", all(r[0] == 200 for r in results), results)
    check("... with one movement between them", len({r[1]["id"] for r in results}) == 1, results)
    check("stock added once: 53 + 20", batch(mid, "B-001")["batch_quantity"] == 73, batch(mid, "B-001"))
    check("same batch keeps its prices", batch(mid, "B-001")["purchase_price"] == 60)
    for field, value in (("purchase_price", 70), ("mrp", 120), ("selling_price", 101), ("expiry_date", LATER)):
        status, res = api("POST", "/pharmacy/stock-in",
                          {"medicine_id": mid, "batch_no": "B-001", "quantity": 10, field: value})
        check(f"a different {field} on the same batch is refused", status == 409, res)
    check("... and nothing was added", batch(mid, "B-001")["batch_quantity"] == 73)

    print("\n-- multiple batches")
    status, res = api("POST", "/pharmacy/stock-in", {
        "medicine_id": mid, "batch_no": "B-002", "quantity": 40, "expiry_date": LATER,
        "purchase_price": 80, "mrp": 140, "invoice_no": "BILL-77", "supplier_name": "Real Supplier",
    })
    check("stock-in creates a second batch with a bill number", status == 200, res)
    check("bill number makes it a Purchase Bill entry",
          res["movement_type"] == "Stock In (Purchase Bill)" and res["reference_no"] == "BILL-77", res)
    a, b = batch(mid, "B-001"), batch(mid, "B-002")
    check("batches keep independent price and stock",
          (a["purchase_price"], a["mrp"], a["batch_quantity"]) == (60, 105, 73)
          and (b["purchase_price"], b["mrp"], b["batch_quantity"], b["selling_price"]) == (80, 140, 40, 140), (a, b))
    status, b3 = api("POST", f"/pharmacy/medicines/{mid}/batches", {
        "batch_number": "B-003", "pack_quantity": 1, "unit_quantity": 5, "expiry_date": SOON,
        "mrp": 105, "gst_rate": 12, "client_txn_id": "txn-b3",
    })
    check("add batch without purchase price", status == 201 and b3["batch_quantity"] == 15, b3)
    check("its GST rate is stored", b3["gst_rate"] == 12 and b3["cgst_percent"] == 6, b3)
    check("missing cost is flagged, with no profit figure",
          "missing_cost" in b3["potential"]["flags"] and b3["potential"]["potential_profit"] is None
          and b3["potential"]["purchase_value"] is None, b3["potential"])
    status, again = api("POST", f"/pharmacy/medicines/{mid}/batches", {
        "batch_number": "B-003", "pack_quantity": 1, "unit_quantity": 5, "expiry_date": SOON,
        "mrp": 105, "gst_rate": 12, "client_txn_id": "txn-b3",
    })
    check("add batch twice stores it once", status == 201 and again["id"] == b3["id"], again)
    status, res = api("POST", f"/pharmacy/medicines/{mid}/batches",
                      {"batch_number": " b-003", "quantity": 1, "batch_quantity": 1, "expiry_date": SOON, "mrp": 105})
    check("an existing batch number can't be added again", status == 409, res)
    check("on-hand total is the sum of batches: 73 + 40 + 15", medicine(mid)["stock_qty"] == 128, medicine(mid)["stock_qty"])
    ledger = movements(mid)
    check("every row: previous + change = new",
          all(m["previous_stock"] + m["quantity_change"] == m["new_stock"] for m in ledger), ledger)

    print("\n-- validation")
    base = {"medicine_id": mid, "batch_no": "B-009", "quantity": 10, "expiry_date": LATER, "mrp": 100}
    for label, change in (
        ("selling above MRP", {"selling_price": 101}), ("no MRP", {"mrp": None}),
        ("expired stock", {"expiry_date": PAST}), ("no expiry", {"expiry_date": None}),
        ("no batch number", {"batch_no": " "}), ("zero quantity", {"quantity": 0}),
        ("a different pack size", {"pack_size": 15}), ("negative cost", {"purchase_price": -1}),
        ("future manufacturing date", {"manufacturing_date": LATER}),
    ):
        status, res = api("POST", "/pharmacy/stock-in", {**base, **change})
        check(f"{label} is rejected", status in (400, 422), (status, res))
    check("rejected entries added nothing", medicine(mid)["stock_qty"] == 128)

    print("\n-- batch edit is audited")
    status, res = api("PUT", f"/pharmacy/medicines/{mid}/batches/{b3['id']}", {"selling_price": 999})
    check("batch edit can't set selling above MRP", status == 400, res)
    status, res = api("PUT", f"/pharmacy/medicines/{mid}/batches/{b3['id']}", {"selling_price": 95})
    audit = api("GET", f"/pharmacy/medicines/{mid}/audit-trail")[1]
    check("price change is in the audit trail", status == 200 and any(a["action"] == "Batch Edit" for a in audit), audit)

    print("\n-- editing the medicine record")
    status, res = api("PUT", f"/pharmacy/medicines/{mid}/batches/{b3['id']}", {"selling_price": 80})
    before = {b["id"]: (b["mrp"], b["selling_price"], b["expiry_date"]) for b in medicine(mid)["batches"]}
    status, res = api("PUT", f"/pharmacy/medicines/{mid}", {"name": medicine(mid)["name"], "min_stock_level": 25})
    after = {b["id"]: (b["mrp"], b["selling_price"], b["expiry_date"]) for b in medicine(mid)["batches"]}
    check("editing details leaves every batch's prices and expiry alone", status == 200 and before == after, (res, before, after))
    status, res = api("PUT", f"/pharmacy/medicines/{mid}", {"batch_id": b3["id"], "mrp": b3["mrp"], "selling_price": 80})
    saved = next(b for b in medicine(mid)["batches"] if b["id"] == b3["id"])
    check("saving keeps a selling price below MRP", status == 200 and float(saved["selling_price"]) == 80
          and float(saved["mrp"]) == float(b3["mrp"]), (res, saved))

    print("\n-- dispensing the manual stock")
    status, nocost = api("POST", "/pharmacy/medicines", {
        "name": "Nocost Syrup", "category": "Syrups", "dosage_form": "Syrup", "pack_size": 1,
        "batch_number": "S-1", "expiry_date": FUTURE, "quantity": 12, "mrp": 56, "gst_rate": 12,
        "min_stock_level": 20,
    })
    check("pack size 1 medicine without purchase price", status == 201 and nocost["stock_qty"] == 12, nocost)
    check("it is flagged low stock", nocost["status"] == "Low Stock", nocost["status"])
    status, sale = api("POST", "/pharmacy/dispense", {
        "items": [{"medicine_id": mid, "batch_no": "B-001", "pack_quantity": 1, "unit_quantity": 2},
                  {"medicine_id": nocost["id"], "unit_quantity": 2}],
        "payment_mode": "Cash",
    })
    check("manually added stock can be dispensed at once", status == 200, sale)
    check("bill = 12 x 100/10 + 2 x 56", sale["net_paid"] == 232.0, sale.get("net_paid"))
    lines = {it["medicine_id"]: it for it in sale["items"]}
    check("sale records the batch cost: 12 x 60/10", lines[mid]["deducted_batches"][0]["cost"] == 72.0, lines[mid])
    check("sale records unknown cost as unknown", lines[nocost["id"]]["deducted_batches"][0]["cost"] is None)
    check("stock reduced", batch(mid, "B-001")["batch_quantity"] == 61)
    report = api("GET", "/reports/pharmacy")[1]
    rows = {r.get("medicine_id"): r for r in report.get("medicine_sales", [])}
    print("      report row without cost:", json.dumps(rows.get(nocost["id"]))[:400])
    check("report has both medicines", mid in rows and nocost["id"] in rows, list(rows))
    analytics = api("GET", "/pharmacy/analytics")[1]["inventory_valuation"]
    check("stock valuation counts the uncosted medicines", analytics["medicines_missing_cost"] == 2, analytics)

    print("\n-- no supplier payment or purchase invoice")
    invoices = api("GET", "/billing/")[1]
    payments = api("GET", "/billing/payments")[1]
    check("only the sale created an invoice and a payment",
          len(invoices) == invoices_before + 1 and len(payments) == payments_before + 1,
          (len(invoices), len(payments)))

    print("\n-- permissions")
    status, user = api("POST", "/users/", {
        "username": RECEPTION[0], "email": RECEPTION[0], "password": RECEPTION[1],
        "full_name": "Front Desk", "role": "receptionist",
    })
    check("test receptionist created", status in (200, 201), user)
    desk = call("POST", "/auth/login", {"username": RECEPTION[0], "password": RECEPTION[1]})[1]["access_token"]
    for path, body in (
        ("/pharmacy/medicines", {**new, "name": "Nope", "client_txn_id": "x"}),
        ("/pharmacy/stock-in", base),
        (f"/pharmacy/medicines/{mid}/batches", {"batch_number": "Z", "expiry_date": LATER, "mrp": 1, "batch_quantity": 1}),
    ):
        status, res = call("POST", path, body, desk)
        check(f"receptionist gets 403 on {path.split('/')[-1]}", status == 403, (status, res))
    status, res = call("POST", "/pharmacy/stock-in", base)
    check("signed-out request is refused", status in (401, 403), (status, res))


if __name__ == "__main__":
    tmp = tempfile.mkdtemp(prefix="stock-entry-test-")
    port = free_port()
    BASE = f"http://127.0.0.1:{port}/api/v1"
    server = start_server(tmp, port)
    failed = True
    try:
        run()
        print(f"\n{sum(checks)}/{len(checks)} checks passed")
        failed = not all(checks)
    finally:
        server.terminate()
        server.wait(timeout=15)
        if failed:
            print("Server log:", os.path.join(tmp, "server.log"))
        else:
            shutil.rmtree(tmp, ignore_errors=True)
    sys.exit(1 if failed else 0)
