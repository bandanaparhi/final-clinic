from typing import List, Optional, Dict, Any
from datetime import datetime, date, timedelta
from decimal import Decimal
import io
import csv
import uuid
import re
import openpyxl
from fastapi import APIRouter, Depends, HTTPException, Query, status, UploadFile, File
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_, func

from app.db.session import get_db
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


def _enrich_medicine(med: Medicine) -> Medicine:
    """
    Computes real-time batch aggregations, total units, valuation, and dynamic status.
    """
    batches = med.batches or []
    today = date.today()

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

            b.purchase_value = b_cost
            b.retail_value = b_mrp
            b.gross_margin = b_margin
            b.margin_percent = b_pct
            b.total_cost = b_cost
            b.total_mrp = b_mrp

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

        med.stock_qty = total_units
        med.free_qty = total_free
        med.total_stock = total_units
        med.purchase_value = round(total_purchase_val, 2)
        med.retail_value = round(total_retail_val, 2)
        med.gross_margin = round(max(0.0, total_retail_val - total_purchase_val), 2)
        med.margin_percent = round((med.gross_margin / total_retail_val * 100), 2) if total_retail_val > 0 else 0.0

        ps_med = int(getattr(med, "pack_size", 1) or 1)
        pkg_med = str(med.packaging_breakdown or "").lower()
        if ps_med > 1 or "strip" in pkg_med:
            strips_val = total_units // ps_med
            loose_val = total_units % ps_med
            med.packaging_breakdown = f"{strips_val} strips + {loose_val}"

        if active_batch:
            med.batch_no = active_batch.batch_number
            if active_batch.expiry_date:
                med.expiry_date = active_batch.expiry_date.strftime("%Y-%m-%d")
            med.cost_price = float(active_batch.purchase_price or 0.0)
            med.purchase_price = active_batch.purchase_price
            med.unit_price = float(active_batch.selling_price or active_batch.mrp or 0.0)
            med.selling_price = active_batch.selling_price
            med.mrp = active_batch.mrp
            med.hsn_code = active_batch.hsn_code or med.hsn_code
            med.packaging_breakdown = active_batch.packaging_breakdown or med.packaging_breakdown
            med.s_no = active_batch.s_no or med.s_no
            med.cgst_percent = active_batch.cgst_percent
            med.sgst_percent = active_batch.sgst_percent
            med.igst_percent = active_batch.igst_percent
            med.gst_rate = active_batch.gst_rate or med.gst_rate
            med.total_cost = round(total_purchase_val, 2)
            med.total_mrp = round(total_retail_val, 2)

        min_lvl = med.min_stock_level or med.reorder_level or 20
        if all_expired and batches:
            med.status = "Expired"
        elif total_units <= 0:
            med.status = "Out of Stock"
        elif total_units <= min_lvl:
            med.status = "Low Stock"
        else:
            med.status = "In Stock"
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

        med.total_stock = stock
        med.purchase_value = cost_val
        med.retail_value = sell_val
        med.gross_margin = margin_val
        med.margin_percent = pct_val
        med.total_cost = cost_val
        med.total_mrp = sell_val

        today_str = today.strftime("%Y-%m-%d")
        if med.expiry_date and med.expiry_date < today_str:
            med.status = "Expired"
        elif stock <= 0:
            med.status = "Out of Stock"
        elif stock <= min_lvl:
            med.status = "Low Stock"
        else:
            med.status = "In Stock"

    return med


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
    cache_key = f"pharmacy:medicines:{category}:{search}:{status_filter}:{low_stock}:{limit}:{offset}"
    cached = fast_cache.get(cache_key)
    if cached is not None:
        return cached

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
            today = date.today()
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

    fast_cache.set(cache_key, results, ttl=60.0)
    return results


