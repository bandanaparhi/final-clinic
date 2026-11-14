from typing import List, Optional, Dict, Any
from datetime import datetime, date, timedelta
from decimal import Decimal
import io
import csv
import openpyxl
from fastapi import APIRouter, Depends, HTTPException, Query, status, UploadFile, File
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_, func

from app.db.session import get_db
from app.models.pharmacy import Medicine, MedicineBatch, StockMovement, DispensingRecord
from app.models.auth import User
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
)
from app.core.cache import fast_cache

router = APIRouter()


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
            b_cost = round(b_qty * p_price, 2)
            b_mrp = round(b_qty * s_price, 2)
            b_margin = round(max(0.0, b_mrp - b_cost), 2)
            b_pct = round((b_margin / b_mrp * 100), 2) if b_mrp > 0 else 0.0

            b.purchase_value = b_cost
            b.retail_value = b_mrp
            b.gross_margin = b_margin
            b.margin_percent = b_pct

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

        med.total_stock = stock
        med.purchase_value = round(stock * cost, 2)
        med.retail_value = round(stock * sell, 2)
        med.gross_margin = round(max(0.0, med.retail_value - med.purchase_value), 2)
        med.margin_percent = round((med.gross_margin / med.retail_value * 100), 2) if med.retail_value > 0 else 0.0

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
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:view")),
):
    """
    List all pharmacy stock items from PostgreSQL with search, category, and status filters.
    Includes batch-wise stock aggregations and valuation metrics.
    """
    cache_key = f"pharmacy:medicines:{category}:{search}:{status_filter}:{low_stock}"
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

    medicines = query.order_by(Medicine.name.asc()).all()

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
    current_user: User = Depends(require_permission("pharmacy:view")),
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
    medicine_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:view")),
):
    """
    Fetch complete audit trail of all inventory movements.
    """
    query = db.query(StockMovement)
    if medicine_id:
        query = query.filter(StockMovement.medicine_id == medicine_id)
    return query.order_by(StockMovement.created_at.desc()).limit(limit).all()


