from typing import List, Optional, Union
from datetime import datetime, date, timezone, timedelta
import re
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_, func

from app.db.session import get_db
from app.models.patient import Patient
from app.models.doctor import Doctor
from app.models.appointment import Appointment
from app.models.consultation import Consultation
from app.models.billing import Invoice, Payment
from app.models.pharmacy import DispensingRecord
from app.models.auth import User
from app.api.deps import get_current_user, get_user_permissions, require_permission
from app.schemas.patient import PatientCreate, PatientUpdate, PatientResponse, PatientRecordResponse
from app.core.cache import fast_cache
from app.core.age import months_still_apply

router = APIRouter()


def generate_daily_patient_id(db: Session, target_date: Optional[Union[str, date, datetime]] = None) -> str:
    """
    Generate unique sequential Patient UHID with meaningful date and daily serial number.
    Format: UHID-YYYYMMDD-001 (e.g., UHID-20261112-001, UHID-20261112-002).
    Serial number resets to 001 every single day.
    """
    # Use Indian Standard Time (IST, UTC+5:30) as clinic operational timezone
    tz_ist = timezone(timedelta(hours=5, minutes=30))

    if target_date is None:
        date_part = datetime.now(tz_ist).strftime("%Y%m%d")
    elif isinstance(target_date, (datetime, date)):
        date_part = target_date.strftime("%Y%m%d")
    elif isinstance(target_date, str):
        cleaned = target_date.strip().replace("-", "").replace("/", "")
        if len(cleaned) == 8 and cleaned.isdigit():
            date_part = cleaned
        else:
            try:
                d_obj = datetime.strptime(target_date.strip()[:10], "%Y-%m-%d")
                date_part = d_obj.strftime("%Y%m%d")
            except Exception:
                date_part = datetime.now(tz_ist).strftime("%Y%m%d")
    else:
        date_part = datetime.now(tz_ist).strftime("%Y%m%d")

    prefix = f"UHID-{date_part}-"
    existing_records = db.query(Patient.id).filter(Patient.id.like(f"{prefix}%")).all()
    max_seq = 0
    for (p_id,) in existing_records:
        if p_id and p_id.startswith(prefix):
            suffix = p_id[len(prefix):]
            try:
                seq = int(suffix.split("-")[0])
                if seq > max_seq:
                    max_seq = seq
            except (ValueError, IndexError):
                pass

    next_seq = max_seq + 1
    candidate = f"{prefix}{next_seq:03d}"
    while db.query(Patient).filter(Patient.id == candidate).first():
        next_seq += 1
        candidate = f"{prefix}{next_seq:03d}"

    return candidate


def _filter_patients_by_doctor(query, db: Session, doc_id: Optional[str], doc_name: Optional[str]):
    """
    Filter patient query to only include patients who have consulted with the specified doctor
    across Patient records, Appointments, Consultations, and Invoices.
    """
    clean_name = re.sub(r"^dr\.?\s*", "", doc_name or "", flags=re.IGNORECASE).strip()

    matching_ids = set()
    matching_names = set()

    # 1. Appointments with this doctor
    apt_q = db.query(Appointment.patient_id, Appointment.patient_name)
    if doc_id and clean_name:
        apt_q = apt_q.filter(or_(Appointment.doctor_id == doc_id, Appointment.doctor_name.ilike(f"%{clean_name}%")))
    elif doc_id:
        apt_q = apt_q.filter(Appointment.doctor_id == doc_id)
    elif clean_name:
        apt_q = apt_q.filter(Appointment.doctor_name.ilike(f"%{clean_name}%"))

    for p_id, p_name in apt_q.all():
        if p_id:
            matching_ids.add(p_id)
        if p_name:
            matching_names.add(p_name.strip().lower())

    # 2. Consultations with this doctor
    c_q = db.query(Consultation.patient_id, Consultation.patient_name)
    if doc_id and clean_name:
        c_q = c_q.filter(or_(Consultation.doctor_id == doc_id, Consultation.doctor_name.ilike(f"%{clean_name}%")))
    elif doc_id:
        c_q = c_q.filter(Consultation.doctor_id == doc_id)
    elif clean_name:
        c_q = c_q.filter(Consultation.doctor_name.ilike(f"%{clean_name}%"))

    for p_id, p_name in c_q.all():
        if p_id:
            matching_ids.add(p_id)
        if p_name:
            matching_names.add(p_name.strip().lower())

    # 3. Invoices with this doctor
    inv_q = db.query(Invoice.patient_id, Invoice.patient_name)
    if doc_id and clean_name:
        inv_q = inv_q.filter(or_(Invoice.doctor_id == doc_id, Invoice.doctor_name.ilike(f"%{clean_name}%")))
    elif doc_id:
        inv_q = inv_q.filter(Invoice.doctor_id == doc_id)
    elif clean_name:
        inv_q = inv_q.filter(Invoice.doctor_name.ilike(f"%{clean_name}%"))

    for p_id, p_name in inv_q.all():
        if p_id:
            matching_ids.add(p_id)
        if p_name:
            matching_names.add(p_name.strip().lower())

    doc_filters = []
    if clean_name:
        doc_filters.append(Patient.doctor.ilike(f"%{clean_name}%"))
    if doc_id:
        doc_filters.append(Patient.doctor.ilike(f"%{doc_id}%"))
    if matching_ids:
        doc_filters.append(Patient.id.in_(list(matching_ids)))
    if matching_names:
        doc_filters.append(func.lower(Patient.name).in_(list(matching_names)))

    if doc_filters:
        return query.filter(or_(*doc_filters))
    return query.filter(Patient.id == "__none__")


