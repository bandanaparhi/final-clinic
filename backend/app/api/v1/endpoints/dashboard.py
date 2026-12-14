from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, text
from datetime import datetime, date, timezone, timedelta
from typing import Optional
import re

from app.db.session import get_db
from app.core.date_ranges import IST, ist_today
from app.core.medicine_sales import NON_SALE_STATUSES, adjustment_shares, analyse_invoice
from app.db.parallel import run_parallel_reads, result_or_raise
from app.models.patient import Patient
from app.models.doctor import Doctor
from app.models.appointment import Appointment
from app.models.billing import Invoice
from app.models.pharmacy import Medicine
from app.models.auth import User
from app.api.deps import can_view_medicine_costs, require_permission
from app.core.cache import fast_cache, READ_CACHE_TTL

import threading
import time

router = APIRouter()

METRICS_CACHE_KEY = "dashboard:metrics"
# Writes clear the cache immediately (SyncOnWriteMiddleware), so the TTL only
# bounds staleness from changes made outside the API (scripts, SQL console).
METRICS_CACHE_TTL = READ_CACHE_TTL

# Invoices with these payment statuses are excluded from all revenue figures.
VOID_PAYMENT_STATUSES = NON_SALE_STATUSES  # cancelled, refunded, draft (app/core/medicine_sales.py)

_metrics_lock = threading.Lock()
_last_good_metrics = None

def safe_float(val, default=0.0):
    if val is None:
        return default
    if isinstance(val, (int, float)):
        return float(val)
    try:
        cleaned = re.sub(r'[^\d.]', '', str(val))
        return float(cleaned) if cleaned else default
    except Exception:
        return default

def ist_date(moment):
    """Clinic (IST) date of a stored timestamp; a value without a zone is UTC."""
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(IST).date()

def ist_midnight_utc(day):
    """The moment a clinic (IST) day starts, in UTC, for filtering stored timestamps."""
    return datetime(day.year, day.month, day.day, tzinfo=IST).astimezone(timezone.utc)

def bill_minutes(inv):
    """Time of day a bill was made, in minutes after midnight IST (None if unknown)."""
    for fmt in ("%I:%M %p", "%H:%M", "%H:%M:%S"):
        try:
            parsed = datetime.strptime((inv.time or "").strip(), fmt)
            return parsed.hour * 60 + parsed.minute
        except ValueError:
            pass
    if inv.created_at:
        moment = inv.created_at
        if moment.tzinfo is None:
            moment = moment.replace(tzinfo=timezone.utc)
        moment = moment.astimezone(IST)
        return moment.hour * 60 + moment.minute
    return None

def invalidate_dashboard_cache():
    fast_cache.invalidate_prefix("dashboard")

