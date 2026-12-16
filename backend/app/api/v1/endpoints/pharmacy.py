from typing import List, Optional, Dict, Any
from datetime import datetime, date, timedelta, timezone
import threading
import time
from decimal import Decimal
import io
import csv
import uuid
import re
import openpyxl
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status, UploadFile, File
from pydantic import TypeAdapter
from sqlalchemy.orm import Session, joinedload, contains_eager
from sqlalchemy.orm.attributes import flag_modified, set_committed_value
from sqlalchemy import or_, func
from sqlalchemy.exc import IntegrityError

from app.db.session import get_db
from app.db.parallel import submit_read
from app.core.date_ranges import ist_today
from app.models.pharmacy import Medicine, MedicineBatch, StockMovement, DispensingRecord
from app.models.auth import User, AuditLog
from app.api.deps import require_permission
from app.schemas.pharmacy import (
    MedicineCreate,
    MedicineUpdate,
    MedicineResponse,
    MedicineBatchCreate,
    MedicineBatchUpdate,
    MedicineBatchResponse,
    StockInRequest,
    StockAdjustmentRequest,
    DispenseRequest,
    StockMovementResponse,
    DispensingRecordResponse,
    PharmacyAnalyticsResponse,
    InventoryAuditResponse,
)
from app.core.cache import fast_cache
from app.core import stock_entry as entry
from app.core.audit import field_changes, record_edit
from app.core.medicine_sales import _allocate
from app.core.inventory_valuation import (
    batch_potential_out,
    inventory_summary,
    medicine_potential,
    today_ist,
)
from app.core.pharmacy_pricing import (
    to_paise,
    to_rupees,
    line_amount_paise,
    gst_rate_percent,
    included_gst_paise,
    bill_totals,
    units_for_quantity,
    units_from_parts,
    split_units,
    unit_price_paise,
    pack_unit_nouns,
    quantity_label,
    batch_list_price_paise,
    batch_price_ceiling_paise,
)

router = APIRouter()


def _calculate_strips_multiplier(packaging_breakdown: Optional[str], qty: float, pack_size: Optional[int]) -> float:
    """
    Computes pricing multiplier for Total MRP and Total Purchase Cost:
    Rule: Multiply selling price with strips; if not then multiply with quantity.
    Handles 'X strips + Y', 'X strips', and pack_size > 1.
    """
    pkg = str(packaging_breakdown or "").strip().lower()
    ps = float(pack_size or 1)
    if ps > 1:
        return float(qty) / ps
    if "strip" in pkg:
        m = re.search(r"(\d+)\s*strip", pkg)
        loose_m = re.search(r"strip\w*\s*\+\s*(\d+)", pkg)
        if m:
            strips = float(m.group(1))
            loose = float(loose_m.group(1)) if loose_m else 0.0
            return strips + (loose / ps if ps > 1 else 0.0)
    return float(qty)


_COLUMN_KEYS = {
    Medicine: frozenset(Medicine.__table__.columns.keys()),
    MedicineBatch: frozenset(MedicineBatch.__table__.columns.keys()),
}
_NUMBER = (int, float, Decimal)


def _put(obj, attr: str, value) -> None:
    """
    Set an attribute, but leave a database column alone when the value is unchanged.
    Floats computed here never compare equal to the stored Decimals, so a plain setattr
    made every enrich (inside a write) rewrite every batch of the medicine: one extra
    UPDATE round trip per batch. Numbers equal to the paisa count as unchanged.
    """
    if attr in _COLUMN_KEYS.get(type(obj), ()):
        current = getattr(obj, attr, None)
        if isinstance(value, _NUMBER) and isinstance(current, _NUMBER) and not isinstance(value, bool):
            if abs(float(value) - float(current)) < 0.005:
                return
        elif current == value:
            return
    setattr(obj, attr, value)


def _enrich_medicine(med: Medicine) -> Medicine:
    """
    Computes real-time batch aggregations, total units, valuation, and dynamic status.
    Column values are written only when they change (see _put), so calling this inside
    a write transaction updates just the rows whose figures really moved.
    """
    batches = med.batches or []
    today = ist_today()

    if batches:
        total_units = 0
        total_free = 0
        total_purchase_val = 0.0
        total_retail_val = 0.0
        active_batch = None
        has_expired = False
        all_expired = True

        for b in batches:
            b_qty = b.batch_quantity or 0
            f_qty = b.free_quantity or 0
            # Paid inventory units
            total_units += b_qty
            total_free += f_qty

            p_price = float(b.purchase_price or 0.0)
            s_price = float(b.selling_price or b.mrp or 0.0)

            # Rule: for total mrp multiply selling price with strips, if not then multiply with quantity
            mult = _calculate_strips_multiplier(
                b.packaging_breakdown or med.packaging_breakdown,
                b_qty,
                b.pack_size or med.pack_size or 1,
            )

            b_cost = round(mult * p_price, 2)
            b_mrp = round(mult * s_price, 2)
            b_margin = round(max(0.0, b_mrp - b_cost), 2)
            b_pct = round((b_margin / b_mrp * 100), 2) if b_mrp > 0 else 0.0

            _put(b, "purchase_value", b_cost)
            _put(b, "retail_value", b_mrp)
            _put(b, "gross_margin", b_margin)
            _put(b, "margin_percent", b_pct)
            _put(b, "total_cost", b_cost)
            _put(b, "total_mrp", b_mrp)

            total_purchase_val += b_cost
            total_retail_val += b_mrp

            if b.expiry_date and b.expiry_date < today:
                has_expired = True
            else:
                all_expired = False

            if b_qty > 0 and not active_batch:
                active_batch = b

        if not active_batch and batches:
            active_batch = batches[-1]

        _put(med, "stock_qty", total_units)
        _put(med, "free_qty", total_free)
        _put(med, "total_stock", total_units)
        _put(med, "purchase_value", round(total_purchase_val, 2))
        _put(med, "retail_value", round(total_retail_val, 2))
        _put(med, "gross_margin", round(max(0.0, total_retail_val - total_purchase_val), 2))
        _put(med, "margin_percent", round((med.gross_margin / total_retail_val * 100), 2) if total_retail_val > 0 else 0.0)

        ps_med = int(getattr(med, "pack_size", 1) or 1)
        pkg_med = str(med.packaging_breakdown or "").lower()
        if ps_med > 1 or "strip" in pkg_med:
            strips_val = total_units // ps_med
            loose_val = total_units % ps_med
            _put(med, "packaging_breakdown", f"{strips_val} strips + {loose_val}")

        if active_batch:
            _put(med, "batch_no", active_batch.batch_number)
            if active_batch.expiry_date:
                _put(med, "expiry_date", active_batch.expiry_date.strftime("%Y-%m-%d"))
            _put(med, "cost_price", float(active_batch.purchase_price or 0.0))
            _put(med, "purchase_price", active_batch.purchase_price)
            _put(med, "unit_price", float(active_batch.selling_price or active_batch.mrp or 0.0))
            _put(med, "selling_price", active_batch.selling_price)
            _put(med, "mrp", active_batch.mrp)
            _put(med, "hsn_code", active_batch.hsn_code or med.hsn_code)
            _put(med, "packaging_breakdown", active_batch.packaging_breakdown or med.packaging_breakdown)
            _put(med, "s_no", active_batch.s_no or med.s_no)
            _put(med, "cgst_percent", active_batch.cgst_percent)
            _put(med, "sgst_percent", active_batch.sgst_percent)
            _put(med, "igst_percent", active_batch.igst_percent)
            _put(med, "gst_rate", active_batch.gst_rate or med.gst_rate)
            _put(med, "total_cost", round(total_purchase_val, 2))
            _put(med, "total_mrp", round(total_retail_val, 2))

        min_lvl = med.min_stock_level or med.reorder_level or 20
        if all_expired and batches:
            _put(med, "status", "Expired")
        elif total_units <= 0:
            _put(med, "status", "Out of Stock")
        elif total_units <= min_lvl:
            _put(med, "status", "Low Stock")
        else:
            _put(med, "status", "In Stock")
    else:
        stock = med.stock_qty or 0
        min_lvl = med.min_stock_level or med.reorder_level or 20
        cost = float(med.cost_price or med.purchase_price or 0.0)
        sell = float(med.unit_price or med.selling_price or med.mrp or 0.0)

        mult = _calculate_strips_multiplier(
            med.packaging_breakdown,
            stock,
            med.pack_size or 1,
        )
        cost_val = round(mult * cost, 2)
        sell_val = round(mult * sell, 2)
        margin_val = round(max(0.0, sell_val - cost_val), 2)
        pct_val = round((margin_val / sell_val * 100), 2) if sell_val > 0 else 0.0

        _put(med, "total_stock", stock)
        _put(med, "purchase_value", cost_val)
        _put(med, "retail_value", sell_val)
        _put(med, "gross_margin", margin_val)
        _put(med, "margin_percent", pct_val)
        _put(med, "total_cost", cost_val)
        _put(med, "total_mrp", sell_val)

        today_str = today.strftime("%Y-%m-%d")
        if med.expiry_date and med.expiry_date < today_str:
            _put(med, "status", "Expired")
        elif stock <= 0:
            _put(med, "status", "Out of Stock")
        elif stock <= min_lvl:
            _put(med, "status", "Low Stock")
        else:
            _put(med, "status", "In Stock")

    _attach_potential(med)
    return med


def _attach_potential(med: Medicine) -> None:
    """
    Potential profit at MRP of the stock on hand, per batch and for the medicine
    (app/core/inventory_valuation.py). Plain attributes, not columns: nothing is written.
    """
    mp = medicine_potential(med, today_ist())
    for b in med.batches or []:
        bp = mp["batches"].get(b.id)
        if bp is not None:
            b.potential = batch_potential_out(bp)
    med.potential = mp["summary"]


_MEDICINE_LIST = TypeAdapter(List[MedicineResponse])


