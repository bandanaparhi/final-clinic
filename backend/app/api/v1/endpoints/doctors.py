import json
import re
from typing import List, Optional, Dict, Any
from datetime import datetime, date
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, Query, status, Request
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.doctor import Doctor, DoctorProfileAudit
from app.models.appointment import Appointment
from app.models.auth import User, AuditLog
from app.api.deps import require_permission, get_current_user, get_user_permissions, invalidate_deps_cache
from app.schemas.doctor import DoctorCreate, DoctorUpdate, DoctorResponse, DoctorProfileAuditResponse
from app.core.cache import fast_cache
from app.core.date_ranges import ist_today

router = APIRouter()


class DoctorStatusPayload(BaseModel):
    status: str = Field(..., example="Available")
    available: Optional[bool] = None


class UploadPhotoPayload(BaseModel):
    photo: str  # Base64 data URL or URL


class UploadLetterheadPayload(BaseModel):
    letterhead: Optional[str] = None  # Base64 data URL or URL, or None/empty to clear


class UploadDocumentPayload(BaseModel):
    title: str
    type: str = "Qualification Certificate"  # Qualification Certificate, Medical Registration, Other
    url: str


class AccountStatusPayload(BaseModel):
    status: str = Field(..., example="Active")


def resolve_doctor_for_user(current_user: User, db: Session, doctor_id: Optional[str] = None) -> Optional[Doctor]:
    """Helper to safely find a doctor record associated with current_user."""
    if doctor_id and doctor_id != "me":
        return db.query(Doctor).filter(Doctor.id == doctor_id).first()

    # If user has doctor_id set
    if current_user.doctor_id:
        doc = db.query(Doctor).filter(Doctor.id == current_user.doctor_id).first()
        if doc:
            return doc

    # Match by email
    if current_user.email:
        doc = db.query(Doctor).filter(Doctor.email.ilike(current_user.email.strip())).first()
        if doc:
            if current_user.role == "doctor":
                current_user.doctor_id = doc.id
                db.commit()
            return doc

    # Match by name
    if current_user.full_name:
        clean_name = current_user.full_name.replace("Dr. ", "").replace("Dr.", "").strip()
        doc = db.query(Doctor).filter(Doctor.name.ilike(f"%{clean_name}%")).first()
        if doc:
            if current_user.role == "doctor":
                current_user.doctor_id = doc.id
                db.commit()
            return doc

    # Fallback for doctor user if single doctor exists
    if current_user.role == "doctor":
        doc = db.query(Doctor).first()
        if doc:
            current_user.doctor_id = doc.id
            db.commit()
            return doc

    return None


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


def get_day_key_from_date(date_str: str) -> str:
    """Get day key ('Mon', 'Tue', etc.) from YYYY-MM-DD or DD/MM/YYYY."""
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


DOCTOR_LIST_EXCLUDES = {
    "profile_photo", "letterhead_image", "documents", "address", "bio",
    "emergency_contact", "opd_guidelines", "patient_instructions",
    "follow_up_instructions",
}


_DOCTOR_LIST_HEAVY_COLUMNS = {"profile_photo", "letterhead_image"}


def doctor_list_item(doc: Doctor) -> dict:
    """Doctor row for list responses, without touching the heavy image columns."""
    item = {
        col.key: getattr(doc, col.key)
        for col in Doctor.__table__.columns
        if col.key not in _DOCTOR_LIST_HEAVY_COLUMNS
    }
    item.update({key: None for key in _DOCTOR_LIST_HEAVY_COLUMNS})
    return item


