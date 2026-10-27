from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.db.session import get_db
from app.models.pharmacy import Medicine
from app.schemas.pharmacy import (
    MedicineCreate,
    MedicineUpdate,
    MedicineResponse,
)

router = APIRouter()


@router.get("/", response_model=List[MedicineResponse])
def get_medicines(
    category: Optional[str] = Query(None, description="Filter by drug category"),
    search: Optional[str] = Query(None, description="Search medicine by name or batch"),
    low_stock: bool = Query(False, description="Filter medicines needing reorder"),
    db: Session = Depends(get_db),
):
    """
    List pharmacy stock items with search and category filters.
    """
    query = db.query(Medicine)

    if category and category != "All":
        query = query.filter(Medicine.category == category)

    if search:
        search_term = f"%{search}%"
        query = query.filter(
            or_(
                Medicine.name.ilike(search_term),
                Medicine.batch_no.ilike(search_term),
                Medicine.manufacturer.ilike(search_term),
            )
        )

    if low_stock:
        query = query.filter(Medicine.stock_qty <= Medicine.reorder_level)

    return query.order_by(Medicine.name.asc()).all()


@router.get("/{medicine_id}", response_model=MedicineResponse)
def get_medicine_by_id(medicine_id: str, db: Session = Depends(get_db)):
    """
    Get medicine details by ID.
    """
    med = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Medicine '{medicine_id}' not found",
        )
    return med


@router.post("/", response_model=MedicineResponse, status_code=status.HTTP_201_CREATED)
def create_medicine(payload: MedicineCreate, db: Session = Depends(get_db)):
    """
    Add a new medicine into pharmacy inventory.
    """
    med_id = payload.id
    if not med_id:
        count = db.query(Medicine).count()
        med_id = f"MED-{101 + count}"

    med = Medicine(id=med_id, **payload.dict(exclude={"id"}))
    db.add(med)
    db.commit()
    db.refresh(med)
    return med


@router.patch("/{medicine_id}/stock", response_model=MedicineResponse)
def adjust_medicine_stock(
    medicine_id: str,
    quantity_delta: int = Query(..., description="Quantity to add (positive) or dispense (negative)"),
    db: Session = Depends(get_db),
):
    """
    Dispense or restock units of a medicine.
    """
    med = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Medicine '{medicine_id}' not found",
        )

    new_stock = med.stock_qty + quantity_delta
    if new_stock < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient stock. Available: {med.stock_qty}, requested deduction: {-quantity_delta}",
        )

    med.stock_qty = new_stock
    db.commit()
    db.refresh(med)
    return med
