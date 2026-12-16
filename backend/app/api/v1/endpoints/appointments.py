import re
import uuid
from typing import List, Optional
from datetime import datetime, date
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_, func

from app.db.session import get_db
from app.models.appointment import Appointment
from app.models.auth import User, AuditLog
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.models.consultation import Consultation
from app.api.v1.endpoints.patients import generate_daily_patient_id
from app.core.cache import fast_cache
from app.core.age import months_still_apply
from app.core.realtime import realtime_manager
from app.core.audit import field_changes, record_edit, edit_history
from app.core.date_ranges import ist_now, ist_today
from app.api.deps import require_permission
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentUpdate,
    AppointmentResponse,
)

router = APIRouter()


def clean_doctor_display_name(name: Optional[str]) -> str:
    """Format doctor name cleanly as 'Dr. Name' without duplicating 'Dr. Dr.'."""
    if not name:
        return "Doctor"
    clean = name.strip()
    while clean.lower().startswith("dr.") or clean.lower().startswith("dr "):
        clean = re.sub(r"^dr\.?\s*", "", clean, flags=re.IGNORECASE).strip()
    return f"Dr. {clean}" if clean else "Doctor"


def parse_time_to_minutes(time_str: str) -> int:
    """
    Parse time strings like '09:00 AM', '11:00pm', '11:00PM', '14:30', '11pm'
    into minutes from midnight (0..1439).
    """
    if not time_str:
        return 0
    t = str(time_str).strip()
    # Normalize: insert space between digits and AM/PM if missing (e.g. '11:00pm' -> '11:00 PM')
    t = re.sub(r"(\d+)(am|pm)", r"\1 \2", t, flags=re.IGNORECASE).upper()
    for fmt in ("%I:%M %p", "%I %p", "%H:%M", "%H:%M:%S", "%I:%M:%S %p"):
        try:
            dt = datetime.strptime(t, fmt)
            return dt.hour * 60 + dt.minute
        except ValueError:
            pass
    # Regex fallback for (hours, minutes, am/pm)
    m = re.match(r"^(\d{1,2})(?::(\d{1,2}))?\s*(AM|PM)?$", t)
    if m:
        h = int(m.group(1))
        m_val = int(m.group(2) or 0)
        ampm = m.group(3)
        if ampm == "PM" and h < 12:
            h += 12
        elif ampm == "AM" and h == 12:
            h = 0
        return (h * 60 + m_val) % 1440
    return 0


def get_day_key(date_str: str) -> str:
    """Extract 'Mon', 'Tue', etc. from YYYY-MM-DD or DD/MM/YYYY."""
    day_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    try:
        if "/" in date_str:
            parts = date_str.split("/")
            d = date(int(parts[2]), int(parts[1]), int(parts[0]))
        else:
            d = date.fromisoformat(date_str.strip()[:10])
        return day_names[d.weekday()]
    except Exception:
        return "Mon"


def check_doctor_availability(
    doctor: Doctor,
    date_str: str,
    start_time: Optional[str],
    doc_name: str,
    move_into_session: bool,
) -> Optional[str]:
    """
    Raise HTTP 400 unless `doctor` sees patients on `date_str` at `start_time`, using the
    doctor's saved weekday slots (or working days). Returns the start time to use.

    Booking passes move_into_session=True: a time outside every session is moved to the
    day's first session start (the existing booking behaviour). Editing passes False: the
    user picked a specific slot, so a time outside the doctor's hours is an error.
    """
    if doctor.status == "On Leave":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{doc_name} is currently on leave on {date_str}.",
        )

    day_key = get_day_key(date_str)
    day_slots = doctor.day_slots or (doctor.slot1.get("day_slots") if doctor.slot1 else None)
    if day_slots and day_key in day_slots:
        day_conf = day_slots[day_key]
        if day_conf.get("enabled") is False:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{doc_name} is not available on {day_key} ({date_str}).",
            )
        # Verify appointment time falls inside active sessions
        slots = day_conf.get("slots", [])
        if slots and start_time:
            apt_min = parse_time_to_minutes(start_time)
            in_session = any(
                parse_time_to_minutes(s.get("startTime") or s.get("start_time")) <= apt_min <= parse_time_to_minutes(s.get("endTime") or s.get("end_time"))
                for s in slots
            )
            if not in_session:
                first_slot_start = slots[0].get("startTime") or slots[0].get("start_time")
                if move_into_session and first_slot_start:
                    return first_slot_start
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Requested time ({start_time}) is outside {doc_name}'s consultation hours on {day_key}.",
                )
    elif doctor.working_days and day_key not in doctor.working_days:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{doc_name} does not have clinic hours on {day_key} ({date_str}).",
        )
    return start_time