@router.get("/medicines", response_model=List[MedicineResponse])
@router.get("/", response_model=List[MedicineResponse])
def get_medicines(
    category: Optional[str] = Query(None, description="Filter by drug category"),
    search: Optional[str] = Query(None, description="Search medicine by name, generic, batch, or HSN"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by stock status"),
    low_stock: bool = Query(False, description="Filter medicines needing reorder"),
    limit: int = Query(500, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission(["pharmacy:view", "billing:view", "appointments:view", "consultations:view"])),
):
    """
    List all pharmacy stock items from PostgreSQL with search, category, and status filters.
    Includes batch-wise stock aggregations and valuation metrics.
    """
    # The IST date is in the key: expiry (and so potential profit) changes at IST midnight.
    cache_key = f"pharmacy:medicines:{today_ist()}:{category}:{search}:{status_filter}:{low_stock}:{limit}:{offset}"
    cached = fast_cache.get(cache_key)
    if cached is not None:
        return Response(content=cached, media_type="application/json")

    query = db.query(Medicine).options(joinedload(Medicine.batches))

    if category and category.upper() not in ["ALL", ""]:
        query = query.filter(Medicine.category == category)

    if search:
        search_term = f"%{search.strip()}%"
        # Search by medicine name, generic name, item code, HSN code, batch number, manufacturer, packaging or IDs
        query = query.outerjoin(MedicineBatch).filter(
            or_(
                Medicine.name.ilike(search_term),
                Medicine.generic_name.ilike(search_term),
                Medicine.item_code.ilike(search_term),
                Medicine.hsn_code.ilike(search_term),
                Medicine.batch_no.ilike(search_term),
                Medicine.manufacturer.ilike(search_term),
                Medicine.id.ilike(search_term),
                Medicine.packaging_breakdown.ilike(search_term),
                MedicineBatch.batch_number.ilike(search_term),
                MedicineBatch.id.ilike(search_term),
                MedicineBatch.hsn_code.ilike(search_term),
                MedicineBatch.packaging_breakdown.ilike(search_term),
            )
        ).distinct()

    medicines = query.order_by(Medicine.name.asc()).offset(offset).limit(limit).all()

    # Recalculate dynamic status and financial metrics
    results = []
    for med in medicines:
        _enrich_medicine(med)

        # Apply stock/status filters
        if low_stock and (med.stock_qty or 0) > (med.min_stock_level or med.reorder_level or 20):
            continue

        if status_filter and status_filter.upper() not in ["ALL", ""]:
            sf = status_filter.strip().upper()
            curr_status = (med.status or "").upper()
            today = ist_today()
            thresh = today + timedelta(days=90)

            if sf in ["LOW_STOCK", "LOW STOCK"] and curr_status != "LOW STOCK":
                continue
            elif sf in ["OUT_OF_STOCK", "OUT OF STOCK"] and curr_status != "OUT OF STOCK":
                continue
            elif sf in ["IN_STOCK", "IN STOCK", "ADEQUATE STOCK", "ADEQUATE"] and curr_status != "IN STOCK":
                continue
            elif sf in ["EXPIRED"]:
                is_exp = curr_status == "EXPIRED" or any(b.expiry_date and b.expiry_date < today for b in (med.batches or []))
                if not is_exp:
                    continue
            elif sf in ["EXPIRING_SOON", "EXPIRING SOON", "EXPIRING"]:
                is_soon = any(b.expiry_date and today <= b.expiry_date <= thresh for b in (med.batches or []))
                if not is_soon and med.expiry_date:
                    try:
                        ed = datetime.strptime(med.expiry_date, "%Y-%m-%d").date()
                        is_soon = today <= ed <= thresh
                    except Exception:
                        pass
                if not is_soon:
                    continue
            elif sf in ["SAFE", "NOT_EXPIRING", "SAFE STOCK"]:
                is_exp = curr_status == "EXPIRED" or any(b.expiry_date and b.expiry_date < today for b in (med.batches or []))
                is_soon = any(b.expiry_date and today <= b.expiry_date <= thresh for b in (med.batches or []))
                if is_exp or is_soon or (med.stock_qty or 0) <= 0:
                    continue

        results.append(med)

    # The cache holds the encoded JSON, not the ORM objects: re-validating and encoding
    # the list on every hit cost 27 ms for 131 medicines and 133 ms for 500.
    body = _MEDICINE_LIST.dump_json(_MEDICINE_LIST.validate_python(results, from_attributes=True))
    fast_cache.set(cache_key, body)
    return Response(content=body, media_type="application/json")


@router.get("/analytics", response_model=PharmacyAnalyticsResponse)
def get_pharmacy_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission(["pharmacy:view", "billing:view", "appointments:view", "consultations:view"])),
):
    """
    Real-time inventory KPIs computed directly from PostgreSQL batch & catalog tables.
    """
    cache_key = f"pharmacy:analytics:{today_ist()}"
    cached = fast_cache.get(cache_key)
    if cached is not None:
        return cached

    medicines = db.query(Medicine).options(joinedload(Medicine.batches)).all()
    today = ist_today()
    expiring_threshold = today + timedelta(days=90)

    total_drugs = len(medicines)
    in_stock_count = 0
    low_stock_count = 0
    out_of_stock_count = 0
    expiring_soon_count = 0
    total_inventory_units = 0
    total_retail_value = 0.0
    total_purchase_value = 0.0

    for med in medicines:
        _enrich_medicine(med)
        qty = med.stock_qty or 0
        total_inventory_units += qty
        total_retail_value += (med.retail_value or 0.0)
        total_purchase_value += (med.purchase_value or 0.0)

        # Check expiring soon across batches or medicine expiry_date
        has_expiring_soon = False
        if med.batches:
            for b in med.batches:
                if b.expiry_date and today < b.expiry_date <= expiring_threshold:
                    has_expiring_soon = True
                    break
        elif med.expiry_date:
            try:
                exp_d = datetime.strptime(med.expiry_date, "%Y-%m-%d").date()
                if today < exp_d <= expiring_threshold:
                    has_expiring_soon = True
            except Exception:
                pass

        if has_expiring_soon:
            expiring_soon_count += 1

        min_lvl = med.min_stock_level or med.reorder_level or 20
        if qty <= 0:
            out_of_stock_count += 1
        elif qty <= min_lvl:
            low_stock_count += 1
        else:
            in_stock_count += 1

    # Potential profit at MRP of the sellable stock (GST excluded on both sides, expired and
    # uncosted batches left out, negative margins kept). Never part of revenue or earnings.
    valuation = inventory_summary(medicines, today_ist())
    projected_margin = valuation["potential_profit"] or 0.0

    res = PharmacyAnalyticsResponse(
        total_drugs=total_drugs,
        in_stock_count=in_stock_count,
        low_stock_count=low_stock_count,
        out_of_stock_count=out_of_stock_count,
        expiring_soon_count=expiring_soon_count,
        total_inventory_units=total_inventory_units,
        total_stock_value=round(total_retail_value, 2),
        total_purchase_value=round(total_purchase_value, 2),
        projected_gross_margin=round(projected_margin, 2),
        inventory_valuation=valuation,
    )
    fast_cache.set(cache_key, res)
    return res


@router.get("/movements", response_model=List[StockMovementResponse])
def get_stock_movements(
    limit: int = Query(100, le=500),
    offset: int = Query(0, ge=0),
    medicine_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission(["pharmacy:view", "billing:view", "appointments:view", "consultations:view"])),
):
    """
    Fetch complete audit trail of all inventory movements.
    """
    query = db.query(StockMovement)
    if medicine_id:
        query = query.filter(StockMovement.medicine_id == medicine_id)
    return query.order_by(StockMovement.created_at.desc()).offset(offset).limit(limit).all()


@router.get("/dispensing", response_model=List[DispensingRecordResponse])
def get_dispensing_history(
    limit: int = Query(100, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission(["pharmacy:view", "billing:view", "appointments:view", "consultations:view"])),
):
    """
    Fetch POS dispensing sales and prescription dispensing history.
    """
    return db.query(DispensingRecord).order_by(DispensingRecord.created_at.desc()).offset(offset).limit(limit).all()


@router.get("/medicines/{medicine_id}", response_model=MedicineResponse)
def get_medicine_by_id(
    medicine_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission(["pharmacy:view", "billing:view", "appointments:view", "consultations:view"])),
):
    med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{medicine_id}' not found")
    _enrich_medicine(med)
    return med


def _commit_entry(db: Session, txn_id: Optional[str], print_: str, replayed):
    """Commit one stock entry. A second process saving the same form loses on the audit
    row's primary key, rolls back and returns the first entry through ``replayed``."""
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        done = entry.replay(db, txn_id, print_)
        if done:
            return replayed(done)
        raise entry.bad("The stock entry clashed with another save. Check the stock, then retry.", 409)
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    return None


def _entry_note(med: Medicine, units: int, free: int, source: str, cost: float, supplier: str, remarks: str) -> str:
    pack = int(med.pack_size or 1)
    note = f"{source}: received {quantity_label(units, pack, med.dosage_form)}"
    if free:
        note += f" + {quantity_label(free, pack, med.dosage_form)} free"
    note += f". Cost per pack: {f'₹{cost:.2f}' if cost > 0 else 'not recorded'}."
    if supplier:
        note += f" Supplier: {supplier}."
    if remarks:
        note += f" {remarks}"
    return note


def _entry_details(payload, med: Medicine, batch: MedicineBatch, units: int, free: int, previous: int, **extra) -> dict:
    return {
        "source": entry.entry_source(payload.invoice_no),
        "batch_number": batch.batch_number,
        "batch_id": batch.id,
        "units": units,
        "free_units": free,
        "pack_size": int(med.pack_size or 1),
        "previous_stock": previous,
        "updated_stock": previous + units + free,
        "purchase_price": float(batch.purchase_price or 0) or None,
        "mrp": float(batch.mrp or 0),
        "selling_price": float(batch.selling_price or 0),
        "gst_percent": gst_rate_percent(batch),
        "manufacturing_date": batch.manufacturing_date,
        "expiry_date": batch.expiry_date,
        "supplier_name": entry.clean(payload.supplier_name) or None,
        "invoice_no": entry.clean(payload.invoice_no) or None,
        "remarks": entry.clean(payload.remarks) or None,
        "reason": f"{entry.entry_source(payload.invoice_no)}: +{units + free} units, batch {batch.batch_number}",
        **extra,
    }


def _stock_movement(db: Session, user: User, med: Medicine, batch: MedicineBatch, payload,
                    units: int, free: int, previous: int) -> StockMovement:
    source = entry.entry_source(payload.invoice_no)
    movement = StockMovement(
        id=_movement_id(med.id),
        medicine_id=med.id,
        medicine_name=med.name,
        movement_type=entry.movement_type(source),
        quantity_change=units + free,
        previous_stock=previous,
        new_stock=previous + units + free,
        batch_no=batch.batch_number,
        reference_no=entry.clean(payload.invoice_no) or "MANUAL-ENTRY",
        notes=_entry_note(med, units, free, source, float(batch.purchase_price or 0),
                          entry.clean(payload.supplier_name),
                          entry.clean(payload.remarks or getattr(payload, "notes", None))),
        performed_by=entry.user_name(user),
    )
    db.add(movement)
    return movement


def _build_batch(med: Medicine, payload, batch_number: str, units: int, free: int, *,
                 expiry, manufactured, purchase, mrp, selling, gst: dict, hsn: Optional[str],
                 batch_id: Optional[str] = None) -> MedicineBatch:
    return MedicineBatch(
        id=batch_id or entry.new_batch_id(med.id),
        medicine_id=med.id,
        batch_number=batch_number,
        hsn_code=hsn or med.hsn_code,
        batch_quantity=units,
        free_quantity=free,
        pack_size=int(med.pack_size or 1),
        purchase_price=float(purchase or 0),
        mrp=mrp,
        selling_price=selling,
        manufacturing_date=manufactured,
        expiry_date=expiry,
        minimum_stock_level=med.min_stock_level or 20,
        stock_status="Active",
        **gst,
    )


def _usual_gst(med: Medicine) -> float:
    """The medicine's current GST rate, for an entry that doesn't state one."""
    return float(med.gst_rate or 0) or (gst_rate_percent(med.batches[-1]) if med.batches else 0.0)


def _required_batch_number(value: Optional[str]) -> str:
    number = entry.clean(value)
    if not number:
        raise entry.bad("Batch number is required.")
    return number


@router.post("/medicines", response_model=MedicineResponse, status_code=status.HTTP_201_CREATED)
def create_medicine(
    payload: MedicineCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:create")),
):
    """
    Add a new medicine and, when stock is given, its first batch, in one transaction.
    No purchase bill is needed (see app/core/stock_entry.py).
    """
    print_ = entry.fingerprint("medicine", payload)

    def replayed(done: dict):
        med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == done["medicine_id"]).first()
        if not med:
            raise entry.bad("This entry was saved before and the medicine has since been deleted.", 409)
        return _enrich_medicine(med)

    with _dispense_lock:
        done = entry.replay(db, payload.client_txn_id, print_)
        if done:
            return replayed(done)

        name = entry.clean(payload.name)
        if not name:
            raise entry.bad("Medicine name is required.")
        existing = db.query(Medicine.id, Medicine.name, Medicine.strength, Medicine.dosage_form, Medicine.status).all()
        key = entry.medicine_key(name, payload.strength, payload.dosage_form or "Tablet")
        match = next((m for m in existing if entry.medicine_key(m.name, m.strength, m.dosage_form) == key), None)
        if match and not payload.allow_duplicate:
            archived = " (archived: restore it)" if match.status == "Archived" else ""
            raise entry.bad(
                f"'{match.name}' already exists as {match.id}{archived}. Add the stock to it with Stock In "
                "instead, or choose to create a separate record.",
                409,
            )

        med_id = payload.id
        if not med_id or any(m.id == med_id for m in existing):
            numbers = [int(x.group(1)) for x in (re.search(r"MED-(\d+)", str(m.id)) for m in existing) if x]
            med_id = f"MED-{max(numbers, default=100) + 1}"

        pack = int(payload.pack_size or 10)
        if pack < 1:
            raise entry.bad("Pack size must be at least 1.")
        units = entry.entry_units(
            payload.pack_quantity, payload.unit_quantity,
            payload.quantity if payload.quantity is not None else payload.stock_qty, pack,
        )
        free = payload.free_quantity if payload.free_quantity is not None else (payload.free_qty or 0)
        if units < 0 or free < 0:
            raise entry.bad("Quantities can't be negative.")
        batch_number = entry.clean(payload.batch_number or payload.batch_no)
        has_batch = bool(units + free) or bool(batch_number)

        purchase = float(payload.purchase_price or payload.cost_price or 0)
        gst = entry.gst_split(
            payload.gst_rate if payload.gst_rate is not None else payload.gst_percent,
            payload.cgst_percent, payload.sgst_percent, payload.igst_percent,
        )
        mrp = float(payload.mrp or 0)
        selling = float(payload.selling_price or payload.unit_price or 0)
        expiry = manufactured = None
        if has_batch:
            batch_number = _required_batch_number(batch_number)
            expiry = entry.parse_date(payload.expiry_date, "Expiry date")
            if not expiry:
                raise entry.bad("Expiry date is required.")
            manufactured = payload.manufacturing_date
            entry.check_dates(expiry, manufactured)
            mrp, selling = entry.check_prices(mrp, selling)

        minimum = payload.min_stock_level if payload.min_stock_level is not None else (payload.reorder_level or 20)
        med = Medicine(
            id=med_id,
            name=name,
            generic_name=entry.clean(payload.generic_name) or None,
            category=entry.clean(payload.category) or "General",
            item_code=payload.item_code,
            hsn_code=payload.hsn_code,
            dosage_form=payload.dosage_form or "Tablet",
            strength=entry.clean(payload.strength),
            pack_size=pack,
            stock_qty=0,
            min_stock_level=minimum,
            reorder_level=minimum,
            unit_price=selling,
            selling_price=selling,
            cost_price=purchase,
            purchase_price=purchase,
            mrp=mrp,
            gst_percent=gst["gst_rate"],
            # "" rather than None: None would fall back to the column's placeholder text.
            manufacturer=entry.clean(payload.manufacturer),
            rack_location=entry.clean(payload.rack_location),
            expiry_date=expiry.isoformat() if expiry else "",
            manufacturing_date=manufactured,
            batch_no=batch_number,
            sku=entry.clean(payload.sku) or None,
            status="Out of Stock",
            **gst,
        )
        db.add(med)
        db.flush()
        set_committed_value(med, "batches", [])

        batch = None
        if has_batch:
            batch = _build_batch(
                med, payload, batch_number, units, free, expiry=expiry, manufactured=manufactured,
                purchase=purchase, mrp=mrp, selling=selling, gst=gst, hsn=payload.hsn_code,
            )
            med.batches.append(batch)
        _enrich_medicine(med)
        if batch and units + free > 0:
            movement = _stock_movement(db, current_user, med, batch, payload, units, free, 0)
            details = _entry_details(payload, med, batch, units, free, 0,
                                     new_medicine=True, movement_id=movement.id)
        else:
            details = {"source": entry.entry_source(payload.invoice_no), "new_medicine": True,
                       "reason": "Medicine added to the catalogue without stock"}
        entry.log_entry(db, current_user, med, payload.client_txn_id, print_, details)

        again = _commit_entry(db, payload.client_txn_id, print_, replayed)
        if again is not None:
            return again
    db.refresh(med)
    return _enrich_medicine(med)


