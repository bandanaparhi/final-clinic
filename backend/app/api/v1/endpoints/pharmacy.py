from typing import List, Optional
from datetime import datetime, date, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query, status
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
            med.cgst_percent = active_batch.cgst_percent
            med.sgst_percent = active_batch.sgst_percent
            med.igst_percent = active_batch.igst_percent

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
        # Search by medicine name, generic name, item code, HSN code, batch number, or manufacturer
        query = query.outerjoin(MedicineBatch).filter(
            or_(
                Medicine.name.ilike(search_term),
                Medicine.generic_name.ilike(search_term),
                Medicine.item_code.ilike(search_term),
                Medicine.hsn_code.ilike(search_term),
                Medicine.batch_no.ilike(search_term),
                Medicine.manufacturer.ilike(search_term),
                Medicine.id.ilike(search_term),
                MedicineBatch.batch_number.ilike(search_term),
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
            if sf in ["LOW_STOCK", "LOW STOCK"] and curr_status != "LOW STOCK":
                continue
            elif sf in ["OUT_OF_STOCK", "OUT OF STOCK"] and curr_status != "OUT OF STOCK":
                continue
            elif sf in ["IN_STOCK", "IN STOCK", "ADEQUATE STOCK"] and curr_status != "IN STOCK":
                continue
            elif sf in ["EXPIRED"] and curr_status != "EXPIRED":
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
