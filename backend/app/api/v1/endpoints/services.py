from typing import List, Optional, Any
from datetime import datetime
import json
import re
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_, desc

from app.db.session import get_db
from app.models.service import ClinicalService, ClinicalServiceCategory, ServiceAuditLog
from app.models.billing import Invoice
from app.models.appointment import Appointment
from app.models.auth import User
from app.api.deps import require_permission, get_current_user
from app.schemas.service import (
    ClinicalServiceCreate,
    ClinicalServiceUpdate,
    ClinicalServiceResponse,
    ClinicalServiceCategoryCreate,
    ClinicalServiceCategoryResponse,
    ServiceAuditLogResponse,
)

router = APIRouter()


def _get_user_display_name(user: Optional[User]) -> str:
    if not user:
        return "Super Admin"
    return user.full_name or user.name or user.username or "Super Admin"


def _generate_service_id(db: Session) -> str:
    """Generate next available service ID e.g. SRV-109."""
    all_services = db.query(ClinicalService.id).all()
    max_num = 100
    for (s_id,) in all_services:
        if s_id and s_id.startswith("SRV-"):
            m = re.search(r"SRV-(\d+)", s_id)
            if m:
                num = int(m.group(1))
                if num > max_num:
                    max_num = num
    return f"SRV-{max_num + 1}"


def _format_service_response(service: ClinicalService, include_logs: bool = False, db: Optional[Session] = None) -> dict:
    resp = {
        "id": service.id,
        "code": service.service_code or service.id,
        "service_code": service.service_code or service.id,
        "name": service.name,
        "category": service.category,
        "department": service.department or "General",
        "specialty": service.department or "General",
        "duration_minutes": service.duration_minutes or 30,
        "duration": f"{service.duration_minutes or 30} mins",
        "price": float(service.price or 0.0),
        "additional_charges": float(service.additional_charges or 0.0),
        "tax_percent": float(service.tax_percent or 18.0),
        "final_price": service.final_price,
        "description": service.description,
        "detailed_description": service.detailed_description,
        "is_active": service.is_active if service.is_active is not None else True,
        "is_archived": service.is_archived if service.is_archived is not None else False,
        "availability": service.availability or "All Working Days",
        "booking_available": service.booking_available if service.booking_available is not None else True,
        "applicable_patient_type": service.applicable_patient_type or "All Patients",
        "preparation_instructions": service.preparation_instructions,
        "post_procedure_instructions": service.post_procedure_instructions,
        "clinical_notes": service.clinical_notes,
        "created_at": service.created_at,
        "updated_at": service.updated_at,
        "created_by": service.created_by or "Super Admin",
        "updated_by": service.updated_by or "Super Admin",
        "audit_logs": [],
    }

    if include_logs and db is not None:
        logs = db.query(ServiceAuditLog).filter(
            ServiceAuditLog.service_id == service.id
        ).order_by(desc(ServiceAuditLog.timestamp)).limit(20).all()
        resp["audit_logs"] = [
            {
                "id": log.id,
                "service_id": log.service_id,
                "service_name": log.service_name,
                "action": log.action,
                "changed_by": log.changed_by,
                "timestamp": log.timestamp,
                "details": log.details,
                "old_values": log.old_values,
                "new_values": log.new_values,
            }
            for log in logs
        ]

    return resp


# -------------------------------------------------------------
# CATEGORY MANAGEMENT ENDPOINTS
# -------------------------------------------------------------

@router.get("/categories", response_model=List[ClinicalServiceCategoryResponse])
def get_service_categories(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("services:view")),
):
    """
    List all clinical service categories.
    """
    cats = db.query(ClinicalServiceCategory).order_by(ClinicalServiceCategory.name.asc()).all()
    
    # Also discover any distinct categories used in existing clinical services
    used_categories = db.query(ClinicalService.category).distinct().all()
    existing_cat_names = {c.name.lower() for c in cats}
    
    for (uc,) in used_categories:
        if uc and uc.strip().lower() not in existing_cat_names:
            new_cat = ClinicalServiceCategory(
                name=uc.strip(),
                description=f"{uc.strip()} Services & Treatments",
                is_active=True,
                created_by="System Migration",
            )
            db.add(new_cat)
            cats.append(new_cat)
            existing_cat_names.add(uc.strip().lower())
    
    try:
        db.commit()
    except Exception:
        db.rollback()

    return sorted(cats, key=lambda c: c.name)


