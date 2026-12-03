from typing import List, Optional, Dict, Any
from datetime import datetime, date
import time
import re
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_, func, desc

from app.db.session import get_db
from app.models.billing import Invoice, Payment
from app.models.clinic_setting import InvoiceLayoutSetting
from app.models.service import ClinicalService
from app.models.pharmacy import Medicine, MedicineBatch, StockMovement
from app.models.patient import Patient
from app.models.auth import User
from app.api.deps import require_permission, get_current_user
from app.api.v1.endpoints.patients import generate_daily_patient_id
from app.api.v1.endpoints.pharmacy import _enrich_medicine, _calculate_strips_multiplier
from app.core.cache import fast_cache
from app.schemas.billing import (
    InvoiceCreate,
    InvoiceUpdate,
    InvoiceResponse,
    PaymentCreate,
    PaymentResponse,
    CancelInvoiceRequest,
    RefundInvoiceRequest,
    BillingAnalyticsResponse,
    InvoiceLayoutSettingBase,
    InvoiceLayoutSettingUpdate,
    InvoiceLayoutSettingResponse,
)

router = APIRouter()


def format_invoice(inv: Invoice) -> Dict[str, Any]:
    """Helper to convert Invoice ORM model to dictionary with both camelCase and snake_case."""
    total_val = inv.total if inv.total is not None and inv.total > 0 else (inv.net_payable or 0.0)
    subtotal_val = inv.subtotal if inv.subtotal is not None and inv.subtotal > 0 else (inv.gross_total or total_val)
    amount_paid_val = inv.amount_paid if inv.amount_paid is not None else 0.0
    balance_due_val = inv.balance_due if inv.balance_due is not None else max(0.0, total_val - amount_paid_val)
    status_val = inv.payment_status or "Paid"
    method_val = inv.payment_method or inv.payment_mode or "Cash"

    # Default items if empty
    items = inv.items or []
    if not items:
        if inv.services:
            for s in inv.services:
                if isinstance(s, dict):
                    items.append({
                        "id": s.get("service_id") or f"SRV-{int(time.time()*1000)}",
                        "description": s.get("name") or "Clinical Service",
                        "category": "Consultation",
                        "quantity": s.get("quantity") or 1,
                        "unitPrice": s.get("rate") or 0.0,
                        "unit_price": s.get("rate") or 0.0,
                        "discount": 0.0,
                        "discount_percent": 0.0,
                        "total": s.get("total") or 0.0,
                    })
                elif isinstance(s, str):
                    items.append({
                        "id": f"SRV-{int(time.time()*1000)}",
                        "description": s,
                        "category": "Consultation",
                        "quantity": 1,
                        "unitPrice": 0.0,
                        "unit_price": 0.0,
                        "discount": 0.0,
                        "discount_percent": 0.0,
                        "total": 0.0,
                    })
        if inv.medicines:
            for m in inv.medicines:
                if isinstance(m, dict):
                    items.append({
                        "id": m.get("medicine_id") or f"MED-{int(time.time()*1000)}",
                        "description": m.get("name") or "Medicine",
                        "category": "Medicines",
                        "quantity": m.get("quantity") or 1,
                        "unitPrice": m.get("unit_price") or 0.0,
                        "unit_price": m.get("unit_price") or 0.0,
                        "discount": m.get("discount_amount") or 0.0,
                        "discount_percent": m.get("discount_percent") or 0.0,
                        "total": m.get("net_total") or 0.0,
                    })
                elif isinstance(m, str):
                    items.append({
                        "id": f"MED-{int(time.time()*1000)}",
                        "description": m,
                        "category": "Medicines",
                        "quantity": 1,
                        "unitPrice": 0.0,
                        "unit_price": 0.0,
                        "discount": 0.0,
                        "discount_percent": 0.0,
                        "total": 0.0,
                    })

    # Normalize services and medicines to list of dicts
    formatted_services = []
    for s in (inv.services or []):
        if isinstance(s, dict):
            formatted_services.append(s)
        elif isinstance(s, str):
            formatted_services.append({"name": s, "quantity": 1, "rate": 0.0, "total": 0.0})

    formatted_medicines = []
    for m in (inv.medicines or []):
        if isinstance(m, dict):
            formatted_medicines.append(m)
        elif isinstance(m, str):
            formatted_medicines.append({"name": m, "quantity": 1, "unit_price": 0.0, "net_total": 0.0})

    summary_service = inv.summary_service
    if not summary_service and items:
        summary_service = items[0].get("description") or "Clinical Consultation"

    summary_items = inv.summary_items
    if not summary_items and items:
        has_meds = any(it.get("category") in ("Medicines", "Pharmacy") for it in items)
        med_suffix = " (incl. Medicines)" if has_meds else ""
        summary_items = f"{len(items)} items{med_suffix}"

    return {
        "id": inv.id,
        "invoice_number": inv.invoice_number,
        "invoiceNumber": inv.invoice_number,
        "date": inv.date,
        "time": inv.time or "10:30 AM",
        "due_date": inv.due_date or inv.date,
        "dueDate": inv.due_date or inv.date,
        "invoice_type": inv.invoice_type or "Consultation",
        "invoiceType": inv.invoice_type or "Consultation",
        "patient_id": inv.patient_id,
        "patientId": inv.patient_id,
        "patient_name": inv.patient_name,
        "patientName": inv.patient_name,
        "patient_phone": inv.patient_phone,
        "patientPhone": inv.patient_phone,
        "doctor_id": inv.doctor_id,
        "doctorId": inv.doctor_id,
        "doctor_name": inv.doctor_name,
        "doctorName": inv.doctor_name,
        "doctor_specialty": inv.doctor_specialty or "General OPD",
        "doctorSpecialty": inv.doctor_specialty or "General OPD",
        "items": items,
        "services": formatted_services,
        "medicines": formatted_medicines,
        "subtotal": subtotal_val,
        "discount": inv.discount or 0.0,
        "tax_percentage": inv.tax_percentage or 0.0,
        "taxPercentage": inv.tax_percentage or 0.0,
        "tax": inv.tax or inv.tax_total or 0.0,
        "total": total_val,
        "gross_total": inv.gross_total or subtotal_val,
        "tax_total": inv.tax_total or inv.tax or 0.0,
        "net_payable": total_val,
        "amount_paid": amount_paid_val,
        "amountPaid": amount_paid_val,
        "balance_due": balance_due_val,
        "balanceDue": balance_due_val,
        "payment_mode": method_val,
        "paymentMethod": method_val,
        "payment_method": method_val,
        "payment_status": status_val,
        "status": status_val,
        "transaction_reference": inv.transaction_reference,
        "transactionReference": inv.transaction_reference,
        "payment_date": inv.payment_date or inv.date,
        "summary_service": summary_service,
        "summary_items": summary_items,
        "notes": inv.notes,
        "stock_deducted": getattr(inv, "stock_deducted", False) or False,
        "created_by_id": getattr(inv, "created_by_id", None),
        "created_by_name": getattr(inv, "created_by_name", None) or "Kavita Sen",
        "created_by_role": getattr(inv, "created_by_role", None) or "receptionist",
        "received_by": getattr(inv, "received_by", None) or (f"{getattr(inv, 'created_by_name', None) or 'Kavita Sen'} (Receptionist)"),
        "receivedBy": getattr(inv, "received_by", None) or (f"{getattr(inv, 'created_by_name', None) or 'Kavita Sen'} (Receptionist)"),
        "created_at": inv.created_at,
    }


def format_payment(pay: Payment) -> Dict[str, Any]:
    """Helper to convert Payment ORM model to dictionary."""
    return {
        "id": pay.id,
        "invoiceId": pay.invoice_id,
        "invoiceNumber": pay.invoice_number,
        "patientId": pay.patient_id,
        "patientName": pay.patient_name,
        "amount": pay.amount,
        "method": pay.method,
        "transactionReference": pay.transaction_reference,
        "date": pay.date,
        "time": pay.time or "10:30 AM",
        "status": pay.status,
        "timeAgo": "Just now",
        "notes": pay.notes,
        "createdById": getattr(pay, "created_by_id", None),
        "createdByName": getattr(pay, "created_by_name", None) or "Kavita Sen",
        "createdByRole": getattr(pay, "created_by_role", None) or "receptionist",
        "receivedBy": getattr(pay, "received_by", None) or (f"{getattr(pay, 'created_by_name', None) or 'Kavita Sen'} (Receptionist)"),
        "createdAt": pay.created_at,
    }


