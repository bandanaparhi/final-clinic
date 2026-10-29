from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_, func

from app.db.session import get_db
from app.models.appointment import Appointment
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentUpdate,
    AppointmentResponse,
)

router = APIRouter()


@router.get("", response_model=List[AppointmentResponse])
@router.get("/", response_model=List[AppointmentResponse])
def get_appointments(
    date: Optional[str] = Query(None, description="Filter by appointment date (YYYY-MM-DD)"),
    doctor_id: Optional[str] = Query(None, description="Filter by doctor ID (e.g. DOC-101)"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status"),
    search: Optional[str] = Query(None, description="Search by patient name, phone, or appointment ID"),
    db: Session = Depends(get_db),
):
    """
    List appointments with optional date, doctor, status, and search filters.
    """
    query = db.query(Appointment)

    if date:
        query = query.filter(Appointment.date == date)

    if doctor_id and doctor_id != "All Doctors":
        query = query.filter(Appointment.doctor_id == doctor_id)

    if status_filter and status_filter not in ["All", "ALL"]:
        query = query.filter(Appointment.status == status_filter)

    if search:
        search_term = f"%{search}%"
        query = query.filter(
            or_(
                Appointment.patient_name.ilike(search_term),
                Appointment.patient_phone.ilike(search_term),
                Appointment.id.ilike(search_term),
                Appointment.doctor_name.ilike(search_term),
            )
        )

    return query.order_by(Appointment.start_minutes.asc()).all()


@router.get("/{appointment_id}", response_model=AppointmentResponse)
def get_appointment_by_id(appointment_id: str, db: Session = Depends(get_db)):
    """
    Retrieve single appointment details by ID.
    """
    apt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not apt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Appointment '{appointment_id}' not found",
        )
    return apt


from app.models.patient import Patient
from app.models.doctor import Doctor

@router.post("/", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
def create_appointment(payload: AppointmentCreate, db: Session = Depends(get_db)):
    """
    Book a new appointment with automatic database-managed token and patient UHID.
    """
    # 1. Validate that doctor exists in database
    doctor = db.query(Doctor).filter(Doctor.id == payload.doctor_id).first()
    if not doctor and payload.doctor_id:
        # Fallback to check if any doctor exists
        any_doc = db.query(Doctor).first()
        if not any_doc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No doctors are registered in the database. Please register a doctor in Doctors & Staff first.",
            )
        doctor = any_doc

    doc_id = doctor.id if doctor else payload.doctor_id
    doc_name = doctor.name if doctor else payload.doctor_name
    spec = doctor.specialization if doctor else payload.specialization

    # 2. Database Patient ID / UHID Resolution
    patient_id = payload.patient_id
    if not patient_id and payload.patient_phone:
        existing_patient = (
            db.query(Patient)
            .filter(
                or_(
                    Patient.mobile == payload.patient_phone,
                    Patient.name == payload.patient_name,
                )
            )
            .first()
        )
        if existing_patient:
            patient_id = existing_patient.id
            if payload.patient_blood_group:
                existing_patient.blood_group = payload.patient_blood_group
            if payload.patient_dob:
                existing_patient.dob = payload.patient_dob
            if payload.patient_gender:
                existing_patient.gender = payload.patient_gender
            if payload.patient_age:
                existing_patient.age = payload.patient_age
            if payload.patient_address:
                existing_patient.address = payload.patient_address
            if payload.patient_email:
                existing_patient.email = payload.patient_email
            if payload.patient_allergies:
                existing_patient.allergies = payload.patient_allergies
        else:
            pat_count = db.query(Patient).count()
            patient_id = f"UHID-2026-{1001 + pat_count}"
            new_patient = Patient(
                id=patient_id,
                name=payload.patient_name,
                mobile=payload.patient_phone or "+91 98000 00000",
                dob=payload.patient_dob,
                blood_group=payload.patient_blood_group,
                gender=payload.patient_gender,
                age=payload.patient_age,
                email=payload.patient_email,
                address=payload.patient_address,
                allergies=payload.patient_allergies,
                doctor=doc_name,
                type=spec or "General OPD",
            )
            db.add(new_patient)
            db.flush()
    elif not patient_id:
        pat_count = db.query(Patient).count()
        patient_id = f"UHID-2026-{1001 + pat_count}"

    # 3. Calculate daily sequential token/serial number from database
    max_serial = (
        db.query(func.max(Appointment.serial_no))
        .filter(Appointment.date == payload.date)
        .scalar()
    ) or 0
    next_serial = max_serial + 1
    token = f"#{next_serial}"

    # 4. Generate sequential Appointment ID from database
    apt_id = payload.id
    if not apt_id:
        total_apts = db.query(Appointment).count()
        apt_id = f"APT-{500 + total_apts + 1}"

    # Calculate minutes from start/end times if not passed
    start_min = payload.start_minutes or 540
    end_min = payload.end_minutes or 570

    apt_data = payload.dict(
        exclude={
            "id",
            "serial_no",
            "token",
            "start_minutes",
            "end_minutes",
            "patient_id",
            "doctor_id",
            "doctor_name",
            "specialization",
            "patient_email",
            "patient_address",
            "patient_allergies",
        }
    )

    actual_now_time = datetime.now().strftime("%I:%M %p")
    booked_at_val = payload.booked_at or datetime.now().strftime("%d %b %Y, %I:%M %p")
    preferred_slot_val = payload.preferred_time_slot or payload.start_time or actual_now_time
    apt_data["booked_at"] = booked_at_val
    apt_data["preferred_time_slot"] = preferred_slot_val
    if not apt_data.get("start_time"):
        apt_data["start_time"] = preferred_slot_val

    apt = Appointment(
        id=apt_id,
        serial_no=next_serial,
        token=token,
        patient_id=patient_id,
        doctor_id=doc_id,
        doctor_name=doc_name,
        specialization=spec,
        start_minutes=start_min,
        end_minutes=end_min,
        **apt_data,
    )
    db.add(apt)
    db.commit()
    db.refresh(apt)
    return apt


@router.put("/{appointment_id}", response_model=AppointmentResponse)
def update_appointment(
    appointment_id: str, payload: AppointmentUpdate, db: Session = Depends(get_db)
):
    """
    Update appointment status, reschedule date/time slot, or edit notes.
    """
    apt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not apt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Appointment '{appointment_id}' not found",
        )

    update_data = payload.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(apt, field, value)

    db.commit()
    db.refresh(apt)
    return apt


@router.delete("/{appointment_id}", status_code=status.HTTP_204_NO_CONTENT)
def cancel_or_delete_appointment(appointment_id: str, db: Session = Depends(get_db)):
    """
    Cancel and remove an appointment.
    """
    apt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not apt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Appointment '{appointment_id}' not found",
        )
    db.delete(apt)
    db.commit()
    return None