@router.put("/medicines/{medicine_id}", response_model=MedicineResponse)
def update_medicine(
    medicine_id: str,
    payload: MedicineUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:edit")),
):
    """
    Unrestricted inventory editing for authorized Super Admin / Pharmacist.
    Modifies all medicine master fields and synchronizes with the selected or active batch.
    Recalculates financial valuations, updates stock status, and logs a detailed audit trail.
    """
    med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{medicine_id}' not found")

    # Snapshot previous values for complete change audit log
    prev_state = {
        "name": med.name,
        "hsn_code": med.hsn_code or "",
        "category": med.category,
        "batch_no": med.batch_no or "",
        "stock_qty": int(med.stock_qty or 0),
        "free_qty": int(med.free_qty or 0),
        "cost_price": float(med.cost_price or 0.0),
        "unit_price": float(med.unit_price or 0.0),
        "mrp": float(med.mrp or 0.0),
        "packaging_breakdown": med.packaging_breakdown or "",
        "gst_rate": float(med.gst_rate or med.gst_percent or 0.0),
        "expiry_date": str(med.expiry_date or ""),
        "min_stock_level": int(med.min_stock_level or 20),
        "status": med.status or "In Stock",
    }

    # Locate target batch (by specified batch_id, batch_no, or default to latest batch)
    target_batch = None
    if payload.batch_id:
        target_batch = next((b for b in (med.batches or []) if b.id == payload.batch_id), None)
    if not target_batch and (payload.batch_no or payload.batchNumber):
        target_no = (payload.batch_no or payload.batchNumber).strip()
        target_batch = next((b for b in (med.batches or []) if b.batch_number and b.batch_number.upper() == target_no.upper()), None)
    if not target_batch and med.batches:
        target_batch = med.batches[-1]

    update_dict = payload.dict(exclude_unset=True)

    # 1. Update basic information
    if payload.name and payload.name.strip():
        med.name = payload.name.strip()
    if payload.generic_name is not None:
        med.generic_name = payload.generic_name.strip()
    if payload.category and payload.category.strip():
        med.category = payload.category.strip()
    if payload.dosage_form is not None:
        med.dosage_form = payload.dosage_form.strip()
    if payload.strength is not None:
        med.strength = payload.strength.strip()
    if payload.pack_size is not None:
        med.pack_size = payload.pack_size
        if target_batch:
            target_batch.pack_size = payload.pack_size

    hsn_val = payload.hsn_code or payload.hsnCode
    if hsn_val is not None:
        med.hsn_code = str(hsn_val).strip()
        if target_batch:
            target_batch.hsn_code = str(hsn_val).strip()

    pkg_val = payload.packaging_breakdown or payload.packagingBreakdown
    if pkg_val is not None:
        med.packaging_breakdown = str(pkg_val).strip()
        if target_batch:
            target_batch.packaging_breakdown = str(pkg_val).strip()

    batch_no_val = payload.batch_no or payload.batchNumber
    if batch_no_val and batch_no_val.strip():
        clean_batch = batch_no_val.strip()
        med.batch_no = clean_batch
        if target_batch:
            target_batch.batch_number = clean_batch

    # 2. Update Stock quantities (Paid & Free)
    new_stock = payload.stock_qty if payload.stock_qty is not None else payload.stockQuantity
    if new_stock is not None:
        if new_stock < 0:
            raise HTTPException(status_code=400, detail="Stock quantity cannot be negative")
        if target_batch:
            target_batch.batch_quantity = int(new_stock)
        med.stock_qty = int(new_stock)

    new_free = payload.free_qty if payload.free_qty is not None else payload.freeQuantity
    if new_free is not None:
        if new_free < 0:
            raise HTTPException(status_code=400, detail="Free bonus quantity cannot be negative")
        if target_batch:
            target_batch.free_quantity = int(new_free)
        med.free_qty = int(new_free)

    # 3. Update Pricing (Cost Price & Unit MRP)
    cost_val = payload.cost_price if payload.cost_price is not None else (payload.purchase_price if payload.purchase_price is not None else payload.costPrice)
    if cost_val is not None:
        if cost_val < 0:
            raise HTTPException(status_code=400, detail="Purchase cost price cannot be negative")
        med.cost_price = float(cost_val)
        med.purchase_price = Decimal(str(cost_val))
        if target_batch:
            target_batch.purchase_price = Decimal(str(cost_val))

    # MRP and selling price are separate: saving an edit must not raise the selling price to MRP.
    sell_val = next((v for v in (payload.selling_price, payload.unit_price, payload.unitPrice) if v is not None), None)
    mrp_val = payload.mrp if payload.mrp is not None else sell_val
    sell_val = sell_val if sell_val is not None else mrp_val
    if mrp_val is not None:
        if mrp_val < 0 or sell_val < 0:
            raise HTTPException(status_code=400, detail="Prices cannot be negative")
        med.mrp = Decimal(str(mrp_val))
        med.unit_price = float(sell_val)
        med.selling_price = Decimal(str(sell_val))
        if target_batch:
            target_batch.mrp = Decimal(str(mrp_val))
            target_batch.selling_price = Decimal(str(sell_val))

    gst_val = payload.gst_rate if payload.gst_rate is not None else (payload.gstRate if payload.gstRate is not None else payload.gst_percent)
    if gst_val is not None:
        if gst_val < 0 or gst_val > 100:
            raise HTTPException(status_code=400, detail="GST rate must be between 0% and 100%")
        med.gst_rate = Decimal(str(gst_val))
        med.gst_percent = float(gst_val)
        if target_batch:
            target_batch.gst_rate = Decimal(str(gst_val))

    # 4. Update Dates (Mfg & Expiry)
    mfg_raw = payload.manufacturing_date or payload.manufacturingDate
    if mfg_raw:
        if isinstance(mfg_raw, str):
            try:
                med.manufacturing_date = datetime.strptime(mfg_raw[:10], "%Y-%m-%d").date()
            except Exception:
                pass
        elif isinstance(mfg_raw, (date, datetime)):
            med.manufacturing_date = mfg_raw.date() if isinstance(mfg_raw, datetime) else mfg_raw
        if target_batch and med.manufacturing_date:
            target_batch.manufacturing_date = med.manufacturing_date

    exp_raw = payload.expiry_date or payload.expiryDate
    if exp_raw:
        if isinstance(exp_raw, str):
            try:
                med.expiry_date = exp_raw[:10]
                if target_batch:
                    target_batch.expiry_date = datetime.strptime(exp_raw[:10], "%Y-%m-%d").date()
            except Exception:
                pass
        elif isinstance(exp_raw, (date, datetime)):
            ed = exp_raw.date() if isinstance(exp_raw, datetime) else exp_raw
            med.expiry_date = ed.strftime("%Y-%m-%d")
            if target_batch:
                target_batch.expiry_date = ed

    # 5. Thresholds & Status
    min_val = payload.minimumStock if payload.minimumStock is not None else (payload.min_stock_level if payload.min_stock_level is not None else payload.reorder_level)
    if min_val is not None:
        med.min_stock_level = int(min_val)
        med.reorder_level = int(min_val)
        if target_batch:
            target_batch.minimum_stock_level = int(min_val)

    if payload.status:
        med.status = payload.status
        if target_batch:
            target_batch.stock_status = "Archived" if payload.status == "Archived" else "Active"

    # 6. Recalculate batch and medicine financials
    if target_batch:
        b_paid = int(target_batch.batch_quantity or 0)
        b_c = float(target_batch.purchase_price or 0.0)
        b_m = float(target_batch.mrp or 0.0)
        target_batch.total_cost = Decimal(str(round(b_paid * b_c, 2)))
        target_batch.total_mrp = Decimal(str(round(b_paid * b_m, 2)))
        target_batch.margin_percent = Decimal(str(round(((b_m - b_c) / b_m * 100), 2) if b_m > 0 else 0.0))

    _enrich_medicine(med)

    # 7. Audit Log recording
    updated_state = {
        "name": med.name,
        "hsn_code": med.hsn_code or "",
        "category": med.category,
        "batch_no": med.batch_no or "",
        "stock_qty": int(med.stock_qty or 0),
        "free_qty": int(med.free_qty or 0),
        "cost_price": float(med.cost_price or 0.0),
        "unit_price": float(med.unit_price or 0.0),
        "mrp": float(med.mrp or 0.0),
        "packaging_breakdown": med.packaging_breakdown or "",
        "gst_rate": float(med.gst_rate or med.gst_percent or 0.0),
        "expiry_date": str(med.expiry_date or ""),
        "min_stock_level": int(med.min_stock_level or 20),
        "status": med.status or "In Stock",
    }
    changed_fields = {
        k: {"previous": prev_state[k], "updated": updated_state[k]}
        for k in prev_state if prev_state[k] != updated_state[k]
    }

    action_name = "Medicine Details Updated"
    if ("stock_qty" in changed_fields or "free_qty" in changed_fields) and len(changed_fields) <= 2:
        action_name = "Stock Updated"
    elif ("cost_price" in changed_fields or "mrp" in changed_fields) and len(changed_fields) <= 2:
        action_name = "Pricing Corrected"

    audit_entry = AuditLog(
        id=f"AUD-{int(datetime.utcnow().timestamp())}-{uuid.uuid4().hex[:6]}",
        user_id=current_user.id,
        username=current_user.full_name or current_user.username or "Super Admin",
        action=action_name,
        resource="pharmacy",
        resource_id=med.id,
        details={
            "action_performed": action_name,
            "medicine_name": med.name,
            "batch_number": target_batch.batch_number if target_batch else med.batch_no,
            "batch_id": target_batch.id if target_batch else None,
            "changed_fields": changed_fields,
            "previous_stock": prev_state["stock_qty"],
            "updated_stock": updated_state["stock_qty"],
            "reason": payload.reason or "Super Admin inventory update",
        },
    )
    db.add(audit_entry)

    # 8. Record stock movement if physical quantity changed
    stock_delta = (med.stock_qty or 0) - (prev_state["stock_qty"] or 0)
    free_delta = (med.free_qty or 0) - (prev_state["free_qty"] or 0)
    total_delta = stock_delta + free_delta
    if total_delta != 0:
        mov = StockMovement(
            id=_movement_id(med.id),
            medicine_id=med.id,
            medicine_name=med.name,
            movement_type="Super Admin Inventory Adjustment",
            quantity_change=total_delta,
            previous_stock=prev_state["stock_qty"] + prev_state["free_qty"],
            new_stock=(med.stock_qty or 0) + (med.free_qty or 0),
            batch_no=target_batch.batch_number if target_batch else med.batch_no,
            reference_no=f"AUDIT-EDIT-{target_batch.batch_number if target_batch else med.id}",
            notes=payload.reason or f"Stock updated from {prev_state['stock_qty']} to {med.stock_qty} by {current_user.full_name or 'Super Admin'}",
            performed_by=current_user.full_name or "Super Admin",
        )
        db.add(mov)

    db.commit()
    db.refresh(med)
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    return _enrich_medicine(med)


@router.delete("/medicines/{medicine_id}")
def delete_medicine(
    medicine_id: str,
    permanent: bool = Query(False, description="Permanently delete if no history depends on it"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:delete")),
):
    """
    Safely delete or archive a medicine record.
    Defaults to soft-archival so historical prescriptions, billing, and stock records remain intact.
    """
    med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{medicine_id}' not found")

    if permanent:
        # Check if medicine is referenced in historical dispensing records
        dispensing_records = db.query(DispensingRecord).all()
        for rec in dispensing_records:
            items = rec.items or []
            for it in items:
                if isinstance(it, dict) and it.get("medicine_id") == medicine_id:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Cannot permanently delete '{med.name}' because it has historical patient dispensing records (ID: {rec.id}). Archiving is recommended.",
                    )
        db.delete(med)
        action_type = "MEDICINE_PERMANENTLY_DELETED"
    else:
        # Soft delete / archival
        med.status = "Archived"
        for b in (med.batches or []):
            b.stock_status = "Archived"
        action_type = "MEDICINE_ARCHIVED"

    audit = AuditLog(
        id=f"AUD-{int(datetime.utcnow().timestamp())}-{uuid.uuid4().hex[:6]}",
        user_id=current_user.id,
        username=current_user.full_name or current_user.username or "Super Admin",
        action=action_type,
        resource="pharmacy",
        resource_id=med.id,
        details={
            "medicine_name": med.name,
            "action": action_type,
            "permanent": permanent,
        },
    )
    db.add(audit)
    db.commit()
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    return {
        "success": True,
        "message": f"Medicine '{med.name}' {('permanently deleted' if permanent else 'archived')} successfully."
    }