@router.get("", response_model=List[InvoiceResponse])
@router.get("/", response_model=List[InvoiceResponse])
def get_invoices(
    date: Optional[str] = Query(None, description="Filter by exact date"),
    from_date: Optional[str] = Query(None, description="Filter from date"),
    to_date: Optional[str] = Query(None, description="Filter to date"),
    patient_name: Optional[str] = Query(None, description="Search by patient name"),
    payment_status: Optional[str] = Query(None, description="Filter by payment status"),
    invoice_type: Optional[str] = Query(None, description="Filter by invoice type"),
    search: Optional[str] = Query(None, description="General search keyword"),
    limit: int = Query(1000, ge=1, le=2000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:view")),
):
    """
    List billing invoices with rich date, patient, status, and text search filters.
    Strict role isolation:
    - Pharmacist ONLY sees Pharmacy/Medicines invoices; receptionist bills/invoices are NEVER returned.
    - Receptionist and non-super-admin staff NEVER see Pharmacy invoices.
    - Super Admin can see all invoices.
    """
    user_role = (current_user.role or "").lower() if current_user else ""
    is_super = getattr(current_user, "is_super_admin", False) or user_role in ("super_admin", "admin")

    cache_key = f"billing:invoices:{current_user.id}:{user_role}:{date}:{from_date}:{to_date}:{patient_name}:{payment_status}:{invoice_type}:{search}:{limit}:{offset}"
    cached = fast_cache.get(cache_key)
    if cached is not None:
        return cached

    query = db.query(Invoice)

    # Role-based separation
    if user_role == "pharmacist":
        # Pharmacist ONLY sees Pharmacy/Medicines and invoices created by pharmacist.
        # Receptionist bills and doctor consultation invoices are strictly excluded.
        query = query.filter(
            or_(
                Invoice.invoice_type.in_(["Pharmacy", "Medicines"]),
                Invoice.created_by_role == "pharmacist",
                Invoice.received_by.ilike("%Pharmacist%"),
            )
        ).filter(
            or_(Invoice.created_by_role.is_(None), Invoice.created_by_role != "receptionist"),
            Invoice.invoice_type != "Consultation",
        )
    elif user_role == "receptionist":
        # Receptionist ONLY sees Receptionist / Front Desk / Consultation bills.
        # Pharmacist bills and invoices are strictly excluded.
        query = query.filter(
            Invoice.invoice_type.notin_(["Pharmacy", "Medicines"]),
            or_(Invoice.created_by_role.is_(None), Invoice.created_by_role != "pharmacist"),
            ~Invoice.received_by.ilike("%Pharmacist%"),
        )
    elif user_role == "doctor":
        # Doctor can see their own specific personalized bills billed by the receptionist
        doc_id = getattr(current_user, "doctor_id", None)
        doc_name = getattr(current_user, "full_name", "") or getattr(current_user, "username", "")
        clean_name = doc_name.replace("Dr.", "").replace("Dr", "").strip()

        doc_filters = []
        if doc_id:
            doc_filters.append(Invoice.doctor_id == doc_id)
        if clean_name:
            doc_filters.append(Invoice.doctor_name.ilike(f"%{clean_name}%"))
        if not doc_filters:
            doc_filters.append(Invoice.doctor_name.ilike(f"%{doc_name}%"))

        query = query.filter(
            or_(*doc_filters),
            Invoice.invoice_type.notin_(["Pharmacy", "Medicines"]),
            or_(Invoice.created_by_role.is_(None), Invoice.created_by_role != "pharmacist"),
        )
    elif not is_super:
        # Other non-super-admin roles cannot see receptionist or pharmacist bills.
        # Receptionist bills are only seen by Receptionist and Super Admin.
        # Pharmacist bills are only seen by Pharmacist and Super Admin.
        query = query.filter(
            Invoice.invoice_type.notin_(["Pharmacy", "Medicines", "Consultation"]),
            or_(Invoice.created_by_role.is_(None), Invoice.created_by_role.notin_(["pharmacist", "receptionist"])),
            ~Invoice.received_by.ilike("%Pharmacist%"),
            ~Invoice.received_by.ilike("%Receptionist%"),
        )

    if date:
        query = query.filter(Invoice.date == date)
    if from_date:
        query = query.filter(Invoice.date >= from_date)
    if to_date:
        query = query.filter(Invoice.date <= to_date)

    if patient_name:
        query = query.filter(Invoice.patient_name.ilike(f"%{patient_name}%"))

    if payment_status and payment_status != "ALL":
        if payment_status == "Pending":
            query = query.filter(or_(Invoice.payment_status == "Pending", Invoice.payment_status == "Partially Paid"))
        else:
            query = query.filter(Invoice.payment_status == payment_status)

    if invoice_type and invoice_type != "ALL":
        query = query.filter(Invoice.invoice_type == invoice_type)

    if search:
        s = f"%{search}%"
        query = query.filter(
            or_(
                Invoice.invoice_number.ilike(s),
                Invoice.patient_name.ilike(s),
                Invoice.patient_phone.ilike(s),
            )
        )

    invoices = query.order_by(Invoice.created_at.desc()).offset(offset).limit(limit).all()
    results = [format_invoice(inv) for inv in invoices]
    fast_cache.set(cache_key, results, ttl=60.0)
    return results


@router.get("/analytics", response_model=BillingAnalyticsResponse)
def get_billing_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:view")),
):
    """
    Compute live billing metrics and payment method distributions directly from PostgreSQL.
    Strict role isolation:
    - Pharmacist metrics strictly scoped to Pharmacy/Medicines invoices.
    - Receptionist metrics strictly scoped to Receptionist/Consultation invoices.
    - Super Admin metrics aggregated across the whole clinic.
    """
    user_role = (current_user.role or "").lower() if current_user else ""
    is_super = getattr(current_user, "is_super_admin", False) or user_role in ("super_admin", "admin")

    cache_key = f"billing:analytics:{current_user.id}:{user_role}"
    cached = fast_cache.get(cache_key)
    if cached is not None:
        return cached

    invoices = db.query(Invoice).all()
    if user_role == "pharmacist":
        invoices = [
            i for i in invoices
            if (i.invoice_type in ("Pharmacy", "Medicines") or i.created_by_role == "pharmacist" or "Pharmacist" in (i.received_by or ""))
            and i.created_by_role != "receptionist"
            and i.invoice_type != "Consultation"
        ]
    elif user_role == "receptionist":
        invoices = [
            i for i in invoices
            if i.invoice_type not in ("Pharmacy", "Medicines")
            and i.created_by_role != "pharmacist"
            and "Pharmacist" not in (i.received_by or "")
        ]
    elif user_role == "doctor":
        doc_id = getattr(current_user, "doctor_id", None)
        doc_name = getattr(current_user, "full_name", "") or getattr(current_user, "username", "")
        clean_name = doc_name.replace("Dr.", "").replace("Dr", "").strip().lower()
        invoices = [
            i for i in invoices
            if i.invoice_type not in ("Pharmacy", "Medicines")
            and (i.created_by_role or "").lower() != "pharmacist"
            and "Pharmacist" not in (i.received_by or "")
            and (
                (doc_id and (i.doctor_id or "") == doc_id)
                or (clean_name and clean_name in (i.doctor_name or "").lower())
            )
        ]
    elif not is_super:
        invoices = [
            i for i in invoices
            if i.invoice_type not in ("Pharmacy", "Medicines", "Consultation")
            and i.created_by_role not in ("pharmacist", "receptionist")
            and "Pharmacist" not in (i.received_by or "")
            and "Receptionist" not in (i.received_by or "")
        ]

    allowed_inv_ids = {i.id for i in invoices}
    payments = [p for p in db.query(Payment).all() if p.invoice_id in allowed_inv_ids]

    total_invoices_count = len(invoices)
    paid_invoices = [i for i in invoices if i.payment_status == "Paid"]
    paid_count = len(paid_invoices)
    paid_percent = round((paid_count / total_invoices_count) * 100) if total_invoices_count > 0 else 0

    # Total revenue from payments or amount_paid
    total_rev_payments = sum(p.amount for p in payments if p.status == "Completed")
    total_rev_invoices = sum(i.amount_paid or i.total or 0.0 for i in invoices if i.payment_status in ("Paid", "Partially Paid"))
    total_revenue = max(total_rev_payments, total_rev_invoices)

    pending_invoices = [i for i in invoices if i.payment_status in ("Pending", "Partially Paid")]
    pending_count = len(pending_invoices)
    pending_amount = sum(i.balance_due or (i.total - (i.amount_paid or 0.0)) for i in pending_invoices)

    cancelled_refunded = [i for i in invoices if i.payment_status in ("Cancelled", "Refunded")]
    cancelled_refunded_count = len(cancelled_refunded)
    refunded_amount = sum(i.total for i in invoices if i.payment_status == "Refunded")

    # Payment Methods breakdown
    method_counts: Dict[str, float] = {"UPI": 0.0, "Cash": 0.0, "Card": 0.0, "Bank Transfer": 0.0, "Others": 0.0}
    if payments:
        for p in payments:
            if p.status == "Completed":
                m = p.method or "UPI"
                if m in method_counts:
                    method_counts[m] += p.amount
                else:
                    method_counts["Others"] += p.amount
    else:
        for i in paid_invoices:
            m = i.payment_method or i.payment_mode or "Cash"
            amt = i.amount_paid or i.total or 0.0
            if m in method_counts:
                method_counts[m] += amt
            else:
                method_counts["Others"] += amt

    total_method_vol = sum(method_counts.values())
    method_colors = {
        "UPI": "#087E80",
        "Cash": "#3B82F6",
        "Card": "#8B5CF6",
        "Bank Transfer": "#38BDF8",
        "Others": "#94A3B8",
    }
    method_icons = {
        "UPI": "QrCode",
        "Cash": "Banknote",
        "Card": "CreditCard",
        "Bank Transfer": "Building",
        "Others": "MoreHorizontal",
    }

    payment_methods_list = []
    for k, v in method_counts.items():
        pct = round((v / total_method_vol) * 100) if total_method_vol > 0 else 0
        payment_methods_list.append({
            "id": k.lower().replace(" ", "_"),
            "name": k,
            "percentage": pct,
            "amount": v,
            "color": method_colors.get(k, "#64748B"),
            "enabled": True,
            "iconName": method_icons.get(k, "CreditCard"),
        })

    now = datetime.now()
    cur_year = now.year
    cur_month = now.month

    total_revenue_month = 0.0
    doctors_revenue = 0.0
    medicine_revenue = 0.0
    medicine_cost = 0.0
    clinic_services_revenue = 0.0

    all_med_records = db.query(Medicine).all()
    med_cost_map = {m.name.lower().strip(): float(m.cost_price or m.purchase_price or (float(m.selling_price or m.mrp or 0.0) * 0.70)) for m in all_med_records}

    for inv in invoices:
        if inv.payment_status in ("Paid", "Partially Paid"):
            paid_amt = inv.amount_paid if inv.amount_paid is not None else (inv.total or 0.0)

            # Month check
            inv_date = inv.date or ""
            is_month = False
            try:
                if "-" in inv_date:
                    parts = inv_date.split("-")
                    if len(parts) == 3 and int(parts[0]) == cur_year and int(parts[1]) == cur_month:
                        is_month = True
                elif "/" in inv_date:
                    parts = inv_date.split("/")
                    if len(parts) == 3 and int(parts[2]) == cur_year and int(parts[1]) == cur_month:
                        is_month = True
            except Exception:
                is_month = True
            if is_month:
                total_revenue_month += paid_amt

            # Revenue breakdown
            sub_med = inv.subtotal_medicines or 0.0
            sub_srv = inv.subtotal_services or 0.0

            if inv.items:
                med_items_sum = 0.0
                for it in inv.items:
                    cat = str(it.get("category", "")).lower()
                    if "med" in cat or "pharm" in cat:
                        tot = float(it.get("total", 0.0) or (float(it.get("unit_price") or it.get("unitPrice") or 0.0) * float(it.get("quantity") or 1)))
                        qty = float(it.get("quantity") or 1.0)
                        med_items_sum += tot
                        desc = str(it.get("description", "")).lower().strip()
                        matched_cost = None
                        for mn, mc in med_cost_map.items():
                            if mn in desc or desc in mn:
                                matched_cost = mc * qty
                                break
                        medicine_cost += (matched_cost if matched_cost is not None else (tot * 0.70))

                doc_items_sum = sum(
                    float(it.get("total", 0.0) or (float(it.get("unit_price") or it.get("unitPrice") or 0.0) * float(it.get("quantity") or 1)))
                    for it in inv.items
                    if any(w in str(it.get("category", "")).lower() for w in ("consult", "doctor", "opd"))
                    or any(w in str(it.get("description", "")).lower() for w in ("consult", "doctor", "opd"))
                )
                srv_items_sum = sum(
                    float(it.get("total", 0.0) or (float(it.get("unit_price") or it.get("unitPrice") or 0.0) * float(it.get("quantity") or 1)))
                    for it in inv.items
                    if not any(w in str(it.get("category", "")).lower() for w in ("med", "pharm", "consult", "doctor"))
                    and not any(w in str(it.get("description", "")).lower() for w in ("consult", "doctor"))
                )

                if med_items_sum > 0:
                    medicine_revenue += med_items_sum
                elif sub_med > 0:
                    medicine_revenue += sub_med
                    medicine_cost += sub_med * 0.70
                elif inv.invoice_type == "Pharmacy":
                    medicine_revenue += paid_amt
                    medicine_cost += paid_amt * 0.70

                if doc_items_sum > 0:
                    doctors_revenue += doc_items_sum
                elif inv.invoice_type == "Consultation":
                    doctors_revenue += paid_amt

                if srv_items_sum > 0:
                    clinic_services_revenue += srv_items_sum
                elif sub_srv > 0 and inv.invoice_type != "Consultation":
                    clinic_services_revenue += sub_srv
            else:
                if sub_med > 0:
                    medicine_revenue += sub_med
                elif inv.invoice_type == "Pharmacy":
                    medicine_revenue += paid_amt

                if inv.invoice_type == "Consultation":
                    doctors_revenue += (sub_srv or paid_amt)
                elif inv.invoice_type in ("Procedure", "Service"):
                    clinic_services_revenue += (sub_srv or paid_amt)
                else:
                    doctors_revenue += paid_amt

    # Receptionist Cash & UPI Analytics for Front Desk & Admin Tracking
    today_str = datetime.now().strftime("%Y-%m-%d")
    receptionist_cash_today = 0.0
    receptionist_cash_month = 0.0
    receptionist_cash_total = 0.0
    receptionist_cash_count = 0

    receptionist_upi_today = 0.0
    receptionist_upi_month = 0.0
    receptionist_upi_total = 0.0
    receptionist_upi_count = 0

    cash_received_today = 0.0
    cash_received_month = 0.0
    cash_received_total = 0.0
    cash_received_count = 0

    upi_received_today = 0.0
    upi_received_month = 0.0
    upi_received_total = 0.0
    upi_received_count = 0

    receptionist_users = db.query(User).filter(User.role == "receptionist").all()
    default_recep_name = receptionist_users[0].full_name if receptionist_users else "Kavita Sen"

    recep_stats = {}
    for r in receptionist_users:
        recep_stats[r.username] = {
            "id": r.id,
            "name": r.full_name or r.username,
            "username": r.username,
            "today_cash": 0.0,
            "month_cash": 0.0,
            "total_cash": 0.0,
            "today_upi": 0.0,
            "month_upi": 0.0,
            "total_upi": 0.0,
            "count": 0,
        }

    for inv in invoices:
        pm = (inv.payment_method or inv.payment_mode or "").lower()
        is_cash = "cash" in pm
        is_upi = "upi" in pm or "qr" in pm or "online" in pm or "gpay" in pm or "phonepe" in pm or "paytm" in pm

        if (is_cash or is_upi) and inv.payment_status in ("Paid", "Partially Paid"):
            amt = inv.amount_paid or inv.total or 0.0
            is_today = (inv.date == today_str)
            is_month = bool(inv.date and inv.date.startswith(f"{cur_year}-{cur_month:02d}"))

            if is_cash:
                cash_received_total += amt
                cash_received_count += 1
                if is_today:
                    cash_received_today += amt
                if is_month:
                    cash_received_month += amt

            if is_upi:
                upi_received_total += amt
                upi_received_count += 1
                if is_today:
                    upi_received_today += amt
                if is_month:
                    upi_received_month += amt

            is_pharma_inv = (
                (inv.invoice_type or "").lower() in ("pharmacy", "medicines", "dispensary")
                or (inv.id and str(inv.id).startswith("DSP-"))
                or (inv.created_by_role or "").lower() == "pharmacist"
                or "pharmacist" in (inv.received_by or "").lower()
                or "suresh" in (inv.created_by_name or "").lower()
            )
            is_recep = (
                not is_pharma_inv
                and (
                    (inv.created_by_role or "").lower() in ("receptionist", "reception")
                    or "reception" in (inv.received_by or "").lower()
                    or "kavita" in (inv.created_by_name or "").lower()
                    or (inv.invoice_type or "").lower() in ("consultation", "general opd", "opd", "procedure", "appointment")
                    or getattr(inv, "appointment_id", None)
                    or bool(inv.doctor_name)
                )
            )
            if is_recep:
                if is_cash:
                    receptionist_cash_total += amt
                    receptionist_cash_count += 1
                    if is_today:
                        receptionist_cash_today += amt
                    if is_month:
                        receptionist_cash_month += amt

                if is_upi:
                    receptionist_upi_total += amt
                    receptionist_upi_count += 1
                    if is_today:
                        receptionist_upi_today += amt
                    if is_month:
                        receptionist_upi_month += amt

                matched_user = None
                for r in receptionist_users:
                    if r.id == inv.created_by_id or r.username in (inv.created_by_name or "") or r.full_name in (inv.created_by_name or ""):
                        matched_user = r
                        break
                if not matched_user and receptionist_users:
                    matched_user = receptionist_users[0]

                if matched_user:
                    u_key = matched_user.username
                    if u_key not in recep_stats:
                        recep_stats[u_key] = {
                            "id": matched_user.id,
                            "name": matched_user.full_name or matched_user.username,
                            "username": matched_user.username,
                            "today_cash": 0.0,
                            "month_cash": 0.0,
                            "total_cash": 0.0,
                            "today_upi": 0.0,
                            "month_upi": 0.0,
                            "total_upi": 0.0,
                            "count": 0,
                        }
                    recep_stats[u_key]["count"] += 1
                    if is_cash:
                        recep_stats[u_key]["total_cash"] += amt
                        if is_today:
                            recep_stats[u_key]["today_cash"] += amt
                        if is_month:
                            recep_stats[u_key]["month_cash"] += amt
                    if is_upi:
                        recep_stats[u_key]["total_upi"] += amt
                        if is_today:
                            recep_stats[u_key]["today_upi"] += amt
                        if is_month:
                            recep_stats[u_key]["month_upi"] += amt

    med_profit = max(0.0, medicine_revenue - medicine_cost)
    med_profit_margin = round((med_profit / medicine_revenue * 100) if medicine_revenue > 0 else 0.0, 1)

    result = {
        "total_revenue": total_revenue,
        "total_revenue_month": total_revenue_month,
        "doctors_revenue": doctors_revenue,
        "doctor_earnings": doctors_revenue,
        "medicine_revenue": medicine_revenue,
        "medicine_cost": round(medicine_cost, 2),
        "medicine_profit": round(med_profit, 2),
        "medicine_profit_margin": med_profit_margin,
        "clinic_services_revenue": clinic_services_revenue,
        "clinical_service": clinic_services_revenue,
        "paid_invoices_count": paid_count,
        "total_invoices_count": total_invoices_count,
        "paid_percent": paid_percent,
        "pending_count": pending_count,
        "pending_amount": pending_amount,
        "cancelled_refunded_count": cancelled_refunded_count,
        "refunded_amount": refunded_amount,
        "payment_methods": payment_methods_list,
        "receptionist_cash_today": round(receptionist_cash_today, 2),
        "receptionist_cash_month": round(receptionist_cash_month, 2),
        "receptionist_cash_total": round(receptionist_cash_total, 2),
        "receptionist_cash_count": receptionist_cash_count,
        "receptionist_upi_today": round(receptionist_upi_today, 2),
        "receptionist_upi_month": round(receptionist_upi_month, 2),
        "receptionist_upi_total": round(receptionist_upi_total, 2),
        "receptionist_upi_count": receptionist_upi_count,
        "cash_received_today": round(cash_received_today, 2),
        "cash_received_month": round(cash_received_month, 2),
        "cash_received_total": round(cash_received_total, 2),
        "cash_received_count": cash_received_count,
        "upi_received_today": round(upi_received_today, 2),
        "upi_received_month": round(upi_received_month, 2),
        "upi_received_total": round(upi_received_total, 2),
        "upi_received_count": upi_received_count,
        "receptionist_name": default_recep_name,
        "receptionist_breakdown": list(recep_stats.values()),
    }
    fast_cache.set(cache_key, result, ttl=60.0)
    return result