def next_queue_serial(db: Session, date_str: str, doctor_id: Optional[str], start_min: int,
                      exclude_appointment_id: Optional[str] = None) -> int:
    """
    Next token number for a date, doctor and session. Morning (before 2:00 PM) and evening
    (2:00 PM onward) each start at #1; cancelled bookings don't count.
    """
    query = db.query(func.max(Appointment.serial_no)).filter(
        Appointment.date == date_str,
        Appointment.status != "Cancelled",
    )
    if doctor_id:
        query = query.filter(Appointment.doctor_id == doctor_id)
    if exclude_appointment_id:
        query = query.filter(Appointment.id != exclude_appointment_id)
    if start_min >= 840:
        query = query.filter(Appointment.start_minutes >= 840)
    else:
        query = query.filter(Appointment.start_minutes < 840)
    return (query.scalar() or 0) + 1


@router.get("", response_model=List[AppointmentResponse])
@router.get("/", response_model=List[AppointmentResponse])
def get_appointments(
    date: Optional[str] = Query(None, description="Filter by appointment date (YYYY-MM-DD)"),
    doctor_id: Optional[str] = Query(None, description="Filter by doctor ID (e.g. DOC-101)"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status"),
    search: Optional[str] = Query(None, description="Search by patient name, phone, or appointment ID"),
    limit: int = Query(1000, ge=1, le=2000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission(["appointments:view", "pharmacy:view", "billing:view"])),
):
    """
    List appointments with optional date, doctor, status, and search filters.
    """
    cache_key = f"appointments:{current_user.id}:{current_user.role}:{current_user.doctor_id}:{date}:{doctor_id}:{status_filter}:{search}:{limit}:{offset}"
    cached = fast_cache.get(cache_key)
    if cached is not None:
        return cached

    query = db.query(Appointment)

    if date:
        query = query.filter(Appointment.date == date)

    # Doctor role scoping: default to doctor's own queue unless explicit filter requested
    is_doctor_user = (current_user.role or "").lower() == "doctor"
    scoped_doctor_id = current_user.doctor_id
    if is_doctor_user and not scoped_doctor_id:
        doc = db.query(Doctor).filter(
            or_(
                Doctor.email.ilike(current_user.email or "###"),
                Doctor.name.ilike(current_user.full_name or "###"),
            )
        ).first()
        if doc:
            scoped_doctor_id = doc.id
            current_user.doctor_id = doc.id
            try:
                db.commit()
            except Exception:
                db.rollback()

    if is_doctor_user and scoped_doctor_id and not doctor_id:
        query = query.filter(Appointment.doctor_id == scoped_doctor_id)
    elif doctor_id and doctor_id not in ["All Doctors", "All", "ALL"]:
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

    # Order strictly by registered token / serial number ascending, then time
    results = query.order_by(Appointment.serial_no.asc(), Appointment.start_minutes.asc()).offset(offset).limit(limit).all()
    fast_cache.set(cache_key, results)
    return results


@router.get("/{appointment_id}", response_model=AppointmentResponse)
def get_appointment_by_id(
    appointment_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission(["appointments:view", "pharmacy:view", "billing:view"])),
):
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