@router.get("", response_model=List[DoctorResponse], response_model_exclude=DOCTOR_LIST_EXCLUDES, include_in_schema=False)
@router.get("/", response_model=List[DoctorResponse], response_model_exclude=DOCTOR_LIST_EXCLUDES)
def get_doctors(
    specialization: Optional[str] = Query(None, description="Filter by specialization"),
    available_only: bool = Query(False, description="Filter only available doctors"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("staff:view")),
):
    """
    Retrieve all doctors with optional filters.
    """
    cache_key = f"doctors:list:{specialization}:{available_only}"
    cached = fast_cache.get(cache_key)
    if cached is not None:
        return cached

    query = db.query(Doctor)
    if specialization:
        query = query.filter(Doctor.specialization.ilike(f"%{specialization}%"))
    if available_only:
        query = query.filter(Doctor.available == True)
    # Build plain dicts so the deferred image columns are never loaded.
    # (response_model_exclude applies to the list as a whole, not to each item,
    # so the photo + letterhead (~2 MB) used to be fetched one doctor at a time
    # and sent in every list response.) Screens that need the images fetch
    # GET /doctors/{id}.
    results = [doctor_list_item(doc) for doc in query.all()]
    fast_cache.set(cache_key, results)
    return results


@router.get("/{doctor_id}", response_model=DoctorResponse)
def get_doctor_by_id(
    doctor_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get doctor details by ID or 'me'.
    """
    if doctor_id == "me":
        doc = resolve_doctor_for_user(current_user, db)
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Doctor profile not found for current user",
            )
        return doc

    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Doctor with ID '{doctor_id}' not found",
        )
    return doc


@router.post("/", response_model=DoctorResponse, status_code=status.HTTP_201_CREATED)
def create_doctor(
    payload: DoctorCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("staff:create")),
):
    """
    Register a new doctor.
    """
    # Auto-generate ID if not provided, or ensure unique if collision
    doc_id = payload.id
    if not doc_id:
        count = db.query(Doctor).count()
        doc_id = f"DOC-{101 + count}"
        while db.query(Doctor).filter(Doctor.id == doc_id).first():
            count += 1
            doc_id = f"DOC-{101 + count}"
    else:
        existing = db.query(Doctor).filter(Doctor.id == doc_id).first()
        if existing:
            count = db.query(Doctor).count()
            doc_id = f"DOC-{101 + count}"
            while db.query(Doctor).filter(Doctor.id == doc_id).first():
                count += 1
                doc_id = f"DOC-{101 + count}"

    # Extract dict safely (supporting both Pydantic v1 and v2)
    create_data = payload.model_dump(exclude={"id"}) if hasattr(payload, "model_dump") else payload.dict(exclude={"id"})

    # Normalize consultation fee
    fee = create_data.pop("consultationFee", None) or create_data.get("consultation_fee") or "₹700"
    create_data["consultation_fee"] = fee

    # Handle day slots
    day_slots = create_data.get("day_slots")
    if day_slots:
        if not create_data.get("slot1"):
            create_data["slot1"] = {}
        create_data["slot1"]["day_slots"] = day_slots
    else:
        create_data.pop("day_slots", None)

    # Filter only valid columns that exist on the Doctor table
    valid_cols = {c.name for c in Doctor.__table__.columns}
    safe_data = {k: v for k, v in create_data.items() if k in valid_cols}

    doc = Doctor(id=doc_id, **safe_data)
    db.add(doc)
    db.commit()
    db.refresh(doc)
    fast_cache.invalidate_prefix("doctors")
    fast_cache.invalidate_prefix("dashboard")
    return doc


@router.get("/{doctor_id}/availability")
def get_doctor_availability(
    doctor_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Retrieve real-time availability schedule and sessions for a doctor.
    """
    if doctor_id == "me":
        doc = resolve_doctor_for_user(current_user, db)
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Doctor profile not found for current user",
            )
        doctor_id = doc.id
    else:
        doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Doctor with ID '{doctor_id}' not found",
            )

    # Permission check: owner doctor or staff:view permission
    perms = get_user_permissions(current_user, db)
    is_owner = (current_user.role == "doctor" and (current_user.doctor_id == doctor_id or not current_user.doctor_id))
    can_view = (
        is_owner
        or current_user.is_super_admin
        or ("staff:view" in perms)
        or ("*:*" in perms)
        or (current_user.role in ("super_admin", "clinic_admin", "doctor", "receptionist", "pharmacist"))
    )

    if not can_view:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Permission denied to view doctor availability",
        )

    day_slots = doc.day_slots or (doc.slot1.get("day_slots") if doc.slot1 else None) or {}
    working_days = doc.working_days or ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

    # Check for any active conflict flags on upcoming appointments
    today_iso = ist_today().isoformat()
    upcoming_apts = (
        db.query(Appointment)
        .filter(
            Appointment.doctor_id == doctor_id,
            Appointment.date >= today_iso,
            Appointment.status.notin_(["Cancelled", "Completed"]),
        )
        .all()
    )

    conflicts = []
    for apt in upcoming_apts:
        day_key = get_day_key_from_date(apt.date)
        day_conf = day_slots.get(day_key)
        if day_conf and day_conf.get("enabled") is False:
            conflicts.append({
                "appointment_id": apt.id,
                "patient_name": apt.patient_name,
                "date": apt.date,
                "time": apt.start_time,
                "reason": f"Doctor marked {day_key} as unavailable.",
            })

    return {
        "doctor_id": doc.id,
        "name": doc.name,
        "specialization": doc.specialization,
        "room": doc.room,
        "available": doc.available,
        "status": doc.status,
        "working_days": working_days,
        "day_slots": day_slots,
        "slot1": doc.slot1,
        "slot2": doc.slot2,
        "conflicts": conflicts,
    }


