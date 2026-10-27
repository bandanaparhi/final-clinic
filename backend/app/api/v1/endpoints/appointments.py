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


@router.post("/", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
def create_appointment(payload: AppointmentCreate, db: Session = Depends(get_db)):
    """
    Book a new appointment with automatic sequential serial number and token for that date.
    """
    # Calculate daily token/serial number: max serial on this date + 1
    max_serial = (
        db.query(func.max(Appointment.serial_no))
        .filter(Appointment.date == payload.date)
        .scalar()
    ) or 0
    next_serial = max_serial + 1

    # Auto-generate appointment ID if not provided
    apt_id = payload.id
    if not apt_id:
        total_apts = db.query(Appointment).count()
        apt_id = f"APT-{500 + total_apts + 1}"

    # Calculate minutes from start/end times if not passed
    start_min = payload.start_minutes or 540
    end_min = payload.end_minutes or 570

    token = payload.token or f"#{next_serial}"

    apt = Appointment(
        id=apt_id,
        serial_no=next_serial,
        token=token,
        start_minutes=start_min,
        end_minutes=end_min,
        **payload.dict(exclude={"id", "serial_no", "token", "start_minutes", "end_minutes"})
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