@router.get("/analytics", response_model=PharmacyAnalyticsResponse)
def get_pharmacy_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission(["pharmacy:view", "billing:view", "appointments:view", "consultations:view"])),
):
    """
    Real-time inventory KPIs computed directly from PostgreSQL batch & catalog tables.
    """
    cache_key = "pharmacy:analytics"
    cached = fast_cache.get(cache_key)
    if cached is not None:
        return cached

    medicines = db.query(Medicine).options(joinedload(Medicine.batches)).all()
    today = date.today()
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

    projected_margin = max(0.0, total_retail_value - total_purchase_value)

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
    )
    fast_cache.set(cache_key, res, ttl=60.0)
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


@router.post("/medicines", response_model=MedicineResponse, status_code=status.HTTP_201_CREATED)
def create_medicine(
    payload: MedicineCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:create")),
):
    """
    Add a new medicine to inventory and optionally create its initial batch atomically.
    Logs initial stock in the audit trail.
    """
    med_id = payload.id
    if not med_id or db.query(Medicine).filter(Medicine.id == med_id).first():
        import re
        max_num = 100
        existing_ids = db.query(Medicine.id).all()
        for (eid,) in existing_ids:
            match = re.search(r"MED-(\d+)", str(eid))
            if match:
                max_num = max(max_num, int(match.group(1)))
        med_id = f"MED-{max_num + 1}"

    # Extract batch creation fields
    batch_num = payload.batch_number or payload.batch_no or f"BAT-{datetime.utcnow().strftime('%Y%m%d%H%M')}"
    batch_qty = payload.quantity if payload.quantity is not None else (payload.stock_qty or 0)
    free_qty = payload.free_quantity if payload.free_quantity is not None else (payload.free_qty or 0)
    p_price = payload.purchase_price or payload.cost_price or 0.0
    s_price = payload.selling_price or payload.unit_price or 0.0
    mrp_val = payload.mrp or s_price

    med = Medicine(
        id=med_id,
        name=payload.name,
        generic_name=payload.generic_name,
        category=payload.category,
        item_code=payload.item_code,
        hsn_code=payload.hsn_code,
        dosage_form=payload.dosage_form or "Tablet",
        strength=payload.strength or "",
        pack_size=payload.pack_size or 10,
        min_stock_level=payload.min_stock_level or payload.reorder_level or 20,
        reorder_level=payload.reorder_level or payload.min_stock_level or 20,
        unit_price=float(s_price),
        selling_price=s_price,
        cost_price=float(p_price),
        purchase_price=p_price,
        mrp=mrp_val,
        cgst_percent=payload.cgst_percent or 0.0,
        sgst_percent=payload.sgst_percent or 0.0,
        igst_percent=payload.igst_percent or 0.0,
        gst_percent=payload.gst_percent or 12.0,
        batch_no=batch_num,
        expiry_date=payload.expiry_date or "",
        manufacturing_date=payload.manufacturing_date,
        manufacturer=payload.manufacturer or "Standard Pharma",
        rack_location=payload.rack_location or "Shelf A-1",
        sku=payload.sku,
        status="In Stock",
    )
    db.add(med)
    db.flush()

    # Create associated batch
    batch_id = f"BAT-{med.id}-{int(datetime.utcnow().timestamp()) % 10000}"
    exp_d = None
    if payload.expiry_date:
        try:
            exp_d = datetime.strptime(payload.expiry_date[:10], "%Y-%m-%d").date()
        except Exception:
            exp_d = None

    batch = MedicineBatch(
        id=batch_id,
        medicine_id=med.id,
        batch_number=batch_num,
        hsn_code=payload.hsn_code,
        batch_quantity=batch_qty,
        free_quantity=free_qty,
        pack_size=payload.pack_size or 10,
        purchase_price=p_price,
        mrp=mrp_val,
        selling_price=s_price,
        cgst_percent=payload.cgst_percent or 0.0,
        sgst_percent=payload.sgst_percent or 0.0,
        igst_percent=payload.igst_percent or 0.0,
        manufacturing_date=payload.manufacturing_date,
        expiry_date=exp_d,
        minimum_stock_level=payload.min_stock_level or 20,
        stock_status="Active",
    )
    db.add(batch)
    db.flush()

    # Recalculate medicine stock and status
    med.batches = [batch]
    med.recalculate_stock_and_status()

    # Log initial stock movement if quantity > 0
    total_initial = batch_qty + free_qty
    if total_initial > 0:
        mov = StockMovement(
            id=f"MOV-{int(datetime.utcnow().timestamp())}-{med.id}",
            medicine_id=med.id,
            medicine_name=med.name,
            movement_type="Initial Stock Entry",
            quantity_change=total_initial,
            previous_stock=0,
            new_stock=total_initial,
            batch_no=batch_num,
            reference_no="INITIAL-SETUP",
            notes=f"New medicine catalogue initial balance (Qty: {batch_qty}, Free: {free_qty})",
            performed_by=current_user.full_name or "Pharmacist",
        )
        db.add(mov)

    db.commit()
    db.refresh(med)
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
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

    sell_val = payload.mrp if payload.mrp is not None else (payload.unit_price if payload.unit_price is not None else (payload.selling_price if payload.selling_price is not None else payload.unitPrice))
    if sell_val is not None:
        if sell_val < 0:
            raise HTTPException(status_code=400, detail="Retail MRP price cannot be negative")
        med.mrp = Decimal(str(sell_val))
        med.unit_price = float(sell_val)
        med.selling_price = Decimal(str(sell_val))
        if target_batch:
            target_batch.mrp = Decimal(str(sell_val))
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
            id=f"MOV-{int(datetime.utcnow().timestamp())}-{med.id[:6]}-{uuid.uuid4().hex[:4]}",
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
    if permanent:
        db.delete(batch)
    else:
        batch.stock_status = "Archived"
        batch.batch_quantity = 0
        batch.free_quantity = 0

    med.recalculate_stock_and_status()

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
    Add a new batch for an existing medicine without overwriting existing batches.
    Recalculates total medicine stock and updates the audit trail.
    """
    med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{medicine_id}' not found")

    batch_id = payload.id or f"BAT-{med.id}-{int(datetime.utcnow().timestamp()) % 10000}"
    new_batch = MedicineBatch(
        id=batch_id,
        medicine_id=med.id,
        batch_number=payload.batch_number,
        hsn_code=payload.hsn_code or med.hsn_code,
        batch_quantity=payload.batch_quantity,
        free_quantity=payload.free_quantity,
        pack_size=payload.pack_size or med.pack_size or 10,
        purchase_price=payload.purchase_price,
        mrp=payload.mrp or payload.selling_price,
        selling_price=payload.selling_price,
        cgst_percent=payload.cgst_percent,
        sgst_percent=payload.sgst_percent,
        igst_percent=payload.igst_percent,
        manufacturing_date=payload.manufacturing_date,
        expiry_date=payload.expiry_date,
        minimum_stock_level=payload.minimum_stock_level or med.min_stock_level or 20,
        stock_status=payload.stock_status or "Active",
    )
    db.add(new_batch)
    db.flush()

    # Recalculate medicine stock and status
    med.batches.append(new_batch)
    med.recalculate_stock_and_status()

    # Log movement
    units_added = payload.batch_quantity + payload.free_quantity
    if units_added > 0:
        mov = StockMovement(
            id=f"MOV-{int(datetime.utcnow().timestamp())}-{med.id}",
            medicine_id=med.id,
            medicine_name=med.name,
            movement_type="New Batch Stock In",
            quantity_change=units_added,
            previous_stock=med.stock_qty - units_added,
            new_stock=med.stock_qty,
            batch_no=payload.batch_number,
            reference_no=f"BATCH-{payload.batch_number}",
            notes=f"New batch received (Purchased: {payload.batch_quantity}, Free: {payload.free_quantity})",
            performed_by=current_user.full_name or "Pharmacist",
        )
        db.add(mov)

    db.commit()
    db.refresh(new_batch)
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    return new_batch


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
    update_data = payload.dict(exclude_unset=True)
    for field, val in update_data.items():
        if hasattr(batch, field) and val is not None:
            setattr(batch, field, val)

    new_units = (batch.batch_quantity or 0) + (batch.free_quantity or 0)
    diff = new_units - old_units

    med.recalculate_stock_and_status()

    if diff != 0:
        mov = StockMovement(
            id=f"MOV-{int(datetime.utcnow().timestamp())}-{med.id}",
            medicine_id=med.id,
            medicine_name=med.name,
            movement_type="Batch Stock Adjustment",
            quantity_change=diff,
            previous_stock=old_units,
            new_stock=new_units,
            batch_no=batch.batch_number,
            reference_no=f"BATCH-EDIT-{batch.batch_number}",
            notes=f"Updated batch stock from {old_units} to {new_units}",
            performed_by=current_user.full_name or "Pharmacist",
        )
        db.add(mov)

    db.commit()
    db.refresh(batch)
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    return batch


# -------------------------------------------------------------
# Operations: Stock In, Adjustment, Dispensing
# -------------------------------------------------------------
@router.post("/stock-in", response_model=StockMovementResponse)
def receive_stock(
    payload: StockInRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:create")),
):
    """
    Real-world GRN / Purchase Receiving:
    Increases inventory stock quantity in associated batch and creates an immutable audit record.
    """
    med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == payload.medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{payload.medicine_id}' not found")

    prev_qty = med.stock_qty or 0
    added_qty = payload.quantity
    free_qty = payload.free_quantity or 0
    total_added = added_qty + free_qty

    batch_no = payload.batch_no or med.batch_no or f"BAT-{datetime.utcnow().strftime('%Y%m%d%H%M')}"
    exp_d = None
    if payload.expiry_date:
        try:
            exp_d = datetime.strptime(payload.expiry_date[:10], "%Y-%m-%d").date()
        except Exception:
            exp_d = None

    mfg_d = None
    if payload.manufacturing_date:
        try:
            mfg_d = datetime.strptime(payload.manufacturing_date[:10], "%Y-%m-%d").date()
        except Exception:
            mfg_d = None

    # Check if batch exists
    existing_batch = None
    for b in (med.batches or []):
        if b.batch_number == batch_no:
            existing_batch = b
            break

    p_price = payload.purchase_price or payload.cost_price or med.cost_price or 0.0
    s_price = payload.selling_price or med.unit_price or 0.0
    mrp_val = payload.mrp or s_price

    if existing_batch:
        existing_batch.batch_quantity += added_qty
        existing_batch.free_quantity += free_qty
        if payload.cost_price or payload.purchase_price:
            existing_batch.purchase_price = p_price
        if payload.selling_price:
            existing_batch.selling_price = s_price
        if exp_d:
            existing_batch.expiry_date = exp_d
    else:
        new_batch = MedicineBatch(
            id=f"BAT-{med.id}-{int(datetime.utcnow().timestamp()) % 10000}",
            medicine_id=med.id,
            batch_number=batch_no,
            hsn_code=payload.hsn_code or med.hsn_code,
            batch_quantity=added_qty,
            free_quantity=free_qty,
            pack_size=payload.pack_size or med.pack_size or 10,
            purchase_price=p_price,
            mrp=mrp_val,
            selling_price=s_price,
            manufacturing_date=mfg_d,
            expiry_date=exp_d,
            minimum_stock_level=med.min_stock_level or 20,
            stock_status="Active",
        )
        db.add(new_batch)
        if med.batches is None:
            med.batches = []
        med.batches.append(new_batch)

    med.recalculate_stock_and_status()

    # Log movement
    mov_id = f"MOV-{int(datetime.utcnow().timestamp())}-{med.id}"
    ref = payload.invoice_no or f"GRN-{datetime.utcnow().strftime('%Y%m%d%H%M')}"
    note_text = f"Supplier: {payload.supplier_name or 'Main Distributor'}. {payload.notes or ''}"

    movement = StockMovement(
        id=mov_id,
        medicine_id=med.id,
        medicine_name=med.name,
        movement_type="Stock In / GRN",
        quantity_change=total_added,
        previous_stock=prev_qty,
        new_stock=med.stock_qty,
        batch_no=batch_no,
        reference_no=ref,
        notes=note_text.strip(),
        performed_by=payload.performed_by or current_user.full_name or "Pharmacist",
    )
    db.add(movement)
    db.commit()
    db.refresh(movement)
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    return movement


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

    prev_qty = med.stock_qty or 0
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

    med.recalculate_stock_and_status()

    mov_id = f"MOV-{int(datetime.utcnow().timestamp())}-{med.id}"
    movement = StockMovement(
        id=mov_id,
        medicine_id=med.id,
        medicine_name=med.name,
        movement_type=f"Adjustment: {payload.reason}",
        quantity_change=payload.quantity_change,
        previous_stock=prev_qty,
        new_stock=med.stock_qty,
        batch_no=target_batch.batch_number if target_batch else med.batch_no,
        reference_no=payload.reference_no or "AUDIT-ADJUST",
        notes=payload.notes or f"Reason: {payload.reason}",
        performed_by=payload.performed_by or current_user.full_name or "Pharmacist",
    )
    db.add(movement)
    db.commit()
    db.refresh(movement)
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    return movement


@router.post("/dispense", response_model=DispensingRecordResponse)
def dispense_medicines(
    payload: DispenseRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:create")),
):
    """
    Real-world POS / Prescription Dispensing with FEFO (First Expiry First Out) batch deduction:
    Validates stock availability, deducts inventory across batches, records dispensing ticket and movement audit.
    Allows counter sales to walk-in customers without personal details.
    """
    if not payload.items or len(payload.items) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must add at least one medicine to dispense/sell.",
        )

    pat_name = (payload.patient_name or "").strip() or "Walk-in Customer"
    pat_id = (payload.patient_id or "").strip() or "WALK-IN"
    doc_name = (payload.doctor_name or "").strip() or "OTC / Walk-in"

    dispensed_items_detail = []
    total_bill = 0.0

    # 1. Validate all items have sufficient stock
    for item in payload.items:
        med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == item.medicine_id).first()
        if not med:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{item.medicine_id}' not found")
        _enrich_medicine(med)

        pack_sz = getattr(med, "pack_size", 1) or 1
        unit_t = getattr(item, "unit_type", None) or "unit"
        if item.units_to_deduct is not None and item.units_to_deduct > 0:
            units_req = int(item.units_to_deduct)
        elif unit_t == "strip":
            units_req = int(float(item.quantity) * pack_sz)
        else:
            units_req = int(float(item.quantity))

        if (med.stock_qty or 0) < units_req:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for '{med.name}'. Required: {units_req} units, Available: {med.stock_qty}",
            )

    # 2. Perform deductions and build dispensing item list
    dispense_id = f"DSP-{datetime.utcnow().strftime('%Y%m%d')}-{int(datetime.utcnow().timestamp()) % 10000:04d}"

    for item in payload.items:
        med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == item.medicine_id).first()
        prev_qty = med.stock_qty or 0
        pack_sz = int(getattr(med, "pack_size", 1) or 1)
        unit_t = getattr(item, "unit_type", None) or "unit"
        pkg_desc = str(med.packaging_breakdown or "").lower()
        is_strip = (pack_sz > 1) or ("strip" in pkg_desc) or (unit_t == "strip")

        if is_strip and unit_t != "loose_unit":
            rem_to_deduct = int(round(float(item.quantity) * pack_sz))
        elif item.units_to_deduct is not None and item.units_to_deduct > 0:
            rem_to_deduct = int(item.units_to_deduct)
        else:
            rem_to_deduct = int(round(float(item.quantity)))

        allocated_batches = []

        if item.batch_id:
            b = db.query(MedicineBatch).filter(MedicineBatch.id == str(item.batch_id)).with_for_update().first()
            if not b:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Batch ID '{item.batch_id}' not found for medicine '{med.name}'")
            if (b.batch_quantity or 0) < rem_to_deduct:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Insufficient stock for '{med.name}' in batch '{b.batch_number}'. Available: {b.batch_quantity}, Requested: {rem_to_deduct}")
            allocated_batches.append((b, rem_to_deduct))
        elif item.batch_no:
            b = db.query(MedicineBatch).filter(MedicineBatch.medicine_id == med.id, MedicineBatch.batch_number == str(item.batch_no).strip()).with_for_update().first()
            if not b:
                b = db.query(MedicineBatch).filter(MedicineBatch.batch_number == str(item.batch_no).strip()).with_for_update().first()
            if not b:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Batch '{item.batch_no}' not found for medicine '{med.name}'")
            if (b.batch_quantity or 0) < rem_to_deduct:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Insufficient stock for '{med.name}' in batch '{b.batch_number}'. Available: {b.batch_quantity}, Requested: {rem_to_deduct}")
            allocated_batches.append((b, rem_to_deduct))
        else:
            # FEFO among active unexpired batches
            today = date.today()
            candidate_batches = db.query(MedicineBatch).filter(
                MedicineBatch.medicine_id == med.id,
                MedicineBatch.batch_quantity > 0,
            ).order_by(MedicineBatch.expiry_date.asc().nullslast()).with_for_update().all()

            non_expired = [b for b in candidate_batches if not b.expiry_date or b.expiry_date >= today]
            batches_to_use = non_expired if non_expired else candidate_batches
            total_avail = sum(b.batch_quantity or 0 for b in batches_to_use)
            if total_avail < rem_to_deduct:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Insufficient stock for '{med.name}'. Required: {rem_to_deduct}, Available: {total_avail}")

            for b in batches_to_use:
                if rem_to_deduct <= 0:
                    break
                avail = b.batch_quantity or 0
                if avail <= 0:
                    continue
                take = min(rem_to_deduct, avail)
                allocated_batches.append((b, take))
                rem_to_deduct -= take

        dispensed_batch_nos = []
        deducted_meta = []
        for b, take in allocated_batches:
            b.batch_quantity = max(0, (b.batch_quantity or 0) - take)
            if is_strip and pack_sz > 1:
                b_strips = b.batch_quantity // pack_sz
                b_loose = b.batch_quantity % pack_sz
                b.packaging_breakdown = f"{b_strips} strips + {b_loose}"

            p_cost = float(b.purchase_price or 0.0)
            p_mrp = float(b.selling_price or b.mrp or 0.0)
            mult = _calculate_strips_multiplier(
                b.packaging_breakdown or med.packaging_breakdown,
                b.batch_quantity,
                b.pack_size or med.pack_size or 1,
            )
            b.total_cost = round(mult * p_cost, 2)
            b.total_mrp = round(mult * p_mrp, 2)
            b.margin_percent = round(((b.total_mrp - b.total_cost) / b.total_mrp * 100), 2) if b.total_mrp > 0 else 0.0
            if b.total_quantity <= 0:
                b.stock_status = "Out of Stock"
            elif b.total_quantity <= (b.minimum_stock_level or 20):
                b.stock_status = "Low Stock"
            else:
                b.stock_status = "Active"

            dispensed_batch_nos.append(b.batch_number)
            deducted_meta.append({
                "batch_id": b.id,
                "batch_number": b.batch_number,
                "quantity": take,
                "medicine_id": med.id,
                "unit_cost": p_cost,
                "unit_mrp": p_mrp,
            })

        _enrich_medicine(med)

        u_price = item.unit_price if item.unit_price is not None else (med.unit_price or 0.0)
        # Strip rule: for strip items, if billed by strip multiply quantity with unit_price; if billed by units multiply (qty/pack_size) with unit_price
        if unit_t == "strip":
            item_total = round(float(item.quantity) * u_price, 2)
        elif is_strip and pack_sz > 1:
            item_total = round((float(item.quantity) / pack_sz) * u_price, 2)
        else:
            item_total = round(float(item.quantity) * u_price, 2)

        total_bill += item_total

        batch_str = ", ".join(dispensed_batch_nos) if dispensed_batch_nos else (med.batch_no or "BAT-001")
        dispensed_items_detail.append({
            "medicine_id": med.id,
            "name": med.name,
            "strength": med.strength,
            "dosage_form": med.dosage_form,
            "batch_no": batch_str,
            "batch_id": allocated_batches[0][0].id if allocated_batches else None,
            "quantity": item.quantity,
            "unit_price": u_price,
            "total_price": item_total,
            "deducted_batches": deducted_meta,
        })

        # Log movement
        mov = StockMovement(
            id=f"MOV-{int(datetime.utcnow().timestamp())}-{med.id}",
            medicine_id=med.id,
            medicine_name=med.name,
            movement_type="Dispensed / Sale",
            quantity_change=-item.quantity,
            previous_stock=prev_qty,
            new_stock=med.stock_qty,
            batch_no=batch_str,
            reference_no=dispense_id,
            notes=f"Dispensed / Sold to: {pat_name}",
            performed_by=current_user.full_name or "Pharmacist",
        )
        db.add(mov)

    discount = payload.discount_amount or 0.0
    net_paid = max(0.0, total_bill - discount)

    record = DispensingRecord(
        id=dispense_id,
        patient_id=pat_id,
        patient_name=pat_name,
        doctor_name=doc_name,
        items=dispensed_items_detail,
        total_amount=round(total_bill, 2),
        discount_amount=round(discount, 2),
        net_paid=round(net_paid, 2),
        payment_mode=payload.payment_mode or "Cash",
        notes=payload.notes or "Prescription / Counter sale dispensed at OPD pharmacy counter",
    )
    db.add(record)

    # Automatically create a matching Pharmacy Invoice for Billing & Payment history
    from app.models.billing import Invoice
    from datetime import timezone
    ist = timezone(timedelta(hours=5, minutes=30))
    now_ist = datetime.now(ist)
    date_str = now_ist.strftime("%Y-%m-%d")
    time_str = now_ist.strftime("%I:%M %p")

    invoice_line_items = [
        {
            "id": idx + 1,
            "description": f"{it['name']} {it.get('strength', '')} ({it.get('batch_no', '')})".strip(),
            "category": "Pharmacy",
            "quantity": it["quantity"],
            "unitPrice": it["unit_price"],
            "discount": 0,
            "total": it["total_price"],
            "medicine_id": it["medicine_id"],
            "batch_number": it.get("batch_no"),
            "batch_id": it.get("batch_id"),
            "deducted_batches": it.get("deducted_batches", []),
        }
        for idx, it in enumerate(dispensed_items_detail)
    ]
    summary_meds = ", ".join([f"{it['name']} ({it['quantity']})" for it in dispensed_items_detail])

    inv = Invoice(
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
        medicines=dispensed_items_detail,
        subtotal=round(total_bill, 2),
        discount=round(discount, 2),
        gross_total=round(total_bill, 2),
        net_payable=round(net_paid, 2),
        total=round(net_paid, 2),
        amount_paid=round(net_paid, 2),
        balance_due=0.0,
        payment_mode=payload.payment_mode or "Cash",
        payment_method=payload.payment_mode or "Cash",
        payment_status="Paid",
        summary_service=f"Pharmacy Dispense: {summary_meds}",
        created_by_role="pharmacist",
        received_by="Staff Pharmacist",
        notes=payload.notes or "Prescription dispensed at OPD pharmacy counter",
    )
    db.add(inv)

    db.commit()
    db.refresh(record)
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    fast_cache.invalidate_prefix("billing")
    return record


@router.post("/import")
@router.post("/medicines/import")
async def import_medicines(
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
    contents = await file.read()
    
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
                manufacturer="Standard Pharma",
                rack_location="Shelf A-1",
                hsn_code=r["hsn"],
                packaging_breakdown=r["packaging"],
                sku=f"SKU-{med_id}",
                status=r["status"],
                s_no=r["s_no"],
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow(),
            )
            db.add(med)
            db.flush()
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

        med.recalculate_stock_and_status()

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
