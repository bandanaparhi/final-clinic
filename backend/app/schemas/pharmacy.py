from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
from datetime import datetime


class MedicineBase(BaseModel):
    name: str = Field(..., example="Amoxicillin 500mg")
    generic_name: Optional[str] = None
    category: str = Field(..., example="Antibiotics")
    dosage_form: Optional[str] = "Tablet"
    strength: Optional[str] = "500mg"
    stock_qty: Optional[int] = 0
    reorder_level: Optional[int] = 20
    unit_price: float = Field(..., example=85.0)
    cost_price: Optional[float] = 0.0
    gst_percent: Optional[float] = 12.0
    batch_no: Optional[str] = "BAT-001"
    expiry_date: Optional[str] = "2027-12-31"
    manufacturer: Optional[str] = "Sun Pharma"
    rack_location: Optional[str] = "Shelf A-1"
    sku: Optional[str] = None
    status: Optional[str] = "In Stock"


class MedicineCreate(MedicineBase):
    id: Optional[str] = None


class MedicineUpdate(BaseModel):
    name: Optional[str] = None
    generic_name: Optional[str] = None
    category: Optional[str] = None
    dosage_form: Optional[str] = None
    strength: Optional[str] = None
    stock_qty: Optional[int] = None
    reorder_level: Optional[int] = None
    unit_price: Optional[float] = None
    cost_price: Optional[float] = None
    gst_percent: Optional[float] = None
    batch_no: Optional[str] = None
    expiry_date: Optional[str] = None
    manufacturer: Optional[str] = None
    rack_location: Optional[str] = None
    sku: Optional[str] = None
    status: Optional[str] = None


class MedicineResponse(MedicineBase):
    id: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class StockInRequest(BaseModel):
    medicine_id: str
    quantity: int = Field(..., gt=0, description="Quantity to receive")
    batch_no: Optional[str] = None
    expiry_date: Optional[str] = None
    cost_price: Optional[float] = None
    supplier_name: Optional[str] = None
    invoice_no: Optional[str] = None
    notes: Optional[str] = "Goods Received (Stock In)"
    performed_by: Optional[str] = "Pharmacist"


class StockAdjustmentRequest(BaseModel):
    medicine_id: str
    quantity_change: int = Field(..., description="Positive to add, negative to subtract")
    reason: str = Field(..., example="Damaged / Broken packaging")  # 'Damaged', 'Expired write-off', 'Inventory audit reconciliation', 'Return'
    reference_no: Optional[str] = None
    notes: Optional[str] = None
    performed_by: Optional[str] = "Pharmacist"


class DispenseItem(BaseModel):
    medicine_id: str
    quantity: int = Field(..., gt=0)
    unit_price: Optional[float] = None


class DispenseRequest(BaseModel):
    patient_id: Optional[str] = None
    patient_name: str
    doctor_name: Optional[str] = None
    items: List[DispenseItem]
    discount_amount: Optional[float] = 0.0
    payment_mode: Optional[str] = "Cash"
    notes: Optional[str] = None


class StockMovementResponse(BaseModel):
    id: str
    medicine_id: str
    medicine_name: str
    movement_type: str
    quantity_change: int
    previous_stock: int
    new_stock: int
    batch_no: Optional[str] = None
    reference_no: Optional[str] = None
    notes: Optional[str] = None
    performed_by: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class DispensingRecordResponse(BaseModel):
    id: str
    patient_id: Optional[str] = None
    patient_name: str
    doctor_name: Optional[str] = None
    items: List[Dict[str, Any]] = []
    total_amount: float
    discount_amount: float
    net_paid: float
    payment_mode: str
    notes: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PharmacyAnalyticsResponse(BaseModel):
    total_drugs: int
    in_stock_count: int
    low_stock_count: int
    out_of_stock_count: int
    expiring_soon_count: int
    total_inventory_units: int
    total_stock_value: float