@router.get("/receptionist-cash")
def get_receptionist_cash_ledger(
    date: Optional[str] = Query(None, description="Exact date YYYY-MM-DD"),
    from_date: Optional[str] = Query(None, description="Start date YYYY-MM-DD"),
    to_date: Optional[str] = Query(None, description="End date YYYY-MM-DD"),
    receptionist_id: Optional[str] = Query(None, description="Filter by receptionist user ID"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:view")),
):
    """
    Detailed Cash Ledger received by receptionist(s) for admin tracking & daily reconciliation.
    Restricted: Only Receptionist and Super Admin can access receptionist cash ledger.
    """
    user_role = (current_user.role or "").lower() if current_user else ""
    is_super = getattr(current_user, "is_super_admin", False) or user_role in ("super_admin", "admin")
    if not is_super and user_role != "receptionist":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Receptionist cash ledger can only be accessed by Receptionist and Super Admin.",
        )

    today_str = datetime.now().strftime("%Y-%m-%d")
    receptionist_users = db.query(User).filter(User.role == "receptionist").all()
    default_recep_name = receptionist_users[0].full_name if receptionist_users else "Kavita Sen"

    all_invoices = db.query(Invoice).order_by(Invoice.date.desc(), Invoice.created_at.desc()).all()
    cash_invoices = []

    for inv in all_invoices:
        is_cash = (inv.payment_method or inv.payment_mode or "").lower() == "cash"
        if not is_cash:
            continue
        if inv.payment_status not in ("Paid", "Partially Paid"):
            continue

        is_pharma_inv = (
            (inv.invoice_type or "").lower() in ("pharmacy", "medicines", "dispensary")
            or (inv.id and str(inv.id).startswith("DSP-"))
            or (inv.created_by_role or "").lower() == "pharmacist"
            or "pharmacist" in (inv.received_by or "").lower()
            or "suresh" in (inv.created_by_name or "").lower()
        )
        is_recep = (
            not is_pharma_inv
            and (
                (inv.created_by_role or "").lower() in ("receptionist", "reception")
                or "reception" in (inv.received_by or "").lower()
                or "kavita" in (inv.created_by_name or "").lower()
                or (inv.invoice_type or "").lower() in ("consultation", "general opd", "opd", "procedure", "appointment")
                or getattr(inv, "appointment_id", None)
                or bool(inv.doctor_name)
            )
        )
        if not is_recep:
            continue

        # Optional date filters
        if date and inv.date != date:
            continue
        if from_date and inv.date < from_date:
            continue
        if to_date and inv.date > to_date:
            continue
        if receptionist_id and inv.created_by_id != receptionist_id:
            continue

        cash_invoices.append(inv)

    today_cash = sum((inv.amount_paid or inv.total or 0.0) for inv in cash_invoices if inv.date == today_str)
    today_count = len([inv for inv in cash_invoices if inv.date == today_str])
    total_cash = sum((inv.amount_paid or inv.total or 0.0) for inv in cash_invoices)
    total_count = len(cash_invoices)

    records = []
    for inv in cash_invoices:
        records.append({
            "id": inv.id,
            "invoice_number": inv.invoice_number,
            "invoiceNumber": inv.invoice_number,
            "date": inv.date,
            "time": inv.time or "10:30 AM",
            "patient_id": inv.patient_id,
            "patientId": inv.patient_id,
            "patient_name": inv.patient_name,
            "patientName": inv.patient_name,
            "patient_phone": inv.patient_phone,
            "patientPhone": inv.patient_phone,
            "doctor_name": inv.doctor_name or "General OPD",
            "doctorName": inv.doctor_name or "General OPD",
            "department": inv.doctor_specialty or inv.summary_service or "General OPD",
            "invoice_type": inv.invoice_type or "Consultation",
            "invoiceType": inv.invoice_type or "Consultation",
            "amount": inv.amount_paid or inv.total or 0.0,
            "total": inv.total or 0.0,
            "payment_method": "Cash",
            "paymentMethod": "Cash",
            "payment_status": inv.payment_status or "Paid",
            "paymentStatus": inv.payment_status or "Paid",
            "received_by": inv.received_by or f"{inv.created_by_name or default_recep_name} (Receptionist)",
            "receivedBy": inv.received_by or f"{inv.created_by_name or default_recep_name} (Receptionist)",
            "receptionist_name": inv.created_by_name or default_recep_name,
            "receptionistName": inv.created_by_name or default_recep_name,
            "receptionist_id": inv.created_by_id or (receptionist_users[0].id if receptionist_users else "usr_1004"),
            "receptionistId": inv.created_by_id or (receptionist_users[0].id if receptionist_users else "usr_1004"),
        })

    by_receptionist = {}
    for r in receptionist_users:
        by_receptionist[r.id] = {
            "id": r.id,
            "name": r.full_name or r.username,
            "username": r.username,
            "role": "receptionist",
            "today_cash": 0.0,
            "today_count": 0,
            "total_cash": 0.0,
            "total_count": 0,
        }

    for rec in records:
        r_id = rec["receptionistId"]
        if r_id not in by_receptionist:
            by_receptionist[r_id] = {
                "id": r_id,
                "name": rec["receptionistName"],
                "username": rec["receptionistName"],
                "role": "receptionist",
                "today_cash": 0.0,
                "today_count": 0,
                "total_cash": 0.0,
                "total_count": 0,
            }
        by_receptionist[r_id]["total_cash"] += rec["amount"]
        by_receptionist[r_id]["total_count"] += 1
        if rec["date"] == today_str:
            by_receptionist[r_id]["today_cash"] += rec["amount"]
            by_receptionist[r_id]["today_count"] += 1

    return {
        "today_date": today_str,
        "today_cash_collected": round(today_cash, 2),
        "today_cash_count": today_count,
        "period_cash_collected": round(total_cash, 2),
        "period_cash_count": total_count,
        "receptionists": list(by_receptionist.values()),
        "default_receptionist": default_recep_name,
        "records": records,
    }