@router.post("/medicines/{medicine_id}/restore", response_model=MedicineResponse)
def restore_medicine(
    medicine_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:edit")),
):
    """
    Restore an archived medicine back to active inventory catalogue.
    """
    med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{medicine_id}' not found")

    med.status = "In Stock" if (med.stock_qty or 0) > 0 else "Out of Stock"
    for b in (med.batches or []):
        if b.stock_status == "Archived":
            b.stock_status = "Active"

    audit = AuditLog(
        id=f"AUD-{int(datetime.utcnow().timestamp())}-{uuid.uuid4().hex[:6]}",
        user_id=current_user.id,
        username=current_user.full_name or current_user.username or "Super Admin",
        action="MEDICINE_RESTORED",
        resource="pharmacy",
        resource_id=med.id,
        details={"medicine_name": med.name, "action": "MEDICINE_RESTORED"},
    )
    db.add(audit)
    db.commit()
    db.refresh(med)
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    return _enrich_medicine(med)


@router.delete("/medicines/{medicine_id}/batches/{batch_id}")
def delete_medicine_batch(
    medicine_id: str,
    batch_id: str,
    permanent: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:delete")),
):
    """
    Delete or archive a specific batch under a medicine.
    """
    med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{medicine_id}' not found")

    batch = db.query(MedicineBatch).filter(MedicineBatch.id == batch_id, MedicineBatch.medicine_id == medicine_id).first()
    if not batch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Batch '{batch_id}' not found")

    b_num = batch.batch_number
    removed = (batch.batch_quantity or 0) + (batch.free_quantity or 0)
    previous = sum((b.batch_quantity or 0) + (b.free_quantity or 0) for b in med.batches)
    if permanent:
        # Out of the collection (delete-orphan deletes the row), so it isn't counted below.
        med.batches.remove(batch)
    else:
        batch.stock_status = "Archived"
        batch.batch_quantity = 0
        batch.free_quantity = 0

    if not med.batches:
        med.stock_qty = 0
        med.free_qty = 0
        med.batch_no = None
        med.expiry_date = None
    _enrich_medicine(med)

    if removed:
        verb = "Deleted" if permanent else "Archived"
        db.add(StockMovement(
            id=_movement_id(med.id),
            medicine_id=med.id,
            medicine_name=med.name,
            movement_type=f"Batch {verb}",
            quantity_change=-removed,
            previous_stock=previous,
            new_stock=previous - removed,
            batch_no=b_num,
            reference_no=batch_id,
            notes=f"{verb} batch {b_num}: {removed} units (including free units) removed from stock.",
            performed_by=current_user.full_name or current_user.username or "Super Admin",
        ))

    audit = AuditLog(
        id=f"AUD-{int(datetime.utcnow().timestamp())}-{uuid.uuid4().hex[:6]}",
        user_id=current_user.id,
        username=current_user.full_name or current_user.username or "Super Admin",
        action="BATCH_DELETED",
        resource="pharmacy",
        resource_id=med.id,
        details={"medicine_name": med.name, "batch_number": b_num, "batch_id": batch_id, "permanent": permanent},
    )
    db.add(audit)
    db.commit()
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    return {
        "success": True,
        "message": f"Batch '{b_num}' of '{med.name}' {('permanently removed' if permanent else 'archived')} successfully."
    }


@router.get("/medicines/{medicine_id}/audit-trail", response_model=List[InventoryAuditResponse])
def get_medicine_audit_trail(
    medicine_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission(["pharmacy:view", "billing:view", "appointments:view", "consultations:view"])),
):
    """
    Retrieve comprehensive change history and audit trail for a medicine.
    Aggregates administrative modifications from AuditLog and quantity movements from StockMovement.
    """
    med = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{medicine_id}' not found")

    # Fetch audit logs
    audit_entries = (
        db.query(AuditLog)
        .filter(AuditLog.resource == "pharmacy", AuditLog.resource_id == med.id)
        .order_by(AuditLog.created_at.desc())
        .limit(50)
        .all()
    )

    # Fetch stock movements
    movements = (
        db.query(StockMovement)
        .filter(StockMovement.medicine_id == med.id)
        .order_by(StockMovement.created_at.desc())
        .limit(50)
        .all()
    )

    results = []
    for a in audit_entries:
        d = a.details or {}
        results.append(
            InventoryAuditResponse(
                id=a.id,
                timestamp=a.created_at or datetime.utcnow(),
                action=d.get("action_performed") or a.action,
                user_name=a.username or "Super Admin",
                user_id=a.user_id,
                medicine_id=med.id,
                medicine_name=med.name,
                batch_number=d.get("batch_number"),
                batch_id=d.get("batch_id"),
                previous_stock=d.get("previous_stock"),
                new_stock=d.get("updated_stock"),
                quantity_change=None,
                previous_values=d.get("changed_fields") or d.get("previous_values"),
                updated_values=d.get("updated_values"),
                reason=d.get("reason"),
                notes=d.get("reason"),
            )
        )

    for m in movements:
        results.append(
            InventoryAuditResponse(
                id=m.id,
                timestamp=m.created_at or datetime.utcnow(),
                action=m.movement_type,
                user_name=m.performed_by or "Super Admin",
                user_id=None,
                medicine_id=med.id,
                medicine_name=med.name,
                batch_number=m.batch_no,
                batch_id=None,
                previous_stock=m.previous_stock,
                new_stock=m.new_stock,
                quantity_change=m.quantity_change,
                previous_values=None,
                updated_values=None,
                reason=m.notes,
                notes=m.notes,
            )
        )

    results.sort(key=lambda x: x.timestamp, reverse=True)
    return results


# -------------------------------------------------------------
# Batch-Specific Endpoints
# -------------------------------------------------------------
@router.get("/medicines/{medicine_id}/batches", response_model=List[MedicineBatchResponse])
def get_medicine_batches(
    medicine_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission(["pharmacy:view", "billing:view", "appointments:view", "consultations:view"])),
):
    """
    List all batches for a specific medicine.
    """
    med = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{medicine_id}' not found")

    batches = (
        db.query(MedicineBatch)
        .filter(MedicineBatch.medicine_id == medicine_id)
        .order_by(MedicineBatch.expiry_date.asc())
        .all()
    )
    return batches


@router.post("/medicines/{medicine_id}/batches", response_model=MedicineBatchResponse, status_code=status.HTTP_201_CREATED)
def add_medicine_batch(
    medicine_id: str,
    payload: MedicineBatchCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:create")),
):
    """
    Add a new batch to an existing medicine; other batches keep their stock and prices.
    A batch number the medicine already has is refused (use Stock In to add to it).
    """
    print_ = entry.fingerprint("batch", payload, medicine_id)

    def replayed(done: dict):
        batch = db.query(MedicineBatch).filter(MedicineBatch.id == done.get("batch_id")).first()
        if not batch:
            raise entry.bad("This entry was saved before and the batch has since been deleted.", 409)
        return MedicineBatchResponse.model_validate(batch)

    with _dispense_lock:
        done = entry.replay(db, payload.client_txn_id, print_)
        if done:
            return replayed(done)

        med = entry.load_for_entry(db, medicine_id)
        pack = entry.check_pack_size(med, payload.pack_size)
        batch_number = _required_batch_number(payload.batch_number)
        if entry.find_batch(med, batch_number):
            raise entry.bad(
                f"'{med.name}' already has batch '{batch_number}'. Use Stock In to add to that batch.", 409
            )
        units = entry.entry_units(payload.pack_quantity, payload.unit_quantity, payload.batch_quantity, pack)
        free = payload.free_quantity or 0
        if units + free <= 0:
            raise entry.bad("Enter the quantity received.")
        if not payload.expiry_date:
            raise entry.bad("Expiry date is required.")
        entry.check_dates(payload.expiry_date, payload.manufacturing_date)
        mrp, selling = entry.check_prices(payload.mrp, payload.selling_price)
        rate = payload.gst_rate if payload.gst_rate is not None else _usual_gst(med)
        gst = entry.gst_split(rate, payload.cgst_percent, payload.sgst_percent, payload.igst_percent)

        previous = _on_hand_units(med)
        batch = _build_batch(
            med, payload, batch_number, units, free,
            expiry=payload.expiry_date, manufactured=payload.manufacturing_date,
            purchase=payload.purchase_price, mrp=mrp, selling=selling, gst=gst, hsn=payload.hsn_code,
        )
        med.batches.append(batch)
        _enrich_medicine(med)
        movement = _stock_movement(db, current_user, med, batch, payload, units, free, previous)
        entry.log_entry(db, current_user, med, payload.client_txn_id, print_,
                        _entry_details(payload, med, batch, units, free, previous, movement_id=movement.id))
        db.flush()
        response = MedicineBatchResponse.model_validate(batch)
        again = _commit_entry(db, payload.client_txn_id, print_, replayed)
    return again if again is not None else response


@router.put("/medicines/{medicine_id}/batches/{batch_id}", response_model=MedicineBatchResponse)
def update_medicine_batch(
    medicine_id: str,
    batch_id: str,
    payload: MedicineBatchUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:edit")),
):
    """
    Update quantity, price, or expiry details of an existing batch.
    """
    med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{medicine_id}' not found")

    batch = db.query(MedicineBatch).filter(MedicineBatch.id == batch_id, MedicineBatch.medicine_id == medicine_id).first()
    if not batch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Batch '{batch_id}' not found for medicine '{medicine_id}'")

    old_units = (batch.batch_quantity or 0) + (batch.free_quantity or 0)
    previous_on_hand = _on_hand_units(med)
    update_data = {k: v for k, v in payload.dict(exclude_unset=True).items() if v is not None and hasattr(batch, k)}
    if "pack_size" in update_data and update_data["pack_size"] != batch.pack_size:
        entry.check_pack_size(med, update_data["pack_size"])
    if "batch_number" in update_data:
        other = entry.find_batch(med, update_data["batch_number"])
        if other is not None and other.id != batch.id:
            raise entry.bad(f"'{med.name}' already has batch '{update_data['batch_number']}'.", 409)
    if "mrp" in update_data or "selling_price" in update_data:
        entry.check_prices(update_data.get("mrp", batch.mrp), update_data.get("selling_price", batch.selling_price))
    before = {k: getattr(batch, k) for k in update_data}
    for field, val in update_data.items():
        setattr(batch, field, val)
    # Money and dates come back as Decimal/date: compare as plain values.
    plain = lambda v: float(v) if isinstance(v, Decimal) else v
    changes = field_changes(
        {k: plain(v) for k, v in before.items()}, {k: plain(v) for k, v in update_data.items()}, update_data
    )
    if changes:
        record_edit(db, current_user, "BATCH_EDIT", "pharmacy", med.id, changes, None,
                    {"batch_number": batch.batch_number, "batch_id": batch.id, "action_performed": "Batch Edit"})

    new_units = (batch.batch_quantity or 0) + (batch.free_quantity or 0)
    diff = new_units - old_units

    _enrich_medicine(med)

    if diff != 0:
        mov = StockMovement(
            id=_movement_id(med.id),
            medicine_id=med.id,
            medicine_name=med.name,
            movement_type="Batch Stock Adjustment",
            quantity_change=diff,
            previous_stock=previous_on_hand,
            new_stock=previous_on_hand + diff,
            batch_no=batch.batch_number,
            reference_no=f"BATCH-EDIT-{batch.batch_number}",
            notes=f"Updated batch stock from {old_units} to {new_units}",
            performed_by=current_user.full_name or "Pharmacist",
        )
        db.add(mov)

    db.flush()
    response = MedicineBatchResponse.model_validate(batch)
    db.commit()
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    return response


# -------------------------------------------------------------
# Operations: Stock In, Adjustment, Dispensing
# -------------------------------------------------------------
def _add_to_batch(batch: MedicineBatch, payload: StockInRequest, expiry, manufactured) -> dict:
    """
    Check a stock-in against the batch it joins. A batch has one expiry, cost and price, so
    a different value is refused rather than overwriting the stock already there. Values the
    batch never had are filled in and returned for the audit row.
    """
    purchase = payload.purchase_price or payload.cost_price
    checks = [
        ("purchase_price", "purchase price", purchase, float(batch.purchase_price or 0), to_paise),
        ("mrp", "MRP", payload.mrp, float(batch.mrp or 0), to_paise),
        ("selling_price", "selling price", payload.selling_price, float(batch.selling_price or 0), to_paise),
        ("gst_rate", "GST rate", payload.gst_rate, gst_rate_percent(batch), float),
        ("expiry_date", "expiry date", expiry, batch.expiry_date, None),
        ("manufacturing_date", "manufacturing date", manufactured, batch.manufacturing_date, None),
    ]
    filled = {}
    for field, label, new, old, normal in checks:
        if not new:
            continue
        if old:
            if (normal(new) if normal else new) != (normal(old) if normal else old):
                raise entry.bad(
                    f"Batch '{batch.batch_number}' already has {label} {old}. Use a new batch number "
                    f"for stock with a different {label}.",
                    409,
                )
        elif field != "gst_rate":
            setattr(batch, field, new)
            filled[field] = new
    return filled


