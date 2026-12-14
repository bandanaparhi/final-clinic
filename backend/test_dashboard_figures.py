"""Dashboard figures: clinic day in IST, no filled-in counts, medicine graphs match their totals.

Starts its own server on a throwaway SQLite database (never the one in .env).
Run:  ./venv/bin/python test_dashboard_figures.py
"""
import shutil
import sqlite3
import tempfile
from datetime import datetime, timedelta

import test_manual_stock_entry as h
from app.core.date_ranges import ist_today


def run(db_path):
    status, login = h.call("POST", "/auth/login", {"username": h.ADMIN[0], "password": h.ADMIN[1]})
    h.check("admin can sign in", status == 200, login)
    api = lambda m, p, b=None: h.call(m, p, b, login["access_token"])
    figures = lambda: api("GET", "/dashboard/metrics?nocache=true")[1]
    today = ist_today()

    # Move everything seeded at startup into the past, so today starts empty.
    old = (datetime.utcnow() - timedelta(days=400)).isoformat(sep=" ")
    with sqlite3.connect(db_path) as con:
        con.execute("UPDATE patients SET created_at=?", (old,))
        con.execute("DELETE FROM appointments")
        con.execute("DELETE FROM invoices")
    d = figures()
    h.check("nobody today is 0, not 1", d["today_patients"] == 0, d["today_patients"])
    h.check("no appointments this month", (d["month_completed_appointments"], d["month_scheduled_appointments"]) == (0, 0), d)

    status, med = api("POST", "/pharmacy/medicines", {
        "name": "Testocillin", "category": "Antibiotic", "dosage_form": "Tablet", "strength": "500mg",
        "pack_size": 10, "batch_number": "B-001", "expiry_date": h.FUTURE, "pack_quantity": 5,
        "purchase_price": 60, "mrp": 100, "client_txn_id": "txn-dash-1",
    })
    h.check("medicine created", status == 201, med)

    def line(n, description, category, price, **extra):
        return {"id": n, "description": description, "category": category, "quantity": 1,
                "unit_price": price, "unitPrice": price, "discount": 0, "total": price, **extra}

    # A pharmacy bill that also carries a service: the service is not medicine, in the total or the graph.
    status, inv = api("POST", "/billing/", {
        "date": today.isoformat(), "patientName": "Today Patient", "patientPhone": "9000000000",
        "invoiceType": "Pharmacy", "tax_percentage": 0, "amountPaid": 400, "paymentMethod": "Cash",
        "items": [
            line(1, "Testocillin", "Medicines", 100, medicine_id=med["id"], unit_type="strip"),
            line(2, "Wound Dressing", "Procedure", 300, service_id="SRV-T1"),
        ],
    })
    h.check("bill created", status in (200, 201), inv)

    d = figures()
    medicines = d["revenue_analytics"]["medicines"]
    totals = {period: medicines[period]["total"] for period in ("Day", "Week", "Month")}
    h.check("medicine sales are the medicine line only", set(totals.values()) == {100}, totals)
    day = [p["revenue"] for p in medicines["Day"]["trend"]]
    h.check("day graph ends at the day's total and never falls", day[-1] == 100 and day == sorted(day), day)
    for period in ("Week", "Month"):
        points = [p["revenue"] for p in medicines[period]["trend"]]
        h.check(f"{period.lower()} graph adds up to its total", round(sum(points), 2) == totals[period], points)
    h.check("the billed patient counts today", d["today_patients"] == 1, d["today_patients"])

    # A patient registered at 01:00 IST belongs to today, though it is still yesterday in UTC.
    one_am_utc = datetime(today.year, today.month, today.day, 1) - timedelta(hours=5, minutes=30)
    status, early = api("POST", "/patients/", {"name": "Early Patient", "mobile": "9000000001", "age": 30, "gender": "Male"})
    h.check("second patient registered", status in (200, 201), early)
    with sqlite3.connect(db_path) as con:
        con.execute("UPDATE patients SET created_at=? WHERE id=?", (one_am_utc.isoformat(sep=" "), early["id"]))
    count = figures()["today_patients"]
    h.check("01:00 IST registration counts today", count == 2, count)


if __name__ == "__main__":
    tmp = tempfile.mkdtemp()
    port = h.free_port()
    h.BASE = f"http://127.0.0.1:{port}/api/v1"
    server = h.start_server(tmp, port)
    try:
        run(f"{tmp}/test.db")
    finally:
        server.terminate()
        server.wait()
        shutil.rmtree(tmp, ignore_errors=True)
    print(f"\n{sum(h.checks)}/{len(h.checks)} checks passed")
    raise SystemExit(0 if all(h.checks) else 1)