@router.put("/{doctor_id}/status", response_model=DoctorResponse)
def update_doctor_status(
    doctor_id: str,
    payload: DoctorStatusPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Quickly update a doctor's real-time availability status (Available, In Consultation, On Break, On Leave, Offline).
    """
    if doctor_id == "me":
        doc = resolve_doctor_for_user(current_user, db)
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Doctor profile not found for current user",
            )
        doctor_id = doc.id
    else:
        doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Doctor with ID '{doctor_id}' not found",
            )

    is_owner_doctor = (current_user.role == "doctor" and (current_user.doctor_id == doctor_id or not current_user.doctor_id))
    perms = get_user_permissions(current_user, db)
    has_staff_edit = (
        current_user.is_super_admin
        or ("staff:edit" in perms)
        or ("staff:manage" in perms)
        or ("*:*" in perms)
        or (current_user.role in ("super_admin", "clinic_admin"))
    )

    if not (is_owner_doctor or has_staff_edit):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. You can only update your own status.",
        )

    doc.status = payload.status
    if payload.available is not None:
        doc.available = bool(payload.available)
    else:
        doc.available = payload.status in ["Available", "Active"]

    try:
        audit = AuditLog(
            id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}",
            user_id=current_user.id,
            username=current_user.username,
            action="DOCTOR_STATUS_TOGGLE",
            resource="doctors",
            resource_id=doc.id,
            details={
                "doctor_name": doc.name,
                "status": doc.status,
                "available": doc.available,
            },
            created_at=datetime.utcnow(),
        )
        db.add(audit)
    except Exception:
        pass

    db.commit()
    db.refresh(doc)
    fast_cache.invalidate_prefix("doctors")
    fast_cache.invalidate_prefix("dashboard")
    return doc


@router.put("/{doctor_id}", response_model=DoctorResponse)
def update_doctor(
    doctor_id: str,
    payload: DoctorUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Update doctor availability, schedule slots, or profile.
    - Doctors can update their own profile & availability schedule.
    - Super Admins and Clinic Admins can update any doctor.
    - Prevents overlapping time slots within any day's sessions.
    - Checks existing upcoming appointments and flags conflicts without silently cancelling them.
    - Creates an auditable change log.
    """
    if doctor_id == "me":
        doc = resolve_doctor_for_user(current_user, db)
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Doctor profile not found for current user",
            )
        doctor_id = doc.id
    else:
        doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Doctor with ID '{doctor_id}' not found",
            )

    # Permission check: owner doctor or staff:edit permission
    is_owner_doctor = False
    if current_user.role == "doctor":
        my_doc = resolve_doctor_for_user(current_user, db)
        if not my_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Doctor profile not found for authenticated doctor user.",
            )
        if doctor_id != "me" and doctor_id != my_doc.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied. Doctors can only modify their own doctor profile.",
            )
        doc = my_doc
        doctor_id = my_doc.id
        is_owner_doctor = True

    perms = get_user_permissions(current_user, db)
    has_staff_edit = (
        current_user.is_super_admin
        or ("staff:edit" in perms)
        or ("staff:manage" in perms)
        or ("*:*" in perms)
        or (current_user.role in ("super_admin", "clinic_admin"))
    )

    if not (is_owner_doctor or has_staff_edit):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. You can only update your own availability schedule.",
        )

    update_data = payload.model_dump(exclude_unset=True) if hasattr(payload, "model_dump") else payload.dict(exclude_unset=True)
    if "consultationFee" in update_data:
        fee_val = update_data.pop("consultationFee")
        if fee_val and "consultation_fee" not in update_data:
            update_data["consultation_fee"] = fee_val

    # Handle day_slots availability and session validation
    if "day_slots" in update_data and update_data["day_slots"]:
        day_slots_val = update_data.pop("day_slots")

        # 1. Validate that sessions within the same day do not overlap
        for day_key, conf in day_slots_val.items():
            if not isinstance(conf, dict) or not conf.get("enabled", True):
                continue
            slots = conf.get("slots", [])
            for i in range(len(slots)):
                s1_st = parse_time_to_minutes(slots[i].get("startTime") or slots[i].get("start_time"))
                s1_en = parse_time_to_minutes(slots[i].get("endTime") or slots[i].get("end_time"))
                if s1_en <= s1_st:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Invalid time session on {day_key}: End time must be after start time ({slots[i].get('startTime')} - {slots[i].get('endTime')}).",
                    )
                for j in range(i + 1, len(slots)):
                    s2_st = parse_time_to_minutes(slots[j].get("startTime") or slots[j].get("start_time"))
                    s2_en = parse_time_to_minutes(slots[j].get("endTime") or slots[j].get("end_time"))
                    if max(s1_st, s2_st) < min(s1_en, s2_en):
                        raise HTTPException(
                            status_code=status.HTTP_400_BAD_REQUEST,
                            detail=f"Overlapping consultation sessions on {day_key}: '{slots[i].get('name')}' ({slots[i].get('startTime')}-{slots[i].get('endTime')}) overlaps with '{slots[j].get('name')}' ({slots[j].get('startTime')}-{slots[j].get('endTime')}). Please adjust timings.",
                        )

        # 2. Check for conflicts with existing upcoming appointments (Do NOT silently delete!)
        today_iso = ist_today().isoformat()
        upcoming_apts = (
            db.query(Appointment)
            .filter(
                Appointment.doctor_id == doctor_id,
                Appointment.date >= today_iso,
                Appointment.status.notin_(["Cancelled", "Completed"]),
            )
            .all()
        )

        detected_conflicts = []
        for apt in upcoming_apts:
            day_key = get_day_key_from_date(apt.date)
            day_conf = day_slots_val.get(day_key)
            if not day_conf or day_conf.get("enabled") is False:
                detected_conflicts.append({
                    "appointment_id": apt.id,
                    "patient_name": apt.patient_name,
                    "date": apt.date,
                    "time": apt.start_time,
                    "reason": f"Doctor marked {day_key} as unavailable.",
                })
                # Flag the appointment notes with warning
                if "[SCHEDULE CONFLICT]" not in (apt.notes or ""):
                    apt.notes = f"[SCHEDULE CONFLICT: Doctor marked {day_key} unavailable] {apt.notes or ''}".strip()
            else:
                # Check if apt.start_time falls in any active session
                apt_min = parse_time_to_minutes(apt.start_time)
                in_session = any(
                    parse_time_to_minutes(s.get("startTime") or s.get("start_time")) <= apt_min <= parse_time_to_minutes(s.get("endTime") or s.get("end_time"))
                    for s in day_conf.get("slots", [])
                )
                if not in_session and day_conf.get("slots"):
                    detected_conflicts.append({
                        "appointment_id": apt.id,
                        "patient_name": apt.patient_name,
                        "date": apt.date,
                        "time": apt.start_time,
                        "reason": f"Appointment time {apt.start_time} falls outside new working sessions.",
                    })
                    if "[SCHEDULE CONFLICT]" not in (apt.notes or ""):
                        apt.notes = f"[SCHEDULE CONFLICT: Time outside updated sessions] {apt.notes or ''}".strip()

        # Update doctor's day_slots & slot1 for compatibility
        doc.day_slots = day_slots_val
        current_slot1 = dict(doc.slot1 or {})
        current_slot1["day_slots"] = day_slots_val
        doc.slot1 = current_slot1

        # Derive active working days list
        active_days = [d for d, c in day_slots_val.items() if isinstance(c, dict) and c.get("enabled", True) and c.get("slots")]
        if active_days:
            doc.working_days = active_days

        # Log audit trail
        try:
            audit = AuditLog(
                id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}",
                user_id=current_user.id,
                username=current_user.username,
                action="DOCTOR_AVAILABILITY_UPDATE",
                resource="doctors",
                resource_id=doc.id,
                details={
                    "doctor_name": doc.name,
                    "active_days": doc.working_days,
                    "conflicts_detected": len(detected_conflicts),
                    "conflicts": detected_conflicts[:5],
                },
                created_at=datetime.utcnow(),
            )
            db.add(audit)
        except Exception:
            pass

    # Track field-by-field audit entries
    audit_entries = []
    for field, value in update_data.items():
        if field == "status" and value:
            old_val = doc.status
            doc.status = value
            if value in ["Available", "Active"]:
                doc.available = True
            elif value in ["On Leave", "Offline"]:
                doc.available = False
            if str(old_val) != str(value):
                audit_entries.append(
                    DoctorProfileAudit(
                        id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}_{field}",
                        doctor_id=doc.id,
                        modified_by_id=current_user.id,
                        modified_by_name=current_user.full_name or current_user.username,
                        user_role=current_user.role,
                        field_updated="status",
                        previous_value=str(old_val) if old_val is not None else None,
                        new_value=str(value) if value is not None else None,
                        created_at=datetime.utcnow(),
                    )
                )
        elif field == "available" and value is not None:
            old_val = doc.available
            doc.available = bool(value)
            if old_val != bool(value):
                audit_entries.append(
                    DoctorProfileAudit(
                        id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}_{field}",
                        doctor_id=doc.id,
                        modified_by_id=current_user.id,
                        modified_by_name=current_user.full_name or current_user.username,
                        user_role=current_user.role,
                        field_updated="available",
                        previous_value=str(old_val),
                        new_value=str(value),
                        created_at=datetime.utcnow(),
                    )
                )
        elif hasattr(doc, field):
            old_val = getattr(doc, field)
            s_old = str(old_val) if old_val is not None else ""
            s_new = str(value) if value is not None else ""
            if s_old != s_new:
                audit_entries.append(
                    DoctorProfileAudit(
                        id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}_{field}",
                        doctor_id=doc.id,
                        modified_by_id=current_user.id,
                        modified_by_name=current_user.full_name or current_user.username,
                        user_role=current_user.role,
                        field_updated=field,
                        previous_value=s_old[:500] if s_old else None,
                        new_value=s_new[:500] if s_new else None,
                        created_at=datetime.utcnow(),
                    )
                )
            setattr(doc, field, value)
            if isinstance(value, (list, dict)):
                from sqlalchemy.orm.attributes import flag_modified
                try:
                    flag_modified(doc, field)
                except Exception:
                    pass

    for entry in audit_entries:
        db.add(entry)

    # Sync with linked User if present
    linked_user = db.query(User).filter(User.doctor_id == doc.id).first()
    if linked_user:
        if "name" in update_data and update_data["name"]:
            linked_user.full_name = update_data["name"].strip()
        if "email" in update_data and update_data["email"]:
            linked_user.email = update_data["email"].strip().lower()
        if "phone" in update_data and update_data["phone"]:
            linked_user.phone = update_data["phone"].strip()
        if "profile_photo" in update_data and update_data["profile_photo"]:
            pass
        invalidate_deps_cache()
        fast_cache.invalidate_prefix("users")

    db.commit()
    db.refresh(doc)
    fast_cache.invalidate_prefix("doctors")
    fast_cache.invalidate_prefix("dashboard")
    return doc


