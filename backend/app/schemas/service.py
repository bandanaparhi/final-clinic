from typing import Optional, List, Any
from datetime import datetime
from pydantic import BaseModel, Field


class ServiceAuditLogResponse(BaseModel):
    id: int
    service_id: str
    service_name: Optional[str] = None
    action: str
    changed_by: Optional[str] = None
    timestamp: datetime
    details: Optional[str] = None
    old_values: Optional[Any] = None
    new_values: Optional[Any] = None

    class Config:
        from_attributes = True


class ClinicalServiceCategoryBase(BaseModel):
    name: str = Field(..., example="Consultation")
    description: Optional[str] = None
    is_active: Optional[bool] = True


class ClinicalServiceCategoryCreate(ClinicalServiceCategoryBase):
    pass


class ClinicalServiceCategoryResponse(ClinicalServiceCategoryBase):
    id: int
    created_at: Optional[datetime] = None
    created_by: Optional[str] = None

    class Config:
        from_attributes = True


class ClinicalServiceBase(BaseModel):
    name: str = Field(..., example="Dermatology Consultation")
    service_code: Optional[str] = Field(None, example="SRV-101")
    category: str = Field(..., example="Consultation")
    department: Optional[str] = "General"
    duration_minutes: Optional[int] = 30
    price: float = Field(..., example=800.0)
    additional_charges: Optional[float] = 0.0
    tax_percent: Optional[float] = 18.0
    description: Optional[str] = None
    detailed_description: Optional[str] = None

    is_active: Optional[bool] = True
    is_archived: Optional[bool] = False
    availability: Optional[str] = "All Working Days"
    booking_available: Optional[bool] = True
    applicable_patient_type: Optional[str] = "All Patients"
    preparation_instructions: Optional[str] = None
    post_procedure_instructions: Optional[str] = None
    clinical_notes: Optional[str] = None


class ClinicalServiceCreate(ClinicalServiceBase):
    id: Optional[str] = None


class ClinicalServiceUpdate(BaseModel):
    name: Optional[str] = None
    service_code: Optional[str] = None
    category: Optional[str] = None
    department: Optional[str] = None
    duration_minutes: Optional[int] = None
    price: Optional[float] = None
    additional_charges: Optional[float] = None
    tax_percent: Optional[float] = None
    description: Optional[str] = None
    detailed_description: Optional[str] = None

    is_active: Optional[bool] = None
    is_archived: Optional[bool] = None
    availability: Optional[str] = None
    booking_available: Optional[bool] = None
    applicable_patient_type: Optional[str] = None
    preparation_instructions: Optional[str] = None
    post_procedure_instructions: Optional[str] = None
    clinical_notes: Optional[str] = None


class ClinicalServiceResponse(ClinicalServiceBase):
    id: str
    code: Optional[str] = None
    specialty: Optional[str] = None
    duration: Optional[str] = None
    final_price: Optional[float] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None
    audit_logs: Optional[List[ServiceAuditLogResponse]] = None

    class Config:
        from_attributes = True
