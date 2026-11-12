from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.service import ClinicalService
from app.models.auth import User
from app.api.deps import require_permission
from app.schemas.service import (
    ClinicalServiceCreate,
    ClinicalServiceUpdate,
    ClinicalServiceResponse,
)

router = APIRouter()


@router.get("", response_model=List[ClinicalServiceResponse], include_in_schema=False)
@router.get("/", response_model=List[ClinicalServiceResponse])
def get_services(
    category: Optional[str] = Query(None, description="Filter by category"),
    department: Optional[str] = Query(None, description="Filter by department"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("services:view")),
):
    """
    List all clinical services and procedural packages.
    """
    query = db.query(ClinicalService)
    if category and category != "All":
        query = query.filter(ClinicalService.category == category)
    if department:
        query = query.filter(ClinicalService.department.ilike(f"%{department}%"))
    return query.order_by(ClinicalService.name.asc()).all()


@router.post("/", response_model=ClinicalServiceResponse, status_code=status.HTTP_201_CREATED)
def create_service(
    payload: ClinicalServiceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("services:create")),
):
    """
    Add a new clinical service.
    """
    srv_id = payload.id
    if not srv_id:
        count = db.query(ClinicalService).count()
        srv_id = f"SRV-{101 + count}"

    srv = ClinicalService(id=srv_id, **payload.dict(exclude={"id"}))
    db.add(srv)
    db.commit()
    db.refresh(srv)
    return srv