@router.get("/payments", response_model=List[PaymentResponse])
def get_payments(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:view")),
):
    """
    Retrieve real-time transaction ledger of all payments.
    Strict role isolation:
    - Pharmacist only sees payments for Pharmacy/Medicines invoices.
    - Receptionist / non-super-admin only sees payments for Receptionist/Consultation invoices.
    - Super Admin sees all payments.
    """
    user_role = (current_user.role or "").lower() if current_user else ""
    is_super = getattr(current_user, "is_super_admin", False) or user_role in ("super_admin", "admin")

    pays = db.query(Payment).order_by(Payment.created_at.desc()).all()

    if user_role == "pharmacist":
        pharmacy_inv_ids = {
            row[0] for row in db.query(Invoice.id).filter(
                or_(
                    Invoice.invoice_type.in_(["Pharmacy", "Medicines"]),
                    Invoice.created_by_role == "pharmacist",
                    Invoice.received_by.ilike("%Pharmacist%"),
                )
            ).filter(
                or_(Invoice.created_by_role.is_(None), Invoice.created_by_role != "receptionist"),
                Invoice.invoice_type != "Consultation",
            ).all()
        }
        pays = [p for p in pays if p.invoice_id in pharmacy_inv_ids or p.created_by_role == "pharmacist" or "Pharmacist" in (p.received_by or "")]
    elif user_role == "receptionist":
        receptionist_inv_ids = {
            row[0] for row in db.query(Invoice.id).filter(
                Invoice.invoice_type.notin_(["Pharmacy", "Medicines"]),
                or_(Invoice.created_by_role.is_(None), Invoice.created_by_role != "pharmacist"),
                ~Invoice.received_by.ilike("%Pharmacist%"),
            ).all()
        }
        pays = [p for p in pays if p.invoice_id in receptionist_inv_ids and p.created_by_role != "pharmacist" and "Pharmacist" not in (p.received_by or "")]
    elif user_role == "doctor":
        doc_id = getattr(current_user, "doctor_id", None)
        doc_name = getattr(current_user, "full_name", "") or getattr(current_user, "username", "")
        clean_name = doc_name.replace("Dr.", "").replace("Dr", "").strip().lower()

        doc_filters = []
        if doc_id:
            doc_filters.append(Invoice.doctor_id == doc_id)
        if clean_name:
            doc_filters.append(Invoice.doctor_name.ilike(f"%{clean_name}%"))
        if not doc_filters:
            doc_filters.append(Invoice.doctor_name.ilike(f"%{doc_name}%"))

        doctor_inv_ids = {
            row[0] for row in db.query(Invoice.id).filter(
                or_(*doc_filters),
                Invoice.invoice_type.notin_(["Pharmacy", "Medicines"]),
                or_(Invoice.created_by_role.is_(None), Invoice.created_by_role != "pharmacist"),
                ~Invoice.received_by.ilike("%Pharmacist%"),
            ).all()
        }
        pays = [p for p in pays if p.invoice_id in doctor_inv_ids and p.created_by_role != "pharmacist" and "Pharmacist" not in (p.received_by or "")]
    elif not is_super:
        pays = []

    return [format_payment(p) for p in pays]


@router.get("/services")
def get_clinical_services(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:view")),
):
    """
    Retrieve clinic service catalogue (Consultations, Procedures, Diagnostics).
    """
    # Only return active and non-archived services for billing selection
    services = db.query(ClinicalService).filter(
        ClinicalService.is_active == True,
        or_(ClinicalService.is_archived == False, ClinicalService.is_archived.is_(None))
    ).order_by(ClinicalService.name.asc()).all()
    return [
        {
            "id": s.id,
            "code": s.id,
            "name": s.name,
            "category": s.category,
            "department": s.department,
            "price": s.price,
            "duration": f"{s.duration_minutes} mins",
            "duration_minutes": s.duration_minutes,
            "tax_percent": s.tax_percent,
            "description": s.description,
            "specialty": s.department,
        }
        for s in services
    ]


@router.get("/layout-settings", response_model=InvoiceLayoutSettingResponse)
def get_invoice_layout_settings(
    db: Session = Depends(get_db),
):
    """
    Get the clinic & pharmacy invoice layout configuration (header branding, address, phone, DL, GSTIN, logo, terms).
    Returns defaults if not customized yet.
    """
    setting = db.query(InvoiceLayoutSetting).filter(InvoiceLayoutSetting.id == "default").first()
    if not setting:
        setting = InvoiceLayoutSetting(id="default")
        db.add(setting)
        try:
            db.commit()
            db.refresh(setting)
        except Exception:
            db.rollback()
            return InvoiceLayoutSettingResponse()
    return setting


@router.put("/layout-settings", response_model=InvoiceLayoutSettingResponse)
def update_invoice_layout_settings(
    payload: InvoiceLayoutSettingUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Update clinic & pharmacy invoice layout configuration.
    Restricted strictly to Super Administrator.
    """
    is_super = getattr(current_user, "is_super_admin", False) or (current_user.role or "").lower() in ("super_admin", "admin")
    if not is_super:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super Administrator access required to modify invoice and bill layout settings."
        )

    setting = db.query(InvoiceLayoutSetting).filter(InvoiceLayoutSetting.id == "default").first()
    if not setting:
        setting = InvoiceLayoutSetting(id="default")
        db.add(setting)

    for field, val in payload.dict(exclude_unset=True).items():
        if hasattr(setting, field):
            setattr(setting, field, val)

    setting.updated_by = current_user.full_name or current_user.username or "Super Admin"
    setting.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(setting)

    fast_cache.clear()
    return setting


@router.post("/layout-settings/reset", response_model=InvoiceLayoutSettingResponse)
def reset_invoice_layout_settings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Reset invoice and bill layout settings back to clinic standard defaults.
    Restricted strictly to Super Administrator.
    """
    is_super = getattr(current_user, "is_super_admin", False) or (current_user.role or "").lower() in ("super_admin", "admin")
    if not is_super:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super Administrator access required to reset layout settings."
        )

    setting = db.query(InvoiceLayoutSetting).filter(InvoiceLayoutSetting.id == "default").first()
    if not setting:
        setting = InvoiceLayoutSetting(id="default")
        db.add(setting)

    setting.pharmacy_name = "New Life Pharmacy"
    setting.pharmacy_subtitle = "Speciality Pharmacy & Outpatient Prescription Dispensary"
    setting.pharmacy_heading = "New Life Clinic · Pharmacy & Dispensary"
    setting.clinic_name = "Dr. Abhisek Anand"
    setting.clinic_subheading = "New Life Clinic · Pediatric Surgery"
    setting.clinic_subtitle = "Speciality Dermatology, Trichology & Family Care"
    setting.address = "14/B, Healthcare Boulevard, Sector 4, New Delhi - 110001"
    setting.phone = "+91 (800) 246-CLINIC"
    setting.email = "accounts@clinic.newlife.com"
    setting.dl_number = "DL-DL2026-9988"
    setting.gstin = "07AAAAA0000A1Z5"
    setting.logo_url = "/logo.png"
    setting.terms_note = "Computer-generated invoice. Goods once sold are not returnable without valid batch receipt."
    setting.updated_by = current_user.full_name or current_user.username or "Super Admin"
    setting.updated_at = datetime.utcnow()

    db.commit()
    db.refresh(setting)
    fast_cache.clear()
    return setting