@router.get("", response_model=List[PatientResponse])
@router.get("/", response_model=List[PatientResponse])
def get_patients(
    response: Response,
    search: Optional[str] = Query(None, description="Search by name, mobile, UHID, doctor, or department"),
    doctor: Optional[str] = Query(None, description="Filter by consulting doctor"),
    department: Optional[str] = Query(None, description="Filter by department/specialty"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    with_total: bool = Query(False, description="Also return the number of matching patients in the X-Total-Count header"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patients:view")),
):
    """
    List registered patients with search, filtering and pagination (newest first).
    For Doctor role: Automatically restricts visibility to only patients who have consulted with this doctor.
    Each row is one UHID. Patients who share a name and phone (e.g. family members) are
    all listed, because they are different people.
    """
    is_doctor_role = (current_user.role or "").lower() == "doctor" and not current_user.is_super_admin
    user_doctor_id = current_user.doctor_id or ""

    cache_key = f"patients:list:{current_user.id}:{current_user.role}:{user_doctor_id}:{search}:{doctor}:{department}:{limit}:{offset}:{with_total}"
    cached = fast_cache.get(cache_key)
    if cached is not None:
        patients, total = cached
        if with_total:
            response.headers["X-Total-Count"] = str(total)
        return patients

    query = db.query(Patient)

    # Doctor Role Isolation: Strictly restrict to patients who consulted with this doctor
    if is_doctor_role:
        target_doc_id = current_user.doctor_id
        target_doc_name = current_user.full_name or current_user.username
        if not target_doc_id and target_doc_name:
            doc_obj = db.query(Doctor).filter(
                or_(
                    Doctor.email.ilike(current_user.email or "__none__"),
                    Doctor.name.ilike(f"%{target_doc_name}%"),
                )
            ).first()
            if doc_obj:
                target_doc_id = doc_obj.id
                target_doc_name = doc_obj.name
        query = _filter_patients_by_doctor(query, db, target_doc_id, target_doc_name)
    elif doctor:
        doc_obj = db.query(Doctor).filter(
            or_(
                Doctor.id == doctor,
                Doctor.name.ilike(f"%{doctor}%"),
            )
        ).first()
        d_id = doc_obj.id if doc_obj else doctor
        d_name = doc_obj.name if doc_obj else doctor
        query = _filter_patients_by_doctor(query, db, d_id, d_name)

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

    if department:
        query = query.filter(Patient.type.ilike(f"%{department}%"))

    # Stable order (id breaks ties) so offset pages never repeat or skip a patient.
    patients = query.order_by(Patient.created_at.desc(), Patient.id.desc()).offset(offset).limit(limit).all()
    total = None
    if with_total:
        # Skip the extra COUNT round trip when this page already shows the last rows.
        total = offset + len(patients) if len(patients) < limit else query.order_by(None).count()
        response.headers["X-Total-Count"] = str(total)

    fast_cache.set(cache_key, (patients, total))
    return patients


@router.get("/{patient_id}", response_model=PatientResponse)
def get_patient_by_id(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patients:view")),
):
    """
    Retrieve single patient details by UHID.
    For Doctor role: Verifies that patient has consulted with this doctor.
    """
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with UHID '{patient_id}' not found",
        )

    # Doctor role isolation check
    is_doctor_role = (current_user.role or "").lower() == "doctor" and not current_user.is_super_admin
    if is_doctor_role:
        target_doc_id = current_user.doctor_id
        target_doc_name = current_user.full_name or current_user.username
        if not target_doc_id and target_doc_name:
            doc_obj = db.query(Doctor).filter(
                or_(
                    Doctor.email.ilike(current_user.email or "__none__"),
                    Doctor.name.ilike(f"%{target_doc_name}%"),
                )
            ).first()
            if doc_obj:
                target_doc_id = doc_obj.id
                target_doc_name = doc_obj.name

        allowed_q = _filter_patients_by_doctor(db.query(Patient).filter(Patient.id == patient_id), db, target_doc_id, target_doc_name)
        if not allowed_q.first():
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access restricted: You may only view patient records of patients who have consulted with you.",
            )

    return patient


