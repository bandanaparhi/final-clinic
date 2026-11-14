from typing import List, Optional, Any, Dict
from datetime import datetime
import json
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_, desc, asc

from app.db.session import get_db
from app.models.lab_test import LabTest, LabTestCategory, LabTestAuditLog
from app.models.auth import User
from app.api.deps import require_permission, get_current_user
from app.schemas.lab_test import (
    LabTestCreate,
    LabTestUpdate,
    LabTestResponse,
    LabTestCategoryCreate,
    LabTestCategoryResponse,
    LabTestAuditLogResponse,
    LabTestStats,
)

router = APIRouter()


def _get_user_display_name(user: Optional[User]) -> str:
    if not user:
        return "Super Admin"
    return user.full_name or user.username or "Super Admin"


def _format_lab_test_response(test: LabTest, include_logs: bool = False, db: Optional[Session] = None) -> dict:
    resp = {
        "id": test.id,
        "test_code": test.test_code,
        "test_name": test.test_name,
        "category": test.category,
        "department": test.department or "Pathology & Laboratory Medicine",
        "sample_type": test.sample_type or "Blood / Serum",
        "fasting_required": bool(test.fasting_required),
        "turnaround_time": test.turnaround_time or "Same Day (4-6 Hours)",
        "mrp": float(test.mrp or 0.0),
        "price": float(test.price or 0.0),
        "discount_percent": test.discount_percent,
        "description": test.description,
        "preparation_instructions": test.preparation_instructions,
        "reference_range": test.reference_range,
        "clinical_notes": test.clinical_notes,
        "is_active": test.is_active if test.is_active is not None else True,
        "created_at": test.created_at,
        "updated_at": test.updated_at,
        "created_by": test.created_by or "Super Admin",
        "updated_by": test.updated_by or "Super Admin",
        "audit_logs": [],
    }

    if include_logs and db is not None:
        logs = (
            db.query(LabTestAuditLog)
            .filter(LabTestAuditLog.test_id == test.id)
            .order_by(desc(LabTestAuditLog.timestamp))
            .limit(20)
            .all()
        )
        resp["audit_logs"] = [
            {
                "id": log.id,
                "test_id": log.test_id,
                "test_code": log.test_code,
                "test_name": log.test_name,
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
# STATS & SUMMARY ENDPOINT
# -------------------------------------------------------------

@router.get("/stats/summary", response_model=LabTestStats)
def get_lab_test_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get summary metrics for Lab Tests catalogue (Total, Active, Averages, Categories).
    """
    all_tests = db.query(LabTest).all()
    total = len(all_tests)
    active = sum(1 for t in all_tests if t.is_active)
    inactive = total - active

    mrps = [t.mrp or 0.0 for t in all_tests]
    prices = [t.price or 0.0 for t in all_tests]

    total_mrp_sum = sum(mrps)
    total_price_sum = sum(prices)
    avg_mrp = round(total_mrp_sum / total, 2) if total > 0 else 0.0
    avg_price = round(total_price_sum / total, 2) if total > 0 else 0.0
    savings = round(total_mrp_sum - total_price_sum, 2) if total_mrp_sum > total_price_sum else 0.0

    category_counts: Dict[str, int] = {}
    for t in all_tests:
        cat = t.category or "Other"
        category_counts[cat] = category_counts.get(cat, 0) + 1

    return LabTestStats(
        total_tests=total,
        active_tests=active,
        inactive_tests=inactive,
        categories_count=len(category_counts),
        avg_mrp=avg_mrp,
        avg_price=avg_price,
        total_mrp_sum=round(total_mrp_sum, 2),
        total_price_sum=round(total_price_sum, 2),
        total_savings_amount=savings,
        category_counts=category_counts,
    )


# -------------------------------------------------------------
# CATEGORIES ENDPOINT
# -------------------------------------------------------------

@router.get("/categories")
def get_lab_test_categories(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    List all diagnostic categories with live test counts.
    """
    cats = db.query(LabTestCategory).filter(LabTestCategory.is_active == True).order_by(LabTestCategory.name.asc()).all()
    all_tests = db.query(LabTest.category).all()
    counts = {}
    for (c,) in all_tests:
        if c:
            counts[c] = counts.get(c, 0) + 1

    return [
        {
            "id": cat.id,
            "name": cat.name,
            "description": cat.description,
            "count": counts.get(cat.name, 0),
        }
        for cat in cats
    ]


# -------------------------------------------------------------
# LIST LAB TESTS
# -------------------------------------------------------------

@router.get("")
def list_lab_tests(
    search: Optional[str] = Query(None, description="Search by test name or code"),
    category: Optional[str] = Query(None, description="Filter by category"),
    status_filter: Optional[str] = Query(None, alias="status", description="all, active, inactive"),
    min_price: Optional[float] = Query(None, description="Minimum price filter"),
    max_price: Optional[float] = Query(None, description="Maximum price filter"),
    sort_by: Optional[str] = Query("name_asc", description="name_asc, name_desc, price_asc, price_desc, code_asc"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    List all lab tests matching query criteria.
    """
    query = db.query(LabTest)

    if search:
        s = f"%{search.strip().lower()}%"
        query = query.filter(
            or_(
                LabTest.test_code.ilike(s),
                LabTest.test_name.ilike(s),
                LabTest.description.ilike(s),
                LabTest.sample_type.ilike(s),
            )
        )

    if category and category.upper() != "ALL":
        query = query.filter(LabTest.category == category)

    if status_filter == "active":
        query = query.filter(LabTest.is_active == True)
    elif status_filter == "inactive":
        query = query.filter(LabTest.is_active == False)

    if min_price is not None:
        query = query.filter(LabTest.price >= min_price)
    if max_price is not None:
        query = query.filter(LabTest.price <= max_price)

    if sort_by == "name_desc":
        query = query.order_by(LabTest.test_name.desc())
    elif sort_by == "price_asc":
        query = query.order_by(LabTest.price.asc())
    elif sort_by == "price_desc":
        query = query.order_by(LabTest.price.desc())
    elif sort_by == "code_asc":
        query = query.order_by(LabTest.test_code.asc())
    else:
        query = query.order_by(LabTest.test_name.asc())

    tests = query.all()
    return [_format_lab_test_response(t) for t in tests]


# -------------------------------------------------------------
# GET SINGLE LAB TEST
# -------------------------------------------------------------

@router.get("/{test_id}")
def get_lab_test(
    test_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Retrieve single lab test with complete details and audit log.
    """
    test = db.query(LabTest).filter(
        or_(LabTest.id == test_id, LabTest.test_code == test_id)
    ).first()
    if not test:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lab test with ID/Code '{test_id}' not found.",
        )
    return _format_lab_test_response(test, include_logs=True, db=db)


# -------------------------------------------------------------
# CREATE LAB TEST (SUPER ADMIN / CLINIC ADMIN)
# -------------------------------------------------------------

@router.post("", status_code=status.HTTP_201_CREATED)
def create_lab_test(
    payload: LabTestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Super Admin: Create a new diagnostic lab test.
    """
    code_clean = payload.test_code.strip().upper()
    existing = db.query(LabTest).filter(LabTest.test_code == code_clean).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"A lab test with code '{code_clean}' already exists ({existing.test_name}).",
        )

    test_id = f"LT-{code_clean}"
    user_name = _get_user_display_name(current_user)

    new_test = LabTest(
        id=test_id,
        test_code=code_clean,
        test_name=payload.test_name.strip(),
        category=payload.category.strip(),
        department=payload.department or "Pathology & Laboratory Medicine",
        sample_type=payload.sample_type or "Blood / Serum",
        fasting_required=bool(payload.fasting_required),
        turnaround_time=payload.turnaround_time or "Same Day (4-6 Hours)",
        mrp=float(payload.mrp or 0.0),
        price=float(payload.price or 0.0),
        description=payload.description,
        preparation_instructions=payload.preparation_instructions,
        reference_range=payload.reference_range,
        clinical_notes=payload.clinical_notes,
        is_active=payload.is_active if payload.is_active is not None else True,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
        created_by=user_name,
        updated_by=user_name,
    )
    db.add(new_test)

    # Log audit entry
    audit = LabTestAuditLog(
        test_id=test_id,
        test_code=code_clean,
        test_name=new_test.test_name,
        action="CREATE",
        changed_by=user_name,
        timestamp=datetime.utcnow(),
        details=f"Created lab test {code_clean} with proposed rate ₹{new_test.price} (MRP ₹{new_test.mrp})",
        new_values=payload.dict(),
    )
    db.add(audit)

    # Ensure category exists in categories table
    cat_exist = db.query(LabTestCategory).filter(LabTestCategory.name == payload.category.strip()).first()
    if not cat_exist:
        db.add(LabTestCategory(
            name=payload.category.strip(),
            description=f"{payload.category.strip()} diagnostic tests",
            is_active=True,
            created_by=user_name,
        ))

    db.commit()
    db.refresh(new_test)
    return _format_lab_test_response(new_test)


# -------------------------------------------------------------
# UPDATE LAB TEST (SUPER ADMIN / CLINIC ADMIN)
# -------------------------------------------------------------

@router.put("/{test_id}")
def update_lab_test(
    test_id: str,
    payload: LabTestUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Super Admin: Update ANY field of a lab test.
    """
    test = db.query(LabTest).filter(
        or_(LabTest.id == test_id, LabTest.test_code == test_id)
    ).first()
    if not test:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lab test with ID/Code '{test_id}' not found.",
        )

    user_name = _get_user_display_name(current_user)
    update_data = payload.dict(exclude_unset=True)

    old_values = {}
    new_values = {}

    for field, new_val in update_data.items():
        if hasattr(test, field):
            old_val = getattr(test, field)
            if old_val != new_val:
                old_values[field] = str(old_val)
                new_values[field] = str(new_val)
                setattr(test, field, new_val)

    test.updated_at = datetime.utcnow()
    test.updated_by = user_name

    # Log audit entry if changes occurred
    if old_values:
        audit = LabTestAuditLog(
            test_id=test.id,
            test_code=test.test_code,
            test_name=test.test_name,
            action="UPDATE",
            changed_by=user_name,
            timestamp=datetime.utcnow(),
            details=f"Updated {len(old_values)} field(s): {', '.join(old_values.keys())}",
            old_values=old_values,
            new_values=new_values,
        )
        db.add(audit)

    db.commit()
    db.refresh(test)
    return _format_lab_test_response(test)


# -------------------------------------------------------------
# TOGGLE STATUS (ACTIVATE / DEACTIVATE)
# -------------------------------------------------------------

@router.patch("/{test_id}/status")
def toggle_lab_test_status(
    test_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Super Admin: Toggle active/inactive status of a lab test.
    """
    test = db.query(LabTest).filter(
        or_(LabTest.id == test_id, LabTest.test_code == test_id)
    ).first()
    if not test:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lab test with ID/Code '{test_id}' not found.",
        )

    user_name = _get_user_display_name(current_user)
    new_status = not bool(test.is_active)
    test.is_active = new_status
    test.updated_at = datetime.utcnow()
    test.updated_by = user_name

    action = "ACTIVATE" if new_status else "DEACTIVATE"
    audit = LabTestAuditLog(
        test_id=test.id,
        test_code=test.test_code,
        test_name=test.test_name,
        action=action,
        changed_by=user_name,
        timestamp=datetime.utcnow(),
        details=f"Status set to {'Active' if new_status else 'Inactive'}",
        old_values={"is_active": not new_status},
        new_values={"is_active": new_status},
    )
    db.add(audit)

    db.commit()
    db.refresh(test)
    return _format_lab_test_response(test)


# -------------------------------------------------------------
# DELETE LAB TEST
# -------------------------------------------------------------

@router.delete("/{test_id}")
def delete_lab_test(
    test_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Super Admin: Permanently delete a lab test from the catalogue.
    """
    test = db.query(LabTest).filter(
        or_(LabTest.id == test_id, LabTest.test_code == test_id)
    ).first()
    if not test:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lab test with ID/Code '{test_id}' not found.",
        )

    user_name = _get_user_display_name(current_user)

    audit = LabTestAuditLog(
        test_id=test.id,
        test_code=test.test_code,
        test_name=test.test_name,
        action="DELETE",
        changed_by=user_name,
        timestamp=datetime.utcnow(),
        details=f"Deleted lab test {test.test_code} ({test.test_name})",
        old_values={"test_name": test.test_name, "price": test.price, "mrp": test.mrp},
    )
    db.add(audit)
    db.delete(test)
    db.commit()

    return {"message": f"Lab test '{test_id}' successfully deleted.", "test_id": test_id}

