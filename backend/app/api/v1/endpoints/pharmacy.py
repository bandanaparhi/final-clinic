from typing import List, Optional
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_, func

from app.db.session import get_db
from app.models.pharmacy import Medicine, StockMovement, DispensingRecord
from app.schemas.pharmacy import (
    MedicineCreate,
    MedicineUpdate,
    MedicineResponse,
    StockInRequest,
    StockAdjustmentRequest,
    DispenseRequest,
    StockMovementResponse,
    DispensingRecordResponse,
    PharmacyAnalyticsResponse,
)

router = APIRouter()


@router.get("/medicines", response_model=List[MedicineResponse])
@router.get("/", response_model=List[MedicineResponse])
def get_medicines(
    category: Optional[str] = Query(None, description="Filter by drug category"),
    search: Optional[str] = Query(None, description="Search medicine by name, generic, or batch"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by stock status"),
    low_stock: bool = Query(False, description="Filter medicines needing reorder"),
    db: Session = Depends(get_db),
):
    """
    List all pharmacy stock items from PostgreSQL with search, category, and status filters.
    """
    query = db.query(Medicine)

    if category and category not in ["All", "ALL"]:
        query = query.filter(Medicine.category == category)

    if search:
        search_term = f"%{search}%"
        query = query.filter(
            or_(
                Medicine.name.ilike(search_term),
                Medicine.generic_name.ilike(search_term),
                Medicine.batch_no.ilike(search_term),
                Medicine.manufacturer.ilike(search_term),
                Medicine.id.ilike(search_term),
            )
        )

    if low_stock:
        query = query.filter(Medicine.stock_qty <= Medicine.reorder_level)

    medicines = query.order_by(Medicine.name.asc()).all()

    # Recalculate dynamic status before returning
    today_str = datetime.utcnow().strftime("%Y-%m-%d")
    for med in medicines:
        if med.expiry_date and med.expiry_date < today_str:
            med.status = "Expired"
        elif med.stock_qty <= 0:
            med.status = "Out of Stock"
        elif med.stock_qty <= med.reorder_level:
            med.status = "Low Stock"
        else:
            med.status = "In Stock"

    return medicines


@router.get("/analytics", response_model=PharmacyAnalyticsResponse)
def get_pharmacy_analytics(db: Session = Depends(get_db)):
    """
    Real-time inventory KPIs computed directly from PostgreSQL.
    """
    medicines = db.query(Medicine).all()
    today_str = datetime.utcnow().strftime("%Y-%m-%d")
    expiring_threshold = (datetime.utcnow() + timedelta(days=90)).strftime("%Y-%m-%d")

    total_drugs = len(medicines)
    in_stock_count = 0
    low_stock_count = 0
    out_of_stock_count = 0
    expiring_soon_count = 0
    total_inventory_units = 0
    total_stock_value = 0.0

    for med in medicines:
        qty = med.stock_qty or 0
        total_inventory_units += qty
        total_stock_value += qty * (med.unit_price or 0.0)

        if med.expiry_date and today_str < med.expiry_date <= expiring_threshold:
            expiring_soon_count += 1

        if qty <= 0:
            out_of_stock_count += 1
        elif qty <= (med.reorder_level or 20):
            low_stock_count += 1
        else:
            in_stock_count += 1

    return PharmacyAnalyticsResponse(
        total_drugs=total_drugs,
        in_stock_count=in_stock_count,
        low_stock_count=low_stock_count,
        out_of_stock_count=out_of_stock_count,
        expiring_soon_count=expiring_soon_count,
        total_inventory_units=total_inventory_units,
        total_stock_value=round(total_stock_value, 2),
    )


@router.get("/movements", response_model=List[StockMovementResponse])
def get_stock_movements(
    limit: int = Query(100, le=500),
    medicine_id: Optional[str] = None,
    db: Session = Depends(get_db),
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
):
    """
    Fetch POS dispensing sales and prescription dispensing history.
    """
    return db.query(DispensingRecord).order_by(DispensingRecord.created_at.desc()).limit(limit).all()


@router.get("/medicines/{medicine_id}", response_model=MedicineResponse)
def get_medicine_by_id(medicine_id: str, db: Session = Depends(get_db)):
    med = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{medicine_id}' not found")
    return med


@router.post("/medicines", response_model=MedicineResponse, status_code=status.HTTP_201_CREATED)
def create_medicine(payload: MedicineCreate, db: Session = Depends(get_db)):
    """
    Add a new medicine to inventory and log initial stock in audit trail.
    """
    med_id = payload.id
    if not med_id:
        count = db.query(Medicine).count()
        med_id = f"MED-{101 + count}"

    # Calculate status
    init_stock = payload.stock_qty or 0
    status_str = "Out of Stock" if init_stock <= 0 else ("Low Stock" if init_stock <= (payload.reorder_level or 20) else "In Stock")

    med = Medicine(
        id=med_id,
        status=status_str,
        **payload.dict(exclude={"id", "status"}),
    )
    db.add(med)
    db.flush()

    # Log initial stock movement if > 0
    if init_stock > 0:
        mov = StockMovement(
            id=f"MOV-{int(datetime.utcnow().timestamp())}-{med_id}",
            medicine_id=med.id,
            medicine_name=med.name,
            movement_type="Initial Stock Entry",
            quantity_change=init_stock,
            previous_stock=0,
            new_stock=init_stock,
            batch_no=med.batch_no,
            reference_no="INITIAL-SETUP",
            notes="New drug catalogue initial balance",
            performed_by="Pharmacist",
        )
        db.add(mov)

    db.commit()
    db.refresh(med)
    return med


@router.put("/medicines/{medicine_id}", response_model=MedicineResponse)
def update_medicine(medicine_id: str, payload: MedicineUpdate, db: Session = Depends(get_db)):
    med = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{medicine_id}' not found")

    update_data = payload.dict(exclude_unset=True)
    for field, val in update_data.items():
        setattr(med, field, val)

    # Recheck status
    if med.stock_qty <= 0:
        med.status = "Out of Stock"
    elif med.stock_qty <= med.reorder_level:
        med.status = "Low Stock"
    else:
        med.status = "In Stock"

    db.commit()
    db.refresh(med)
    return med


@router.delete("/medicines/{medicine_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_medicine(medicine_id: str, db: Session = Depends(get_db)):
    med = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{medicine_id}' not found")
    db.delete(med)
    db.commit()
    return None


@router.post("/stock-in", response_model=StockMovementResponse)
def receive_stock(payload: StockInRequest, db: Session = Depends(get_db)):
    """
    Real-world GRN / Purchase Receiving:
    Increases inventory stock quantity and creates an immutable audit record.
    """
    med = db.query(Medicine).filter(Medicine.id == payload.medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{payload.medicine_id}' not found")

    prev_qty = med.stock_qty or 0
    new_qty = prev_qty + payload.quantity

    med.stock_qty = new_qty
    if payload.batch_no:
        med.batch_no = payload.batch_no
    if payload.expiry_date:
        med.expiry_date = payload.expiry_date
    if payload.cost_price:
        med.cost_price = payload.cost_price

    med.status = "Low Stock" if new_qty <= med.reorder_level else "In Stock"

    # Log movement
    mov_id = f"MOV-{int(datetime.utcnow().timestamp())}-{med.id}"
    ref = payload.invoice_no or f"GRN-{datetime.utcnow().strftime('%Y%m%d%H%M')}"
    note_text = f"Supplier: {payload.supplier_name or 'Main Distributor'}. {payload.notes or ''}"

    movement = StockMovement(
        id=mov_id,
        medicine_id=med.id,
        medicine_name=med.name,
        movement_type="Stock In / GRN",
        quantity_change=payload.quantity,
        previous_stock=prev_qty,
        new_stock=new_qty,
        batch_no=payload.batch_no or med.batch_no,
        reference_no=ref,
        notes=note_text.strip(),
        performed_by=payload.performed_by or "Pharmacist",
    )
    db.add(movement)
    db.commit()
    db.refresh(movement)
    return movement


@router.post("/stock-adjustment", response_model=StockMovementResponse)
def adjust_stock(payload: StockAdjustmentRequest, db: Session = Depends(get_db)):
    """
    Real-world Inventory Audit Adjustment:
    Handles physical stock count reconciliation, damage, or expired write-offs.
    """
    med = db.query(Medicine).filter(Medicine.id == payload.medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{payload.medicine_id}' not found")

    prev_qty = med.stock_qty or 0
    new_qty = prev_qty + payload.quantity_change
    if new_qty < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Adjustment would result in negative stock ({new_qty}). Available: {prev_qty}",
        )

    med.stock_qty = new_qty
    med.status = "Out of Stock" if new_qty <= 0 else ("Low Stock" if new_qty <= med.reorder_level else "In Stock")

    mov_id = f"MOV-{int(datetime.utcnow().timestamp())}-{med.id}"
    movement = StockMovement(
        id=mov_id,
        medicine_id=med.id,
        medicine_name=med.name,
        movement_type=f"Adjustment: {payload.reason}",
        quantity_change=payload.quantity_change,
        previous_stock=prev_qty,
        new_stock=new_qty,
        batch_no=med.batch_no,
        reference_no=payload.reference_no or "AUDIT-ADJUST",
        notes=payload.notes or f"Reason: {payload.reason}",
        performed_by=payload.performed_by or "Pharmacist",
    )
    db.add(movement)
    db.commit()
    db.refresh(movement)
    return movement


@router.post("/dispense", response_model=DispensingRecordResponse)
def dispense_medicines(payload: DispenseRequest, db: Session = Depends(get_db)):
    """
    Real-world POS / Prescription Dispensing:
    Validates stock availability, deducts inventory, records dispensing ticket and movement audit.
    """
    dispensed_items_detail = []
    total_bill = 0.0

    # 1. Validate all items have sufficient stock
    for item in payload.items:
        med = db.query(Medicine).filter(Medicine.id == item.medicine_id).first()
        if not med:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Medicine '{item.medicine_id}' not found")
        if (med.stock_qty or 0) < item.quantity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for '{med.name}'. Required: {item.quantity}, Available: {med.stock_qty}",
            )

    # 2. Perform deductions and build dispensing item list
    dispense_id = f"DSP-{datetime.utcnow().strftime('%Y%m%d')}-{int(datetime.utcnow().timestamp()) % 10000:04d}"

    for item in payload.items:
        med = db.query(Medicine).filter(Medicine.id == item.medicine_id).first()
        prev_qty = med.stock_qty or 0
        new_qty = prev_qty - item.quantity

        med.stock_qty = new_qty
        med.status = "Out of Stock" if new_qty <= 0 else ("Low Stock" if new_qty <= med.reorder_level else "In Stock")

        u_price = item.unit_price if item.unit_price is not None else (med.unit_price or 0.0)
        item_total = u_price * item.quantity
        total_bill += item_total

        dispensed_items_detail.append({
            "medicine_id": med.id,
            "name": med.name,
            "strength": med.strength,
            "dosage_form": med.dosage_form,
            "batch_no": med.batch_no,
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
            new_stock=new_qty,
            batch_no=med.batch_no,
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
    db.commit()
    db.refresh(record)
    return record
