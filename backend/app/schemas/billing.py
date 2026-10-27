from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
from datetime import datetime


class ServiceItem(BaseModel):
    service_id: Optional[str] = None
    name: str
    rate: float
    quantity: int = 1
    total: float


class MedicineItem(BaseModel):
    medicine_id: Optional[str] = None
    name: str
    unit_price: float
    quantity: int = 1
    discount_percent: float = 0.0  # Percentage discount on medicine
    discount_amount: float = 0.0
    net_total: float


class InvoiceBase(BaseModel):
    date: str = Field(..., example="2026-10-26")
    patient_id: Optional[str] = None
    patient_name: str = Field(..., example="Rahul Sharma")
    patient_phone: Optional[str] = "+91 98450 11092"
    doctor_id: Optional[str] = "DOC-101"
    doctor_name: Optional[str] = "Dr. Rohan Deshpande"
    services: List[ServiceItem] = []
    medicines: List[MedicineItem] = []
    subtotal_services: Optional[float] = 0.0
    subtotal_medicines: Optional[float] = 0.0
    total_medicine_discount: Optional[float] = 0.0
    gross_total: Optional[float] = 0.0
    tax_total: Optional[float] = 0.0
    net_payable: Optional[float] = 0.0
    payment_mode: Optional[str] = "Cash"
    payment_status: Optional[str] = "Paid"
    notes: Optional[str] = None


class InvoiceCreate(InvoiceBase):
    id: Optional[str] = None
    invoice_number: Optional[str] = None


class InvoiceResponse(InvoiceBase):
    id: str
    invoice_number: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