@router.post("", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
def create_appointment(
    payload: AppointmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("appointments:create")),
):
    """
    Book a new appointment with automatic database-managed token and patient UHID.
    """
    # 0. Validate appointment date is not in the past
    today_str = ist_today().isoformat()
    if payload.date and payload.date < today_str:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Appointments cannot be booked for past dates. Please select today or a future date.",
        )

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
    doc_name = clean_doctor_display_name(doctor.name if doctor else payload.doctor_name)
    spec = doctor.specialization if doctor else payload.specialization

    # 1.1 Verify doctor availability from doctor's saved schedule
    if doctor:
        payload.start_time = check_doctor_availability(
            doctor, payload.date, payload.start_time, doc_name, move_into_session=True
        )

    # 1.2 Prevent duplicate appointment for same patient on same doctor and date
    if payload.date and doc_id and payload.patient_name:
        dup_patient = db.query(Appointment).filter(
            Appointment.doctor_id == doc_id,
            Appointment.date == payload.date,
            Appointment.patient_name.ilike(payload.patient_name.strip()),
            Appointment.status.notin_(["Cancelled"]),
        ).first()
        if dup_patient:
            # Idempotently return existing appointment rather than failing billing flow
            return dup_patient

    # 2. Database Patient ID / UHID Resolution
    patient_id = payload.patient_id
    is_forced_new = getattr(payload, "is_new_patient", False) or getattr(payload, "force_new_uhid", False)

    if patient_id and not is_forced_new:
        existing_patient = db.query(Patient).filter(Patient.id == patient_id).first()
        if existing_patient:
            if payload.patient_blood_group and not existing_patient.blood_group:
                existing_patient.blood_group = payload.patient_blood_group
            if payload.patient_dob and not existing_patient.dob:
                existing_patient.dob = payload.patient_dob
            if payload.patient_gender and not existing_patient.gender:
                existing_patient.gender = payload.patient_gender
            # Months change quickly, so a newer age replaces one recorded in months.
            if payload.patient_age_months is not None:
                existing_patient.age = payload.patient_age
                existing_patient.age_months = payload.patient_age_months
            elif payload.patient_age and (
                existing_patient.age is None
                or (
                    existing_patient.age_months is not None
                    and not months_still_apply(payload.patient_age, existing_patient.age_months)
                )
            ):
                existing_patient.age = payload.patient_age
                existing_patient.age_months = None
            if payload.patient_address and not existing_patient.address:
                existing_patient.address = payload.patient_address
            if payload.patient_email and not existing_patient.email:
                existing_patient.email = payload.patient_email
            if payload.patient_allergies and not existing_patient.allergies:
                existing_patient.allergies = payload.patient_allergies
            if payload.vitals:
                existing_patient.vitals = {**(existing_patient.vitals or {}), **payload.vitals}
                if payload.vitals.get("weight"):
                    w_val = str(payload.vitals.get("weight"))
                    existing_patient.weight = f"{w_val} kg" if "kg" not in w_val else w_val
        else:
            new_patient = Patient(
                id=patient_id,
                name=payload.patient_name,
                mobile=payload.patient_phone or "+91 98000 00000",
                dob=payload.patient_dob,
                blood_group=payload.patient_blood_group,
                gender=payload.patient_gender,
                age=payload.patient_age,
                age_months=payload.patient_age_months,
                email=payload.patient_email,
                address=payload.patient_address,
                allergies=payload.patient_allergies,
                vitals=payload.vitals or {},
                weight=(f"{payload.vitals.get('weight')} kg" if payload.vitals and payload.vitals.get("weight") else None),
                doctor=doc_name,
                type=spec or "General OPD",
            )
            db.add(new_patient)
            db.flush()
            fast_cache.invalidate_prefix("patients:")
    else:
        # Generate new unique daily UHID: UHID-YYYYMMDD-XXX and register distinct patient
        patient_id = generate_daily_patient_id(db, payload.date)
        new_patient = Patient(
            id=patient_id,
            name=payload.patient_name,
            mobile=payload.patient_phone or "+91 98000 00000",
            dob=payload.patient_dob,
            blood_group=payload.patient_blood_group,
            gender=payload.patient_gender,
            age=payload.patient_age,
            age_months=payload.patient_age_months,
            email=payload.patient_email,
            address=payload.patient_address,
            allergies=payload.patient_allergies,
            vitals=payload.vitals or {},
            weight=(f"{payload.vitals.get('weight')} kg" if payload.vitals and payload.vitals.get("weight") else None),
            doctor=doc_name,
            type=spec or "General OPD",
        )
        db.add(new_patient)
        db.flush()
        fast_cache.invalidate_prefix("patients:")

    # 3. Calculate Session and Token Number
    # Rule: Every day the token numbers start with 1.
    # In the morning (< 2:00 PM / 840 min) the token starts at 1.
    # In the evening (>= 2:00 PM / 840 min) the token starts at 1.
    start_min = parse_time_to_minutes(payload.start_time) if payload.start_time else (payload.start_minutes or 540)
    end_min = parse_time_to_minutes(payload.end_time) if payload.end_time else (payload.end_minutes or (start_min + 30))

    next_serial = next_queue_serial(db, payload.date, doc_id, start_min)
    token = f"#{next_serial}"

    # 4. Generate sequential Appointment ID from database
    apt_id = payload.id
    if not apt_id:
        existing_apt_ids = db.query(Appointment.id).all()
        max_apt = 100
        for (a_id,) in existing_apt_ids:
            if a_id and "APT-" in a_id:
                try:
                    num = int(a_id.split("-")[-1])
                    if num > max_apt:
                        max_apt = num
                except (ValueError, IndexError):
                    pass
        apt_id = f"APT-{max_apt + 1}"
        while db.query(Appointment).filter(Appointment.id == apt_id).first():
            max_apt += 1
            apt_id = f"APT-{max_apt + 1}"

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
            "is_new_patient",
            "force_new_uhid",
        }
    )

    booking_time = ist_now()
    actual_now_time = booking_time.strftime("%I:%M %p")
    booked_at_val = payload.booked_at or booking_time.strftime("%d %b %Y, %I:%M %p")
    preferred_slot_val = payload.preferred_time_slot or payload.start_time or actual_now_time
    apt_data["booked_at"] = booked_at_val
    apt_data["preferred_time_slot"] = preferred_slot_val
    apt_data["recorded_by"] = payload.recorded_by or current_user.full_name or current_user.username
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

    # Keep all doctor consultations inside the consultation table
    year_str = ist_today().strftime("%Y")
    cns_count = db.query(Consultation).count()
    cns_id = f"CNS-{year_str}-{1001 + cns_count}"
    while db.query(Consultation).filter(Consultation.id == cns_id).first():
        cns_count += 1
        cns_id = f"CNS-{year_str}-{1001 + cns_count}"

    cns = Consultation(
        id=cns_id,
        appointment_id=apt.id,
        patient_id=patient_id,
        patient_name=payload.patient_name,
        patient_uhid=patient_id,
        patient_age=payload.patient_age,
        patient_age_months=payload.patient_age_months,
        patient_gender=payload.patient_gender,
        patient_phone=payload.patient_phone,
        doctor_id=doc_id or "DOC-108",
        doctor_name=doc_name or "Doctor",
        status="draft",
        chief_complaints=payload.chief_complaint or payload.notes or f"Doctor Consultation ({payload.appointment_type or spec or 'General OPD'})",
        vitals=payload.vitals or {},
        examination=payload.examination or {},
        created_by_id=current_user.id,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )
    db.add(cns)

    # Audit log
    try:
        audit = AuditLog(
            id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}_{uuid.uuid4().hex[:6]}",
            user_id=current_user.id,
            username=current_user.username,
            action="APPOINTMENT_CREATE",
            resource="appointments",
            resource_id=apt.id,
            details={
                "patient_name": payload.patient_name,
                "doctor_name": doc_name,
                "date": payload.date,
                "start_time": payload.start_time,
                "token": token,
                "booked_by_role": current_user.role,
            },
            created_at=datetime.utcnow(),
        )
        db.add(audit)
    except Exception:
        pass

    try:
        db.commit()
        db.refresh(apt)
    except Exception as commit_err:
        db.rollback()
        raise commit_err
    fast_cache.invalidate_prefix("appointments")
    fast_cache.invalidate_prefix("dashboard")

    # Realtime notification for doctors and staff
    realtime_manager.broadcast_sync("appointment_created", {
        "id": apt.id,
        "doctor_id": apt.doctor_id,
        "doctor_name": apt.doctor_name,
        "patient_id": apt.patient_id,
        "patient_name": apt.patient_name,
        "patient_phone": apt.patient_phone,
        "date": apt.date,
        "token": apt.token,
        "serial_no": apt.serial_no,
        "start_time": apt.start_time,
        "status": apt.status,
        "appointment_type": apt.appointment_type,
        "action": "created",
    })

    return apt


