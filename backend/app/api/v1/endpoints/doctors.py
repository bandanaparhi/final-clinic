from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.doctor import Doctor
from app.schemas.doctor import DoctorCreate, DoctorUpdate, DoctorResponse

router = APIRouter()


@router.get("/", response_model=List[DoctorResponse])
def get_doctors(
    specialization: Optional[str] = Query(None, description="Filter by specialization"),
    available_only: bool = Query(False, description="Filter only available doctors"),
    db: Session = Depends(get_db),
):
    """
    Retrieve all doctors with optional filters.
    """
    query = db.query(Doctor)
    if specialization:
        query = query.filter(Doctor.specialization.ilike(f"%{specialization}%"))
    if available_only:
        query = query.filter(Doctor.available == True)
    return query.all()


@router.get("/{doctor_id}", response_model=DoctorResponse)
def get_doctor_by_id(doctor_id: str, db: Session = Depends(get_db)):
    """
    Get doctor details by ID.
    """
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Doctor with ID '{doctor_id}' not found",
        )
    return doc


@router.post("/", response_model=DoctorResponse, status_code=status.HTTP_201_CREATED)
def create_doctor(payload: DoctorCreate, db: Session = Depends(get_db)):
    """
    Register a new doctor.
    """
    # Auto-generate ID if not provided
    doc_id = payload.id
    if not doc_id:
        count = db.query(Doctor).count()
        doc_id = f"DOC-{101 + count}"

    existing = db.query(Doctor).filter(Doctor.id == doc_id).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Doctor with ID '{doc_id}' already exists",
        )

    doc = Doctor(id=doc_id, **payload.dict(exclude={"id"}))
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


@router.put("/{doctor_id}", response_model=DoctorResponse)
def update_doctor(
    doctor_id: str, payload: DoctorUpdate, db: Session = Depends(get_db)
):
    """
    Update doctor availability, schedule slots, or profile.
    """
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Doctor with ID '{doctor_id}' not found",
        )

    update_data = payload.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(doc, field, value)

    db.commit()
    db.refresh(doc)
    return doc