@router.get("/{invoice_id}", response_model=InvoiceResponse)
def get_invoice_by_id(
    invoice_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:view")),
):
    """
    Retrieve single invoice details by ID or Invoice Number.
    Enforces privacy: Pharmacist cannot view receptionist bills, non-super-admin cannot view pharmacy bills.
    """
    inv = db.query(Invoice).filter(
        or_(Invoice.id == invoice_id, Invoice.invoice_number == invoice_id)
    ).first()
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Invoice '{invoice_id}' not found",
        )

    user_role = (current_user.role or "").lower() if current_user else ""
    is_super = getattr(current_user, "is_super_admin", False) or user_role in ("super_admin", "admin")

    is_pharmacy_invoice = (
        inv.invoice_type in ("Pharmacy", "Medicines")
        or inv.created_by_role == "pharmacist"
        or "Pharmacist" in (inv.received_by or "")
    )
    is_receptionist_invoice = (
        (inv.created_by_role or "").lower() == "receptionist"
        or "receptionist" in (inv.received_by or "").lower()
        or inv.invoice_type == "Consultation"
        or not is_pharmacy_invoice
    )

    if not is_super:
        if user_role == "doctor":
            if is_pharmacy_invoice:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Access denied. Pharmacy invoices can only be accessed by Pharmacists and Super Admins.",
                )
            doc_id = getattr(current_user, "doctor_id", None)
            doc_name = getattr(current_user, "full_name", "") or getattr(current_user, "username", "")
            clean_name = doc_name.replace("Dr.", "").replace("Dr", "").strip().lower()

            is_own_invoice = False
            if doc_id and (inv.doctor_id or "") == doc_id:
                is_own_invoice = True
            elif clean_name and clean_name in (inv.doctor_name or "").lower():
                is_own_invoice = True

            if not is_own_invoice:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Access denied. Doctors can only view their own personalized consultation invoices.",
                )
        elif is_receptionist_invoice and user_role != "receptionist":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied. Receptionist bills and invoices can only be accessed by Receptionist and Super Admin.",
            )
        elif is_pharmacy_invoice and user_role != "pharmacist":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied. Pharmacy invoices can only be accessed by Pharmacists and Super Admins.",
            )

    return format_invoice(inv)


def deduct_invoice_inventory(
    invoice: Invoice,
    db: Session,
    current_user_name: str = "Pharmacist",
):
    """
    Performs atomic, batch-wise inventory deduction for all medicine items in an invoice.
    Uses PostgreSQL row-level locking (with_for_update) to prevent overselling or race conditions.
    Supports specific batch selection as well as FEFO (First Expiry First Out) allocation.
    Deducts from paid stock (batch_quantity) while preserving separate free stock (free_quantity).
    Logs an audit StockMovement record for each deduction and records deduction details on invoice items.
    """
    if getattr(invoice, "stock_deducted", False):
        return  # Prevent double deduction

    status_lower = (invoice.payment_status or "").lower()
    if status_lower == "draft":
        return  # Do not deduct stock for draft invoices

    items = invoice.items or []
    has_meds = any(
        it.get("category") in ("Medicines", "Pharmacy") or
        it.get("medicine_id") or it.get("medicineId")
        for it in items
    ) or bool(invoice.medicines)

    if not has_meds:
        return

    updated_items = []
    dispensed_records = []
    touched_meds = set()

    for item in items:
        is_medicine = (
            item.get("category") in ("Medicines", "Pharmacy") or
            item.get("medicine_id") or item.get("medicineId")
        )
        if not is_medicine:
            updated_items.append(item)
            continue

        # 1. Resolve Medicine
        med = None
        med_id = item.get("medicine_id") or item.get("medicineId")
        if med_id:
            med = db.query(Medicine).filter(Medicine.id == str(med_id)).first()

        raw_id = str(item.get("id") or "")
        if not med and raw_id.startswith("MED-"):
            med = db.query(Medicine).filter(Medicine.id == raw_id).first()

        desc = (item.get("description") or "").strip()
        if not med and desc:
            med = db.query(Medicine).filter(Medicine.name.ilike(desc)).first()
            if not med:
                clean_desc = re.sub(r'\(.*?\)', '', desc).strip()
                if clean_desc:
                    med = db.query(Medicine).filter(Medicine.name.ilike(f"{clean_desc}%")).first()
            if not med:
                # Try word match
                first_word = desc.split()[0] if desc.split() else ""
                if len(first_word) >= 3:
                    med = db.query(Medicine).filter(Medicine.name.ilike(f"{first_word}%")).first()

        if not med:
            updated_items.append(item)
            continue

        pack_sz = int(getattr(med, "pack_size", 1) or 1)
        pkg_desc = str(getattr(med, "packaging_breakdown", "") or "").lower()
        unit_type = str(item.get("unit_type") or item.get("billedUnit") or "").lower()
        desc_lower = (desc or "").lower()
        billed_qty = float(item.get("quantity") or 1)

        # Rule: if medicine is packaged in strips, 1 strip (pack_sz units) is removed from inventory per quantity;
        # otherwise (syrups, ointments, injections, single units), 1 quantity is removed from inventory.
        is_strip = (pack_sz > 1) or ("strip" in pkg_desc) or (unit_type == "strip") or ("strip" in desc_lower)

        if is_strip and unit_type != "loose_unit":
            qty_to_deduct = int(round(billed_qty * pack_sz))
        elif item.get("units_to_deduct") is not None and int(item.get("units_to_deduct")) > 0:
            qty_to_deduct = int(item.get("units_to_deduct"))
        else:
            qty_to_deduct = int(round(billed_qty))

        if qty_to_deduct <= 0:
            updated_items.append(item)
            continue

        prev_med_stock = med.stock_qty or 0

        # 2. Resolve target batch(es) with row-level locking (with_for_update)
        target_batch_id = item.get("batch_id") or item.get("batchId")
        target_batch_no = item.get("batch_number") or item.get("batchNumber") or item.get("batch_no")

        allocated_batches = []
        rem_needed = qty_to_deduct

        if target_batch_id:
            batch = db.query(MedicineBatch).filter(
                MedicineBatch.id == str(target_batch_id)
            ).with_for_update().first()
            if not batch:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Batch ID '{target_batch_id}' not found for medicine '{med.name}'",
                )
            if (batch.batch_quantity or 0) < rem_needed:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient stock for '{med.name}' (Batch: {batch.batch_number}). Available: {batch.batch_quantity}, Requested: {rem_needed}",
                )
            allocated_batches.append((batch, rem_needed))
        elif target_batch_no:
            batch = db.query(MedicineBatch).filter(
                MedicineBatch.medicine_id == med.id,
                MedicineBatch.batch_number == str(target_batch_no).strip()
            ).with_for_update().first()
            if not batch:
                batch = db.query(MedicineBatch).filter(
                    MedicineBatch.batch_number == str(target_batch_no).strip()
                ).with_for_update().first()
            if not batch:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Batch '{target_batch_no}' not found for medicine '{med.name}'",
                )
            if (batch.batch_quantity or 0) < rem_needed:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient stock for '{med.name}' (Batch: {batch.batch_number}). Available: {batch.batch_quantity}, Requested: {rem_needed}",
                )
            allocated_batches.append((batch, rem_needed))
        else:
            # FEFO Allocation (First Expiry First Out) among active batches with stock > 0
            today = date.today()
            candidate_batches = db.query(MedicineBatch).filter(
                MedicineBatch.medicine_id == med.id,
                MedicineBatch.batch_quantity > 0
            ).order_by(MedicineBatch.expiry_date.asc().nullslast()).with_for_update().all()

            non_expired = [b for b in candidate_batches if not b.expiry_date or b.expiry_date >= today]
            batches_to_use = non_expired if non_expired else candidate_batches

            total_available = sum(b.batch_quantity or 0 for b in batches_to_use)
            if total_available < rem_needed:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient stock for '{med.name}'. Total Available: {total_available}, Requested: {rem_needed}",
                )

            for b in batches_to_use:
                if rem_needed <= 0:
                    break
                avail = b.batch_quantity or 0
                if avail <= 0:
                    continue
                take = min(rem_needed, avail)
                allocated_batches.append((b, take))
                rem_needed -= take

            if rem_needed > 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient stock for '{med.name}'. Required: {qty_to_deduct}, Available: {total_available}",
                )

        # 3. Perform deductions on the allocated batches
        deducted_batches_meta = []
        for batch, take_qty in allocated_batches:
            batch.batch_quantity = max(0, (batch.batch_quantity or 0) - take_qty)
            if is_strip and pack_sz > 1:
                b_strips = batch.batch_quantity // pack_sz
                b_loose = batch.batch_quantity % pack_sz
                batch.packaging_breakdown = f"{b_strips} strips + {b_loose}"

            p_cost = float(batch.purchase_price or 0.0)
            p_mrp = float(batch.selling_price or batch.mrp or 0.0)
            mult = _calculate_strips_multiplier(
                batch.packaging_breakdown or med.packaging_breakdown,
                batch.batch_quantity,
                batch.pack_size or med.pack_size or 1,
            )
            batch.total_cost = round(mult * p_cost, 2)
            batch.total_mrp = round(mult * p_mrp, 2)
            batch.margin_percent = round(((batch.total_mrp - batch.total_cost) / batch.total_mrp * 100), 2) if batch.total_mrp > 0 else 0.0

            if batch.total_quantity <= 0:
                batch.stock_status = "Out of Stock"
            elif batch.total_quantity <= (batch.minimum_stock_level or 20):
                batch.stock_status = "Low Stock"
            else:
                batch.stock_status = "Active"

            deducted_batches_meta.append({
                "batch_id": batch.id,
                "batch_number": batch.batch_number,
                "quantity": take_qty,
                "medicine_id": med.id,
                "unit_cost": p_cost,
                "unit_mrp": p_mrp,
            })

            disp_unit_label = f"{int(billed_qty)} Strip(s)" if is_strip and unit_type != "loose_unit" else f"{take_qty} unit(s)"
            mov_id = f"MOV-{int(time.time()*1000)}-{batch.id[:6]}-{take_qty}"
            mov = StockMovement(
                id=mov_id,
                medicine_id=med.id,
                medicine_name=med.name,
                movement_type="Dispensed / Billing",
                quantity_change=-take_qty,
                previous_stock=prev_med_stock,
                new_stock=max(0, prev_med_stock - take_qty),
                batch_no=batch.batch_number,
                reference_no=invoice.invoice_number,
                notes=f"Dispensed {disp_unit_label} ({take_qty} units from Batch {batch.batch_number}) via Invoice {invoice.invoice_number} to Patient: {invoice.patient_name}",
                performed_by=current_user_name,
                created_at=datetime.utcnow(),
            )
            db.add(mov)

        touched_meds.add(med)

        item_copy = dict(item)
        item_copy["medicine_id"] = med.id
        item_copy["medicineId"] = med.id
        item_copy["deducted_batches"] = deducted_batches_meta
        if allocated_batches:
            item_copy["batch_number"] = allocated_batches[0][0].batch_number
            item_copy["batch_id"] = allocated_batches[0][0].id
        updated_items.append(item_copy)

        dispensed_records.append({
            "medicine_id": med.id,
            "name": med.name,
            "quantity": qty_to_deduct,
            "unit_price": item.get("unitPrice") or item.get("unit_price") or float(med.selling_price or 0.0),
            "total_price": item.get("total") or 0.0,
            "batch_number": ", ".join([b[0].batch_number for b in allocated_batches]),
            "deducted_batches": deducted_batches_meta,
        })

    for med in touched_meds:
        _enrich_medicine(med)

    invoice.items = updated_items
    if dispensed_records:
        invoice.medicines = dispensed_records
    invoice.stock_deducted = True