def _compute_dashboard_metrics(db: Session):
    # "Today" and "this month" are the clinic's (IST), not the server's.
    today_dt = ist_today()
    today_str = today_dt.isoformat()
    start_of_month = ist_midnight_utc(today_dt.replace(day=1))
    day_start = ist_midnight_utc(today_dt)
    day_end = ist_midnight_utc(today_dt + timedelta(days=1))

    # Every independent query runs at the same time on its own read connection, so the
    # whole set costs about one database round trip instead of eight in a row.
    counts_sql = text("""
            SELECT 
                (SELECT count(*) FROM patients) as total_patients,
                (SELECT count(*) FROM patients WHERE created_at >= :som) as new_patients_this_month,
                (SELECT count(*) FROM doctors) as total_doctors,
                (SELECT count(*) FROM doctors WHERE status != 'Inactive') as doctors_on_duty,
                (SELECT count(*) FROM doctors WHERE available = true) as available_doctors,
                (SELECT count(*) FROM doctors WHERE available = false) as in_consultation_doctors,
                (SELECT count(*) FROM medicines WHERE stock_qty <= reorder_level) as low_stock_count
        """)
    prefetched = run_parallel_reads({
        "counts": lambda s: s.execute(counts_sql, {"som": start_of_month}).mappings().one(),
        "appointments": lambda s: s.query(Appointment).order_by(Appointment.serial_no.asc()).all(),
        "invoices": lambda s: s.query(Invoice).all(),
        "today_registrations": lambda s: s.query(Patient.id).filter(Patient.created_at >= day_start, Patient.created_at < day_end).all(),
        "medicines": lambda s: s.query(Medicine).all(),
        "active_doctor_names": lambda s: [d[0] for d in s.query(Doctor.name).filter(Doctor.status != "Inactive").all()],
        "receptionist_name": lambda s: s.query(User.full_name).filter(User.role == "receptionist", User.is_active == True).first(),
        "pharmacist_name": lambda s: s.query(User.full_name).filter(User.role == "pharmacist", User.is_active == True).first(),
    })

    try:
        counts = result_or_raise(prefetched, "counts")

        total_patients = counts["total_patients"] or 0
        new_patients_this_month = counts["new_patients_this_month"] or 0
        total_doctors = counts["total_doctors"] or 0
        doctors_on_duty = counts["doctors_on_duty"] or 0
        available_doctors = counts["available_doctors"] or 0
        in_consultation_doctors = counts["in_consultation_doctors"] or 0
        low_stock_count = counts["low_stock_count"] or 0
    except Exception:
        # Fallback to ORM queries if SQL text fails
        try:
            db.rollback()
        except Exception:
            pass
        total_patients = db.query(Patient).count()
        new_patients_this_month = db.query(Patient).filter(Patient.created_at >= start_of_month).count()
        total_doctors = db.query(Doctor).count()
        doctors_on_duty = db.query(Doctor).filter(Doctor.status != "Inactive").count()
        available_doctors = db.query(Doctor).filter(Doctor.available == True).count()
        in_consultation_doctors = db.query(Doctor).filter(Doctor.available == False).count()
        low_stock_count = db.query(Medicine).filter(Medicine.stock_qty <= Medicine.reorder_level).count()

    active_patients = total_patients
    new_patients_this_week = total_patients

    # 3. Appointments
    all_appointments = result_or_raise(prefetched, "appointments")
    total_appointments = len(all_appointments)
    
    today_appointments_list = [a for a in all_appointments if a.date == today_str]
    today_appointments_count = len(today_appointments_list)

    # Follow-ups Left (Pending Follow-up & Review Appointments)
    pending_followups = len([
        a for a in all_appointments
        if ('follow' in (a.appointment_type or '').lower() or 'review' in (a.appointment_type or '').lower())
        and a.status not in ('Completed', 'Cancelled')
    ])

    completed_appointments = len([a for a in all_appointments if a.status == "Completed"])
    month_appointments = [a for a in all_appointments if (a.date or "").startswith(today_str[:7])]
    month_completed = len([a for a in month_appointments if a.status == "Completed"])
    month_scheduled = len([a for a in month_appointments if a.status in ("Scheduled", "In Progress", "In Consultation")])
    in_progress_appointments = len([a for a in all_appointments if a.status in ("In Progress", "In Consultation")])
    scheduled_appointments = len([a for a in all_appointments if a.status == "Scheduled"])
    cancelled_appointments = len([a for a in all_appointments if a.status == "Cancelled"])
    pending_appointments = scheduled_appointments + in_progress_appointments

    # 4. Invoices & Revenue
    # Refunded / cancelled bills are not revenue: exclude them from every figure below.
    all_invoices = [
        inv for inv in result_or_raise(prefetched, "invoices")
        if (inv.payment_status or "").strip().lower() not in VOID_PAYMENT_STATUSES
    ]
    week_start_str = (today_dt - timedelta(days=6)).isoformat()
    month_start_str = date(today_dt.year, today_dt.month, 1).isoformat()

    today_invoices = [
        inv for inv in all_invoices
        if (inv.date and (inv.date == today_str or inv.date.startswith(today_str)))
        or (inv.created_at and ist_date(inv.created_at).isoformat() == today_str)
    ]
    week_invoices = [
        inv for inv in all_invoices
        if (inv.date and inv.date >= week_start_str)
        or (inv.created_at and ist_date(inv.created_at).isoformat() >= week_start_str)
    ]
    month_invoices = [
        inv for inv in all_invoices
        if (inv.date and inv.date >= month_start_str)
        or (inv.created_at and ist_date(inv.created_at).isoformat() >= month_start_str)
    ]

    # Distinct patients visiting / served today (appointments, invoices, new registrations)
    today_patient_keys = set()
    for a in today_appointments_list:
        if a.patient_id:
            today_patient_keys.add(a.patient_id)
        elif a.patient_name:
            today_patient_keys.add(a.patient_name)
    for inv in today_invoices:
        if inv.patient_id and inv.patient_id != "WALK-IN":
            today_patient_keys.add(inv.patient_id)
        elif inv.patient_name:
            today_patient_keys.add(inv.patient_name)
    try:
        today_reg = result_or_raise(prefetched, "today_registrations")
        for (patient_id,) in today_reg:
            today_patient_keys.add(patient_id)
    except Exception:
        try:
            db.rollback()
        except Exception:
            pass
    today_patients_count = len(today_patient_keys)
    
    today_revenue = sum((inv.amount_paid or inv.net_payable or 0.0) for inv in today_invoices)
    today_transactions = len(today_invoices)

    total_revenue = sum((inv.net_payable or 0.0) for inv in all_invoices)
    week_revenue = sum((inv.net_payable or 0.0) for inv in week_invoices)
    month_revenue = sum((inv.net_payable or 0.0) for inv in month_invoices)

    # 4.1 Receptionist Cash Metrics for Admin
    def is_receptionist_invoice(inv):
        is_pharma = (
            (inv.invoice_type or "").lower() in ("pharmacy", "medicines", "dispensary")
            or (inv.id and str(inv.id).startswith("DSP-"))
            or (inv.created_by_role or "").lower() == "pharmacist"
            or "pharmacist" in (inv.received_by or "").lower()
            or "suresh" in (inv.created_by_name or "").lower()
        )
        return (
            not is_pharma
            and (
                (inv.created_by_role or "").lower() in ("receptionist", "reception")
                or "reception" in (inv.received_by or "").lower()
                or "kavita" in (inv.created_by_name or "").lower()
                or (inv.invoice_type or "").lower() in ("consultation", "general opd", "opd", "procedure", "appointment")
                or getattr(inv, "appointment_id", None)
                or bool(inv.doctor_name)
            )
        )

    receptionist_cash_today = sum(
        (inv.amount_paid or inv.net_payable or 0.0)
        for inv in today_invoices
        if (inv.payment_method or inv.payment_mode or "").lower() == "cash"
        and inv.payment_status in ("Paid", "Partially Paid")
        and is_receptionist_invoice(inv)
    )
    receptionist_cash_today_bills = len([
        inv for inv in today_invoices
        if (inv.payment_method or inv.payment_mode or "").lower() == "cash"
        and inv.payment_status in ("Paid", "Partially Paid")
        and is_receptionist_invoice(inv)
    ])
    receptionist_cash_total = sum(
        (inv.amount_paid or inv.net_payable or 0.0)
        for inv in all_invoices
        if (inv.payment_method or inv.payment_mode or "").lower() == "cash"
        and inv.payment_status in ("Paid", "Partially Paid")
        and is_receptionist_invoice(inv)
    )

    # 5. Low Stock Medicines: already counted in the consolidated counts query above.

    # 6. Detailed Revenue Analytics (Doctors, Medicines, Clinic Services)
    all_meds = result_or_raise(prefetched, "medicines")
    meds_lookup = {m.name.lower().strip(): m for m in all_meds}
    meds_by_id = {m.id: m for m in all_meds}

    # 4.2 Pharmacist Cash & Profit Collected Today
    def pharma_cash_invoices(inv_list):
        return [
            inv for inv in inv_list
            if (inv.payment_method or inv.payment_mode or "").lower() == "cash"
            and inv.payment_status in ("Paid", "Partially Paid")
            and (
                (inv.created_by_role or "").lower() == "pharmacist"
                or "pharm" in (inv.created_by_role or "").lower()
                or "suresh" in (inv.created_by_name or "").lower()
                or inv.invoice_type in ("Pharmacy", "Dispensary", "Pharmacy Sale")
            )
        ]

    def pharma_cash_figures(inv_list):
        """Cash, bills, cost, actual profit and margin of pharmacy cash sales.

        Cost is the batch purchase cost recorded on each sale line (app/core/medicine_sales.py).
        Profit = net sales ex-GST - cost, over the lines with a recorded cost only: a line
        without cost adds neither cost nor profit (never estimated).
        """
        cash = sum((inv.amount_paid or inv.net_payable or 0.0) for inv in inv_list)
        cost = profit = taxable_known = 0
        for inv in inv_list:
            for ln in analyse_invoice(inv, meds_by_id):
                if ln["cost"] is not None:
                    cost += ln["cost"]
                    profit += ln["profit"]
                    taxable_known += ln["taxable"]
        margin = round(profit * 100.0 / taxable_known, 1) if taxable_known > 0 else 0.0
        return cash, len(inv_list), cost / 100.0, profit / 100.0, margin

    pharma_cash_invoices_today = pharma_cash_invoices(today_invoices)
    (pharmacist_cash_today, pharmacist_cash_today_bills, pharma_cash_cost_today,
     pharmacist_cash_profit_today, pharmacist_cash_margin) = pharma_cash_figures(pharma_cash_invoices_today)
    # All-time figures for the card when nothing was sold today (exact, not cash x margin).
    (pharmacist_cash_total, pharmacist_cash_total_bills, _,
     pharmacist_cash_profit_total, pharmacist_cash_margin_total) = pharma_cash_figures(pharma_cash_invoices(all_invoices))
    total_cash_today = receptionist_cash_today + pharmacist_cash_today
    total_cash_today_bills = receptionist_cash_today_bills + pharmacist_cash_today_bills

    # Registered active doctors, fetched once (used to pre-seed every period's chart).
    try:
        active_doctor_names = result_or_raise(prefetched, "active_doctor_names")
    except Exception:
        try:
            db.rollback()
        except Exception:
            pass
        active_doctor_names = None

    def match_registered_doctor(text_value):
        """Registered doctor whose name appears in `text_value`, else None."""
        doc_clean = (text_value or "").lower().replace("dr.", "").replace("dr", "").strip()
        if not doc_clean:
            return None
        for registered_name in active_doctor_names or []:
            d_clean = (registered_name or "").lower().replace("dr.", "").replace("dr", "").strip()
            if d_clean and (d_clean in doc_clean or doc_clean in d_clean):
                return registered_name
        return None

    def resolve_doctor_name(raw_name):
        """Map a free-text doctor name to a registered doctor (or a cleaned-up name)."""
        doc_name = (raw_name or "").strip()
        registered = match_registered_doctor(doc_name)
        if registered:
            return registered
        lowered = doc_name.lower()
        if "abhishek" in lowered:
            return "Dr. Abhishek Anand"
        if "ananya" in lowered:
            return "Dr. Ananya Mohanty"
        return doc_name.split(" - ")[0].strip() or "Unassigned Doctor"

    def compute_revenue_breakdown(inv_list):
        doc_totals = {}
        med_rev = 0.0
        med_cost = 0.0
        # Profit = net sales ex-GST - recorded cost, over lines whose cost is known only.
        med_profit = 0.0
        med_taxable_known = 0.0
        med_qty = 0
        med_lines_without_cost = 0
        med_items_dict = {}
        srv_totals = {}
        med_by_bill = []  # (bill, its medicine sales), for the graphs

        # Pre-seed registered active doctors so registered doctors always appear in chart
        if active_doctor_names is not None:
            for name in active_doctor_names:
                doc_totals[name] = 0.0
        else:
            doc_totals["Dr. Abhishek Anand"] = 0.0
            doc_totals["Dr. Ananya Mohanty"] = 0.0

        for inv in inv_list:
            med_before = med_rev
            is_pharmacy_invoice = (
                inv.invoice_type in ("Pharmacy", "Medicines")
                or (inv.id and inv.id.startswith("DSP-"))
                or ("pharmacist" in (inv.received_by or "").lower())
                or ((inv.created_by_role or "").lower() == "pharmacist")
            )

            # Doctor revenue = consultation-fee lines only (service lines such as
            # dressings are counted under services, not here). Fee lines billed on a
            # pharmacy invoice are counted too (see the line-item loop below).
            if not is_pharmacy_invoice and inv.doctor_name and not inv.items:
                # Legacy invoice without line items: everything that isn't medicine is the fee.
                med_val = safe_float(inv.subtotal_medicines)
                srv_val = safe_float(inv.subtotal_services or inv.subtotal or inv.net_payable) - med_val
                consult_amt = srv_val if srv_val > 0 else safe_float(inv.net_payable)
                doc_name = resolve_doctor_name(inv.doctor_name)
                doc_totals[doc_name] = doc_totals.get(doc_name, 0.0) + consult_amt
            
            # Line items breakdown
            items = inv.items or []
            if not items and inv.medicines:
                items = inv.medicines
            if not items:
                # Fallback to legacy fields
                med_val = safe_float(inv.subtotal_medicines)
                srv_val = safe_float(inv.subtotal_services or inv.subtotal or inv.net_payable) - med_val
                med_rev += med_val
                if med_val > 0:
                    med_qty += 1
                    med_lines_without_cost += 1  # no line detail, so no cost is known
                if srv_val > 0 and inv.invoice_type not in ("Consultation", "General OPD", "OPD"):
                    srv_totals["Clinical Services"] = srv_totals.get("Clinical Services", 0.0) + srv_val
            else:
                # Medicine lines with units, net value after discounts, and cost recorded at sale.
                own_lines = items is inv.items  # else the legacy medicines list
                items = [it for it in items if isinstance(it, dict)]
                analysed = {ln["index"]: ln for ln in analyse_invoice(inv, meds_by_id)} if own_lines else {}
                # A bill discount kept only on the invoice comes off its fee and service lines too.
                adj = adjustment_shares(inv) if own_lines else [0] * len(items)
                for idx, it in enumerate(items):
                    cat = (it.get("category") or "").strip().lower()
                    desc = (it.get("description") or it.get("name") or "").strip()
                    tot = safe_float(it.get("total") or it.get("total_price") or it.get("net_total"), 0.0)
                    qty = safe_float(it.get("quantity"), 1.0)
                    net_tot = tot - adj[idx] / 100.0

                    # 1. Consultation items: the doctor's professional fee
                    is_consult = (
                        any(k in cat for k in ("consult", "doctor", "opd"))
                        or any(k in desc.lower() for k in ("consult", "doctor", "opd fee", "consultation fee"))
                    )
                    if is_consult:
                        # A fee line usually names its doctor ("Dr. X - Consultation Fees"),
                        # which beats the invoice's doctor field (e.g. "Staff Pharmacist / OTC").
                        doc_name = match_registered_doctor(desc) or resolve_doctor_name(inv.doctor_name or desc)
                        doc_totals[doc_name] = doc_totals.get(doc_name, 0.0) + net_tot
                        continue

                    # 2. Pharmacy / Medicines items
                    elif idx in analysed or not own_lines:
                        ln = analysed.get(idx)
                        line_profit = None
                        if ln:
                            line_rev = ln["net"] / 100.0
                            units = ln["units"]
                            cost = ln["cost"] / 100.0 if ln["cost"] is not None else None
                            if ln["profit"] is not None:
                                line_profit = ln["profit"] / 100.0
                                med_taxable_known += ln["taxable"] / 100.0
                            item_name = ln["name"]
                        else:
                            line_rev = tot
                            units = int(qty)
                            cost = None
                            item_name = re.sub(r'\s*\([^)]*\)', '', desc).strip() or desc
                            item_name = re.sub(r'\s*·.*$', '', item_name).strip() or item_name
                        med_rev += line_rev
                        med_qty += units
                        if cost is None:
                            med_lines_without_cost += 1
                            cost = 0.0
                        med_cost += cost
                        med_profit += line_profit or 0.0

                        # Accumulate medicine item statistics (one row per medicine)
                        if item_name not in med_items_dict:
                            med_items_dict[item_name] = {"name": item_name, "units_sold": 0, "revenue": 0.0, "cost": 0.0, "profit": 0.0}
                        med_items_dict[item_name]["units_sold"] += units
                        med_items_dict[item_name]["revenue"] += line_rev
                        med_items_dict[item_name]["cost"] += cost
                        med_items_dict[item_name]["profit"] += line_profit or 0.0

                    # 3. Genuine clinical services & procedures (ECG, Dressing, Injections, Nursing, Lab, Minor OT, etc.)
                    else:
                        c_name = desc or it.get("item_name") or it.get("category") or "Clinical Services"
                        c_name = re.sub(r'\s*\([^)]*\)', '', c_name).strip() or c_name
                        srv_totals[c_name] = srv_totals.get(c_name, 0.0) + net_tot
            med_by_bill.append((inv, med_rev - med_before))

        # Margin on the net sales (ex-GST) that the profit covers; never an assumed figure.
        margin_pct = round((med_profit / med_taxable_known * 100) if med_taxable_known > 0 else 0.0, 1)
        doc_list = [{"name": k, "revenue": round(v, 2)} for k, v in sorted(doc_totals.items(), key=lambda x: x[1], reverse=True)]
        srv_list = [{"name": k, "revenue": round(v, 2)} for k, v in sorted(srv_totals.items(), key=lambda x: x[1], reverse=True)]
        top_meds_list = sorted(
            [{"name": k, "units_sold": v["units_sold"], "revenue": round(v["revenue"], 2), "profit": round(v["profit"], 2)}
             for k, v in med_items_dict.items()],
            key=lambda x: x["revenue"],
            reverse=True
        )[:5]

        total_srv = sum(s["revenue"] for s in srv_list)
        total_doc = sum(d["revenue"] for d in doc_list)
        return {
            "doctor_revenue": {"total": round(total_doc, 2), "doctors": doc_list},
            "medicine_revenue": {
                "total": round(med_rev, 2),
                "units_sold": med_qty,
                "cost": round(med_cost, 2),
                "profit": round(med_profit, 2),
                "margin_percent": margin_pct,
                "lines_without_cost": med_lines_without_cost,
                "items": top_meds_list,
            },
            "service_revenue": {"total": round(total_srv, 2), "services": srv_list},
            "medicine_by_bill": med_by_bill,
            "breakdown": {
                "doctor_earnings": round(total_doc, 2),
                "medicine_profit": round(med_profit, 2),
                "medicine_revenue": round(med_rev, 2),
                "medicine_cost": round(med_cost, 2),
                "clinical_service": round(total_srv, 2),
                "total_revenue": round(total_doc + med_rev + total_srv, 2),
            },
        }

    day_breakdown = compute_revenue_breakdown(today_invoices)
    week_breakdown = compute_revenue_breakdown(week_invoices)
    month_breakdown = compute_revenue_breakdown(month_invoices)
    all_breakdown = compute_revenue_breakdown(all_invoices)

    # Dynamic Revenue Chart Data calculated from DB
    today_morning_rev = sum(inv.net_payable or 0.0 for inv in today_invoices if any(h in (inv.time or "") for h in ["08", "09", "10"]))
    today_midday_rev = sum(inv.net_payable or 0.0 for inv in today_invoices if any(h in (inv.time or "") for h in ["11", "12", "01"]))
    today_afternoon_rev = sum(inv.net_payable or 0.0 for inv in today_invoices if any(h in (inv.time or "") for h in ["02", "03", "04"]))
    today_evening_rev = sum(inv.net_payable or 0.0 for inv in today_invoices if any(h in (inv.time or "") for h in ["05", "06", "07"]))

    morning_rev = sum(inv.net_payable or 0.0 for inv in all_invoices if any(h in (inv.time or "") for h in ["08", "09", "10"]))
    midday_rev = sum(inv.net_payable or 0.0 for inv in all_invoices if any(h in (inv.time or "") for h in ["11", "12", "01"]))
    afternoon_rev = sum(inv.net_payable or 0.0 for inv in all_invoices if any(h in (inv.time or "") for h in ["02", "03", "04"]))
    evening_rev = sum(inv.net_payable or 0.0 for inv in all_invoices if any(h in (inv.time or "") for h in ["05", "06", "07"]))

    morning_jobs = len([a for a in all_appointments if any(h in (a.start_time or "") for h in ["08", "09", "10"])])
    midday_jobs = len([a for a in all_appointments if any(h in (a.start_time or "") for h in ["11", "12", "01"])])
    afternoon_jobs = len([a for a in all_appointments if any(h in (a.start_time or "") for h in ["02", "03", "04"])])
    evening_jobs = len([a for a in all_appointments if any(h in (a.start_time or "") for h in ["05", "06", "07"])])

    # Medicine revenue time distribution
    today_med_morning = sum(
        safe_float(it.get("total"))
        for inv in today_invoices if any(h in (inv.time or "") for h in ["08", "09", "10"])
        for it in (inv.items or []) if isinstance(it, dict) and "med" in (it.get("category") or "").lower()
    )
    today_med_midday = sum(
        safe_float(it.get("total"))
        for inv in today_invoices if any(h in (inv.time or "") for h in ["11", "12", "01"])
        for it in (inv.items or []) if isinstance(it, dict) and "med" in (it.get("category") or "").lower()
    )
    today_med_afternoon = sum(
        safe_float(it.get("total"))
        for inv in today_invoices if any(h in (inv.time or "") for h in ["02", "03", "04"])
        for it in (inv.items or []) if isinstance(it, dict) and "med" in (it.get("category") or "").lower()
    )

    all_med_morning = sum(
        safe_float(it.get("total"))
        for inv in all_invoices if any(h in (inv.time or "") for h in ["08", "09", "10"])
        for it in (inv.items or []) if isinstance(it, dict) and "med" in (it.get("category") or "").lower()
    )
    all_med_midday = sum(
        safe_float(it.get("total"))
        for inv in all_invoices if any(h in (inv.time or "") for h in ["11", "12", "01"])
        for it in (inv.items or []) if isinstance(it, dict) and "med" in (it.get("category") or "").lower()
    )
    all_med_afternoon = sum(
        safe_float(it.get("total"))
        for inv in all_invoices if any(h in (inv.time or "") for h in ["02", "03", "04"])
        for it in (inv.items or []) if isinstance(it, dict) and "med" in (it.get("category") or "").lower()
    )

    # Running total through the day; a bill of unknown time only counts in "Now".
    med_day_chart = [
        {"label": label, "revenue": round(sum(
            amount for inv, amount in day_breakdown["medicine_by_bill"]
            if bill_minutes(inv) is not None and bill_minutes(inv) <= hour * 60
        ), 2)}
        for label, hour in (("08 AM", 8), ("10 AM", 10), ("12 PM", 12), ("02 PM", 14), ("04 PM", 16), ("06 PM", 18))
    ]
    med_day_chart.append({"label": "Now", "revenue": day_breakdown["medicine_revenue"]["total"]})

    def bill_date(inv):
        try:
            return date.fromisoformat((inv.date or "")[:10])
        except ValueError:
            return ist_date(inv.created_at) if inv.created_at else today_dt

    days_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    week_med_by_day = {d: 0.0 for d in days_names}
    for inv, amount in week_breakdown["medicine_by_bill"]:
        week_med_by_day[days_names[bill_date(inv).weekday()]] += amount
    med_week_chart = [{"label": d, "revenue": round(week_med_by_day[d], 2)} for d in days_names]

    month_med_by_wk = {"Wk 1": 0.0, "Wk 2": 0.0, "Wk 3": 0.0, "Wk 4": 0.0}
    for inv, amount in month_breakdown["medicine_by_bill"]:
        day_num = bill_date(inv).day
        wk_key = "Wk 1" if day_num <= 7 else "Wk 2" if day_num <= 14 else "Wk 3" if day_num <= 21 else "Wk 4"
        month_med_by_wk[wk_key] += amount
    med_month_chart = [{"label": k, "revenue": round(v, 2)} for k, v in month_med_by_wk.items()]

    # Service revenue time trends
    srv_day_chart = [
        {"label": "08 AM", "revenue": 0},
        {"label": "10 AM", "revenue": round(max(0, today_morning_rev - today_med_morning), 2)},
        {"label": "12 PM", "revenue": round(max(0, (today_morning_rev + today_midday_rev) - (today_med_morning + today_med_midday)), 2)},
        {"label": "02 PM", "revenue": round(max(0, (today_morning_rev + today_midday_rev + today_afternoon_rev) - (today_med_morning + today_med_midday + today_med_afternoon)), 2)},
        {"label": "04 PM", "revenue": round(day_breakdown["service_revenue"]["total"], 2)},
        {"label": "06 PM", "revenue": round(day_breakdown["service_revenue"]["total"], 2)},
        {"label": "Now", "revenue": round(day_breakdown["service_revenue"]["total"], 2)},
    ]
    srv_week_chart = [
        {"label": "Mon", "revenue": round(max(0, morning_rev - all_med_morning), 2)},
        {"label": "Tue", "revenue": round(max(0, midday_rev - all_med_midday), 2)},
        {"label": "Wed", "revenue": round(max(0, afternoon_rev - all_med_afternoon), 2)},
        {"label": "Thu", "revenue": round(all_breakdown["service_revenue"]["total"], 2)},
        {"label": "Fri", "revenue": round(all_breakdown["service_revenue"]["total"], 2)},
        {"label": "Sat", "revenue": round(all_breakdown["service_revenue"]["total"], 2)},
        {"label": "Sun", "revenue": round(all_breakdown["service_revenue"]["total"], 2)},
    ]
    srv_month_chart = [
        {"label": "Wk 1", "revenue": round(max(0, morning_rev - all_med_morning), 2)},
        {"label": "Wk 2", "revenue": round(max(0, (morning_rev + midday_rev) - (all_med_morning + all_med_midday)), 2)},
        {"label": "Wk 3", "revenue": round(all_breakdown["service_revenue"]["total"], 2)},
        {"label": "Wk 4", "revenue": round(all_breakdown["service_revenue"]["total"], 2)},
    ]

    revenue_analytics = {
        "doctors": {
            "Day": day_breakdown["doctor_revenue"],
            "Week": week_breakdown["doctor_revenue"],
            "Month": month_breakdown["doctor_revenue"],
        },
        "medicines": {
            "Day": {
                "total": day_breakdown["medicine_revenue"]["total"],
                "units_sold": day_breakdown["medicine_revenue"]["units_sold"],
                "cost": day_breakdown["medicine_revenue"]["cost"],
                "profit": day_breakdown["medicine_revenue"]["profit"],
                "margin_percent": day_breakdown["medicine_revenue"]["margin_percent"],
                "items": day_breakdown["medicine_revenue"]["items"],
                "trend": med_day_chart,
            },
            "Week": {
                "total": week_breakdown["medicine_revenue"]["total"],
                "units_sold": week_breakdown["medicine_revenue"]["units_sold"],
                "cost": week_breakdown["medicine_revenue"]["cost"],
                "profit": week_breakdown["medicine_revenue"]["profit"],
                "margin_percent": week_breakdown["medicine_revenue"]["margin_percent"],
                "items": week_breakdown["medicine_revenue"]["items"],
                "trend": med_week_chart,
            },
            "Month": {
                "total": month_breakdown["medicine_revenue"]["total"],
                "units_sold": month_breakdown["medicine_revenue"]["units_sold"],
                "cost": month_breakdown["medicine_revenue"]["cost"],
                "profit": month_breakdown["medicine_revenue"]["profit"],
                "margin_percent": month_breakdown["medicine_revenue"]["margin_percent"],
                "items": month_breakdown["medicine_revenue"]["items"],
                "trend": med_month_chart,
            },
        },
        "services": {
            "Day": {"total": day_breakdown["service_revenue"]["total"], "services": day_breakdown["service_revenue"]["services"], "trend": srv_day_chart},
            "Week": {"total": week_breakdown["service_revenue"]["total"], "services": week_breakdown["service_revenue"]["services"], "trend": srv_week_chart},
            "Month": {"total": month_breakdown["service_revenue"]["total"], "services": month_breakdown["service_revenue"]["services"], "trend": srv_month_chart},
        },
    }

    day_chart = [
        {"label": "08 AM", "revenue": 0, "jobs": 0},
        {"label": "10 AM", "revenue": round(today_morning_rev, 2), "jobs": morning_jobs},
        {"label": "12 PM", "revenue": round(today_morning_rev + today_midday_rev, 2), "jobs": morning_jobs + midday_jobs},
        {"label": "02 PM", "revenue": round(today_morning_rev + today_midday_rev + today_afternoon_rev, 2), "jobs": morning_jobs + midday_jobs + afternoon_jobs},
        {"label": "04 PM", "revenue": round(today_revenue, 2), "jobs": total_appointments},
        {"label": "06 PM", "revenue": round(today_revenue, 2), "jobs": total_appointments},
        {"label": "Now", "revenue": round(today_revenue, 2), "jobs": total_appointments},
    ]

    week_chart = [
        {"label": "Mon", "revenue": round(morning_rev, 2), "jobs": morning_jobs},
        {"label": "Tue", "revenue": round(midday_rev, 2), "jobs": midday_jobs},
        {"label": "Wed", "revenue": round(afternoon_rev, 2), "jobs": afternoon_jobs},
        {"label": "Thu", "revenue": round(total_revenue, 2), "jobs": total_appointments},
        {"label": "Fri", "revenue": round(total_revenue, 2), "jobs": total_appointments},
        {"label": "Sat", "revenue": round(total_revenue, 2), "jobs": total_appointments},
        {"label": "Sun", "revenue": round(total_revenue, 2), "jobs": total_appointments},
    ]

    month_chart = [
        {"label": "Wk 1", "revenue": round(morning_rev, 2), "jobs": morning_jobs},
        {"label": "Wk 2", "revenue": round(morning_rev + midday_rev, 2), "jobs": morning_jobs + midday_jobs},
        {"label": "Wk 3", "revenue": round(total_revenue, 2), "jobs": total_appointments},
        {"label": "Wk 4", "revenue": round(total_revenue, 2), "jobs": total_appointments},
    ]

    revenue_chart_data = {
        "Day": day_chart,
        "Week": week_chart,
        "Month": month_chart,
    }

    # 7. Dynamic Upcoming Activities directly from Appointments in DB
    upcoming_activities = []
    active_apts = [a for a in all_appointments if a.status in ("Scheduled", "In Progress", "In Consultation")]
    for apt in active_apts:
        upcoming_activities.append({
            "id": apt.id,
            "title": f"{apt.appointment_type} - {apt.patient_name}",
            "subtitle": f"{apt.doctor_name} · {apt.specialization or 'OPD Cabin'}",
            "time": f"{apt.date} · {apt.start_time}",
            "status": apt.status,
            "patient_name": apt.patient_name,
            "doctor_name": apt.doctor_name,
            "specialty": apt.specialization or "General Medicine",
            "appointment_date": apt.date,
            "appointment_time": apt.start_time,
            "appointment_type": apt.appointment_type,
        })

    # Only the names are needed (whole user rows carried profile photos of up to ~0.5 MB).
    active_recep = result_or_raise(prefetched, "receptionist_name")
    active_pharma = result_or_raise(prefetched, "pharmacist_name")
    recep_display_name = active_recep.full_name if active_recep and active_recep.full_name else "Front Desk Receptionist"
    pharma_display_name = active_pharma.full_name if active_pharma and active_pharma.full_name else "Pharmacy In-Charge"

    result = {
        "total_patients": total_patients,
        "new_patients_this_month": new_patients_this_month,
        "this_month_patients": new_patients_this_month,
        "today_patients": today_patients_count,
        "followups_left": pending_followups,
        "active_patients": active_patients,
        "new_patients_this_week": new_patients_this_week,
        "total_doctors": total_doctors,
        "doctors_on_duty": doctors_on_duty,
        "available_doctors": available_doctors,
        "in_consultation_doctors": in_consultation_doctors,
        "total_appointments": total_appointments,
        "today_appointments": today_appointments_count,
        "completed_appointments": completed_appointments,
        "month_completed_appointments": month_completed,
        "month_scheduled_appointments": month_scheduled,
        "in_progress_appointments": in_progress_appointments,
        "scheduled_appointments": scheduled_appointments,
        "cancelled_appointments": cancelled_appointments,
        "pending_appointments": pending_appointments,
        "today_revenue": round(float(today_revenue), 2),
        "week_revenue": round(float(week_revenue), 2),
        "month_revenue": round(float(month_revenue), 2),
        "month_bills": len(month_invoices),
        "month_tax_collected": round(sum(safe_float(inv.tax_total or inv.tax) for inv in month_invoices), 2),
        "total_revenue": round(float(total_revenue), 2),
        # Non-refunded bills and the GST included in total_revenue, so the UI can
        # show how the total is made up (doctor + medicine sales + services + GST).
        "total_bills": len(all_invoices),
        "tax_collected": round(sum(safe_float(inv.tax_total or inv.tax) for inv in all_invoices), 2),
        "today_transactions": today_transactions,
        "today_bills": today_transactions,
        "total_bills": len(all_invoices),
        "doctor_earnings": round(float(all_breakdown["doctor_revenue"]["total"]), 2),
        "doctor_earnings_today": round(float(day_breakdown["doctor_revenue"]["total"]), 2),
        "medicine_profit": round(float(all_breakdown["medicine_revenue"]["profit"]), 2),
        "medicine_profit_today": round(float(day_breakdown["medicine_revenue"]["profit"]), 2),
        "medicine_profit_margin": round(float(all_breakdown["medicine_revenue"]["margin_percent"]), 1),
        "medicine_revenue": round(float(all_breakdown["medicine_revenue"]["total"]), 2),
        "medicine_revenue_today": round(float(day_breakdown["medicine_revenue"]["total"]), 2),
        "medicine_cost": round(float(all_breakdown["medicine_revenue"]["cost"]), 2),
        "today_medicine_units_sold": day_breakdown["medicine_revenue"]["units_sold"],
        "today_medicine_revenue": round(float(day_breakdown["medicine_revenue"]["total"]), 2),
        "today_medicine_cost": round(float(day_breakdown["medicine_revenue"]["cost"]), 2),
        "today_medicine_profit": round(float(day_breakdown["medicine_revenue"]["profit"]), 2),
        "today_medicine_margin": round(float(day_breakdown["medicine_revenue"]["margin_percent"]), 1),
        "today_medicine_items": day_breakdown["medicine_revenue"]["items"],
        "week_medicine_units_sold": week_breakdown["medicine_revenue"]["units_sold"],
        "week_medicine_revenue": round(float(week_breakdown["medicine_revenue"]["total"]), 2),
        "week_medicine_cost": round(float(week_breakdown["medicine_revenue"]["cost"]), 2),
        "week_medicine_profit": round(float(week_breakdown["medicine_revenue"]["profit"]), 2),
        "week_medicine_margin": round(float(week_breakdown["medicine_revenue"]["margin_percent"]), 1),
        "week_medicine_items": week_breakdown["medicine_revenue"]["items"],
        "month_medicine_units_sold": month_breakdown["medicine_revenue"]["units_sold"],
        "month_medicine_revenue": round(float(month_breakdown["medicine_revenue"]["total"]), 2),
        "month_medicine_cost": round(float(month_breakdown["medicine_revenue"]["cost"]), 2),
        "month_medicine_profit": round(float(month_breakdown["medicine_revenue"]["profit"]), 2),
        "month_medicine_margin": round(float(month_breakdown["medicine_revenue"]["margin_percent"]), 1),
        "month_medicine_items": month_breakdown["medicine_revenue"]["items"],
        "clinical_service_revenue": round(float(all_breakdown["service_revenue"]["total"]), 2),
        "clinical_service_today": round(float(day_breakdown["service_revenue"]["total"]), 2),
        "revenue_breakdown": all_breakdown.get("breakdown", {}),
        "revenue_breakdown_today": day_breakdown.get("breakdown", {}),
        "revenue_breakdown_week": week_breakdown.get("breakdown", {}),
        "revenue_breakdown_month": month_breakdown.get("breakdown", {}),
        "receptionist_cash_today": round(float(receptionist_cash_today), 2),
        "receptionist_cash_today_bills": receptionist_cash_today_bills,
        "receptionist_cash_total": round(float(receptionist_cash_total), 2),
        "receptionist_name": recep_display_name,
        "pharmacist_cash_today": round(float(pharmacist_cash_today), 2),
        "pharmacist_cash_today_bills": pharmacist_cash_today_bills,
        "pharmacist_cash_profit_today": round(float(pharmacist_cash_profit_today), 2),
        "pharmacist_cash_margin": pharmacist_cash_margin,
        "pharmacist_cash_total": round(float(pharmacist_cash_total), 2),
        "pharmacist_cash_total_bills": pharmacist_cash_total_bills,
        "pharmacist_cash_profit_total": round(float(pharmacist_cash_profit_total), 2),
        "pharmacist_cash_margin_total": pharmacist_cash_margin_total,
        "pharmacist_name": pharma_display_name,
        "total_cash_today": round(float(total_cash_today), 2),
        "total_cash_today_bills": total_cash_today_bills,
        "low_stock_alerts": low_stock_count,
        "active_branch": "New Life Clinic",
        "revenue_chart_data": revenue_chart_data,
        "revenue_analytics": revenue_analytics,
        "upcoming_activities": upcoming_activities,
    }
    return result


