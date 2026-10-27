from typing import Optional
from pydantic import BaseModel, Field


class ClinicalServiceBase(BaseModel):
    name: str = Field(..., example="Dermatology Consultation")
    category: str = Field(..., example="Consultation")
    department: Optional[str] = "Dermatology"
    duration_minutes: Optional[int] = 30
    price: float = Field(..., example=800.0)
    tax_percent: Optional[float] = 18.0
    description: Optional[str] = None


class ClinicalServiceCreate(ClinicalServiceBase):
    id: Optional[str] = None


class ClinicalServiceUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    department: Optional[str] = None
    price: Optional[float] = None
    tax_percent: Optional[float] = None
    description: Optional[str] = None


class ClinicalServiceResponse(ClinicalServiceBase):
    id: str

    class Config:
        from_attributes = True