def restore_invoice_inventory(
    invoice: Invoice,
    db: Session,
    current_user_name: str = "Pharmacist",
    reason: str = "Invoice Cancelled",
):
    """
    Restores dispensed medicine stock back into PostgreSQL batches when an invoice is cancelled.
    Restores the exact quantities back to the specific batches from which they were deducted.
    Recalculates batch valuations, medicine stock totals, and logs an audit StockMovement.
    Prevents duplicate restorations if cancellation is repeated.
    """
    if not getattr(invoice, "stock_deducted", False):
        return  # Nothing to restore or already restored

    items = invoice.items or []
    medicines = invoice.medicines or []
    to_restore = []

    for item in items:
        deducted = item.get("deducted_batches") or []
        for d in deducted:
            to_restore.append({
                "batch_id": d.get("batch_id"),
                "batch_number": d.get("batch_number"),
                "medicine_id": d.get("medicine_id"),
                "quantity": int(d.get("quantity") or 0),
            })

    if not to_restore:
        for m in medicines:
            deducted = m.get("deducted_batches") or []
            if deducted:
                for d in deducted:
                    to_restore.append({
                        "batch_id": d.get("batch_id"),
                        "batch_number": d.get("batch_number"),
                        "medicine_id": d.get("medicine_id"),
                        "quantity": int(d.get("quantity") or 0),
                    })
            else:
                to_restore.append({
                    "batch_id": m.get("batch_id"),
                    "batch_number": m.get("batch_number") or m.get("batch_no"),
                    "medicine_id": m.get("medicine_id") or m.get("id"),
                    "quantity": int(m.get("quantity") or 1),
                })

    if not to_restore:
        for item in items:
            if item.get("category") in ("Medicines", "Pharmacy") or item.get("medicine_id"):
                qty = int(item.get("units_to_deduct") or (int(item.get("quantity") or 1) * int(item.get("pack_size") or 1)))
                to_restore.append({
                    "batch_id": item.get("batch_id"),
                    "batch_number": item.get("batch_number") or item.get("batch_no"),
                    "medicine_id": item.get("medicine_id") or item.get("medicineId") or item.get("id"),
                    "quantity": qty,
                })

    touched_medicines = set()

    for entry in to_restore:
        b_id = entry.get("batch_id")
        b_no = entry.get("batch_number")
        med_id = str(entry.get("medicine_id") or "")
        qty = entry.get("quantity", 0)
        if qty <= 0:
            continue

        batch = None
        if b_id:
            batch = db.query(MedicineBatch).filter(MedicineBatch.id == str(b_id)).with_for_update().first()
        if not batch and b_no and med_id:
            batch = db.query(MedicineBatch).filter(
                MedicineBatch.medicine_id == med_id,
                MedicineBatch.batch_number == str(b_no).strip()
            ).with_for_update().first()
        if not batch and med_id:
            batch = db.query(MedicineBatch).filter(
                MedicineBatch.medicine_id == med_id
            ).order_by(MedicineBatch.created_at.desc()).with_for_update().first()

        if not batch and med_id:
            med_fallback = db.query(Medicine).filter(Medicine.id == med_id).first()
            if med_fallback:
                b_id_new = f"BAT-{med_fallback.id}-{int(time.time()*1000)%10000}"
                batch = MedicineBatch(
                    id=b_id_new,
                    medicine_id=med_fallback.id,
                    batch_number=b_no or f"BAT-{datetime.utcnow().strftime('%Y%m%d')}",
                    batch_quantity=0,
                    pack_size=med_fallback.pack_size or 10,
                    purchase_price=med_fallback.cost_price or med_fallback.purchase_price or 0.0,
                    mrp=med_fallback.mrp or med_fallback.unit_price or 0.0,
                    selling_price=med_fallback.selling_price or med_fallback.unit_price or 0.0,
                    stock_status="Active",
                )
                db.add(batch)
                db.flush()

        if batch:
            med = db.query(Medicine).filter(Medicine.id == batch.medicine_id).first()
            prev_stock = med.stock_qty if med else 0

            batch.batch_quantity = (batch.batch_quantity or 0) + qty
            p_cost = float(batch.purchase_price or 0.0)
            p_mrp = float(batch.selling_price or batch.mrp or 0.0)
            mult = _calculate_strips_multiplier(
                batch.packaging_breakdown or (med.packaging_breakdown if med else None),
                batch.batch_quantity,
                batch.pack_size or (med.pack_size if med else 1) or 1,
            )
            batch.total_cost = round(mult * p_cost, 2)
            batch.total_mrp = round(mult * p_mrp, 2)
            batch.margin_percent = round(((batch.total_mrp - batch.total_cost) / batch.total_mrp * 100), 2) if batch.total_mrp > 0 else 0.0

            if batch.total_quantity <= 0:
                batch.stock_status = "Out of Stock"
            elif batch.total_quantity <= (batch.minimum_stock_level or 20):
                batch.stock_status = "Low Stock"
            else:
                batch.stock_status = "Active"

            if med:
                touched_medicines.add(med)

            mov_type = "Return / Invoice Deleted" if "delete" in reason.lower() else "Return / Invoice Cancelled"
            mov_id = f"MOV-RET-{int(time.time()*1000)}-{batch.id[:6]}-{qty}"
            mov = StockMovement(
                id=mov_id,
                medicine_id=batch.medicine_id,
                medicine_name=med.name if med else "Medicine",
                movement_type=mov_type,
                quantity_change=+qty,
                previous_stock=prev_stock,
                new_stock=prev_stock + qty,
                batch_no=batch.batch_number,
                reference_no=invoice.invoice_number,
                notes=f"Restored stock from invoice {invoice.invoice_number}. Reason: {reason}",
                performed_by=current_user_name,
                created_at=datetime.utcnow(),
            )
            db.add(mov)

    for med in touched_medicines:
        _enrich_medicine(med)

    invoice.stock_deducted = False