# Fields copied from the patient record onto the appointment, and the patient column each
# one updates when an appointment's patient details are edited.
_PATIENT_FIELD_COLUMNS = {
    "patient_name": "name",
    "patient_phone": "mobile",
    "patient_dob": "dob",
    "patient_blood_group": "blood_group",
    "patient_gender": "gender",
    "patient_age": "age",
    "patient_age_months": "age_months",
    "patient_email": "email",
    "patient_address": "address",
    "patient_allergies": "allergies",
}
# Appointment columns an edit may change directly (token, serial_no and IDs are server-managed).
_EDITABLE_APPOINTMENT_FIELDS = [
    "status", "date", "start_time", "end_time", "doctor_id", "doctor_name", "specialization", "appointment_type",
    "notes", "patient_id", "patient_name", "patient_phone", "patient_dob", "patient_blood_group",
    "patient_gender", "patient_age", "patient_age_months", "vitals", "examination", "chief_complaint", "recorded_by",
    "token", "serial_no", "start_minutes", "end_minutes",
]
_LOCKED_STATUSES = ("Completed", "Cancelled")


@router.put("/{appointment_id}", response_model=AppointmentResponse)
def update_appointment(
    appointment_id: str,
    payload: AppointmentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("appointments:edit")),
):
    """
    Edit an appointment: status, date, doctor, OPD slot, notes or the patient's details.

    The appointment keeps its ID and patient. Moving it (new date, doctor or time):
      - is refused for completed/cancelled appointments and for past dates;
      - checks the doctor's leave, weekday and slot hours, like booking;
      - refuses a second booking of the same patient with that doctor on that date;
      - gets a new queue token only if the date, doctor or session (morning/evening) changes.
    Patient details update the existing patient record (no new UHID). Every change is
    written to the audit log with its previous value, new value and `edit_reason`.
    """
    apt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not apt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Appointment '{appointment_id}' not found",
        )

    data = payload.model_dump(exclude_unset=True)
    reason = (data.pop("edit_reason", None) or "").strip() or None
    # Queue tokens are computed by the server, never taken from the client.
    data.pop("token", None)
    data.pop("serial_no", None)
    # Patient-only fields (no appointment column) go to the patient record below.
    patient_only = {k: data.pop(k) for k in ("patient_email", "patient_address", "patient_allergies") if k in data}

    # A new age in years replaces an age recorded in months.
    if "patient_age" in data and "patient_age_months" not in data:
        if months_still_apply(data["patient_age"], apt.patient_age_months):
            del data["patient_age"]
        else:
            data["patient_age_months"] = None

    before = {f: getattr(apt, f, None) for f in _EDITABLE_APPOINTMENT_FIELDS}
    today_str = ist_today().isoformat()

    new_date = data.get("date") or apt.date
    new_start = data.get("start_time") or apt.start_time
    new_doctor_id = data.get("doctor_id") or apt.doctor_id
    moving = new_date != apt.date or new_start != apt.start_time or new_doctor_id != apt.doctor_id

    if moving:
        # A completed visit can't be moved. A cancelled one can, only when it is made
        # active again in the same edit (status back to Scheduled).
        if apt.status == "Completed" or (apt.status == "Cancelled" and data.get("status", apt.status) in _LOCKED_STATUSES):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"This appointment is {apt.status.lower()}; its date, doctor and slot can no longer be changed.",
            )
        if new_date < today_str:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Appointments cannot be rescheduled to a past date. Please select today or a future date.",
            )

        doctor = db.query(Doctor).filter(Doctor.id == new_doctor_id).first()
        if not doctor:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Doctor '{new_doctor_id}' is not registered.",
            )
        doc_name = clean_doctor_display_name(doctor.name)
        check_doctor_availability(doctor, new_date, new_start, doc_name, move_into_session=False)

        # The same patient can't hold two bookings with one doctor on one day (as in booking).
        patient_key = data.get("patient_id") or apt.patient_id
        dup_query = db.query(Appointment).filter(
            Appointment.doctor_id == new_doctor_id,
            Appointment.date == new_date,
            Appointment.id != apt.id,
            Appointment.status.notin_(["Cancelled"]),
        )
        if patient_key:
            dup_query = dup_query.filter(Appointment.patient_id == patient_key)
        else:
            dup_query = dup_query.filter(Appointment.patient_name.ilike((data.get("patient_name") or apt.patient_name or "").strip()))
        dup = dup_query.first()
        if dup:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"{apt.patient_name} already has an appointment with {doc_name} on {new_date} (Token {dup.token}).",
            )

        data["doctor_id"] = doctor.id
        data["doctor_name"] = doc_name
        data["specialization"] = doctor.specialization or apt.specialization
        new_start_min = parse_time_to_minutes(new_start) if new_start else (apt.start_minutes or 540)
        data["start_minutes"] = new_start_min
        if data.get("end_time"):
            data["end_minutes"] = parse_time_to_minutes(data["end_time"])

        old_evening = (apt.start_minutes or 0) >= 840
        if new_date != apt.date or doctor.id != apt.doctor_id or (new_start_min >= 840) != old_evening:
            serial = next_queue_serial(db, new_date, doctor.id, new_start_min, exclude_appointment_id=apt.id)
            data["serial_no"] = serial
            data["token"] = f"#{serial}"
    else:
        # Not moving: keep the doctor fields as they are (names come from the doctor record).
        data.pop("doctor_name", None)

    for field, value in data.items():
        setattr(apt, field, value)

    # Patient details: update the existing patient record, never create a new one.
    patient_before, patient_after = {}, {}
    swapping_patient = "patient_id" in data and data["patient_id"] != before["patient_id"]
    patient_edits = {k: v for k, v in {**data, **patient_only}.items() if k in _PATIENT_FIELD_COLUMNS}
    if patient_edits and apt.patient_id and not swapping_patient:
        patient = db.query(Patient).filter(Patient.id == apt.patient_id).first()
        if patient:
            for field, value in patient_edits.items():
                column = _PATIENT_FIELD_COLUMNS[field]
                if column == "name" and not (value or "").strip():
                    continue  # a patient always keeps a name
                patient_before[field] = getattr(patient, column, None)
                setattr(patient, column, value)
                patient_after[field] = value
            # Keep the display number in step with the mobile (as PUT /patients does).
            if patient_after.get("patient_phone"):
                m = str(patient_after["patient_phone"]).replace(" ", "").replace("+91", "")
                if len(m) >= 10:
                    patient.formatted_mobile = f"+91 {m[-10:-5]} {m[-5:]}"

    # Keep corresponding consultation in sync in consultations table
    cns = db.query(Consultation).filter(Consultation.appointment_id == apt.id).first()
    if cns:
        if "status" in data:
            if data["status"] == "Completed":
                cns.status = "completed"
                if not cns.completed_at:
                    cns.completed_at = datetime.utcnow()
            elif data["status"] == "Cancelled":
                cns.status = "cancelled"
            elif data["status"] == "In Consultation":
                cns.status = "draft"
        if data.get("doctor_id"):
            cns.doctor_id = data["doctor_id"]
        if data.get("doctor_name"):
            cns.doctor_name = data["doctor_name"]
        for field in ("patient_name", "patient_phone", "patient_age", "patient_age_months", "patient_gender"):
            if field in data and (data[field] or field != "patient_name"):
                setattr(cns, field, data[field])
        cns.updated_at = datetime.utcnow()

    after = {f: getattr(apt, f, None) for f in _EDITABLE_APPOINTMENT_FIELDS}
    changes = field_changes(before, after, _EDITABLE_APPOINTMENT_FIELDS)
    changes += [
        {**change, "field": f"patient_record.{_PATIENT_FIELD_COLUMNS[change['field']]}"}
        for change in field_changes(patient_before, patient_after, patient_after.keys())
    ]
    if changes:
        record_edit(
            db, current_user,
            action="APPOINTMENT_EDIT" if (moving or patient_after or reason) else "APPOINTMENT_UPDATE",
            resource="appointments",
            resource_id=apt.id,
            changes=changes,
            reason=reason,
            extra={"patient_id": apt.patient_id, "token": apt.token, "date": apt.date, "status": apt.status},
        )

    db.commit()
    db.refresh(apt)
    fast_cache.invalidate_prefix("appointments")
    fast_cache.invalidate_prefix("dashboard")

    # Realtime notification for doctors and staff
    realtime_manager.broadcast_sync("appointment_updated", {
        "id": apt.id,
        "doctor_id": apt.doctor_id,
        "doctor_name": apt.doctor_name,
        "patient_id": apt.patient_id,
        "patient_name": apt.patient_name,
        "patient_phone": apt.patient_phone,
        "date": apt.date,
        "token": apt.token,
        "serial_no": apt.serial_no,
        "start_time": apt.start_time,
        "status": apt.status,
        "appointment_type": apt.appointment_type,
        "action": "updated",
    })

    return apt


@router.get("/{appointment_id}/edit-history")
def get_appointment_edit_history(
    appointment_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("appointments:view")),
):
    """Who changed this appointment, when, why, and each field's previous and new value."""
    return edit_history(db, "appointments", appointment_id, ("APPOINTMENT_EDIT", "APPOINTMENT_UPDATE"))


@router.delete("/{appointment_id}", status_code=status.HTTP_204_NO_CONTENT)
def cancel_or_delete_appointment(
    appointment_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("appointments:delete")),
):
    """
    Cancel and remove an appointment.
    """
    apt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not apt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Appointment '{appointment_id}' not found",
        )
    cns = db.query(Consultation).filter(Consultation.appointment_id == appointment_id).first()
    if cns:
        db.delete(cns)
    db.delete(apt)
    db.commit()
    fast_cache.invalidate_prefix("appointments")
    fast_cache.invalidate_prefix("dashboard")

    # Realtime notification
    realtime_manager.broadcast_sync("appointment_deleted", {
        "id": appointment_id,
        "action": "deleted",
    })

    return None