@router.get("/dispensing", response_model=List[DispensingRecordResponse])
def get_dispensing_history(
    limit: int = Query(100, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:view")),
):
    """
    Fetch POS dispensing sales and prescription dispensing history.
    """
    return db.query(DispensingRecord).order_by(DispensingRecord.created_at.desc()).limit(limit).all()


@router.get("/medicines/{medicine_id}", response_model=MedicineResponse)
def get_medicine_by_id(
    medicine_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:view")),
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
    Update medicine details and synchronize with active batches.
    """
    med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{medicine_id}' not found")

    update_data = payload.dict(exclude_unset=True)
    for field, val in update_data.items():
        if hasattr(med, field) and val is not None:
            setattr(med, field, val)

    # Sync min_stock_level and reorder_level
    if "minimumStock" in update_data:
        med.min_stock_level = update_data["minimumStock"]
        med.reorder_level = update_data["minimumStock"]
    elif "min_stock_level" in update_data:
        med.reorder_level = update_data["min_stock_level"]
    elif "reorder_level" in update_data:
        med.min_stock_level = update_data["reorder_level"]

    # If prices changed, update latest active batch as well
    if med.batches:
        latest = med.batches[-1]
        if "cost_price" in update_data or "purchase_price" in update_data or "costPrice" in update_data:
            new_cost = payload.cost_price or payload.purchase_price or med.cost_price
            latest.purchase_price = new_cost
            med.purchase_price = new_cost
            med.cost_price = float(new_cost)
        if "unit_price" in update_data or "selling_price" in update_data or "unitPrice" in update_data:
            new_sell = payload.selling_price or payload.unit_price or med.unit_price
            latest.selling_price = new_sell
            med.selling_price = new_sell
            med.unit_price = float(new_sell)
        if "mrp" in update_data:
            latest.mrp = payload.mrp
            med.mrp = payload.mrp

    med.recalculate_stock_and_status()
    db.commit()
    db.refresh(med)
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    return _enrich_medicine(med)


@router.delete("/medicines/{medicine_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_medicine(
    medicine_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:delete")),
):
    """
    Safely delete a medicine after verifying no historical sales or dispensing records depend on it.
    """
    med = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{medicine_id}' not found")

    # Check if medicine is referenced in historical dispensing records
    dispensing_records = db.query(DispensingRecord).all()
    for rec in dispensing_records:
        items = rec.items or []
        for it in items:
            if isinstance(it, dict) and it.get("medicine_id") == medicine_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Cannot delete '{med.name}' because it has historical patient dispensing records (ID: {rec.id}).",
                )

    db.delete(med)
    db.commit()
    fast_cache.invalidate_prefix("pharmacy")
    fast_cache.invalidate_prefix("dashboard")
    return None


# -------------------------------------------------------------
# Batch-Specific Endpoints
# -------------------------------------------------------------
@router.get("/medicines/{medicine_id}/batches", response_model=List[MedicineBatchResponse])
def get_medicine_batches(
    medicine_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:view")),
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
    """
    dispensed_items_detail = []
    total_bill = 0.0

    # 1. Validate all items have sufficient stock
    for item in payload.items:
        med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == item.medicine_id).first()
        if not med:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{item.medicine_id}' not found")
        _enrich_medicine(med)
        if (med.stock_qty or 0) < item.quantity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for '{med.name}'. Required: {item.quantity}, Available: {med.stock_qty}",
            )

    # 2. Perform deductions and build dispensing item list
    dispense_id = f"DSP-{datetime.utcnow().strftime('%Y%m%d')}-{int(datetime.utcnow().timestamp()) % 10000:04d}"

    for item in payload.items:
        med = db.query(Medicine).options(joinedload(Medicine.batches)).filter(Medicine.id == item.medicine_id).first()
        prev_qty = med.stock_qty or 0
        rem_to_deduct = item.quantity
        batches_sorted = sorted(med.batches or [], key=lambda b: (b.expiry_date or date.max))

        dispensed_batch_nos = []
        for b in batches_sorted:
            if rem_to_deduct <= 0:
                break
            b_avail = (b.batch_quantity or 0) + (b.free_quantity or 0)
            if b_avail <= 0:
                continue
            deduct = min(rem_to_deduct, b_avail)
            # Deduct from free_quantity first, then batch_quantity
            if b.free_quantity >= deduct:
                b.free_quantity -= deduct
            else:
                rem_deduct = deduct - b.free_quantity
                b.free_quantity = 0
                b.batch_quantity = max(0, b.batch_quantity - rem_deduct)

            rem_to_deduct -= deduct
            dispensed_batch_nos.append(b.batch_number)

        med.recalculate_stock_and_status()

        u_price = item.unit_price if item.unit_price is not None else (med.unit_price or 0.0)
        item_total = u_price * item.quantity
        total_bill += item_total

        batch_str = ", ".join(dispensed_batch_nos) if dispensed_batch_nos else (med.batch_no or "BAT-001")
        dispensed_items_detail.append({
            "medicine_id": med.id,
            "name": med.name,
            "strength": med.strength,
            "dosage_form": med.dosage_form,
            "batch_no": batch_str,
            "quantity": item.quantity,
            "unit_price": u_price,
            "total_price": item_total,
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
            notes=f"Dispensed to Patient: {payload.patient_name}",
            performed_by="Pharmacist",
        )
        db.add(mov)

    discount = payload.discount_amount or 0.0
    net_paid = max(0.0, total_bill - discount)

    record = DispensingRecord(
        id=dispense_id,
        patient_id=payload.patient_id,
        patient_name=payload.patient_name,
        doctor_name=payload.doctor_name or "Consulting Doctor",
        items=dispensed_items_detail,
        total_amount=round(total_bill, 2),
        discount_amount=round(discount, 2),
        net_paid=round(net_paid, 2),
        payment_mode=payload.payment_mode or "Cash",
        notes=payload.notes or "Prescription dispensed at OPD pharmacy counter",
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
        patient_id=payload.patient_id or "WALK-IN",
        patient_name=payload.patient_name or "Walk-in Patient",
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
    Supports preview mode, validation, duplicate prevention, and batch upsert.
    """
    filename = (file.filename or "").lower()
    contents = await file.read()
    
    parsed_rows = []
    
    if filename.endswith(".xlsx") or filename.endswith(".xls"):
        try:
            wb = openpyxl.load_workbook(io.BytesIO(contents), data_only=True)
            ws = wb.active
            
            # Find header row
            header_idx = -1
            col_map = {}
            for r_idx, row in enumerate(ws.iter_rows(values_only=True)):
                row_str = [str(c).strip().lower() if c is not None else "" for c in row]
                # Match table column header row (must contain medicine name and batch, avoiding summary cards like TOTAL MEDICINE ITEMS)
                if (any("medicine name" in c or "item / drug" in c for c in row_str) or 
                    (any("medicine" in c or "drug" in c for c in row_str) and any("batch" in c for c in row_str))) and not any("total medicine" in c for c in row_str):
                    header_idx = r_idx
                    for c_idx, val in enumerate(row_str):
                        if "name" in val or "medicine" in val:
                            col_map["name"] = c_idx
                        elif "hsn" in val:
                            col_map["hsn"] = c_idx
                        elif "batch" in val:
                            col_map["batch"] = c_idx
                        elif "stock" in val and "free" not in val:
                            col_map["stock"] = c_idx
                        elif "free" in val:
                            col_map["free"] = c_idx
                        elif "pack" in val:
                            col_map["pack"] = c_idx
                        elif ("cost" in val or "buy" in val or "purchase" in val) and "total" not in val and "cost" not in col_map:
                            col_map["cost"] = c_idx
                        elif ("mrp" in val or "sell" in val or "price" in val) and "total" not in val and "mrp" not in col_map:
                            col_map["mrp"] = c_idx
                        elif "gst" in val or "tax" in val:
                            col_map["gst"] = c_idx
                        elif "mfg" in val or "manufacturing" in val:
                            col_map["mfg"] = c_idx
                        elif "exp" in val or "expiry" in val:
                            col_map["expiry"] = c_idx
                        elif "package" in val or "packaging" in val:
                            col_map["packaging"] = c_idx
                        elif "status" in val:
                            col_map["status"] = c_idx
                        elif "s.no" in val or "sno" in val or "sr" in val or "s_no" in val:
                            col_map["s_no"] = c_idx
                    break
                    
            if header_idx == -1 or "name" not in col_map:
                col_map = {
                    "s_no": 1, "name": 2, "hsn": 3, "batch": 4, "stock": 5, "free": 6,
                    "pack": 7, "cost": 8, "mrp": 9, "gst": 13, "mfg": 14, "expiry": 15,
                    "packaging": 16, "status": 17
                }
                header_idx = 7
                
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
                if name_clean.lower() in ["medicine name", "name", "total"] or "total medicine" in name_clean.lower():
                    continue
                
                mfg_val = row[col_map.get("mfg", 14)] if col_map.get("mfg", 14) < len(row) else None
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
                        
                exp_val = row[col_map.get("expiry", 15)] if col_map.get("expiry", 15) < len(row) else None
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

                stock_num = 0
                st_idx = col_map.get("stock", 5)
                if st_idx < len(row) and row[st_idx] is not None:
                    try:
                        stock_num = int(row[st_idx])
                    except (ValueError, TypeError):
                        pass

                free_num = 0
                fr_idx = col_map.get("free", 6)
                if fr_idx < len(row) and row[fr_idx] is not None:
                    try:
                        free_num = int(row[fr_idx])
                    except (ValueError, TypeError):
                        pass

                cost_num = 0.0
                c_idx = col_map.get("cost", 8)
                if c_idx < len(row) and row[c_idx] is not None:
                    try:
                        cost_num = round(float(row[c_idx]), 2)
                    except (ValueError, TypeError):
                        pass

                mrp_num = 0.0
                m_idx = col_map.get("mrp", 9)
                if m_idx < len(row) and row[m_idx] is not None:
                    try:
                        mrp_num = round(float(row[m_idx]), 2)
                    except (ValueError, TypeError):
                        pass

                gst_val = 0.0
                g_idx = col_map.get("gst", 13)
                if g_idx < len(row) and row[g_idx] is not None:
                    try:
                        raw_g = float(row[g_idx])
                        gst_val = round(raw_g * 100, 1) if raw_g <= 1.0 else round(raw_g, 1)
                    except (ValueError, TypeError):
                        pass

                hsn_str = ""
                h_idx = col_map.get("hsn", 3)
                if h_idx < len(row) and row[h_idx] is not None:
                    hsn_str = str(int(row[h_idx])) if isinstance(row[h_idx], (int, float)) and row[h_idx] > 0 else str(row[h_idx]).strip()

                batch_str = ""
                b_idx = col_map.get("batch", 4)
                if b_idx < len(row) and row[b_idx] is not None:
                    batch_str = str(row[b_idx]).strip()
                    if batch_str.endswith(".0"):
                        batch_str = batch_str[:-2]

                pkg_str = ""
                p_idx = col_map.get("packaging", 16)
                if p_idx < len(row) and row[p_idx] is not None:
                    pkg_str = str(row[p_idx]).strip()

                status_str = "In Stock"
                s_idx = col_map.get("status", 17)
                if s_idx < len(row) and row[s_idx] is not None:
                    status_str = str(row[s_idx]).strip()

                parsed_rows.append({
                    "s_no": r_idx - header_idx,
                    "name": str(name_val).strip(),
                    "hsn": hsn_str,
                    "batch": batch_str,
                    "stock": stock_num,
                    "free": free_num,
                    "pack": 10,
                    "cost": cost_num,
                    "mrp": mrp_num,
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
                if any("medicine" in c or "drug" in c or "name" in c for c in row_str) and any("stock" in c or "batch" in c for c in row_str):
                    header_idx = r_idx
                    for c_idx, val in enumerate(row_str):
                        if "name" in val or "medicine" in val:
                            col_map["name"] = c_idx
                        elif "hsn" in val:
                            col_map["hsn"] = c_idx
                        elif "batch" in val:
                            col_map["batch"] = c_idx
                        elif "stock" in val and "free" not in val:
                            col_map["stock"] = c_idx
                        elif "free" in val:
                            col_map["free"] = c_idx
                        elif "pack" in val:
                            col_map["pack"] = c_idx
                        elif ("cost" in val or "buy" in val or "purchase" in val) and "total" not in val and "cost" not in col_map:
                            col_map["cost"] = c_idx
                        elif ("mrp" in val or "sell" in val or "price" in val) and "total" not in val and "mrp" not in col_map:
                            col_map["mrp"] = c_idx
                        elif "gst" in val or "tax" in val:
                            col_map["gst"] = c_idx
                        elif "mfg" in val or "manufacturing" in val:
                            col_map["mfg"] = c_idx
                        elif "exp" in val or "expiry" in val:
                            col_map["expiry"] = c_idx
                        elif "package" in val or "packaging" in val:
                            col_map["packaging"] = c_idx
                        elif "status" in val:
                            col_map["status"] = c_idx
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
                
                parsed_rows.append({
                    "s_no": r_idx - header_idx,
                    "name": row[name_idx].strip(),
                    "hsn": row[col_map["hsn"]].strip() if "hsn" in col_map and col_map["hsn"] < len(row) else "",
                    "batch": row[col_map["batch"]].strip() if "batch" in col_map and col_map["batch"] < len(row) else "",
                    "stock": stock_num,
                    "free": int(row[col_map["free"]]) if "free" in col_map and col_map["free"] < len(row) and row[col_map["free"]].strip().isdigit() else 0,
                    "pack": 10,
                    "cost": cost_num,
                    "mrp": mrp_num,
                    "gst": float(row[col_map["gst"]]) if "gst" in col_map and col_map["gst"] < len(row) and row[col_map["gst"]].replace(".", "", 1).isdigit() else 0.0,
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
    existing_meds = {m.name.strip().upper(): m for m in db.query(Medicine).options(joinedload(Medicine.batches)).all()}
    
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
            
        med_upper = r["name"].upper()
        is_existing_med = med_upper in existing_meds
        is_dup_batch = False
        if is_existing_med:
            for b in existing_meds[med_upper].batches or []:
                if b.batch_number and r["batch"] and b.batch_number.upper() == r["batch"].upper():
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
    updated_batches_count = 0
    
    # Find max existing medicine index
    max_med_idx = 100
    for m in existing_meds.values():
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
        med_upper = r["name"].upper()
        med = existing_meds.get(med_upper)
        
        if not med:
            max_med_idx += 1
            med_id = f"MED-{max_med_idx}"
            half_gst = round(r["gst"] / 2.0, 2)
            
            med = Medicine(
                id=med_id,
                name=r["name"],
                generic_name=r["name"],
                category="General Medicine",
                dosage_form="Tablet",
                strength="",
                pack_size=r["pack"],
                stock_qty=r["stock"],
                free_qty=r["free"],
                min_stock_level=20,
                reorder_level=20,
                unit_price=r["mrp"],
                selling_price=Decimal(str(r["mrp"])),
                cost_price=r["cost"],
                purchase_price=Decimal(str(r["cost"])),
                mrp=Decimal(str(r["mrp"])),
                gst_percent=r["gst"],
                cgst_percent=Decimal(str(half_gst)),
                sgst_percent=Decimal(str(half_gst)),
                igst_percent=Decimal("0.00"),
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
            existing_meds[med_upper] = med
            new_meds_count += 1
            
        # Check if batch exists
        target_batch = None
        for b in med.batches or []:
            if b.batch_number and r["batch"] and b.batch_number.upper() == r["batch"].upper():
                target_batch = b
                break
                
        half_gst = round(r["gst"] / 2.0, 2)
        tot_c = round(r["stock"] * r["cost"], 2)
        tot_m = round(r["stock"] * r["mrp"], 2)
        m_pct = round(((tot_m - tot_c) / tot_m * 100), 2) if tot_m > 0 else 0.0

        if target_batch:
            # Update existing batch stock safely
            target_batch.batch_quantity += r["stock"]
            target_batch.free_quantity += r["free"]
            target_batch.purchase_price = Decimal(str(r["cost"]))
            target_batch.mrp = Decimal(str(r["mrp"]))
            target_batch.selling_price = Decimal(str(r["mrp"]))
            target_batch.total_cost = Decimal(str(target_batch.batch_quantity * r["cost"]))
            target_batch.total_mrp = Decimal(str(target_batch.batch_quantity * r["mrp"]))
            target_batch.margin_percent = Decimal(str(m_pct))
            target_batch.updated_at = datetime.utcnow()
            updated_batches_count += 1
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
                selling_price=Decimal(str(r["mrp"])),
                cgst_percent=Decimal(str(half_gst)),
                sgst_percent=Decimal(str(half_gst)),
                igst_percent=Decimal("0.00"),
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
        "message": f"Successfully processed {len(valid_records)} records.",
        "total_records": len(parsed_rows),
        "imported_records": len(valid_records),
        "new_medicines_created": new_meds_count,
        "new_batches_created": new_batches_count,
        "existing_batches_updated": updated_batches_count,
        "errors_count": len(errors),
        "errors": errors,
    }