@router.post("/stock-in", response_model=StockMovementResponse)
def receive_stock(
    payload: StockInRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:create")),
):
    """
    Add stock to a medicine: into the batch with this number, or as a new batch.
    The purchase bill number is optional.
    """
    print_ = entry.fingerprint("stock-in", payload)

    def replayed(done: dict):
        movement = db.query(StockMovement).filter(StockMovement.id == done.get("movement_id")).first()
        if not movement:
            raise entry.bad("This entry was saved before. Check the stock movements.", 409)
        return StockMovementResponse.model_validate(movement)

    with _dispense_lock:
        done = entry.replay(db, payload.client_txn_id, print_)
        if done:
            return replayed(done)

        med = entry.load_for_entry(db, payload.medicine_id)
        pack = entry.check_pack_size(med, payload.pack_size)
        units = entry.entry_units(payload.pack_quantity, payload.unit_quantity, payload.quantity, pack)
        free = payload.free_quantity or 0
        if units + free <= 0:
            raise entry.bad("Enter the quantity received.")
        batch_number = _required_batch_number(payload.batch_no)
        expiry = entry.parse_date(payload.expiry_date, "Expiry date")
        manufactured = entry.parse_date(payload.manufacturing_date, "Manufacturing date")

        previous = _on_hand_units(med) if med.batches else int(med.stock_qty or 0)
        batch = entry.find_batch(med, batch_number)
        filled = {}
        if batch:
            entry.check_dates(expiry or batch.expiry_date, manufactured)
            filled = _add_to_batch(batch, payload, expiry, manufactured)
            batch.batch_quantity = int(batch.batch_quantity or 0) + units
            batch.free_quantity = int(batch.free_quantity or 0) + free
            batch.stock_status = "Active"
        else:
            if not expiry:
                raise entry.bad("Expiry date is required for a new batch.")
            entry.check_dates(expiry, manufactured)
            mrp, selling = entry.check_prices(payload.mrp, payload.selling_price)
            rate = payload.gst_rate if payload.gst_rate is not None else _usual_gst(med)
            batch = _build_batch(
                med, payload, batch_number, units, free, expiry=expiry, manufactured=manufactured,
                purchase=payload.purchase_price or payload.cost_price, mrp=mrp, selling=selling,
                gst=entry.gst_split(rate), hsn=payload.hsn_code,
            )
            med.batches.append(batch)

        _enrich_medicine(med)
        movement = _stock_movement(db, current_user, med, batch, payload, units, free, previous)
        entry.log_entry(db, current_user, med, payload.client_txn_id, print_,
                        _entry_details(payload, med, batch, units, free, previous,
                                       movement_id=movement.id, filled_in=filled or None))
        # Serialise before COMMIT: a refresh afterwards costs BEGIN + SELECT for data we have.
        db.flush()
        response = StockMovementResponse.model_validate(movement)
        again = _commit_entry(db, payload.client_txn_id, print_, replayed)
    return again if again is not None else response


@router.post("/stock-adjustment", response_model=StockMovementResponse)
def adjust_stock(
    payload: StockAdjustmentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:edit")),
):
    """
    Physical stock count reconciliation, damage, or expired write-offs.
    Deducts/adds to specified batch or active batch.
    """
    med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == payload.medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{payload.medicine_id}' not found")

    if payload.quantity_change == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Enter a quantity to add or remove.")
    prev_qty = _on_hand_units(med) if med.batches else int(med.stock_qty or 0)
    new_qty = prev_qty + payload.quantity_change
    if new_qty < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Adjustment would result in negative stock ({new_qty}). Available: {prev_qty}",
        )

    # Adjust batch
    target_batch = None
    if payload.batch_id:
        target_batch = next((b for b in (med.batches or []) if b.id == payload.batch_id), None)
    elif payload.batch_no:
        target_batch = next((b for b in (med.batches or []) if b.batch_number == payload.batch_no), None)
    elif med.batches:
        target_batch = med.batches[-1]
    if (payload.batch_id or payload.batch_no) and not target_batch:
        # Logging a change that no batch received would put the ledger out of step.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Batch '{payload.batch_id or payload.batch_no}' not found for medicine '{med.name}'",
        )

    if target_batch and payload.quantity_change < 0 and target_batch.total_quantity < abs(payload.quantity_change):
        # Checking only the medicine total let a batch be "reduced" below zero (clamped),
        # so the ledger recorded more than was removed.
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Batch '{target_batch.batch_number}' has only {target_batch.total_quantity} units; it can't be reduced by {abs(payload.quantity_change)}.",
        )

    if target_batch:
        if payload.quantity_change < 0:
            rem = abs(payload.quantity_change)
            if target_batch.free_quantity >= rem:
                target_batch.free_quantity -= rem
            else:
                rem -= target_batch.free_quantity
                target_batch.free_quantity = 0
                target_batch.batch_quantity = max(0, target_batch.batch_quantity - rem)
        else:
            target_batch.batch_quantity += payload.quantity_change
    else:
        # No batch at all (legacy medicine): the medicine's own count is the stock.
        med.stock_qty = new_qty

    _enrich_medicine(med)

    mov_id = _movement_id(med.id)
    movement = StockMovement(
        id=mov_id,
        medicine_id=med.id,
        medicine_name=med.name,
        movement_type=f"Adjustment: {payload.reason}",
        quantity_change=payload.quantity_change,
        previous_stock=prev_qty,
        new_stock=new_qty,
        batch_no=target_batch.batch_number if target_batch else med.batch_no,
        reference_no=payload.reference_no or "AUDIT-ADJUST",
        notes=(
            f"{'Added' if payload.quantity_change > 0 else 'Removed'} "
            f"{quantity_label(abs(payload.quantity_change), int(med.pack_size or 1), med.dosage_form)}. "
            f"{payload.notes or f'Reason: {payload.reason}'}"
        ),
        performed_by=entry.user_name(current_user),
    )
    db.add(movement)
    # Serialise before COMMIT: a refresh afterwards costs BEGIN + SELECT for data we have.
    db.flush()
    response = StockMovementResponse.model_validate(movement)
    db.commit()
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    return response


IST = timezone(timedelta(hours=5, minutes=30))
# Columns a sale changes on each sold batch, and the denormalised medicine columns
# _enrich_medicine keeps in step with the batches. Flagging the same set on every touched
# row lets the flush group the rows into one batched UPDATE per table.
_SALE_BATCH_COLUMNS = ("batch_quantity", "packaging_breakdown", "total_cost", "total_mrp", "margin_percent", "stock_status")
_SYNCED_MEDICINE_COLUMNS = (
    "stock_qty", "free_qty", "status", "packaging_breakdown", "batch_no", "expiry_date",
    "cost_price", "purchase_price", "unit_price", "selling_price", "mrp", "hsn_code", "s_no",
    "cgst_percent", "sgst_percent", "igst_percent", "gst_rate", "total_cost", "total_mrp", "margin_percent",
)
# One sale at a time per server process: keeps DSP numbers sequential and stock checks exact.
# (Postgres row locks on the batches also protect stock across processes.)
_dispense_lock = threading.Lock()
# client_txn_id -> (monotonic time, dispense id): a repeated submit returns the first sale.
_recent_dispense_txns: Dict[str, tuple] = {}
_DISPENSE_TXN_TTL_SECONDS = 1800


def _on_hand_units(med: Medicine) -> int:
    """Units on the shelf across a medicine's batches (paid + free), the basis of the
    stock ledger's previous/new figures, so previous + change = new on every row."""
    return sum(int(b.batch_quantity or 0) + int(b.free_quantity or 0) for b in (med.batches or []))


def _movement_id(medicine_id: str) -> str:
    return f"MOV-{int(datetime.utcnow().timestamp())}-{medicine_id}-{uuid.uuid4().hex[:6]}"


def _next_dispense_id(db: Session) -> str:
    """DSP-YYYYMMDD-NNNN (IST date), numbered from the highest sale or pharmacy invoice that day."""
    from app.models.billing import Invoice

    prefix = f"DSP-{datetime.now(IST).strftime('%Y%m%d')}-"
    ids = db.query(DispensingRecord.id).filter(DispensingRecord.id.like(prefix + "%")).union(
        db.query(Invoice.id).filter(Invoice.id.like(prefix + "%"))
    ).all()
    numbers = [int(row[0][len(prefix):]) for row in ids if row[0][len(prefix):].isdigit()]
    return f"{prefix}{(max(numbers) + 1) if numbers else 1:04d}"


def _load_sale_medicines(db: Session, med_ids: List[str], lock: bool) -> Dict[str, Medicine]:
    """
    The sale's medicines with all their batches, in one round trip.

    Batches are read together with their medicine (inner join) and, with lock=True,
    row-locked (FOR UPDATE OF medicine_batches) before any stock is read. They are
    ordered like the Medicine.batches relationship (expiry date ascending) and attached
    as each medicine's loaded batch list, so nothing is lazy-loaded later. Previously
    this was two queries: lock the batches, then load the medicines and the same
    batches again. A medicine with no batch at all costs a second query (it can't be
    sold anyway, the caller reports it).
    """
    query = (
        db.query(MedicineBatch)
        .join(MedicineBatch.medicine)
        .options(contains_eager(MedicineBatch.medicine))
        .filter(MedicineBatch.medicine_id.in_(med_ids))
        .order_by(MedicineBatch.medicine_id, MedicineBatch.expiry_date.asc())
    )
    if lock:
        query = query.with_for_update(of=MedicineBatch)
    meds: Dict[str, Medicine] = {}
    grouped: Dict[str, list] = {}
    for batch in query.all():
        meds[batch.medicine_id] = batch.medicine
        grouped.setdefault(batch.medicine_id, []).append(batch)
    missing = [mid for mid in med_ids if mid not in meds]
    if missing:
        for med in db.query(Medicine).filter(Medicine.id.in_(missing)).all():
            meds[med.id] = med
    for mid, med in meds.items():
        set_committed_value(med, "batches", grouped.get(mid, []))
    return meds


def _price_sale(db: Session, payload: DispenseRequest, lock: bool) -> dict:
    """
    Validate and price a sale without changing anything. Batch prices come from the
    database; a price typed at the counter is accepted only up to the batch MRP.
    Raises 400/404 for unknown medicines, expired or short batches, bad quantities,
    out-of-range prices or discounts. One query, whatever the number of items.
    """
    if not payload.items:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You must add at least one medicine to dispense/sell.")

    med_ids = list({item.medicine_id for item in payload.items})
    meds = _load_sale_medicines(db, med_ids, lock)

    today = datetime.now(IST).date()
    remaining: Dict[str, int] = {}
    for med in meds.values():
        for b in med.batches or []:
            remaining[b.id] = int(b.batch_quantity or 0)

    lines = []
    for item in payload.items:
        med = meds.get(item.medicine_id)
        if not med:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{item.medicine_id}' not found")
        pack = max(1, int(med.pack_size or 1))
        if item.pack_quantity is not None or item.unit_quantity is not None:
            # Packs + loose units: total units = packs * pack_size + loose.
            units = units_from_parts(item.pack_quantity, item.unit_quantity, pack)
            if units is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Enter at least one pack or unit of '{med.name}'.",
                )
            unit_type = "strip" if (pack > 1 and units % pack == 0) else "unit"
        else:
            if item.quantity is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Enter a quantity for '{med.name}'.",
                )
            unit_type = "strip" if (item.unit_type == "strip" and pack > 1) else "unit"
            units = units_for_quantity(item.quantity, unit_type, pack)
            if units is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Quantity for '{med.name}' must be a whole number of units (1 strip = {pack}).",
                )
            if unit_type == "strip" and units % pack:
                unit_type = "unit"  # e.g. 1.5 strips: recorded as 15 loose units

        med_batches = med.batches or []
        if item.batch_id or item.batch_no:
            if item.batch_id:
                batch = next((x for x in med_batches if x.id == str(item.batch_id)), None)
            else:
                batch = next((x for x in med_batches if x.batch_number == str(item.batch_no).strip()), None)
            if not batch:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Batch '{item.batch_id or item.batch_no}' not found for medicine '{med.name}'",
                )
            if batch.expiry_date and batch.expiry_date < today:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Batch '{batch.batch_number}' of '{med.name}' expired on {batch.expiry_date}. It cannot be sold.",
                )
            if remaining[batch.id] < units:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient stock for '{med.name}' in batch '{batch.batch_number}'. Available: {remaining[batch.id]} units, Requested: {units}",
                )
            allocations = [(batch, units)]
        else:
            # FEFO across unexpired batches only: expired stock is never sold.
            usable = sorted(
                (x for x in med_batches if remaining[x.id] > 0 and not (x.expiry_date and x.expiry_date < today)),
                key=lambda x: (x.expiry_date is None, x.expiry_date or date.max),
            )
            available = sum(remaining[x.id] for x in usable)
            if available < units:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient stock for '{med.name}'. Required: {units} units, Available (unexpired): {available}",
                )
            allocations, left = [], units
            for x in usable:
                take = min(left, remaining[x.id])
                allocations.append((x, take))
                left -= take
                if left == 0:
                    break

        # A typed price is per pack (strip); legacy clients send unit_price per strip.
        typed_paise = None
        if item.pack_price is not None:
            typed_paise = to_paise(item.pack_price)
        elif item.unit_price is not None and (item.unit_type == "strip" or pack == 1):
            typed_paise = to_paise(item.unit_price)

        parts, line_amount, line_gst = [], 0, 0
        for batch, take in allocations:
            remaining[batch.id] -= take
            # Never above MRP: a selling price entered above MRP is capped to it.
            list_paise = batch_list_price_paise(batch)
            ceiling = batch_price_ceiling_paise(batch)
            price = list_paise
            if typed_paise is not None and typed_paise != list_paise:
                if typed_paise <= 0 or typed_paise > ceiling:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Price for '{med.name}' (batch {batch.batch_number}) must be between ₹0.01 and the MRP ₹{to_rupees(ceiling):.2f} per {'strip' if pack > 1 else 'unit'}.",
                    )
                price = typed_paise
            if price <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Batch '{batch.batch_number}' of '{med.name}' has no selling price. Set it in inventory first.",
                )
            amount = line_amount_paise(take, pack, price)
            rate = gst_rate_percent(batch)
            gst = included_gst_paise(amount, rate)
            parts.append({
                "batch": batch, "units": take, "pack_price": price, "list_pack_price": list_paise,
                "amount": amount, "gst_percent": rate, "gst": gst,
            })
            line_amount += amount
            line_gst += gst

        lines.append({
            "medicine": med, "item": item, "pack_size": pack, "unit_type": unit_type,
            "units": units, "amount": line_amount, "gst": line_gst, "parts": parts,
        })

    discount_paise = to_paise(payload.discount_amount or 0)
    subtotal = sum(line["amount"] for line in lines)
    if discount_paise < 0 or discount_paise > subtotal:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Discount must be between ₹0 and the subtotal ₹{to_rupees(subtotal):.2f}.",
        )
    totals = bill_totals([l["amount"] for l in lines], [l["gst"] for l in lines], discount_paise)
    return {"meds": meds, "lines": lines, "totals": totals}