@router.post("", response_model=InvoiceResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=InvoiceResponse, status_code=status.HTTP_201_CREATED)
def create_invoice(
    payload: InvoiceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:create")),
):
    """
    Generate an invoice in PostgreSQL.
    - Computes sequential invoice number
    - Derives line item subtotals, item-level discounts, GST tax, total
    - Computes balance due based on initial payment
    - Automatically records payment in payments ledger if amount_paid > 0
    """
    inv_number = payload.invoice_number or payload.invoiceNumber
    if not inv_number:
        dt_str = (payload.date or "").replace("-", "")
        if len(dt_str) == 8:
            inv_number = f"INV-{dt_str[:4]}-{dt_str[4:]}"
        else:
            inv_number = datetime.now().strftime("INV-%Y-%m%d")
    inv_id = payload.id or inv_number

    # Ensure unique invoice id and invoice_number in database
    base_id = inv_id
    clean_base = re.sub(r'-\d+$', '', base_id)
    seq = 1
    while db.query(Invoice).filter(or_(Invoice.id == inv_id, Invoice.invoice_number == inv_number)).first():
        inv_id = f"{clean_base}-{seq:02d}"
        inv_number = inv_id
        seq += 1

    # Extract or build items list
    items = payload.items or []
    subtotal = 0.0
    total_discount = 0.0

    if items:
        processed_items = []
        for idx, item in enumerate(items, start=1):
            raw_qty = float(item.get("quantity") or 1)
            qty = int(raw_qty) if raw_qty.is_integer() else round(raw_qty, 2)
            u_price = float(item.get("unitPrice") or item.get("unit_price") or 0.0)
            raw_line = round(qty * u_price, 2)
            disc_pct = float(item.get("discountPercent") or item.get("discount_percent") or 0.0)
            disc_amt = float(item.get("discount") or 0.0)
            if disc_pct > 0 and disc_amt == 0.0:
                disc_amt = round(raw_line * (disc_pct / 100.0), 2)
            net_line = max(0.0, round(raw_line - disc_amt, 2))

            subtotal += raw_line
            total_discount += disc_amt

            item_data = dict(item)
            item_data.update({
                "id": item.get("id") or idx,
                "description": item.get("description") or "Item",
                "category": item.get("category") or "Consultation",
                "quantity": qty,
                "unitPrice": u_price,
                "unit_price": u_price,
                "discount": disc_amt,
                "discount_percent": disc_pct,
                "discountPercent": disc_pct,
                "total": net_line,
                "unit_type": item.get("unit_type") or item.get("billedUnit"),
                "units_to_deduct": item.get("units_to_deduct"),
                "pack_size": item.get("pack_size"),
                "medicine_id": item.get("medicine_id") or item.get("medicineId"),
                "medicineId": item.get("medicineId") or item.get("medicine_id"),
                "batch_number": item.get("batch_number") or item.get("batchNumber") or item.get("batch_no"),
                "batch_no": item.get("batch_no") or item.get("batch_number") or item.get("batchNumber"),
                "batch_id": item.get("batch_id") or item.get("batchId"),
            })
            processed_items.append(item_data)
        items = processed_items
    else:
        # Fallback to legacy services / medicines if provided
        for s in (payload.services or []):
            rate = float(s.get("rate") or 0.0)
            q = int(s.get("quantity") or 1)
            subtotal += rate * q
            items.append({
                "id": s.get("service_id") or f"SRV-{len(items)+1}",
                "description": s.get("name") or "Clinical Service",
                "category": "Consultation",
                "quantity": q,
                "unitPrice": rate,
                "unit_price": rate,
                "discount": 0.0,
                "total": rate * q,
            })
        for m in (payload.medicines or []):
            u_p = float(m.get("unit_price") or 0.0)
            q = int(m.get("quantity") or 1)
            d_p = float(m.get("discount_percent") or 0.0)
            raw = u_p * q
            d_amt = raw * (d_p / 100.0)
            subtotal += raw
            total_discount += d_amt
            items.append({
                "id": m.get("medicine_id") or f"MED-{len(items)+1}",
                "description": m.get("name") or "Medicine",
                "category": "Medicines",
                "quantity": q,
                "unitPrice": u_p,
                "unit_price": u_p,
                "discount": d_amt,
                "discount_percent": d_p,
                "discountPercent": d_p,
                "total": max(0.0, raw - d_amt),
            })

    # Override with explicitly supplied subtotal/discount if provided
    if payload.subtotal and payload.subtotal > 0:
        subtotal = payload.subtotal
    if payload.discount and payload.discount > 0:
        total_discount = payload.discount

    subtotal = round(subtotal, 2)
    total_discount = round(total_discount, 2)
    tax_pct = payload.tax_percentage if payload.tax_percentage is not None else (payload.taxPercentage or 0.0)
    taxable_amount = max(0.0, round(subtotal - total_discount, 2))
    tax_amt = round(payload.tax if payload.tax and payload.tax > 0 else (taxable_amount * (tax_pct / 100.0)), 2)
    total_val = round(payload.total if payload.total and payload.total > 0 else (taxable_amount + tax_amt), 2)

    # Payments & Status derivation
    p_status = payload.status or payload.payment_status or "Paid"
    amt_paid = round(payload.amountPaid if payload.amountPaid is not None else (payload.amount_paid or 0.0), 2)
    
    if (p_status or "").lower() == "draft":
        p_status = "Draft"
        amt_paid = 0.0
        balance_due = total_val
    else:
        if p_status == "Paid" and amt_paid == 0.0:
            amt_paid = total_val

        balance_due = max(0.0, round(total_val - amt_paid, 2))
        if balance_due <= 0.01 and amt_paid > 0:
            p_status = "Paid"
        elif amt_paid > 0:
            p_status = "Partially Paid"
        elif p_status not in ("Cancelled", "Refunded", "Draft"):
            p_status = "Pending"

    p_method = payload.paymentMethod or payload.payment_method or payload.payment_mode or "Cash"
    p_ref = payload.transactionReference or payload.transaction_reference or ""

    summary_service = payload.summary_service
    if not summary_service and items:
        summary_service = items[0].get("description") or "Clinical Consultation"

    summary_items = payload.summary_items
    if not summary_items and items:
        has_meds = any(it.get("category") in ("Medicines", "Pharmacy") for it in items)
        med_suffix = " (incl. Medicines)" if has_meds else ""
        summary_items = f"{len(items)} items{med_suffix}"

    # 1. Resolve or register patient in PostgreSQL database
    p_name = (payload.patientName or payload.patient_name or "").strip()
    p_phone = (payload.patientPhone or payload.patient_phone or "").strip()
    p_id = payload.patientId or payload.patient_id
    doc_id = payload.doctorId or payload.doctor_id
    inv_type = (
        getattr(payload, "invoiceType", None)
        or getattr(payload, "invoice_type", None)
        or getattr(payload, "type", None)
        or ""
    ).strip()
    is_pharma = (
        inv_type.lower() == "pharmacy"
        or any(
            ((it.get("category") if isinstance(it, dict) else getattr(it, "category", "")) or "").lower() in ["medicines", "pharmacy"]
            for it in items
        )
    )
    default_doc = "Staff Pharmacist / OTC" if is_pharma else "Dr. Abhishek Anand"
    doc_name = (payload.doctorName or payload.doctor_name or default_doc).strip()
    if is_pharma and any(x in doc_name.lower() for x in ["abhishek", "abhisek"]):
        doc_name = "Staff Pharmacist / OTC"
        doc_specialty = payload.doctorSpecialty or payload.doctor_specialty or "Pharmacy & Dispensary"
    else:
        doc_specialty = payload.doctorSpecialty or payload.doctor_specialty or ("Pharmacy & Dispensary" if is_pharma else "General OPD")

    existing_patient = None
    if p_id:
        existing_patient = db.query(Patient).filter(Patient.id == p_id).first()

    if not existing_patient and p_phone:
        clean_digits = re.sub(r'\D', '', p_phone)
        if len(clean_digits) >= 10:
            existing_patient = db.query(Patient).filter(
                Patient.mobile.ilike(f"%{clean_digits[-10:]}%")
            ).order_by(Patient.created_at.desc()).first()

    if not existing_patient and p_name:
        existing_patient = db.query(Patient).filter(
            Patient.name.ilike(p_name)
        ).order_by(Patient.created_at.desc()).first()

    if existing_patient:
        p_id = existing_patient.id
        p_name = existing_patient.name or p_name
        # Update mobile/doctor on existing record if missing or placeholder
        if p_phone and (not existing_patient.mobile or existing_patient.mobile in ("+91 98000 00000", "+91 9800000000")):
            existing_patient.mobile = p_phone
        if doc_name and not existing_patient.doctor:
            existing_patient.doctor = doc_name
    elif p_name:
        # Generate meaningful daily sequential UHID (e.g. UHID-YYYYMMDD-001) and add new patient
        p_id = generate_daily_patient_id(db, payload.date)
        name_parts = p_name.split()
        initials = "".join([p[0].upper() for p in name_parts[:2]]) if name_parts else "PT"
        new_patient = Patient(
            id=p_id,
            name=p_name,
            avatar=initials,
            avatar_bg="bg-teal-600",
            mobile=p_phone or "+91 98000 00000",
            doctor=doc_name,
            type=doc_specialty or summary_service or "General OPD",
            created_at=datetime.utcnow(),
        )
        db.add(new_patient)
        db.flush()
    elif not p_id:
        p_id = generate_daily_patient_id(db, payload.date)
        p_name = "Walk-in Patient"
        new_patient = Patient(
            id=p_id,
            name=p_name,
            avatar="WP",
            avatar_bg="bg-teal-600",
            mobile=p_phone or "+91 98000 00000",
            doctor=doc_name,
            type=doc_specialty or summary_service or "General OPD",
            created_at=datetime.utcnow(),
        )
        db.add(new_patient)
        db.flush()

    is_pharm_user = (current_user.role or "").lower() == "pharmacist" if current_user else False

    resolved_inv_type = (
        getattr(payload, "invoiceType", None)
        or getattr(payload, "invoice_type", None)
        or getattr(payload, "type", None)
    )
    if is_pharm_user and (not resolved_inv_type or resolved_inv_type == "Consultation"):
        resolved_inv_type = "Pharmacy"
    elif is_pharma and (not resolved_inv_type or resolved_inv_type == "Consultation"):
        resolved_inv_type = "Pharmacy"
    elif not resolved_inv_type:
        resolved_inv_type = "Consultation"

    is_pharm_invoice = resolved_inv_type in ("Pharmacy", "Medicines", "Dispensary")
    staff_role = "pharmacist" if is_pharm_invoice else (getattr(payload, "created_by_role", None) or "receptionist")
    if not is_pharm_invoice and staff_role != "pharmacist":
        staff_role = "receptionist"

    staff_name = (
        getattr(payload, "created_by_name", None)
        or (current_user.full_name if current_user else ("Suresh Verma" if is_pharm_invoice else "Kavita Sen"))
    )
    received_by_str = (
        getattr(payload, "received_by", None)
        or getattr(payload, "receivedBy", None)
        or f"{staff_name} ({'Pharmacist' if is_pharm_invoice else 'Receptionist'})"
    )

    invoice = Invoice(
        id=inv_id,
        invoice_number=inv_number,
        date=payload.date,
        time=payload.time or "10:30 AM",
        due_date=payload.dueDate or payload.due_date or payload.date,
        invoice_type=resolved_inv_type,
        patient_id=p_id,
        patient_name=p_name,
        patient_phone=p_phone,
        doctor_id=doc_id,
        doctor_name=doc_name,
        doctor_specialty=doc_specialty,
        items=items,
        services=payload.services or [],
        medicines=payload.medicines or [],
        subtotal=subtotal,
        discount=total_discount,
        tax_percentage=tax_pct,
        tax=tax_amt,
        gross_total=subtotal,
        tax_total=tax_amt,
        net_payable=total_val,
        total=total_val,
        amount_paid=amt_paid,
        balance_due=balance_due,
        payment_mode=p_method,
        payment_method=p_method,
        payment_status=p_status,
        transaction_reference=p_ref,
        payment_date=payload.payment_date or payload.date,
        summary_service=summary_service,
        summary_items=summary_items,
        notes=payload.notes,
        created_by_id=str(current_user.id) if current_user else "usr_1004",
        created_by_name=staff_name,
        created_by_role=staff_role,
        received_by=received_by_str,
    )

    db.add(invoice)

    # If payment collected, create payment entry
    if amt_paid > 0:
        pay_id = f"PAY-{datetime.utcnow().strftime('%Y%m%d')}-{int(time.time()*1000) % 10000:04d}"
        payment_record = Payment(
            id=pay_id,
            invoice_id=inv_id,
            invoice_number=inv_number,
            patient_id=p_id,
            patient_name=p_name,
            amount=amt_paid,
            method=p_method,
            transaction_reference=p_ref or f"REC-{inv_number}",
            date=payload.date,
            time=payload.time or "10:30 AM",
            status="Completed",
            notes=f"Initial payment for {inv_number}",
            created_by_id=str(current_user.id) if current_user else "usr_1004",
            created_by_name=staff_name,
            created_by_role=staff_role,
            received_by=received_by_str,
        )
        db.add(payment_record)

    # Deduct inventory for confirmed billing (non-draft)
    staff_dispenser = current_user.full_name if current_user else (staff_name or "Pharmacist")
    deduct_invoice_inventory(invoice, db, current_user_name=staff_dispenser)

    db.commit()
    db.refresh(invoice)
    fast_cache.invalidate_prefix("patients")
    fast_cache.invalidate_prefix("billing")
    fast_cache.invalidate_prefix("dashboard")
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("appointments")
    return format_invoice(invoice)