@router.get("/{doctor_id}/history", response_model=List[DoctorProfileAuditResponse])
def get_doctor_profile_history(
    doctor_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Retrieve audit history of profile updates for a doctor.
    Accessible to Super Admin and the owner doctor.
    """
    if doctor_id == "me":
        doc = resolve_doctor_for_user(current_user, db)
        if not doc:
            raise HTTPException(status_code=404, detail="Doctor profile not found for current user")
        doctor_id = doc.id
    else:
        doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
        if not doc:
            raise HTTPException(status_code=404, detail=f"Doctor '{doctor_id}' not found")

    perms = get_user_permissions(current_user, db)
    is_owner = (current_user.role == "doctor" and (current_user.doctor_id == doc.id))
    can_view = (
        is_owner
        or current_user.is_super_admin
        or ("staff:view" in perms)
        or ("staff:edit" in perms)
        or (current_user.role in ("super_admin", "clinic_admin"))
    )
    if not can_view:
        raise HTTPException(status_code=403, detail="Access denied.")

    history = (
        db.query(DoctorProfileAudit)
        .filter(DoctorProfileAudit.doctor_id == doc.id)
        .order_by(DoctorProfileAudit.created_at.desc())
        .limit(100)
        .all()
    )
    return history


async def read_request_body(request: Request) -> bytes:
    """Read the raw body asynchronously so the upload endpoints themselves can be plain
    `def` functions. FastAPI runs those in its thread pool; as `async def` their
    blocking database calls stalled every other request on the server."""
    return await request.body()


@router.post("/{doctor_id}/upload-photo", response_model=DoctorResponse)
def upload_doctor_photo(
    doctor_id: str,
    body: bytes = Depends(read_request_body),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Upload or update doctor profile photograph.
    """
    if doctor_id == "me":
        doc = resolve_doctor_for_user(current_user, db)
        if not doc:
            raise HTTPException(status_code=404, detail="Doctor profile not found for current user")
        doctor_id = doc.id
    else:
        doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
        if not doc:
            raise HTTPException(status_code=404, detail=f"Doctor '{doctor_id}' not found")

    perms = get_user_permissions(current_user, db)
    is_owner = (current_user.role == "doctor" and (current_user.doctor_id == doc.id or not current_user.doctor_id))
    can_edit = is_owner or current_user.is_super_admin or ("staff:edit" in perms) or ("staff:manage" in perms) or ("*:*" in perms) or (current_user.role in ("super_admin", "clinic_admin"))
    if not can_edit:
        raise HTTPException(status_code=403, detail="Access denied.")

    photo_str = None
    try:
        data = json.loads(body)
        if isinstance(data, dict):
            photo_str = data.get("photo") or data.get("profile_photo")
        elif isinstance(data, str):
            photo_str = data
    except Exception:
        pass

    if photo_str is None:
        try:
            body_bytes = body
            if body_bytes:
                raw_text = body_bytes.decode("utf-8", errors="ignore").strip()
                if raw_text.startswith("{") and raw_text.endswith("}"):
                    import json
                    parsed = json.loads(raw_text)
                    if isinstance(parsed, dict):
                        photo_str = parsed.get("photo") or parsed.get("profile_photo")
                elif raw_text.startswith("data:image"):
                    photo_str = raw_text
                elif "photo=" in raw_text:
                    from urllib.parse import parse_qs
                    qs = parse_qs(raw_text)
                    if "photo" in qs:
                        photo_str = qs["photo"][0]
        except Exception:
            pass

    photo_str = (photo_str or "").strip()
    if not photo_str:
        raise HTTPException(status_code=400, detail="Photo payload cannot be empty.")
    if len(photo_str) > 10_000_000:
        raise HTTPException(status_code=400, detail="Image size exceeds 10MB limit.")

    old_photo = doc.profile_photo
    doc.profile_photo = photo_str

    audit = DoctorProfileAudit(
        id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}_photo",
        doctor_id=doc.id,
        modified_by_id=current_user.id,
        modified_by_name=current_user.full_name or current_user.username,
        user_role=current_user.role,
        field_updated="profile_photo",
        previous_value=old_photo[:50] if old_photo else None,
        new_value=photo_str[:50],
        created_at=datetime.utcnow(),
    )
    db.add(audit)
    db.commit()
    db.refresh(doc)
    fast_cache.invalidate_prefix("doctors")
    fast_cache.invalidate_prefix("dashboard")
    return doc