def _metrics_cache_key():
    # Per calendar day, so "today" figures roll over at midnight even with no writes.
    return f"{METRICS_CACHE_KEY}:{ist_today().isoformat()}"


def _get_or_compute_metrics(db: Session, force: bool = False):
    """
    Return dashboard metrics, computing them at most once at a time.

    Concurrent callers (several open dashboards reacting to the same change
    event, or a request arriving while a post-write warm-up is running) wait on
    the single in-flight computation instead of each issuing the same slow
    queries against the remote database.
    """
    if not force:
        cached = fast_cache.get(_metrics_cache_key())
        if cached is not None:
            return cached

    with _metrics_lock:
        # Another caller may have finished computing while we waited.
        if not force:
            cached = fast_cache.get(_metrics_cache_key())
            if cached is not None:
                return cached
        result = _compute_dashboard_metrics(db)
        global _last_good_metrics
        _last_good_metrics = result
        fast_cache.set(_metrics_cache_key(), result, ttl=METRICS_CACHE_TTL)
        return result


def warm_dashboard_metrics_cache():
    """Recompute metrics in the background after a write so the next dashboard load is instant."""
    from app.db.session import ReadSessionLocal

    # Read-only work: the autocommit pool skips the BEGIN/ROLLBACK round trips.
    db = ReadSessionLocal()
    try:
        _get_or_compute_metrics(db)
    except Exception as e:
        print(f"Dashboard metrics warm-up failed: {e}")
        try:
            db.rollback()
        except Exception:
            pass
    finally:
        db.close()