@router.put("/{invoice_id}", response_model=InvoiceResponse)
def update_invoice(
    invoice_id: str,
    payload: InvoiceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:edit")),
):
    """
    Update existing invoice line items, pricing, or details.
    """
    inv = db.query(Invoice).filter(
        or_(Invoice.id == invoice_id, Invoice.invoice_number == invoice_id)
    ).first()
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Invoice '{invoice_id}' not found",
        )

    if payload.items is not None:
        inv.items = payload.items
        # Recompute totals from items
        subtotal = round(sum(float(it.get("quantity", 1)) * float(it.get("unitPrice", it.get("unit_price", 0))) for it in payload.items), 2)
        discount = round(sum(float(it.get("discount", 0.0)) for it in payload.items), 2)
        inv.subtotal = subtotal
        inv.discount = discount
        inv.tax = round(max(0.0, subtotal - discount) * ((inv.tax_percentage or 0.0) / 100.0), 2)
        inv.total = round(max(0.0, subtotal - discount) + inv.tax, 2)
        inv.net_payable = inv.total
        inv.balance_due = max(0.0, round(inv.total - (inv.amount_paid or 0.0), 2))
        if inv.balance_due <= 0.01 and (inv.amount_paid or 0.0) > 0:
            inv.payment_status = "Paid"
        has_meds = any(it.get("category") in ("Medicines", "Pharmacy") for it in payload.items)
        med_suffix = " (incl. Medicines)" if has_meds else ""
        inv.summary_items = f"{len(payload.items)} items{med_suffix}"

    if payload.subtotal is not None:
        inv.subtotal = payload.subtotal
    if payload.discount is not None:
        inv.discount = payload.discount
    if payload.tax is not None:
        inv.tax = payload.tax
    if payload.total is not None:
        inv.total = payload.total
        inv.net_payable = payload.total
        inv.balance_due = max(0.0, inv.total - (inv.amount_paid or 0.0))

    if payload.amount_paid is not None:
        inv.amount_paid = payload.amount_paid
        inv.balance_due = max(0.0, inv.total - inv.amount_paid)

    if payload.payment_status or payload.status:
        inv.payment_status = payload.status or payload.payment_status
    if payload.payment_method or payload.payment_mode:
        inv.payment_method = payload.payment_method or payload.payment_mode
        inv.payment_mode = inv.payment_method

    if payload.patient_name:
        inv.patient_name = payload.patient_name
    if payload.patient_phone:
        inv.patient_phone = payload.patient_phone
    if payload.doctor_name:
        inv.doctor_name = payload.doctor_name
    if payload.doctor_specialty:
        inv.doctor_specialty = payload.doctor_specialty
    if payload.notes:
        inv.notes = payload.notes
    if payload.transaction_reference:
        inv.transaction_reference = payload.transaction_reference

    # If invoice was previously draft and is now confirmed/paid, deduct inventory
    if not getattr(inv, "stock_deducted", False) and (inv.payment_status or "").lower() != "draft":
        staff_dispenser = current_user.full_name if current_user else "Pharmacist"
        deduct_invoice_inventory(inv, db, current_user_name=staff_dispenser)

    db.commit()
    db.refresh(inv)
    fast_cache.invalidate_prefix("billing")
    fast_cache.invalidate_prefix("dashboard")
    fast_cache.invalidate_prefix("pharmacy")
    return format_invoice(inv)


@router.post("/{invoice_id}/payment", response_model=InvoiceResponse)
def record_payment(
    invoice_id: str,
    payload: PaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:create")),
):
    """
    Record payment against an invoice:
    - Increments amount_paid
    - Decrements balance_due
    - Updates payment status to 'Paid' or 'Partially Paid'
    - Creates new record in 'payments' table
    """
    inv = db.query(Invoice).filter(
        or_(Invoice.id == invoice_id, Invoice.invoice_number == invoice_id)
    ).first()
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Invoice '{invoice_id}' not found",
        )

    if payload.payment_amount <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment amount must be greater than 0",
        )

    current_paid = round(inv.amount_paid or 0.0, 2)
    pay_amount = round(payload.payment_amount, 2)
    new_paid = round(current_paid + pay_amount, 2)
    new_balance = max(0.0, round((inv.total or 0.0) - new_paid, 2))

    inv.amount_paid = new_paid
    inv.balance_due = new_balance
    inv.payment_method = payload.payment_method
    inv.payment_mode = payload.payment_method
    inv.transaction_reference = payload.transaction_reference
    inv.payment_date = payload.date or datetime.utcnow().strftime("%Y-%m-%d")

    if new_balance <= 0.01:
        inv.payment_status = "Paid"
    else:
        inv.payment_status = "Partially Paid"

    # Ensure patient is linked or registered in PostgreSQL database
    if not inv.patient_id or not db.query(Patient).filter(Patient.id == inv.patient_id).first():
        pat = None
        if inv.patient_phone:
            clean_digits = re.sub(r'\D', '', inv.patient_phone)
            if len(clean_digits) >= 10:
                pat = db.query(Patient).filter(
                    Patient.mobile.ilike(f"%{clean_digits[-10:]}%")
                ).order_by(Patient.created_at.desc()).first()
        if not pat and inv.patient_name:
            pat = db.query(Patient).filter(
                Patient.name.ilike(inv.patient_name.strip())
            ).order_by(Patient.created_at.desc()).first()

        if pat:
            inv.patient_id = pat.id
        elif inv.patient_name:
            new_uhid = generate_daily_patient_id(db, payload.date or inv.date)
            name_parts = inv.patient_name.strip().split()
            initials = "".join([p[0].upper() for p in name_parts[:2]]) if name_parts else "PT"
            inv_t = (getattr(inv, "invoice_type", None) or getattr(inv, "type", None) or "").lower()
            is_inv_pharma = "pharmacy" in inv_t
            new_pat = Patient(
                id=new_uhid,
                name=inv.patient_name.strip(),
                avatar=initials,
                avatar_bg="bg-teal-600",
                mobile=inv.patient_phone or "+91 98000 00000",
                doctor=inv.doctor_name if (inv.doctor_name and not (is_inv_pharma and any(x in inv.doctor_name.lower() for x in ["abhishek", "abhisek"]))) else ("Staff Pharmacist / OTC" if is_inv_pharma else "Dr. Abhishek Anand"),
                type=inv.doctor_specialty or ("Pharmacy & Dispensary" if is_inv_pharma else "General OPD"),
                created_at=datetime.utcnow(),
            )
            db.add(new_pat)
            db.flush()
            inv.patient_id = new_pat.id

    pay_id = f"PAY-{datetime.utcnow().strftime('%Y%m%d')}-{int(time.time()*1000) % 10000:04d}"
    payment_record = Payment(
        id=pay_id,
        invoice_id=inv.id,
        invoice_number=inv.invoice_number,
        patient_id=inv.patient_id,
        patient_name=inv.patient_name,
        amount=payload.payment_amount,
        method=payload.payment_method,
        transaction_reference=payload.transaction_reference or f"REC-{pay_id}",
        date=payload.date or datetime.utcnow().strftime("%Y-%m-%d"),
        time=payload.time or "10:30 AM",
        status="Completed",
        notes=payload.notes or f"Outpatient receipt for {inv.invoice_number}",
    )
    db.add(payment_record)

    db.commit()
    db.refresh(inv)
    fast_cache.invalidate_prefix("patients")
    fast_cache.invalidate_prefix("billing")
    fast_cache.invalidate_prefix("dashboard")
    fast_cache.invalidate_prefix("appointments")
    return format_invoice(inv)


@router.post("/{invoice_id}/cancel", response_model=InvoiceResponse)
def cancel_invoice(
    invoice_id: str,
    payload: CancelInvoiceRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:delete")),
):
    """
    Cancel invoice with cancellation reason.
    """
    inv = db.query(Invoice).filter(
        or_(Invoice.id == invoice_id, Invoice.invoice_number == invoice_id)
    ).first()
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Invoice '{invoice_id}' not found",
        )

    if inv.payment_status == "Cancelled":
        return format_invoice(inv)

    staff_name = current_user.full_name if current_user else "Pharmacist"
    restore_invoice_inventory(inv, db, current_user_name=staff_name, reason=payload.reason or "Invoice Cancelled")

    inv.payment_status = "Cancelled"
    inv.notes = f"{inv.notes or ''} [Cancelled: {payload.reason}]".strip()
    db.commit()
    db.refresh(inv)
    fast_cache.invalidate_prefix("billing")
    fast_cache.invalidate_prefix("dashboard")
    fast_cache.invalidate_prefix("pharmacy")
    return format_invoice(inv)


@router.post("/{invoice_id}/refund", response_model=InvoiceResponse)
def refund_invoice(
    invoice_id: str,
    payload: RefundInvoiceRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:approve")),
):
    """
    Process refund on an invoice with refund reason, method, and amount.
    """
    inv = db.query(Invoice).filter(
        or_(Invoice.id == invoice_id, Invoice.invoice_number == invoice_id)
    ).first()
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Invoice '{invoice_id}' not found",
        )

    inv.payment_status = "Refunded"
    inv.notes = f"{inv.notes or ''} [Refunded ₹{payload.refund_amount} via {payload.refund_mode}: {payload.refund_reason}]".strip()

    # Log refund transaction in payments
    pay_id = f"REF-{datetime.utcnow().strftime('%Y%m%d')}-{int(time.time()*1000) % 10000:04d}"
    refund_record = Payment(
        id=pay_id,
        invoice_id=inv.id,
        invoice_number=inv.invoice_number,
        patient_id=inv.patient_id,
        patient_name=inv.patient_name,
        amount=-abs(payload.refund_amount),
        method=payload.refund_mode,
        transaction_reference=f"REF-{pay_id}",
        date=datetime.utcnow().strftime("%Y-%m-%d"),
        time="10:30 AM",
        status="Refunded",
        notes=f"Refund: {payload.refund_reason}",
    )
    db.add(refund_record)

    db.commit()
    db.refresh(inv)
    fast_cache.invalidate_prefix("billing")
    fast_cache.invalidate_prefix("dashboard")
    return format_invoice(inv)


@router.delete("/{invoice_id}", status_code=status.HTTP_200_OK)
def delete_invoice(
    invoice_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission(["billing:delete", "billing:manage"])),
):
    """
    Permanently delete an invoice.
    If the invoice had medicine stock deducted from inventory, automatically
    restores the exact deducted quantities back into their respective batches,
    re-aggregates medicine inventory totals, and logs an audit StockMovement record.
    Associated payment records are cleanly removed.
    """
    inv = db.query(Invoice).filter(
        or_(Invoice.id == invoice_id, Invoice.invoice_number == invoice_id)
    ).first()
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Invoice '{invoice_id}' not found",
        )

    staff_name = current_user.full_name if current_user else "Pharmacist"
    inv_num = inv.invoice_number or inv.id
    restored = False

    # Check if this invoice had deducted inventory stock and restore it
    has_meds = any(
        it.get("category") in ("Medicines", "Pharmacy") or
        it.get("medicine_id") or it.get("medicineId") or
        bool(it.get("deducted_batches"))
        for it in (inv.items or [])
    ) or bool(inv.medicines)

    if getattr(inv, "stock_deducted", False) or (inv.payment_status != "Cancelled" and has_meds):
        restore_invoice_inventory(
            inv,
            db,
            current_user_name=staff_name,
            reason=f"Restored stock from deleted invoice {inv_num}",
        )
        restored = True

    # Remove associated payment records
    db.query(Payment).filter(
        or_(Payment.invoice_id == inv.id, Payment.invoice_number == inv.invoice_number)
    ).delete(synchronize_session=False)

    # Delete invoice record
    db.delete(inv)
    db.commit()

    # Invalidate fast_cache
    fast_cache.invalidate_prefix("billing")
    fast_cache.invalidate_prefix("dashboard")
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("inventory")
    fast_cache.invalidate_prefix("patients")
    fast_cache.invalidate_prefix("appointments")

    return {
        "success": True,
        "message": f"Invoice '{inv_num}' deleted successfully.",
        "restored_stock": restored,
        "invoice_id": inv.id,
        "invoice_number": inv_num,
    }
