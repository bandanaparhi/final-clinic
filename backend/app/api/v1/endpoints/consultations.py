from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from datetime import datetime
import uuid

from app.db.session import get_db
from app.api.deps import get_current_user, require_permission
from app.models.auth import User, AuditLog
from app.models.consultation import Consultation
from app.models.appointment import Appointment
from app.models.patient import Patient
from app.models.doctor import Doctor
from app.core.realtime import realtime_manager
from app.core.cache import fast_cache
from app.schemas.consultation import (
    ConsultationCreate,
    ConsultationUpdate,
    ConsultationResponse,
    ChangePatientRequest,
)

router = APIRouter()


def generate_consultation_id(db: Session) -> str:
    """Generate sequential consultation ID e.g. CNS-2026-1001."""
    year = datetime.utcnow().year
    count = db.query(Consultation).count()
    cid = f"CNS-{year}-{1001 + count}"
    while db.query(Consultation).filter(Consultation.id == cid).first():
        count += 1
        cid = f"CNS-{year}-{1001 + count}"
    return cid


@router.get("", response_model=List[ConsultationResponse])
def list_consultations(
    doctor_id: Optional[str] = Query(None),
    patient_id: Optional[str] = Query(None),
    appointment_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    date: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    List consultations with optional filters.
    Keeps all doctor consultations inside the consultation table.
    """
    # Ensure all appointments have an entry in the consultations table
    try:
        unsynced_apts = (
            db.query(Appointment)
            .outerjoin(Consultation, Appointment.id == Consultation.appointment_id)
            .filter(Consultation.id == None)
            .all()
        )
        if unsynced_apts:
            cns_count = db.query(Consultation).count()
            for a in unsynced_apts:
                cns_count += 1
                cns_id = f"CNS-{datetime.utcnow().year}-{1001 + cns_count}"
                while db.query(Consultation).filter(Consultation.id == cns_id).first():
                    cns_count += 1
                    cns_id = f"CNS-{datetime.utcnow().year}-{1001 + cns_count}"
                new_cns = Consultation(
                    id=cns_id,
                    appointment_id=a.id,
                    patient_id=a.patient_id or a.id,
                    patient_name=a.patient_name,
                    patient_uhid=a.patient_id,
                    patient_age=a.patient_age,
                    patient_gender=a.patient_gender,
                    patient_phone=a.patient_phone,
                    doctor_id=a.doctor_id or "DOC-108",
                    doctor_name=a.doctor_name or "Dr. Abhishek Anand",
                    status="completed" if a.status == "Completed" else "draft",
                    chief_complaints=a.notes or f"Doctor Consultation ({a.appointment_type or 'General OPD'})",
                    created_at=datetime.utcnow(),
                    updated_at=datetime.utcnow(),
                )
                db.add(new_cns)
            db.commit()
    except Exception:
        db.rollback()

    query = db.query(Consultation)

    # Restrict doctor to own consultations unless "ALL" requested or admin
    is_doctor_user = (current_user.role or "").lower() == "doctor"
    if doctor_id in ["All", "ALL", "All Doctors", "all"]:
        # Show all doctor consultations
        pass
    elif is_doctor_user and not current_user.is_super_admin and not doctor_id:
        doc_id = current_user.doctor_id
        if not doc_id:
            doc = db.query(Doctor).filter(
                (Doctor.email.ilike(current_user.email or "###")) |
                (Doctor.name.ilike(current_user.full_name or "###"))
            ).first()
            if doc:
                doc_id = doc.id
                current_user.doctor_id = doc.id
                try:
                    db.commit()
                except Exception:
                    db.rollback()
        if doc_id:
            query = query.filter(Consultation.doctor_id == doc_id)
    elif doctor_id:
        query = query.filter(Consultation.doctor_id == doctor_id)

    if date:
        query = query.filter(func.date(Consultation.created_at) == date)

    if patient_id:
        query = query.filter(Consultation.patient_id == patient_id)
    if appointment_id:
        query = query.filter(Consultation.appointment_id == appointment_id)
    if status:
        query = query.filter(Consultation.status == status)

    if search:
        search_fmt = f"%{search.strip()}%"
        query = query.filter(
            (Consultation.patient_name.ilike(search_fmt)) |
            (Consultation.patient_uhid.ilike(search_fmt)) |
            (Consultation.patient_phone.ilike(search_fmt)) |
            (Consultation.id.ilike(search_fmt))
        )

    return query.order_by(Consultation.created_at.desc()).limit(limit).all()


@router.get("/patient/{patient_id}/history", response_model=List[ConsultationResponse])
def get_patient_consultation_history(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Retrieve clinical consultation history for a specific patient.
    Read-only audit history for doctor reference.
    """
    return (
        db.query(Consultation)
        .filter(Consultation.patient_id == patient_id)
        .order_by(Consultation.created_at.desc())
        .all()
    )


@router.get("/{consultation_id}", response_model=ConsultationResponse)
def get_consultation(
    consultation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve full consultation record by ID."""
    cns = db.query(Consultation).filter(Consultation.id == consultation_id).first()
    if not cns:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Consultation '{consultation_id}' not found.",
        )
    return cns


@router.post("", response_model=ConsultationResponse)
@router.post("/", response_model=ConsultationResponse)
def create_or_save_consultation(
    payload: ConsultationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Create a new consultation session or update an existing draft.
    Prevents duplicate consultations for the same appointment.
    """
    # Verify patient exists
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    if not patient:
        # Check by name or UHID
        patient = db.query(Patient).filter(
            (Patient.name == payload.patient_name) |
            (Patient.id == payload.patient_uhid)
        ).first()

    # If appointment is provided, check for existing draft
    existing = None
    if payload.appointment_id:
        existing = db.query(Consultation).filter(
            Consultation.appointment_id == payload.appointment_id
        ).first()

    now = datetime.utcnow()

    if existing:
        # Update existing consultation
        existing.patient_id = payload.patient_id
        existing.patient_name = payload.patient_name
        existing.patient_uhid = payload.patient_uhid or (patient.id if patient else None)
        existing.patient_age = payload.patient_age or (patient.age if patient else None)
        existing.patient_gender = payload.patient_gender or (patient.gender if patient else None)
        existing.patient_phone = payload.patient_phone or (patient.mobile if patient else None)
        existing.doctor_id = payload.doctor_id
        existing.doctor_name = payload.doctor_name
        existing.status = payload.status or existing.status
        existing.chief_complaints = payload.chief_complaints
        existing.vitals = payload.vitals or existing.vitals
        existing.examination = payload.examination or existing.examination
        existing.investigations = payload.investigations
        existing.diagnosis = payload.diagnosis or existing.diagnosis
        existing.prescriptions = payload.prescriptions or existing.prescriptions
        existing.advice = payload.advice
        existing.follow_up = payload.follow_up or existing.follow_up
        existing.updated_at = now

        if payload.status == "completed" and not existing.completed_at:
            existing.completed_at = now

        cns = existing
    else:
        cns_id = generate_consultation_id(db)
        cns = Consultation(
            id=cns_id,
            appointment_id=payload.appointment_id,
            patient_id=payload.patient_id,
            patient_name=payload.patient_name,
            patient_uhid=payload.patient_uhid or (patient.id if patient else None),
            patient_age=payload.patient_age or (patient.age if patient else None),
            patient_gender=payload.patient_gender or (patient.gender if patient else None),
            patient_phone=payload.patient_phone or (patient.mobile if patient else None),
            doctor_id=payload.doctor_id,
            doctor_name=payload.doctor_name,
            status=payload.status or "draft",
            chief_complaints=payload.chief_complaints,
            vitals=payload.vitals or {},
            examination=payload.examination or {},
            investigations=payload.investigations,
            diagnosis=payload.diagnosis or {},
            prescriptions=payload.prescriptions or [],
            advice=payload.advice,
            follow_up=payload.follow_up or {},
            created_by_id=current_user.id,
            created_at=now,
            updated_at=now,
            completed_at=now if payload.status == "completed" else None,
        )
        db.add(cns)

    # If associated appointment exists:
    if payload.appointment_id:
        apt = db.query(Appointment).filter(Appointment.id == payload.appointment_id).first()
        if apt:
            if payload.status == "completed":
                apt.status = "Completed"
            elif apt.status == "Scheduled":
                apt.status = "In Consultation"

    # If completed and follow-up is requested, schedule it
    if payload.status == "completed" and payload.follow_up and payload.follow_up.get("enabled"):
        fu_date = payload.follow_up.get("date")
        if fu_date:
            _create_followup_appointment(db, cns, fu_date, payload.follow_up.get("instructions"))

    # Log audit
    db.add(AuditLog(
        id=f"log_{uuid.uuid4().hex[:12]}",
        user_id=current_user.id,
        action="consultation_saved",
        resource="consultation",
        resource_id=cns.id,
        details={
            "status": cns.status,
            "patient_name": cns.patient_name,
            "doctor_name": cns.doctor_name,
            "appointment_id": cns.appointment_id,
        },
    ))

    db.commit()
    db.refresh(cns)

    fast_cache.invalidate_prefix("dashboard")
    fast_cache.invalidate_prefix("appointments")
    fast_cache.invalidate_prefix("patients")
    fast_cache.invalidate_prefix("consultations")

    # Realtime notification
    realtime_manager.broadcast_sync("consultation_saved", {
        "id": cns.id,
        "appointment_id": cns.appointment_id,
        "patient_id": cns.patient_id,
        "patient_name": cns.patient_name,
        "doctor_id": cns.doctor_id,
        "status": cns.status,
    })
    return cns


@router.put("/{consultation_id}", response_model=ConsultationResponse)
def update_consultation(
    consultation_id: str,
    payload: ConsultationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update consultation record."""
    cns = db.query(Consultation).filter(Consultation.id == consultation_id).first()
    if not cns:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Consultation '{consultation_id}' not found.",
        )

    now = datetime.utcnow()
    update_data = payload.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        if val is not None:
            setattr(cns, field, val)

    cns.updated_at = now
    if payload.status == "completed" and not cns.completed_at:
        cns.completed_at = now
        if cns.appointment_id:
            apt = db.query(Appointment).filter(Appointment.id == cns.appointment_id).first()
            if apt:
                apt.status = "Completed"

    db.commit()
    db.refresh(cns)

    fast_cache.invalidate_prefix("dashboard")
    fast_cache.invalidate_prefix("appointments")
    fast_cache.invalidate_prefix("patients")
    fast_cache.invalidate_prefix("consultations")

    # Realtime notification
    realtime_manager.broadcast_sync("consultation_saved", {
        "id": cns.id,
        "appointment_id": cns.appointment_id,
        "patient_id": cns.patient_id,
        "patient_name": cns.patient_name,
        "doctor_id": cns.doctor_id,
        "status": cns.status,
    })
    return cns


@router.post("/{consultation_id}/complete", response_model=ConsultationResponse)
def complete_consultation(
    consultation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Finalize consultation, transition status to 'completed',
    update linked appointment to 'Completed', and trigger follow-up if requested.
    """
    cns = db.query(Consultation).filter(Consultation.id == consultation_id).first()
    if not cns:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Consultation '{consultation_id}' not found.",
        )

    now = datetime.utcnow()
    cns.status = "completed"
    cns.completed_at = now
    cns.updated_at = now

    if cns.appointment_id:
        apt = db.query(Appointment).filter(Appointment.id == cns.appointment_id).first()
        if apt:
            apt.status = "Completed"

    # Schedule follow-up if enabled
    if cns.follow_up and cns.follow_up.get("enabled") and cns.follow_up.get("date"):
        _create_followup_appointment(
            db, cns, cns.follow_up.get("date"), cns.follow_up.get("instructions")
        )

    db.commit()
    db.refresh(cns)

    fast_cache.invalidate_prefix("dashboard")
    fast_cache.invalidate_prefix("appointments")
    fast_cache.invalidate_prefix("patients")
    fast_cache.invalidate_prefix("consultations")

    # Realtime notification
    realtime_manager.broadcast_sync("consultation_saved", {
        "id": cns.id,
        "appointment_id": cns.appointment_id,
        "patient_id": cns.patient_id,
        "patient_name": cns.patient_name,
        "doctor_id": cns.doctor_id,
        "status": cns.status,
    })
    return cns


@router.post("/{consultation_id}/change-patient", response_model=ConsultationResponse)
def change_consultation_patient(
    consultation_id: str,
    payload: ChangePatientRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Safely switch the patient linked to a consultation session.
    Validates target patient, logs the change to audit logs, and prevents data corruption.
    """
    cns = db.query(Consultation).filter(Consultation.id == consultation_id).first()
    if not cns:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Consultation '{consultation_id}' not found.",
        )

    new_patient = db.query(Patient).filter(Patient.id == payload.new_patient_id).first()
    if not new_patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient '{payload.new_patient_id}' not found.",
        )

    prev_patient_id = cns.patient_id
    prev_patient_name = cns.patient_name

    cns.patient_id = new_patient.id
    cns.patient_name = new_patient.name
    cns.patient_uhid = new_patient.id
    cns.patient_age = new_patient.age
    cns.patient_gender = new_patient.gender
    cns.patient_phone = new_patient.mobile
    cns.updated_at = datetime.utcnow()

    # Synchronize linked appointment if present
    if cns.appointment_id:
        linked_apt = db.query(Appointment).filter(Appointment.id == cns.appointment_id).first()
        if linked_apt:
            linked_apt.patient_id = new_patient.id
            linked_apt.patient_name = new_patient.name
            linked_apt.patient_phone = new_patient.mobile
            linked_apt.patient_gender = new_patient.gender
            linked_apt.patient_age = new_patient.age

    # Log audit
    db.add(AuditLog(
        id=f"log_{uuid.uuid4().hex[:12]}",
        user_id=current_user.id,
        action="consultation_patient_changed",
        resource="consultation",
        resource_id=cns.id,
        details={
            "previous_patient_id": prev_patient_id,
            "previous_patient_name": prev_patient_name,
            "new_patient_id": new_patient.id,
            "new_patient_name": new_patient.name,
            "reason": payload.notes or "Doctor re-assigned consultation session.",
        },
    ))

    db.commit()
    db.refresh(cns)

    fast_cache.invalidate_prefix("dashboard")
    fast_cache.invalidate_prefix("appointments")
    fast_cache.invalidate_prefix("patients")
    fast_cache.invalidate_prefix("consultations")

    # Realtime notification
    realtime_manager.broadcast_sync("consultation_saved", {
        "id": cns.id,
        "appointment_id": cns.appointment_id,
        "patient_id": cns.patient_id,
        "patient_name": cns.patient_name,
        "doctor_id": cns.doctor_id,
        "status": cns.status,
    })
    return cns


def _create_followup_appointment(db: Session, cns: Consultation, fu_date: str, notes: Optional[str]):
    """Create follow-up appointment in database linked to patient and doctor."""
    try:
        # Check if follow-up already created for this consultation
        existing_fu = db.query(Appointment).filter(
            Appointment.patient_id == cns.patient_id,
            Appointment.doctor_id == cns.doctor_id,
            Appointment.date == fu_date,
            Appointment.appointment_type == "Follow-up Review",
        ).first()

        if existing_fu:
            return existing_fu

        count_today = db.query(Appointment).filter(Appointment.date == fu_date).count()
        serial_no = count_today + 1
        apt_id = f"APT-FU-{int(datetime.utcnow().timestamp()) % 100000}"

        fu_apt = Appointment(
            id=apt_id,
            serial_no=serial_no,
            token=f"#{serial_no}",
            patient_id=cns.patient_id,
            patient_name=cns.patient_name,
            patient_phone=cns.patient_phone,
            patient_gender=cns.patient_gender,
            patient_age=cns.patient_age,
            doctor_id=cns.doctor_id,
            doctor_name=cns.doctor_name,
            date=fu_date,
            start_time="10:00 AM",
            end_time="10:30 AM",
            start_minutes=600,
            end_minutes=630,
            status="Scheduled",
            appointment_type="Follow-up Review",
            notes=notes or f"Follow-up for consultation {cns.id}",
            booked_at=datetime.utcnow().strftime("%Y-%m-%d %I:%M %p"),
        )
        db.add(fu_apt)
    except Exception as e:
        print(f"Warning: Failed to create follow-up appointment: {e}")