@router.post("/categories", response_model=ClinicalServiceCategoryResponse, status_code=status.HTTP_201_CREATED)
def create_service_category(
    payload: ClinicalServiceCategoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("services:create")),
):
    """
    Super Admin: Add a new dynamic clinical service category.
    """
    cat_name = payload.name.strip()
    existing = db.query(ClinicalServiceCategory).filter(
        ClinicalServiceCategory.name.ilike(cat_name)
    ).first()
    if existing:
        return existing

    category = ClinicalServiceCategory(
        name=cat_name,
        description=payload.description or f"{cat_name} category for clinical services",
        is_active=payload.is_active if payload.is_active is not None else True,
        created_by=_get_user_display_name(current_user),
    )
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


# -------------------------------------------------------------
# CLINICAL SERVICES CRUD ENDPOINTS
# -------------------------------------------------------------

@router.get("", response_model=List[ClinicalServiceResponse], include_in_schema=False)
@router.get("/", response_model=List[ClinicalServiceResponse])
def get_services(
    category: Optional[str] = Query(None, description="Filter by category"),
    department: Optional[str] = Query(None, description="Filter by department"),
    status: Optional[str] = Query("all", description="Status filter: all, active, inactive, archived"),
    search: Optional[str] = Query(None, description="Search query by name, code or description"),
    include_archived: bool = Query(False, description="Whether to include archived services"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("services:view")),
):
    """
    List all clinical services and procedural packages with filtering.
    """
    query = db.query(ClinicalService)

    # Filter archived
    if not include_archived and status != "archived":
        query = query.filter(or_(ClinicalService.is_archived == False, ClinicalService.is_archived.is_(None)))

    # Filter status
    if status == "active":
        query = query.filter(ClinicalService.is_active == True, ClinicalService.is_archived == False)
    elif status == "inactive":
        query = query.filter(ClinicalService.is_active == False, ClinicalService.is_archived == False)
    elif status == "archived":
        query = query.filter(ClinicalService.is_archived == True)

    # Filter category
    if category and category != "All" and category != "ALL":
        query = query.filter(ClinicalService.category.ilike(category))

    # Filter department
    if department and department != "All":
        query = query.filter(ClinicalService.department.ilike(f"%{department}%"))

    # Search filter
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                ClinicalService.name.ilike(term),
                ClinicalService.service_code.ilike(term),
                ClinicalService.id.ilike(term),
                ClinicalService.description.ilike(term),
                ClinicalService.department.ilike(term),
                ClinicalService.category.ilike(term),
            )
        )

    services = query.order_by(ClinicalService.name.asc()).all()
    return [_format_service_response(s) for s in services]


@router.post("/", response_model=ClinicalServiceResponse, status_code=status.HTTP_201_CREATED)
def create_service(
    payload: ClinicalServiceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("services:create")),
):
    """
    Super Admin: Add a new clinical service / procedure.
    """
    user_name = _get_user_display_name(current_user)

    srv_id = (payload.id or "").strip()
    if not srv_id:
        srv_id = _generate_service_id(db)

    # Check if ID already exists
    existing = db.query(ClinicalService).filter(ClinicalService.id == srv_id).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Service ID '{srv_id}' already exists."
        )

    service_code = (payload.service_code or "").strip() or srv_id
    cat_name = (payload.category or "Consultation").strip()

    # Automatically ensure category is registered
    existing_cat = db.query(ClinicalServiceCategory).filter(
        ClinicalServiceCategory.name.ilike(cat_name)
    ).first()
    if not existing_cat:
        db.add(ClinicalServiceCategory(
            name=cat_name,
            description=f"{cat_name} services",
            is_active=True,
            created_by=user_name,
        ))

    service = ClinicalService(
        id=srv_id,
        service_code=service_code,
        name=payload.name.strip(),
        category=cat_name,
        department=(payload.department or "General").strip(),
        duration_minutes=payload.duration_minutes or 30,
        price=float(payload.price or 0.0),
        additional_charges=float(payload.additional_charges or 0.0),
        tax_percent=float(payload.tax_percent or 18.0),
        description=payload.description,
        detailed_description=payload.detailed_description,
        is_active=payload.is_active if payload.is_active is not None else True,
        is_archived=False,
        availability=payload.availability or "All Working Days",
        booking_available=payload.booking_available if payload.booking_available is not None else True,
        applicable_patient_type=payload.applicable_patient_type or "All Patients",
        preparation_instructions=payload.preparation_instructions,
        post_procedure_instructions=payload.post_procedure_instructions,
        clinical_notes=payload.clinical_notes,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
        created_by=user_name,
        updated_by=user_name,
    )
    db.add(service)

    # Create audit log
    audit_entry = ServiceAuditLog(
        service_id=srv_id,
        service_name=service.name,
        action="CREATE",
        changed_by=user_name,
        timestamp=datetime.utcnow(),
        details=f"Service '{service.name}' ({srv_id}) created with base price ₹{service.price} by {user_name}.",
        new_values={
            "name": service.name,
            "category": service.category,
            "department": service.department,
            "price": service.price,
            "additional_charges": service.additional_charges,
            "duration_minutes": service.duration_minutes,
            "is_active": service.is_active,
        },
    )
    db.add(audit_entry)

    db.commit()
    db.refresh(service)
    return _format_service_response(service, include_logs=True, db=db)