@router.post("/{doctor_id}/upload-letterhead", response_model=DoctorResponse)
def upload_doctor_letterhead(
    doctor_id: str,
    body: bytes = Depends(read_request_body),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Upload or update doctor prescription letterhead image (Base64 or URL).
    Allows doctors and admins to set unique branded letterheads per doctor.
    """
    if doctor_id == "me":
        doc = resolve_doctor_for_user(current_user, db)
        if not doc:
            raise HTTPException(status_code=404, detail="Doctor profile not found for current user")
        doctor_id = doc.id
    else:
        doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
        if not doc:
            raise HTTPException(status_code=404, detail=f"Doctor '{doctor_id}' not found")

    perms = get_user_permissions(current_user, db)
    is_owner = (current_user.role == "doctor" and (current_user.doctor_id == doc.id or not current_user.doctor_id))
    can_edit = is_owner or current_user.is_super_admin or ("staff:edit" in perms) or ("staff:manage" in perms) or ("*:*" in perms) or (current_user.role in ("super_admin", "clinic_admin"))
    if not can_edit:
        raise HTTPException(status_code=403, detail="Access denied. Only the doctor or administrators can update prescription letterheads.")

    letterhead_str = None
    try:
        body_json = json.loads(body)
        if isinstance(body_json, dict):
            letterhead_str = body_json.get("letterhead") or body_json.get("letterhead_image") or body_json.get("photo")
        elif isinstance(body_json, str):
            letterhead_str = body_json
    except Exception:
        pass

    if letterhead_str is None:
        try:
            body_bytes = body
            if body_bytes:
                raw_text = body_bytes.decode("utf-8", errors="ignore").strip()
                if raw_text.startswith("{") and raw_text.endswith("}"):
                    import json
                    parsed = json.loads(raw_text)
                    if isinstance(parsed, dict):
                        letterhead_str = parsed.get("letterhead") or parsed.get("letterhead_image")
                elif raw_text.startswith("data:image"):
                    letterhead_str = raw_text
                elif "letterhead=" in raw_text:
                    from urllib.parse import parse_qs
                    qs = parse_qs(raw_text)
                    if "letterhead" in qs:
                        letterhead_str = qs["letterhead"][0]
        except Exception:
            pass

    letterhead_str = (letterhead_str or "").strip()
    if len(letterhead_str) > 15_000_000:
        raise HTTPException(status_code=400, detail="Letterhead image size exceeds 15MB limit.")

    old_letterhead = doc.letterhead_image
    doc.letterhead_image = letterhead_str if letterhead_str else None

    audit = DoctorProfileAudit(
        id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}_letterhead",
        doctor_id=doc.id,
        modified_by_id=current_user.id,
        modified_by_name=current_user.full_name or current_user.username,
        user_role=current_user.role,
        field_updated="letterhead_image",
        previous_value="[custom image present]" if old_letterhead else "None (default template)",
        new_value="[custom image set]" if letterhead_str else "None (reverted to default)",
        created_at=datetime.utcnow(),
    )
    db.add(audit)
    db.commit()
    db.refresh(doc)
    fast_cache.invalidate_prefix("doctors")
    fast_cache.invalidate_prefix("dashboard")
    return doc


@router.delete("/{doctor_id}/letterhead", response_model=DoctorResponse)
def remove_doctor_letterhead(
    doctor_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Remove doctor's custom prescription letterhead and revert to the default normal one.
    """
    if doctor_id == "me":
        doc = resolve_doctor_for_user(current_user, db)
        if not doc:
            raise HTTPException(status_code=404, detail="Doctor profile not found for current user")
        doctor_id = doc.id
    else:
        doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
        if not doc:
            raise HTTPException(status_code=404, detail=f"Doctor '{doctor_id}' not found")

    perms = get_user_permissions(current_user, db)
    is_owner = (current_user.role == "doctor" and current_user.doctor_id == doc.id)
    can_edit = is_owner or current_user.is_super_admin or ("staff:edit" in perms) or (current_user.role in ("super_admin", "clinic_admin"))
    if not can_edit:
        raise HTTPException(status_code=403, detail="Access denied.")

    old_letterhead = doc.letterhead_image
    doc.letterhead_image = None

    audit = DoctorProfileAudit(
        id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}_letterhead_rm",
        doctor_id=doc.id,
        modified_by_id=current_user.id,
        modified_by_name=current_user.full_name or current_user.username,
        user_role=current_user.role,
        field_updated="letterhead_image",
        previous_value="[custom image present]" if old_letterhead else "None",
        new_value="None (reverted to default)",
        created_at=datetime.utcnow(),
    )
    db.add(audit)
    db.commit()
    db.refresh(doc)
    fast_cache.invalidate_prefix("doctors")
    fast_cache.invalidate_prefix("dashboard")
    return doc


