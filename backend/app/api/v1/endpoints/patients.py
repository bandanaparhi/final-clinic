from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.db.session import get_db
from app.models.patient import Patient
from app.models.appointment import Appointment
from app.models.auth import User
from app.api.deps import require_permission
from app.schemas.patient import PatientCreate, PatientUpdate, PatientResponse
from app.core.cache import fast_cache

router = APIRouter()


@router.get("", response_model=List[PatientResponse])
@router.get("/", response_model=List[PatientResponse])
def get_patients(
    search: Optional[str] = Query(None, description="Search by name, mobile, UHID, doctor, or department"),
    doctor: Optional[str] = Query(None, description="Filter by consulting doctor"),
    department: Optional[str] = Query(None, description="Filter by department/specialty"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patients:view")),
):
    """
    List all registered patients with search and filtering.
    """
    cache_key = f"patients:list:{search}:{doctor}:{department}:{limit}:{offset}"
    cached = fast_cache.get(cache_key)
    if cached is not None:
        return cached

    query = db.query(Patient)

    if search:
        search_term = f"%{search}%"
        query = query.filter(
            or_(
                Patient.name.ilike(search_term),
                Patient.mobile.ilike(search_term),
                Patient.id.ilike(search_term),
                Patient.doctor.ilike(search_term),
                Patient.type.ilike(search_term),
                Patient.address.ilike(search_term),
            )
        )

    if doctor:
        query = query.filter(Patient.doctor.ilike(f"%{doctor}%"))

    if department:
        query = query.filter(Patient.type.ilike(f"%{department}%"))

    results = query.order_by(Patient.created_at.desc()).offset(offset).limit(limit * 2).all()
    # Deduplicate patients by normalized identity (name + 10-digit phone)
    unique_patients = []
    seen = set()
    for p in results:
        clean_phone = "".join(filter(str.isdigit, p.mobile or ""))[-10:]
        norm_key = (p.name.strip().lower(), clean_phone) if clean_phone else p.name.strip().lower()
        if norm_key not in seen and p.id not in seen:
            seen.add(norm_key)
            seen.add(p.id)
            unique_patients.append(p)
        if len(unique_patients) >= limit:
            break

    fast_cache.set(cache_key, unique_patients, ttl=60.0)
    return unique_patients


@router.get("/{patient_id}", response_model=PatientResponse)
def get_patient_by_id(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patients:view")),
):
    """
    Retrieve single patient details by UHID.
    """
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with UHID '{patient_id}' not found",
        )
    return patient


@router.post("/", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
def create_patient(
    payload: PatientCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patients:create")),
):
    """
    Register a new patient and generate sequential UHID.
    """
    patient_id = payload.id
    if not patient_id:
        count = db.query(Patient).count()
        patient_id = f"UHID-2026-{str(count + 50).zfill(4)}"

    existing = db.query(Patient).filter(Patient.id == patient_id).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Patient with UHID '{patient_id}' already exists",
        )

    formatted_phone = payload.formatted_mobile
    if not formatted_phone and payload.mobile:
        m = payload.mobile.replace(" ", "")
        formatted_phone = f"+91 {m[-10:-5]} {m[-5:]}" if len(m) >= 10 else payload.mobile

    avatar = "".join([part[0].upper() for part in payload.name.split()[:2]]) if payload.name else "PT"

    patient = Patient(
        id=patient_id,
        avatar=avatar,
        formatted_mobile=formatted_phone,
        **payload.dict(exclude={"id", "avatar", "formatted_mobile"})
    )
    db.add(patient)
    db.commit()
    db.refresh(patient)
    fast_cache.invalidate_prefix("patients")
    fast_cache.invalidate_prefix("dashboard")
    return patient


@router.put("/{patient_id}", response_model=PatientResponse)
def update_patient(
    patient_id: str,
    payload: PatientUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patients:edit")),
):
    """
    Update patient demographics, vitals, or medical notes.
    """
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with UHID '{patient_id}' not found",
        )

    update_data = payload.dict(exclude_unset=True)

    # Sync weight with vitals JSON
    if "weight" in update_data and update_data["weight"]:
        vitals = dict(patient.vitals or {})
        vitals["weight"] = update_data["weight"]
        patient.vitals = vitals

    # Sync formatted_mobile
    if "mobile" in update_data and update_data["mobile"]:
        m = update_data["mobile"].replace(" ", "").replace("+91", "")
        if len(m) >= 10:
            patient.formatted_mobile = f"+91 {m[-10:-5]} {m[-5:]}"

    old_name = patient.name
    for field, value in update_data.items():
        setattr(patient, field, value)

    # If patient name changed, sync appointments
    if "name" in update_data and update_data["name"] and update_data["name"] != old_name:
        db.query(Appointment).filter(
            (Appointment.patient_id == patient_id) | (Appointment.patient_name == old_name)
        ).update({"patient_name": update_data["name"]}, synchronize_session=False)

    db.commit()
    db.refresh(patient)
    fast_cache.invalidate_prefix("patients")
    fast_cache.invalidate_prefix("dashboard")
    return patient


@router.delete("/{patient_id}", status_code=status.HTTP_200_OK)
def delete_patient(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patients:delete")),
):
    """
    Delete patient record by UHID from database.
    Also removes any scheduled/active appointments associated with this patient.
    """
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with UHID '{patient_id}' not found",
        )

    patient_name = patient.name

    # Remove any appointments for this patient
    db.query(Appointment).filter(
        (Appointment.patient_id == patient_id) | (Appointment.patient_name == patient_name)
    ).delete(synchronize_session=False)

    db.delete(patient)
    db.commit()
    fast_cache.invalidate_prefix("patients")
    fast_cache.invalidate_prefix("dashboard")

    return {
        "success": True,
        "message": f"Patient '{patient_name}' ({patient_id}) deleted successfully from database",
        "id": patient_id,
    }