@router.get("/{service_id}", response_model=ClinicalServiceResponse)
def get_service_by_id(
    service_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("services:view")),
):
    """
    Get full clinical service details and change history.
    """
    service = db.query(ClinicalService).filter(
        or_(ClinicalService.id == service_id, ClinicalService.service_code == service_id)
    ).first()
    if not service:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Clinical service '{service_id}' not found."
        )
    return _format_service_response(service, include_logs=True, db=db)


@router.put("/{service_id}", response_model=ClinicalServiceResponse)
def update_service(
    service_id: str,
    payload: ClinicalServiceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("services:edit")),
):
    """
    Super Admin: Update clinical service details, pricing, duration, rules, etc.
    """
    user_name = _get_user_display_name(current_user)

    service = db.query(ClinicalService).filter(
        or_(ClinicalService.id == service_id, ClinicalService.service_code == service_id)
    ).first()
    if not service:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Clinical service '{service_id}' not found."
        )

    # Track old values for audit
    old_vals = {
        "name": service.name,
        "category": service.category,
        "department": service.department,
        "price": service.price,
        "additional_charges": service.additional_charges,
        "tax_percent": service.tax_percent,
        "duration_minutes": service.duration_minutes,
        "is_active": service.is_active,
        "is_archived": service.is_archived,
        "availability": service.availability,
        "booking_available": service.booking_available,
        "applicable_patient_type": service.applicable_patient_type,
    }

    changes_desc = []
    new_vals = {}

    update_data = payload.dict(exclude_unset=True)
    for field, new_val in update_data.items():
        if new_val is not None and hasattr(service, field):
            old_val = getattr(service, field)
            if old_val != new_val:
                setattr(service, field, new_val)
                new_vals[field] = new_val
                changes_desc.append(f"{field}: '{old_val}' -> '{new_val}'")

    if changes_desc:
        service.updated_at = datetime.utcnow()
        service.updated_by = user_name

        audit_entry = ServiceAuditLog(
            service_id=service.id,
            service_name=service.name,
            action="UPDATE",
            changed_by=user_name,
            timestamp=datetime.utcnow(),
            details=f"Updated by {user_name}: {', '.join(changes_desc[:5])}",
            old_values=old_vals,
            new_values=new_vals,
        )
        db.add(audit_entry)

        db.commit()
        db.refresh(service)

    return _format_service_response(service, include_logs=True, db=db)


@router.post("/{service_id}/toggle-active", response_model=ClinicalServiceResponse)
def toggle_service_active(
    service_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("services:edit")),
):
    """
    Super Admin: Toggle active / inactive status of a clinical service.
    """
    user_name = _get_user_display_name(current_user)

    service = db.query(ClinicalService).filter(
        or_(ClinicalService.id == service_id, ClinicalService.service_code == service_id)
    ).first()
    if not service:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Clinical service '{service_id}' not found."
        )

    old_status = service.is_active
    new_status = not bool(old_status)
    service.is_active = new_status
    service.updated_at = datetime.utcnow()
    service.updated_by = user_name

    action = "ACTIVATE" if new_status else "DEACTIVATE"
    status_label = "Active" if new_status else "Inactive"

    audit_entry = ServiceAuditLog(
        service_id=service.id,
        service_name=service.name,
        action=action,
        changed_by=user_name,
        timestamp=datetime.utcnow(),
        details=f"Service '{service.name}' marked {status_label} by {user_name}.",
        old_values={"is_active": old_status},
        new_values={"is_active": new_status},
    )
    db.add(audit_entry)

    db.commit()
    db.refresh(service)
    return _format_service_response(service, include_logs=True, db=db)