@router.get("/{patient_id}/record", response_model=PatientRecordResponse)
def get_patient_record(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patients:view")),
):
    """
    One patient's profile, appointments and consultations, newest first. Records are
    matched by UHID only. Consultation details (diagnosis, prescriptions) are included
    only for users who may view consultations.
    """
    # Same existence and doctor-isolation checks as the profile itself.
    patient = get_patient_by_id(patient_id, db, current_user)

    appointments = (
        db.query(Appointment)
        .filter(Appointment.patient_id == patient_id)
        .order_by(Appointment.date.desc(), Appointment.start_minutes.desc())
        .all()
    )

    perms = [] if current_user.is_super_admin else get_user_permissions(current_user, db)
    clinical = current_user.is_super_admin or any(
        code in perms for code in ("*:*", "consultations:view", "consultations:manage", "consultations:*")
    )
    consultations = []
    if clinical:
        consultations = (
            db.query(Consultation)
            .filter(Consultation.patient_id == patient_id)
            .order_by(Consultation.created_at.desc())
            .all()
        )

    return {
        "patient": patient,
        "appointments": appointments,
        "consultations": consultations,
        "clinical_access": clinical,
    }


@router.post("/", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
def create_patient(
    payload: PatientCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patients:create")),
):
    """
    Register a new patient and generate sequential UHID with meaningful date and daily serial number.
    Format: UHID-YYYYMMDD-001 (resets to 001 every single day).
    """
    patient_id = payload.id
    # If no ID provided or if an old legacy/random format was supplied, generate new daily UHID
    if not patient_id or not re.match(r"^UHID-\d{8}-\d{3,}$", patient_id):
        patient_id = generate_daily_patient_id(db)

    existing = db.query(Patient).filter(Patient.id == patient_id).first()
    if existing:
        patient_id = generate_daily_patient_id(db)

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

    # A new age in years replaces an age recorded in months.
    if "age" in update_data and "age_months" not in update_data:
        if months_still_apply(update_data["age"], patient.age_months):
            del update_data["age"]
        else:
            update_data["age_months"] = None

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
    current_user: User = Depends(get_current_user),
):
    """
    Delete patient record by UHID or ID from database.
    Authorizes doctors, clinic admins, super admins, and receptionists.
    Also cascades cleanup of appointments, consultations, invoices, and dispensing records.
    """
    allowed_roles = {"doctor", "clinic_admin", "super_admin", "receptionist"}
    user_perms = get_user_permissions(current_user, db) if not current_user.is_super_admin else ["*:*"]

    can_delete = (
        current_user.is_super_admin
        or current_user.role in allowed_roles
        or "patients:delete" in user_perms
        or "patients:manage" in user_perms
        or "*:*" in user_perms
    )
    if not can_delete:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. You do not have permission to delete patient records.",
        )

    pid_clean = patient_id.strip()
    patient = db.query(Patient).filter(
        (Patient.id == pid_clean) | (Patient.id.ilike(pid_clean))
    ).first()

    # No lookup by name: names aren't unique (two patients can share one), and
    # this endpoint permanently deletes data.
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with identifier '{patient_id}' not found in database",
        )

    patient_name = patient.name
    actual_pid = patient.id

    def owned_by_patient(model, *id_columns):
        """
        Rows belonging to this patient: matched by patient id. The name is used only
        for legacy rows that carry no patient id at all, so another patient with the
        same name is never touched.
        """
        id_match = or_(*[col == actual_pid for col in id_columns], *[col.ilike(actual_pid) for col in id_columns])
        no_id = and_(*[or_(col.is_(None), col == "", col == "WALK-IN") for col in id_columns])
        return or_(id_match, and_(no_id, model.patient_name == patient_name))

    # 1. Clean up associated appointments
    try:
        db.query(Appointment).filter(
            owned_by_patient(Appointment, Appointment.patient_id)
        ).delete(synchronize_session=False)
    except Exception as e:
        print(f"Warning: could not delete appointments for patient {actual_pid}: {e}")

    # 2. Clean up associated consultations
    try:
        db.query(Consultation).filter(
            owned_by_patient(Consultation, Consultation.patient_id, Consultation.patient_uhid)
        ).delete(synchronize_session=False)
    except Exception as e:
        print(f"Warning: could not delete consultations for patient {actual_pid}: {e}")

    # 3. Clean up associated invoices & payments
    try:
        db.query(Payment).filter(
            owned_by_patient(Payment, Payment.patient_id)
        ).delete(synchronize_session=False)
        db.query(Invoice).filter(
            owned_by_patient(Invoice, Invoice.patient_id)
        ).delete(synchronize_session=False)
    except Exception as e:
        print(f"Warning: could not delete invoices/payments for patient {actual_pid}: {e}")

    # 4. Clean up associated dispensing records
    try:
        db.query(DispensingRecord).filter(
            owned_by_patient(DispensingRecord, DispensingRecord.patient_id)
        ).delete(synchronize_session=False)
    except Exception as e:
        print(f"Warning: could not delete dispensing records for patient {actual_pid}: {e}")

    # 5. Delete patient record
    db.delete(patient)
    db.commit()

    fast_cache.invalidate_prefix("patients")
    fast_cache.invalidate_prefix("dashboard")
    fast_cache.invalidate_prefix("appointments")
    fast_cache.invalidate_prefix("consultations")

    return {
        "success": True,
        "message": f"Patient '{patient_name}' ({actual_pid}) deleted successfully from database",
        "id": actual_pid,
    }

