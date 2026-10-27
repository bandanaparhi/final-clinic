from typing import Optional
from pydantic import BaseModel, Field


class MedicineBase(BaseModel):
    name: str = Field(..., example="Amoxicillin 500mg")
    category: str = Field(..., example="Antibiotics")
    dosage_form: Optional[str] = "Capsule"
    strength: Optional[str] = "500mg"
    stock_qty: Optional[int] = 120
    reorder_level: Optional[int] = 25
    unit_price: float = Field(..., example=85.0)
    gst_percent: Optional[float] = 12.0
    batch_no: Optional[str] = "AMX-2026-B1"
    expiry_date: Optional[str] = "2027-10-31"
    manufacturer: Optional[str] = "Sun Pharma"


class MedicineCreate(MedicineBase):
    id: Optional[str] = None


class MedicineUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    stock_qty: Optional[int] = None
    unit_price: Optional[float] = None
    reorder_level: Optional[int] = None
    expiry_date: Optional[str] = None


class MedicineResponse(MedicineBase):
    id: str

    class Config:
        from_attributes = True
