"""Services and lab tests billed on a pharmacy invoice are not medicine sales.

Starts its own server on a throwaway SQLite database (never the one in .env).
Run:  ./venv/bin/python test_pharmacy_line_classification.py
"""
import shutil
from datetime import date
import tempfile

import test_manual_stock_entry as h


def run():
    status, login = h.call("POST", "/auth/login", {"username": h.ADMIN[0], "password": h.ADMIN[1]})
    h.check("admin can sign in", status == 200, login)
    token = login["access_token"]
    api = lambda m, p, b=None: h.call(m, p, b, token)

    def figures():
        d = api("GET", "/dashboard/metrics")[1]
        return (d["medicine_revenue"], d["clinical_service_revenue"], d["doctor_earnings"],
                d["tax_collected"], d["total_revenue"], api("GET", "/reports/pharmacy")[1]["summary"])

    med0, srv0, doc0, tax0, total0, sum0 = figures()

    status, med = api("POST", "/pharmacy/medicines", {
        "name": "Testocillin", "category": "Antibiotic", "dosage_form": "Tablet", "strength": "500mg",
        "pack_size": 10, "batch_number": "B-001", "expiry_date": h.FUTURE, "pack_quantity": 5,
        "purchase_price": 60, "mrp": 100, "gst_rate": 5, "client_txn_id": "txn-cls-1",
    })
    h.check("medicine created", status == 201, med)

    def line(n, description, category, price, **extra):
        return {"id": n, "description": description, "category": category, "quantity": 1,
                "unit_price": price, "unitPrice": price, "discount": 0, "total": price, **extra}

    status, inv = api("POST", "/billing/", {
        "date": date.today().isoformat(), "patientName": "Test Patient", "patientPhone": "9000000000", "invoiceType": "Pharmacy",
        "discount": 100, "tax_percentage": 0, "amountPaid": 900, "paymentMethod": "Cash",
        "items": [
            line(1, "Testocillin", "Medicines", 100, medicine_id=med["id"], unit_type="strip"),
            line(2, "Wound Dressing", "Procedure", 200, service_id="SRV-T1"),
            line(3, "Ward Nursing", "Medical Procedure", 300, service_id="SRV-T2"),
            line(4, "Complete Blood Count", "Laboratory Tests", 400, lab_test_id="LAB-T1"),
        ],
    })
    h.check("pharmacy invoice created", status in (200, 201), inv)
    h.check("it is a pharmacy invoice of 900 (1000 - 100)",
            (inv.get("invoice_type"), inv.get("net_payable")) == ("Pharmacy", 900), inv)
    line_discounts = sum(it.get("discount") or 0 for it in inv["items"])
    # The discount is on the lines or only on the invoice; either way the figures must add to 900.
    print(f"      discount recorded on lines: {line_discounts}")

    med1, srv1, doc1, tax1, total1, sum1 = figures()
    medicine, services = round(med1 - med0, 2), round(srv1 - srv0, 2)
    h.check("dashboard: medicine sales are the medicine line only", 0 < medicine <= 100, medicine)
    h.check("dashboard: the other three lines are services", services >= 800, services)
    h.check("dashboard: medicine + services = the bill",
            abs(medicine + services + (tax1 - tax0) + (doc1 - doc0) - 900) < 0.011,
            (medicine, services, tax1 - tax0, doc1 - doc0))
    h.check("dashboard: total revenue grew by the bill", round(total1 - total0, 2) == 900, total1 - total0)
    report = round(sum1["total_sales"] - sum0["total_sales"], 2)
    h.check("pharmacy report: billed medicine amount matches the dashboard", report == medicine, (report, medicine))
    h.check("pharmacy report: only the medicine has a cost or a missing cost",
            sum1["lines_without_cost"] == sum0["lines_without_cost"], sum1)
    names = [r["name"] for r in api("GET", "/reports/pharmacy")[1]["medicine_sales"]]
    h.check("pharmacy report lists no service or lab test", names == ["Testocillin"], names)


if __name__ == "__main__":
    tmp = tempfile.mkdtemp(prefix="line-class-test-")
    port = h.free_port()
    h.BASE = f"http://127.0.0.1:{port}/api/v1"
    server = h.start_server(tmp, port)
    try:
        run()
    finally:
        server.terminate()
        server.wait(timeout=20)
        shutil.rmtree(tmp, ignore_errors=True)
    print(f"\n{sum(h.checks)}/{len(h.checks)} checks passed")
    raise SystemExit(0 if all(h.checks) else 1)