def _recorded_pack_cost(batch) -> Optional[float]:
    """A batch's purchase price per pack, or None when it was never entered."""
    price = float(batch.purchase_price or 0.0)
    return price if price > 0 else None


def _line_detail(line: dict) -> dict:
    """
    The sale line as stored on the dispensing record and the pharmacy invoice.

    The quantity is kept three ways, frozen at the time of sale so a later pack-size
    change can't alter history: `pack_quantity` whole packs + `unit_quantity` loose units
    = `units` (with the `pack_size` used). `quantity`/`unit_type` stay for older readers:
    whole packs are recorded as strips, anything else as loose units.
    """
    med, parts, pack = line["medicine"], line["parts"], line["pack_size"]
    units = line["units"]
    packs, loose = split_units(units, pack)
    first_price = parts[0]["pack_price"]
    is_strip = line["unit_type"] == "strip"
    unit_price = to_rupees(first_price if (is_strip or pack == 1) else unit_price_paise(first_price, pack))
    pack_noun, unit_noun = pack_unit_nouns(med.dosage_form, pack)
    return {
        "medicine_id": med.id,
        "name": med.name,
        "strength": med.strength,
        "dosage_form": med.dosage_form,
        "batch_no": ", ".join(p["batch"].batch_number for p in parts),
        "batch_id": parts[0]["batch"].id,
        "quantity": (units // pack) if is_strip else units,
        "unit_type": line["unit_type"],
        "unit_label": (pack_noun if is_strip else unit_noun).capitalize(),
        "pack_size": pack,
        "pack_quantity": packs,
        "unit_quantity": loose,
        "units": units,
        "quantity_label": quantity_label(units, pack, med.dosage_form),
        "unit_price": unit_price,
        "pack_price": to_rupees(first_price),
        "loose_unit_price": to_rupees(unit_price_paise(first_price, pack)),
        "list_pack_price": to_rupees(parts[0]["list_pack_price"]),
        "total_price": to_rupees(line["amount"]),
        "gst_percent": parts[0]["gst_percent"],
        "gst_amount": to_rupees(line["gst"]),
        "deducted_batches": [
            {
                "batch_id": p["batch"].id,
                "batch_number": p["batch"].batch_number,
                "quantity": p["units"],
                "medicine_id": med.id,
                # Purchase cost frozen at the time of sale (per pack, and for these units).
                # None when the batch has no purchase price: reports flag it, never assume it.
                "unit_cost": _recorded_pack_cost(p["batch"]),
                "gst_percent": p["gst_percent"],  # to take input GST out of the cost in reports
                "pack_size": pack,
                "cost": (
                    to_rupees(line_amount_paise(p["units"], pack, to_paise(p["batch"].purchase_price)))
                    if _recorded_pack_cost(p["batch"]) is not None else None
                ),
                "mrp": float(p["batch"].mrp) if p["batch"].mrp else None,  # printed MRP per pack
                "unit_mrp": to_rupees(p["pack_price"]),  # price charged per pack
                "amount": to_rupees(p["amount"]),
            }
            for p in parts
        ],
    }


def _quote_response(priced: dict) -> dict:
    totals = priced["totals"]
    return {
        "items": [_line_detail(line) for line in priced["lines"]],
        "subtotal": to_rupees(totals["subtotal"]),
        "discount_amount": to_rupees(totals["discount"]),
        "net_payable": to_rupees(totals["net"]),
        "gst_included": to_rupees(totals["gst"]),
    }


@router.post("/dispense/quote")
def quote_dispense(
    payload: DispenseRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:create")),
):
    """
    Price a sale exactly as POST /dispense would, without saving or changing stock.
    Call it with ?preview_only=true so the write middleware doesn't clear caches.
    """
    try:
        return _quote_response(_price_sale(db, payload, lock=False))
    finally:
        db.rollback()


@router.post("/dispense", response_model=DispensingRecordResponse)
def dispense_medicines(
    payload: DispenseRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:create")),
):
    """
    Counter / prescription sale with batch-wise prices and FEFO deduction.

    Prices, GST (included in MRP), discount and the payable amount are computed here from
    the batch records (see app/core/pharmacy_pricing.py), never taken from the client
    totals. Nothing is saved unless every line has enough unexpired stock. One request
    writes the batches, a stock movement per line, the dispensing record, a Paid
    `invoice_type="Pharmacy"` invoice and its payment row, in one transaction. A repeated
    request with the same `client_txn_id` returns the first sale instead of selling twice.
    """
    txn_id = (payload.client_txn_id or "").strip() or None
    with _dispense_lock:
        now_mono = time.monotonic()
        for key, (stamp, _) in list(_recent_dispense_txns.items()):
            if now_mono - stamp > _DISPENSE_TXN_TTL_SECONDS:
                _recent_dispense_txns.pop(key, None)
        if txn_id and txn_id in _recent_dispense_txns:
            existing = db.query(DispensingRecord).filter(DispensingRecord.id == _recent_dispense_txns[txn_id][1]).first()
            if existing:
                return existing

        # The sale number is read on a separate (autocommit) connection while this one
        # locks and prices the batches: two round trips at once instead of one after the
        # other. It is still exact: every earlier sale of this process committed before
        # releasing _dispense_lock, which we hold.
        dispense_id_future = submit_read(_next_dispense_id)
        priced = _price_sale(db, payload, lock=True)
        totals = priced["totals"]
        pat_name = (payload.patient_name or "").strip() or "Walk-in Customer"
        pat_id = (payload.patient_id or "").strip() or "WALK-IN"
        doc_name = (payload.doctor_name or "").strip() or "OTC / Walk-in"
        staff_name = current_user.full_name or current_user.username
        dispense_id = dispense_id_future.result()

        details = []
        for line in priced["lines"]:
            med = line["medicine"]
            prev_qty = _on_hand_units(med)
            pack = line["pack_size"]
            for part in line["parts"]:
                b = part["batch"]
                b.batch_quantity = int(b.batch_quantity or 0) - part["units"]  # validated: never below 0
                if pack > 1:
                    b.packaging_breakdown = f"{b.batch_quantity // pack} strips + {b.batch_quantity % pack}"
                p_cost = float(b.purchase_price or 0.0)
                p_mrp = float(b.selling_price or b.mrp or 0.0)
                mult = _calculate_strips_multiplier(b.packaging_breakdown or med.packaging_breakdown, b.batch_quantity, b.pack_size or med.pack_size or 1)
                b.total_cost = round(mult * p_cost, 2)
                b.total_mrp = round(mult * p_mrp, 2)
                b.margin_percent = round(((b.total_mrp - b.total_cost) / b.total_mrp * 100), 2) if b.total_mrp > 0 else 0.0
                if b.total_quantity <= 0:
                    b.stock_status = "Out of Stock"
                elif b.total_quantity <= (b.minimum_stock_level or 20):
                    b.stock_status = "Low Stock"
                else:
                    b.stock_status = "Active"
                # Same SET columns on every sold batch, so the flush sends them as one
                # batched UPDATE (see executemany_mode in app/db/session.py).
                for col in _SALE_BATCH_COLUMNS:
                    flag_modified(b, col)
            _enrich_medicine(med)
            for col in _SYNCED_MEDICINE_COLUMNS:
                flag_modified(med, col)

            detail = _line_detail(line)
            details.append(detail)
            db.add(StockMovement(
                id=_movement_id(med.id),
                medicine_id=med.id,
                medicine_name=med.name,
                movement_type="Dispensed / Sale",
                quantity_change=-line["units"],  # stock is counted in units
                previous_stock=prev_qty,
                new_stock=prev_qty - line["units"],
                batch_no=detail["batch_no"],
                reference_no=dispense_id,
                notes=f"Dispensed / Sold to: {pat_name} ({detail['quantity_label']})",
                performed_by=staff_name or "Pharmacist",
            ))

        subtotal, discount, net, gst = (to_rupees(totals[k]) for k in ("subtotal", "discount", "net", "gst"))
        payment_mode = payload.payment_mode or "Cash"
        record = DispensingRecord(
            id=dispense_id,
            patient_id=pat_id,
            patient_name=pat_name,
            doctor_name=doc_name,
            items=details,
            total_amount=subtotal,
            discount_amount=discount,
            net_paid=net,
            payment_mode=payment_mode,
            notes=payload.notes or "Prescription / Counter sale dispensed at OPD pharmacy counter",
        )
        db.add(record)

        # Matching Paid pharmacy invoice (+ its payment row) for billing and revenue.
        from app.models.billing import Invoice, Payment

        now_ist = datetime.now(IST)
        date_str = now_ist.strftime("%Y-%m-%d")
        time_str = now_ist.strftime("%I:%M %p")
        # Each invoice line carries its share of the bill discount (and of the included
        # GST), so the line totals add up to net_payable like every other invoice.
        line_discounts = _allocate(totals["discount"], [line["amount"] for line in priced["lines"]])
        line_gst = _allocate(totals["gst"], [line["gst"] for line in priced["lines"]])
        invoice_line_items = [
            {
                "id": idx + 1,
                "description": f"{it['name']} {it.get('strength') or ''} ({it.get('batch_no', '')})".replace("  ", " ").strip(),
                "category": "Pharmacy",
                "quantity": it["quantity"],
                "unit_type": it["unit_type"],
                "units": it["units"],
                "pack_size": it["pack_size"],
                "pack_quantity": it["pack_quantity"],
                "unit_quantity": it["unit_quantity"],
                "quantity_label": it["quantity_label"],
                "pack_price": it["pack_price"],
                "unitPrice": it["unit_price"],
                "gross_total": it["total_price"],
                "discount": to_rupees(line_discounts[idx]),
                "total": to_rupees(priced["lines"][idx]["amount"] - line_discounts[idx]),
                "gst_percent": it["gst_percent"],
                "gst_amount": to_rupees(line_gst[idx]),
                "gst_included": True,
                "medicine_id": it["medicine_id"],
                "batch_number": it.get("batch_no"),
                "batch_id": it.get("batch_id"),
                "deducted_batches": it.get("deducted_batches", []),
            }
            for idx, it in enumerate(details)
        ]
        summary_meds = ", ".join(f"{it['name']} ({it['quantity_label']})" for it in details)
        db.add(Invoice(
            id=dispense_id,
            invoice_number=dispense_id,
            date=date_str,
            time=time_str,
            due_date=date_str,
            invoice_type="Pharmacy",
            stock_deducted=True,
            patient_id=pat_id,
            patient_name=pat_name,
            items=invoice_line_items,
            services=["Pharmacy Dispense / Medicines"],
            medicines=details,
            subtotal=subtotal,
            discount=discount,
            gross_total=subtotal,
            # GST is included in MRP-based prices (see gst_amount on each line); keeping
            # tax at 0 stops revenue reports from adding it a second time.
            net_payable=net,
            total=net,
            amount_paid=net,
            balance_due=0.0,
            payment_mode=payment_mode,
            payment_method=payment_mode,
            payment_status="Paid",
            summary_service=f"Pharmacy Dispense: {summary_meds}",
            created_by_id=str(current_user.id),
            created_by_name=staff_name,
            created_by_role=current_user.role or "pharmacist",
            received_by=staff_name,
            notes=payload.notes or f"Prescription dispensed at OPD pharmacy counter. GST included: ₹{gst:.2f}",
        ))
        if net > 0:
            db.add(Payment(
                id=f"PAY-{dispense_id}",
                invoice_id=dispense_id,
                invoice_number=dispense_id,
                patient_id=pat_id,
                patient_name=pat_name,
                amount=net,
                method=payment_mode,
                transaction_reference=f"REC-{dispense_id}",
                date=date_str,
                time=time_str,
                status="Completed",
                notes=f"Pharmacy sale {dispense_id}",
                created_by_id=str(current_user.id),
                created_by_name=staff_name,
                created_by_role=current_user.role,
                received_by=staff_name,
            ))

        # Build the response before COMMIT: reading the record after it would cost a
        # new transaction (BEGIN + SELECT) just to get back what we already have.
        db.flush()
        response = DispensingRecordResponse.model_validate(record)
        response.gst_included = gst
        db.commit()
        if txn_id:
            _recent_dispense_txns[txn_id] = (time.monotonic(), dispense_id)

    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    fast_cache.invalidate_prefix("billing")
    return response


@router.post("/import")
@router.post("/medicines/import")
def import_medicines(
    file: UploadFile = File(...),
    preview_only: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:edit")),
):
    """
    Import medicines and batches from an Excel (.xlsx/.xls) or CSV (.csv) file.
    Supports preview mode, validation, duplicate prevention, and idempotent batch reconciliation.
    """
    filename = (file.filename or "").lower()
    # A plain `def` endpoint runs in the thread pool, so the database work below
    # (hundreds of round trips for a big file) no longer blocks other requests.
    contents = file.file.read()
    
    parsed_rows = []
    
    def parse_tax_pct(val):
        if val is None:
            return 0.0
        s = str(val).replace("%", "").strip()
        try:
            f = float(s)
            return round(f if f >= 1.0 or f == 0.0 else f * 100, 2)
        except Exception:
            return 0.0

    if filename.endswith(".xlsx") or filename.endswith(".xls"):
        try:
            wb = openpyxl.load_workbook(io.BytesIO(contents), data_only=True)
            if "Medicine Inventory" in wb.sheetnames:
                ws = wb["Medicine Inventory"]
            elif "Inventory" in wb.sheetnames:
                ws = wb["Inventory"]
            else:
                ws = wb.active
            
            # Find header row
            header_idx = -1
            col_map = {}
            for r_idx, row in enumerate(ws.iter_rows(values_only=True)):
                row_str = [str(c).strip().lower() if c is not None else "" for c in row]
                # Match table column header row
                if (any("product details" in c or "medicine name" in c or "item / drug" in c for c in row_str) or 
                    (any("product" in c or "medicine" in c for c in row_str) and any("batch" in c for c in row_str))) and not any("total medicine" in c for c in row_str):
                    header_idx = r_idx
                    for c_idx, val in enumerate(row_str):
                        if "hsn" in val:
                            col_map["hsn"] = c_idx
                        elif "product code" in val or ("code" in val and "hsn" not in val):
                            col_map["code"] = c_idx
                        elif "product details" in val or "medicine name" in val or "item / drug" in val or ("product" in val and "code" not in val) or ("name" in val and "code" not in val):
                            col_map["name"] = c_idx
                        elif "batch" in val:
                            col_map["batch"] = c_idx
                        elif "available" in val or ("stock" in val and "free" not in val) or ("qty" in val and "free" not in val and "pack" not in val):
                            col_map["stock"] = c_idx
                        elif "free" in val:
                            col_map["free"] = c_idx
                        elif "pack size" in val or ("pack" in val and "detail" not in val):
                            col_map["pack"] = c_idx
                        elif "pack detail" in val or "packaging" in val:
                            col_map["packaging"] = c_idx
                        elif ("cost" in val or "buy" in val or "purchase" in val) and "total" not in val and "cost" not in col_map:
                            col_map["cost"] = c_idx
                        elif "mrp" in val and "total" not in val and "mrp" not in col_map:
                            col_map["mrp"] = c_idx
                        elif "sell" in val and "total" not in val and "sell" not in col_map:
                            col_map["sell"] = c_idx
                        elif "cgst" in val:
                            col_map["cgst"] = c_idx
                        elif "sgst" in val:
                            col_map["sgst"] = c_idx
                        elif "igst" in val:
                            col_map["igst"] = c_idx
                        elif "gst" in val or "tax" in val:
                            col_map["gst"] = c_idx
                        elif "mfg" in val or "manufacturing" in val:
                            col_map["mfg"] = c_idx
                        elif "exp" in val or "expiry" in val:
                            col_map["expiry"] = c_idx
                        elif "status" in val:
                            col_map["status"] = c_idx
                        elif "s.no" in val or "sno" in val or "sr" in val or "s_no" in val:
                            col_map["s_no"] = c_idx
                    break
                    
            if header_idx == -1 or "name" not in col_map:
                col_map = {
                    "s_no": 0, "code": 1, "name": 2, "hsn": 3, "batch": 4, "stock": 5, "packaging": 6,
                    "free": 7, "pack": 8, "cost": 9, "mrp": 10, "sell": 11, "cgst": 12, "sgst": 13,
                    "igst": 14, "mfg": 15, "expiry": 16, "status": 17
                }
                header_idx = 0
                
            for r_idx, row in enumerate(ws.iter_rows(values_only=True)):
                if r_idx <= header_idx:
                    continue
                name_idx = col_map.get("name", 2)
                if name_idx >= len(row):
                    continue
                name_val = row[name_idx]
                if not name_val or not str(name_val).strip():
                    continue
                name_clean = str(name_val).strip()
                if name_clean.lower() in ["medicine name", "product details", "name", "total"] or "total medicine" in name_clean.lower():
                    continue
                
                # S.No
                s_no_val = None
                if "s_no" in col_map and col_map["s_no"] < len(row):
                    try:
                        s_no_val = int(row[col_map["s_no"]])
                    except (ValueError, TypeError):
                        s_no_val = r_idx - header_idx
                else:
                    s_no_val = r_idx - header_idx

                # Code
                code_val = ""
                if "code" in col_map and col_map["code"] < len(row) and row[col_map["code"]] is not None:
                    code_val = str(row[col_map["code"]]).strip()

                # MFG Date
                mfg_val = row[col_map.get("mfg", 15)] if "mfg" in col_map and col_map["mfg"] < len(row) else None
                mfg_d = None
                if hasattr(mfg_val, "date"):
                    mfg_d = mfg_val.date()
                elif isinstance(mfg_val, date):
                    mfg_d = mfg_val
                elif isinstance(mfg_val, str) and len(mfg_val) >= 10:
                    try:
                        mfg_d = datetime.strptime(mfg_val[:10], "%Y-%m-%d").date()
                    except Exception:
                        pass
                        
                # Expiry Date
                exp_val = row[col_map.get("expiry", 16)] if "expiry" in col_map and col_map["expiry"] < len(row) else None
                exp_d = None
                if hasattr(exp_val, "date"):
                    exp_d = exp_val.date()
                elif isinstance(exp_val, date):
                    exp_d = exp_val
                elif isinstance(exp_val, str) and len(exp_val) >= 10:
                    try:
                        exp_d = datetime.strptime(exp_val[:10], "%Y-%m-%d").date()
                    except Exception:
                        pass

                # Available Stock
                stock_num = 0
                st_idx = col_map.get("stock", 5)
                if st_idx < len(row) and row[st_idx] is not None:
                    try:
                        stock_num = int(row[st_idx])
                    except (ValueError, TypeError):
                        pass

                # Free Qty
                free_num = 0
                fr_idx = col_map.get("free", 7)
                if fr_idx < len(row) and row[fr_idx] is not None:
                    try:
                        free_num = int(row[fr_idx])
                    except (ValueError, TypeError):
                        pass

                # Pack Size
                pack_sz = 10
                pk_idx = col_map.get("pack", 8)
                if pk_idx < len(row) and row[pk_idx] is not None:
                    try:
                        pack_sz = int(row[pk_idx])
                    except (ValueError, TypeError):
                        pass

                # Cost Price
                cost_num = 0.0
                c_idx = col_map.get("cost", 9)
                if c_idx < len(row) and row[c_idx] is not None:
                    try:
                        cost_num = round(float(row[c_idx]), 2)
                    except (ValueError, TypeError):
                        pass

                # MRP
                mrp_num = 0.0
                m_idx = col_map.get("mrp", 10)
                if m_idx < len(row) and row[m_idx] is not None:
                    try:
                        mrp_num = round(float(row[m_idx]), 2)
                    except (ValueError, TypeError):
                        pass

                # Sell Price
                sell_num = mrp_num
                sl_idx = col_map.get("sell", 11)
                if sl_idx < len(row) and row[sl_idx] is not None:
                    try:
                        sell_num = round(float(row[sl_idx]), 2)
                    except (ValueError, TypeError):
                        pass

                # Taxes
                cgst_val = parse_tax_pct(row[col_map["cgst"]]) if "cgst" in col_map and col_map["cgst"] < len(row) else 0.0
                sgst_val = parse_tax_pct(row[col_map["sgst"]]) if "sgst" in col_map and col_map["sgst"] < len(row) else 0.0
                igst_val = parse_tax_pct(row[col_map["igst"]]) if "igst" in col_map and col_map["igst"] < len(row) else 0.0
                gst_val = parse_tax_pct(row[col_map["gst"]]) if "gst" in col_map and col_map["gst"] < len(row) else round(cgst_val + sgst_val + igst_val, 2)

                # HSN
                hsn_str = ""
                h_idx = col_map.get("hsn", 3)
                if h_idx < len(row) and row[h_idx] is not None:
                    hsn_str = str(int(row[h_idx])) if isinstance(row[h_idx], (int, float)) and row[h_idx] > 0 else str(row[h_idx]).strip()

                # Batch
                batch_str = ""
                b_idx = col_map.get("batch", 4)
                if b_idx < len(row) and row[b_idx] is not None:
                    batch_str = str(row[b_idx]).strip()
                    if batch_str.endswith(".0"):
                        batch_str = batch_str[:-2]

                # Packaging
                pkg_str = ""
                p_idx = col_map.get("packaging", 6)
                if p_idx < len(row) and row[p_idx] is not None:
                    pkg_str = str(row[p_idx]).strip()

                # Status
                status_str = "In Stock"
                s_idx = col_map.get("status", 17)
                if s_idx < len(row) and row[s_idx] is not None:
                    status_str = str(row[s_idx]).strip()

                parsed_rows.append({
                    "s_no": s_no_val,
                    "code": code_val,
                    "name": str(name_val).strip(),
                    "hsn": hsn_str,
                    "batch": batch_str,
                    "stock": stock_num,
                    "free": free_num,
                    "pack": pack_sz,
                    "cost": cost_num,
                    "mrp": mrp_num,
                    "sell": sell_num,
                    "cgst": cgst_val,
                    "sgst": sgst_val,
                    "igst": igst_val,
                    "gst": gst_val,
                    "mfg": mfg_d,
                    "expiry": exp_d,
                    "packaging": pkg_str,
                    "status": status_str,
                })
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Failed to read Excel workbook: {str(e)}")
            
    elif filename.endswith(".csv"):
        try:
            csv_str = contents.decode("utf-8", errors="ignore")
            reader = csv.reader(io.StringIO(csv_str))
            raw_rows = list(reader)
            if not raw_rows:
                raise HTTPException(status_code=400, detail="Uploaded CSV file is empty")
            
            header_idx = -1
            col_map = {}
            for r_idx, row in enumerate(raw_rows):
                row_str = [str(c).strip().lower() for c in row]
                if any("medicine" in c or "drug" in c or "name" in c or "product" in c for c in row_str) and any("stock" in c or "batch" in c for c in row_str):
                    header_idx = r_idx
                    for c_idx, val in enumerate(row_str):
                        if "hsn" in val:
                            col_map["hsn"] = c_idx
                        elif "product code" in val or ("code" in val and "hsn" not in val):
                            col_map["code"] = c_idx
                        elif "product details" in val or "medicine" in val or "name" in val or "item" in val:
                            col_map["name"] = c_idx
                        elif "batch" in val:
                            col_map["batch"] = c_idx
                        elif "available" in val or ("stock" in val and "free" not in val) or ("qty" in val and "free" not in val and "pack" not in val):
                            col_map["stock"] = c_idx
                        elif "free" in val:
                            col_map["free"] = c_idx
                        elif "pack size" in val or ("pack" in val and "detail" not in val):
                            col_map["pack"] = c_idx
                        elif "pack detail" in val or "packaging" in val:
                            col_map["packaging"] = c_idx
                        elif ("cost" in val or "buy" in val or "purchase" in val) and "total" not in val and "cost" not in col_map:
                            col_map["cost"] = c_idx
                        elif "mrp" in val and "total" not in val and "mrp" not in col_map:
                            col_map["mrp"] = c_idx
                        elif "sell" in val and "total" not in val and "sell" not in col_map:
                            col_map["sell"] = c_idx
                        elif "cgst" in val:
                            col_map["cgst"] = c_idx
                        elif "sgst" in val:
                            col_map["sgst"] = c_idx
                        elif "igst" in val:
                            col_map["igst"] = c_idx
                        elif "gst" in val or "tax" in val:
                            col_map["gst"] = c_idx
                        elif "mfg" in val or "manufacturing" in val:
                            col_map["mfg"] = c_idx
                        elif "exp" in val or "expiry" in val:
                            col_map["expiry"] = c_idx
                        elif "status" in val:
                            col_map["status"] = c_idx
                        elif "s.no" in val or "sno" in val or "sr" in val or "s_no" in val:
                            col_map["s_no"] = c_idx
                    break
                    
            if header_idx == -1 or "name" not in col_map:
                header_idx = 0
                col_map = {"name": 0, "batch": 1, "stock": 2, "cost": 3, "mrp": 4}
                
            for r_idx, row in enumerate(raw_rows):
                if r_idx <= header_idx:
                    continue
                name_idx = col_map.get("name", 0)
                if name_idx >= len(row) or not row[name_idx].strip():
                    continue
                    
                stock_num = int(row[col_map["stock"]]) if "stock" in col_map and col_map["stock"] < len(row) and row[col_map["stock"]].strip().isdigit() else 0
                cost_num = float(row[col_map["cost"]]) if "cost" in col_map and col_map["cost"] < len(row) and row[col_map["cost"]].replace(".", "", 1).isdigit() else 0.0
                mrp_num = float(row[col_map["mrp"]]) if "mrp" in col_map and col_map["mrp"] < len(row) and row[col_map["mrp"]].replace(".", "", 1).isdigit() else 0.0
                sell_num = float(row[col_map["sell"]]) if "sell" in col_map and col_map["sell"] < len(row) and row[col_map["sell"]].replace(".", "", 1).isdigit() else mrp_num
                
                parsed_rows.append({
                    "s_no": r_idx - header_idx,
                    "code": row[col_map["code"]].strip() if "code" in col_map and col_map["code"] < len(row) else "",
                    "name": row[name_idx].strip(),
                    "hsn": row[col_map["hsn"]].strip() if "hsn" in col_map and col_map["hsn"] < len(row) else "",
                    "batch": row[col_map["batch"]].strip() if "batch" in col_map and col_map["batch"] < len(row) else "",
                    "stock": stock_num,
                    "free": int(row[col_map["free"]]) if "free" in col_map and col_map["free"] < len(row) and row[col_map["free"]].strip().isdigit() else 0,
                    "pack": int(row[col_map["pack"]]) if "pack" in col_map and col_map["pack"] < len(row) and row[col_map["pack"]].strip().isdigit() else 10,
                    "cost": cost_num,
                    "mrp": mrp_num,
                    "sell": sell_num,
                    "cgst": parse_tax_pct(row[col_map["cgst"]]) if "cgst" in col_map and col_map["cgst"] < len(row) else 0.0,
                    "sgst": parse_tax_pct(row[col_map["sgst"]]) if "sgst" in col_map and col_map["sgst"] < len(row) else 0.0,
                    "igst": parse_tax_pct(row[col_map["igst"]]) if "igst" in col_map and col_map["igst"] < len(row) else 0.0,
                    "gst": parse_tax_pct(row[col_map["gst"]]) if "gst" in col_map and col_map["gst"] < len(row) else 0.0,
                    "mfg": None,
                    "expiry": None,
                    "packaging": row[col_map["packaging"]].strip() if "packaging" in col_map and col_map["packaging"] < len(row) else "",
                    "status": "In Stock",
                })
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Failed to read CSV file: {str(e)}")
    else:
        raise HTTPException(status_code=400, detail="Only Excel (.xlsx, .xls) and CSV (.csv) files are supported")

    # Validation & Duplicate Check
    valid_records = []
    errors = []
    duplicates = []
    
    # Pre-fetch existing medicines & batches from DB
    existing_meds_list = db.query(Medicine).options(joinedload(Medicine.batches)).all()
    
    def clean_key(s):
        return re.sub(r'[^A-Z0-9]', '', str(s or '').upper())

    med_lookup = {}
    for m in existing_meds_list:
        med_lookup[clean_key(m.name)] = m
        med_lookup[m.name.strip().upper()] = m
        if m.item_code:
            med_lookup[f"CODE_{m.item_code.strip().upper()}"] = m
    
    for r in parsed_rows:
        if not r["name"]:
            errors.append(f"Row {r['s_no']}: Medicine name is missing.")
            continue
        if r["stock"] < 0:
            errors.append(f"Row {r['s_no']} ({r['name']}): Stock cannot be negative.")
            continue
        if r["cost"] < 0 or r["mrp"] < 0:
            errors.append(f"Row {r['s_no']} ({r['name']}): Price cannot be negative.")
            continue
            
        c_k = clean_key(r["name"])
        if c_k == 'HYPPYNERVLC' and 'HAPPYNERVLC' in med_lookup:
            med = med_lookup['HAPPYNERVLC']
        else:
            med = med_lookup.get(c_k) or med_lookup.get(r["name"].strip().upper())
            if not med and r.get("code"):
                med = med_lookup.get(f"CODE_{r['code'].strip().upper()}")

        is_existing_med = bool(med)
        is_dup_batch = False
        if is_existing_med:
            for b in med.batches or []:
                if b.batch_number and r["batch"] and b.batch_number.upper() == r["batch"].upper():
                    if r.get("s_no") and b.s_no and b.s_no == r["s_no"]:
                        is_dup_batch = True
                        break
                    elif not b.s_no:
                        is_dup_batch = True
                        break
        if is_dup_batch:
            duplicates.append(f"{r['name']} - Batch {r['batch']}")
            
        valid_records.append({
            **r,
            "is_existing_medicine": is_existing_med,
            "is_duplicate_batch": is_dup_batch,
        })
        
    if preview_only:
        return {
            "preview": True,
            "filename": file.filename,
            "total_rows_found": len(parsed_rows),
            "valid_records_count": len(valid_records),
            "duplicates_count": len(duplicates),
            "errors_count": len(errors),
            "errors": errors[:15],
            "sample_rows": valid_records[:20],
        }
        
    # Execute Database Upsert inside transaction
    new_meds_count = 0
    new_batches_count = 0
    verified_batches_count = 0
    
    # Find max existing medicine index
    max_med_idx = 100
    for m in existing_meds_list:
        if m.id and m.id.startswith("MED-"):
            try:
                num = int(m.id.split("-")[1])
                if num > max_med_idx:
                    max_med_idx = num
            except Exception:
                pass
                
    max_batch_idx = 100
    for b in db.query(MedicineBatch.id).all():
        if b[0] and b[0].startswith("BATCH-"):
            try:
                num = int(b[0].split("-")[1])
                if num > max_batch_idx:
                    max_batch_idx = num
            except Exception:
                pass

    for r in valid_records:
        c_k = clean_key(r["name"])
        if c_k == 'HYPPYNERVLC' and 'HAPPYNERVLC' in med_lookup:
            med = med_lookup['HAPPYNERVLC']
        else:
            med = med_lookup.get(c_k) or med_lookup.get(r["name"].strip().upper())
            if not med and r.get("code"):
                med = med_lookup.get(f"CODE_{r['code'].strip().upper()}")
        
        if not med:
            max_med_idx += 1
            med_id = f"MED-{max_med_idx}"
            half_gst = round(r["gst"] / 2.0, 2)
            
            med = Medicine(
                id=med_id,
                name=r["name"],
                generic_name=r["name"],
                category="General Medicine",
                item_code=r.get("code") or None,
                dosage_form="Tablet",
                strength="",
                pack_size=r["pack"],
                stock_qty=r["stock"],
                free_qty=r["free"],
                min_stock_level=20,
                reorder_level=20,
                unit_price=r["sell"] or r["mrp"],
                selling_price=Decimal(str(r["sell"] or r["mrp"])),
                cost_price=r["cost"],
                purchase_price=Decimal(str(r["cost"])),
                mrp=Decimal(str(r["mrp"])),
                gst_percent=r["gst"],
                cgst_percent=Decimal(str(r["cgst"] or half_gst)),
                sgst_percent=Decimal(str(r["sgst"] or half_gst)),
                igst_percent=Decimal(str(r["igst"] or 0.0)),
                batch_no=r["batch"],
                expiry_date=r["expiry"].strftime("%Y-%m-%d") if r["expiry"] else "",
                manufacturing_date=r["mfg"],
                hsn_code=r["hsn"],
                packaging_breakdown=r["packaging"],
                sku=f"SKU-{med_id}",
                status=r["status"],
                s_no=r["s_no"],
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow(),
            )
            # No flush per row: the new medicines and batches go out together at commit
            # as a few multi-row INSERTs instead of one round trip per row.
            db.add(med)
            med_lookup[c_k] = med
            med_lookup[r["name"].strip().upper()] = med
            if r.get("code"):
                med_lookup[f"CODE_{r['code'].strip().upper()}"] = med
            new_meds_count += 1
        else:
            # Synchronize catalogue product metadata if missing
            if r.get("code") and not med.item_code:
                med.item_code = r["code"]
            if r.get("hsn") and not med.hsn_code:
                med.hsn_code = r["hsn"]
            if r.get("pack") and not med.pack_size:
                med.pack_size = r["pack"]
            
        # Check if batch exists under this medicine
        target_batch = None
        for b in med.batches or []:
            if b.batch_number and r["batch"] and b.batch_number.upper() == r["batch"].upper():
                if r.get("s_no") and b.s_no and b.s_no == r["s_no"]:
                    target_batch = b
                    break
                elif not target_batch:
                    target_batch = b
                
        half_gst = round(r["gst"] / 2.0, 2)
        mult = _calculate_strips_multiplier(r.get("packaging"), r["stock"], r.get("pack", 10))
        tot_c = round(mult * r["cost"], 2)
        tot_m = round(mult * (r["sell"] or r["mrp"]), 2)
        m_pct = round(((tot_m - tot_c) / tot_m * 100), 2) if tot_m > 0 else 0.0

        if target_batch:
            # Safe Idempotent Update: update metadata without duplicating stock
            target_batch.hsn_code = r["hsn"] or target_batch.hsn_code
            target_batch.pack_size = r["pack"] or target_batch.pack_size
            target_batch.purchase_price = Decimal(str(r["cost"]))
            target_batch.mrp = Decimal(str(r["mrp"]))
            target_batch.selling_price = Decimal(str(r["sell"] or r["mrp"]))
            target_batch.cgst_percent = Decimal(str(r["cgst"] or half_gst))
            target_batch.sgst_percent = Decimal(str(r["sgst"] or half_gst))
            target_batch.igst_percent = Decimal(str(r["igst"] or 0.0))
            target_batch.gst_rate = Decimal(str(r["gst"]))
            if r["mfg"]:
                target_batch.manufacturing_date = r["mfg"]
            if r["expiry"]:
                target_batch.expiry_date = r["expiry"]
            if r["packaging"]:
                target_batch.packaging_breakdown = r["packaging"]
            if r.get("s_no"):
                target_batch.s_no = r["s_no"]
            
            t_mult = _calculate_strips_multiplier(
                target_batch.packaging_breakdown or r.get("packaging"),
                target_batch.batch_quantity,
                target_batch.pack_size or r.get("pack", 10),
            )
            target_batch.total_cost = Decimal(str(round(t_mult * r["cost"], 2)))
            target_batch.total_mrp = Decimal(str(round(t_mult * (r["sell"] or r["mrp"]), 2)))
            target_batch.margin_percent = Decimal(str(m_pct))
            target_batch.updated_at = datetime.utcnow()
            verified_batches_count += 1
        else:
            # Create new batch under medicine
            max_batch_idx += 1
            b_id = f"BATCH-{max_batch_idx}"
            new_batch = MedicineBatch(
                id=b_id,
                medicine_id=med.id,
                batch_number=r["batch"] or f"BAT-{max_batch_idx}",
                hsn_code=r["hsn"],
                batch_quantity=r["stock"],
                free_quantity=r["free"],
                pack_size=r["pack"],
                purchase_price=Decimal(str(r["cost"])),
                mrp=Decimal(str(r["mrp"])),
                selling_price=Decimal(str(r["sell"] or r["mrp"])),
                cgst_percent=Decimal(str(r["cgst"] or half_gst)),
                sgst_percent=Decimal(str(r["sgst"] or half_gst)),
                igst_percent=Decimal(str(r["igst"] or 0.0)),
                manufacturing_date=r["mfg"],
                expiry_date=r["expiry"],
                minimum_stock_level=20,
                stock_status=r["status"],
                s_no=r["s_no"],
                packaging_breakdown=r["packaging"],
                total_cost=Decimal(str(tot_c)),
                total_mrp=Decimal(str(tot_m)),
                margin_percent=Decimal(str(m_pct)),
                gst_rate=Decimal(str(r["gst"])),
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow(),
            )
            db.add(new_batch)
            if not med.batches:
                med.batches = []
            med.batches.append(new_batch)
            new_batches_count += 1

        _enrich_medicine(med)

    db.commit()
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    
    return {
        "success": True,
        "message": f"Successfully processed {len(valid_records)} records ({new_batches_count} new batches, {verified_batches_count} existing batches verified, {new_meds_count} new medicines).",
        "total_records": len(parsed_rows),
        "imported_records": len(valid_records),
        "new_medicines_created": new_meds_count,
        "new_batches_created": new_batches_count,
        "existing_batches_verified": verified_batches_count,
        "existing_batches_updated": verified_batches_count,
        "errors_count": len(errors),
        "errors": errors,
    }