@router.post("/{service_id}/archive", response_model=ClinicalServiceResponse)
def archive_service(
    service_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("services:delete")),
):
    """
    Super Admin: Soft-delete / archive a clinical service to safeguard historical records.
    """
    user_name = _get_user_display_name(current_user)

    service = db.query(ClinicalService).filter(
        or_(ClinicalService.id == service_id, ClinicalService.service_code == service_id)
    ).first()
    if not service:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Clinical service '{service_id}' not found."
        )

    service.is_archived = True
    service.is_active = False
    service.updated_at = datetime.utcnow()
    service.updated_by = user_name

    audit_entry = ServiceAuditLog(
        service_id=service.id,
        service_name=service.name,
        action="ARCHIVE",
        changed_by=user_name,
        timestamp=datetime.utcnow(),
        details=f"Service '{service.name}' archived by {user_name}. Safely hidden from active selection.",
        old_values={"is_archived": False, "is_active": service.is_active},
        new_values={"is_archived": True, "is_active": False},
    )
    db.add(audit_entry)

    db.commit()
    db.refresh(service)
    return _format_service_response(service, include_logs=True, db=db)


@router.post("/{service_id}/restore", response_model=ClinicalServiceResponse)
def restore_service(
    service_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("services:edit")),
):
    """
    Super Admin: Restore an archived clinical service back to active catalogue.
    """
    user_name = _get_user_display_name(current_user)

    service = db.query(ClinicalService).filter(
        or_(ClinicalService.id == service_id, ClinicalService.service_code == service_id)
    ).first()
    if not service:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Clinical service '{service_id}' not found."
        )

    service.is_archived = False
    service.is_active = True
    service.updated_at = datetime.utcnow()
    service.updated_by = user_name

    audit_entry = ServiceAuditLog(
        service_id=service.id,
        service_name=service.name,
        action="RESTORE",
        changed_by=user_name,
        timestamp=datetime.utcnow(),
        details=f"Service '{service.name}' restored to active catalogue by {user_name}.",
        old_values={"is_archived": True, "is_active": False},
        new_values={"is_archived": False, "is_active": True},
    )
    db.add(audit_entry)

    db.commit()
    db.refresh(service)
    return _format_service_response(service, include_logs=True, db=db)


@router.delete("/{service_id}")
def delete_service(
    service_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("services:delete")),
):
    """
    Super Admin: Delete or safely archive a clinical service.
    Protects clinical data integrity: If service was billed in any invoice, it is archived instead.
    """
    user_name = _get_user_display_name(current_user)

    service = db.query(ClinicalService).filter(
        or_(ClinicalService.id == service_id, ClinicalService.service_code == service_id)
    ).first()
    if not service:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Clinical service '{service_id}' not found."
        )

    # Check if referenced in historical invoices
    has_invoice_usage = False
    invoices = db.query(Invoice).all()
    for inv in invoices:
        items = inv.items or []
        for it in items:
            if isinstance(it, dict) and (it.get("id") == service.id or it.get("serviceCode") == service.id or it.get("description") == service.name):
                has_invoice_usage = True
                break
        if has_invoice_usage:
            break

    if has_invoice_usage:
        # Protect integrity by archiving instead of breaking invoice references
        service.is_archived = True
        service.is_active = False
        service.updated_at = datetime.utcnow()
        service.updated_by = user_name

        audit_entry = ServiceAuditLog(
            service_id=service.id,
            service_name=service.name,
            action="ARCHIVE",
            changed_by=user_name,
            timestamp=datetime.utcnow(),
            details=f"Service '{service.name}' was safely archived because it is referenced in past patient invoices.",
            old_values={"is_archived": False, "is_active": True},
            new_values={"is_archived": True, "is_active": False},
        )
        db.add(audit_entry)
        db.commit()
        return {
            "status": "archived",
            "action": "ARCHIVE",
            "message": f"Service '{service.name}' has historical patient invoices and was safely archived rather than deleted.",
            "service": _format_service_response(service),
        }
    else:
        # Unused service - safe to delete permanently
        s_id = service.id
        s_name = service.name
        db.delete(service)

        audit_entry = ServiceAuditLog(
            service_id=s_id,
            service_name=s_name,
            action="DELETE",
            changed_by=user_name,
            timestamp=datetime.utcnow(),
            details=f"Service '{s_name}' ({s_id}) permanently deleted by {user_name}.",
        )
        db.add(audit_entry)
        db.commit()
        return {
            "status": "deleted",
            "action": "DELETE",
            "message": f"Clinical service '{s_name}' ({s_id}) was permanently deleted.",
        }


@router.get("/{service_id}/audit-logs", response_model=List[ServiceAuditLogResponse])
def get_service_audit_history(
    service_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("services:view")),
):
    """
    Get full chronological change history for a clinical service.
    """
    logs = db.query(ServiceAuditLog).filter(
        ServiceAuditLog.service_id == service_id
    ).order_by(desc(ServiceAuditLog.timestamp)).all()
    return logs