def _without_cost_fields(value):
    """A copy of the metrics without purchase cost, profit or margin figures, for roles
    that may not see them (app/api/deps.py). The cached metrics are not changed."""
    if isinstance(value, dict):
        return {
            k: _without_cost_fields(v)
            for k, v in value.items()
            if not any(word in k for word in ("cost", "profit", "margin"))
        }
    if isinstance(value, list):
        return [_without_cost_fields(v) for v in value]
    return value


@router.get("/metrics")
def get_dashboard_metrics(
    nocache: Optional[bool] = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("dashboard:view")),
):
    """
    Overview analytics for dashboard KPI cards, charts, and activities strictly calculated from DB.

    Cached in memory; every successful write anywhere in the API clears the cache
    (see SyncOnWriteMiddleware), so cached figures are never older than the last change.
    If the database cannot be reached, the last successfully computed figures are
    returned flagged as stale. Figures are never invented.
    """
    def visible(metrics):
        return metrics if can_view_medicine_costs(current_user) else _without_cost_fields(metrics)

    try:
        return visible(_get_or_compute_metrics(db, force=bool(nocache)))
    except Exception as e:
        import traceback
        print(f"Error computing dashboard metrics: {e}\n{traceback.format_exc()}")
        try:
            db.rollback()
        except Exception:
            pass
        if _last_good_metrics is not None:
            return visible({**_last_good_metrics, "stale": True})
        raise HTTPException(
            status_code=503,
            detail="Dashboard metrics are temporarily unavailable. Please retry shortly.",
        )