@router.post("/{doctor_id}/documents", response_model=DoctorResponse)
def add_doctor_document(
    doctor_id: str,
    payload: UploadDocumentPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Record or upload a professional document/certificate for a doctor.
    """
    if doctor_id == "me":
        doc = resolve_doctor_for_user(current_user, db)
        if not doc:
            raise HTTPException(status_code=404, detail="Doctor profile not found for current user")
        doctor_id = doc.id
    else:
        doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
        if not doc:
            raise HTTPException(status_code=404, detail=f"Doctor '{doctor_id}' not found")

    perms = get_user_permissions(current_user, db)
    is_owner = (current_user.role == "doctor" and current_user.doctor_id == doc.id)
    can_edit = is_owner or current_user.is_super_admin or ("staff:edit" in perms) or (current_user.role in ("super_admin", "clinic_admin"))
    if not can_edit:
        raise HTTPException(status_code=403, detail="Access denied.")

    docs_list = list(doc.documents or [])
    doc_id = f"DOCU_{int(datetime.utcnow().timestamp())}_{len(docs_list)+1}"
    docs_list.append({
        "id": doc_id,
        "title": payload.title,
        "type": payload.type,
        "url": payload.url,
        "uploaded_at": datetime.utcnow().isoformat(),
        "uploaded_by": current_user.full_name or current_user.username,
    })
    doc.documents = docs_list

    audit = DoctorProfileAudit(
        id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}_document",
        doctor_id=doc.id,
        modified_by_id=current_user.id,
        modified_by_name=current_user.full_name or current_user.username,
        user_role=current_user.role,
        field_updated="documents",
        previous_value=None,
        new_value=f"Added: {payload.title} ({payload.type})",
        created_at=datetime.utcnow(),
    )
    db.add(audit)
    db.commit()
    db.refresh(doc)
    fast_cache.invalidate_prefix("doctors")
    return doc


@router.put("/{doctor_id}/account-status", response_model=DoctorResponse)
def set_doctor_account_status(
    doctor_id: str,
    payload: AccountStatusPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("staff:manage")),
):
    """
    Super Admin endpoint to activate or deactivate a doctor and their linked user account.
    """
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail=f"Doctor '{doctor_id}' not found")

    old_status = doc.status
    doc.status = payload.status
    doc.available = (payload.status == "Active")

    linked_user = db.query(User).filter(User.doctor_id == doc.id).first()
    if linked_user:
        linked_user.is_active = (payload.status == "Active")

    audit = DoctorProfileAudit(
        id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}_account_status",
        doctor_id=doc.id,
        modified_by_id=current_user.id,
        modified_by_name=current_user.full_name or current_user.username,
        user_role=current_user.role,
        field_updated="status",
        previous_value=old_status,
        new_value=payload.status,
        created_at=datetime.utcnow(),
    )
    db.add(audit)
    db.commit()
    db.refresh(doc)
    fast_cache.invalidate_prefix("doctors")
    fast_cache.invalidate_prefix("users")
    fast_cache.invalidate_prefix("dashboard")
    return doc


@router.delete("/{doctor_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_doctor(
    doctor_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("staff:delete")),
):
    """
    Remove a doctor from registry.
    """
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Doctor with ID '{doctor_id}' not found",
        )
    db.delete(doc)
    db.commit()
    fast_cache.invalidate_prefix("doctors")
    fast_cache.invalidate_prefix("dashboard")
    return None

