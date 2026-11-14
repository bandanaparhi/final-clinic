from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
from datetime import datetime, date


# -------------------------------------------------------------
# Batch Schemas
# -------------------------------------------------------------
class MedicineBatchBase(BaseModel):
    batch_number: str = Field(..., example="BAT-2026-001")
    hsn_code: Optional[str] = None
    batch_quantity: int = Field(default=0, ge=0, description="Purchased batch quantity in units")
    free_quantity: int = Field(default=0, ge=0, description="Free quantity provided with batch")
    pack_size: int = Field(default=10, ge=1, description="Units per pack/strip")
    purchase_price: float = Field(default=0.0, ge=0.0, description="Purchase price")
    mrp: float = Field(default=0.0, ge=0.0, description="Maximum Retail Price")
    selling_price: float = Field(default=0.0, ge=0.0, description="Clinic selling price")
    cgst_percent: float = Field(default=0.0, ge=0.0)
    sgst_percent: float = Field(default=0.0, ge=0.0)
    igst_percent: float = Field(default=0.0, ge=0.0)
    manufacturing_date: Optional[date] = None
    expiry_date: Optional[date] = None
    minimum_stock_level: Optional[int] = 20
    stock_status: Optional[str] = "Active"
    s_no: Optional[int] = None
    packaging_breakdown: Optional[str] = None
    total_cost: Optional[float] = 0.0
    total_mrp: Optional[float] = 0.0
    margin_percent: Optional[float] = 0.0
    gst_rate: Optional[float] = 0.0


class MedicineBatchCreate(MedicineBatchBase):
    id: Optional[str] = None
    medicine_id: Optional[str] = None


class MedicineBatchUpdate(BaseModel):
    batch_number: Optional[str] = None
    hsn_code: Optional[str] = None
    batch_quantity: Optional[int] = Field(None, ge=0)
    free_quantity: Optional[int] = Field(None, ge=0)
    pack_size: Optional[int] = Field(None, ge=1)
    purchase_price: Optional[float] = Field(None, ge=0.0)
    mrp: Optional[float] = Field(None, ge=0.0)
    selling_price: Optional[float] = Field(None, ge=0.0)
    cgst_percent: Optional[float] = None
    sgst_percent: Optional[float] = None
    igst_percent: Optional[float] = None
    manufacturing_date: Optional[date] = None
    expiry_date: Optional[date] = None
    minimum_stock_level: Optional[int] = None
    stock_status: Optional[str] = None
    s_no: Optional[int] = None
    packaging_breakdown: Optional[str] = None
    total_cost: Optional[float] = None
    total_mrp: Optional[float] = None
    margin_percent: Optional[float] = None
    gst_rate: Optional[float] = None


class MedicineBatchResponse(MedicineBatchBase):
    id: str
    medicine_id: str
    total_quantity: Optional[int] = 0
    is_expired: Optional[bool] = False
    purchase_value: Optional[float] = 0.0
    retail_value: Optional[float] = 0.0
    gross_margin: Optional[float] = 0.0
    margin_percent: Optional[float] = 0.0
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# -------------------------------------------------------------
# Medicine / Product Schemas
# -------------------------------------------------------------
class MedicineBase(BaseModel):
    name: str = Field(..., example="Amoxicillin 500mg")
    generic_name: Optional[str] = None
    category: str = Field(..., example="Antibiotics")
    item_code: Optional[str] = None
    hsn_code: Optional[str] = None
    dosage_form: Optional[str] = "Tablet"
    strength: Optional[str] = ""
    pack_size: Optional[int] = 10
    stock_qty: Optional[int] = 0
    free_qty: Optional[int] = 0
    min_stock_level: Optional[int] = 20
    reorder_level: Optional[int] = 20
    unit_price: float = Field(default=0.0, example=85.0)
    selling_price: Optional[float] = 0.0
    cost_price: Optional[float] = 0.0
    purchase_price: Optional[float] = 0.0
    mrp: Optional[float] = 0.0
    cgst_percent: Optional[float] = 0.0
    sgst_percent: Optional[float] = 0.0
    igst_percent: Optional[float] = 0.0
    gst_percent: Optional[float] = 12.0
    batch_no: Optional[str] = ""
    expiry_date: Optional[str] = ""
    manufacturing_date: Optional[date] = None
    manufacturer: Optional[str] = "Standard Pharma"
    rack_location: Optional[str] = "Shelf A-1"
    sku: Optional[str] = None
    status: Optional[str] = "In Stock"
    s_no: Optional[int] = None
    packaging_breakdown: Optional[str] = None
    total_cost: Optional[float] = 0.0
    total_mrp: Optional[float] = 0.0
    gst_rate: Optional[float] = 0.0
    purchase_value: Optional[float] = 0.0
    retail_value: Optional[float] = 0.0
    gross_margin: Optional[float] = 0.0
    margin_percent: Optional[float] = 0.0


class MedicineCreate(MedicineBase):
    id: Optional[str] = None
    # Optional inline batch creation when adding a new medicine
    batch_number: Optional[str] = None
    quantity: Optional[int] = None
    free_quantity: Optional[int] = None
    batches: Optional[List[MedicineBatchCreate]] = None


class MedicineUpdate(BaseModel):
    name: Optional[str] = None
    generic_name: Optional[str] = None
    category: Optional[str] = None
    item_code: Optional[str] = None
    hsn_code: Optional[str] = None
    dosage_form: Optional[str] = None
    strength: Optional[str] = None
    pack_size: Optional[int] = None
    stock_qty: Optional[int] = None
    free_qty: Optional[int] = None
    min_stock_level: Optional[int] = None
    reorder_level: Optional[int] = None
    unit_price: Optional[float] = None
    selling_price: Optional[float] = None
    cost_price: Optional[float] = None
    purchase_price: Optional[float] = None
    mrp: Optional[float] = None
    cgst_percent: Optional[float] = None
    sgst_percent: Optional[float] = None
    igst_percent: Optional[float] = None
    gst_percent: Optional[float] = None
    batch_no: Optional[str] = None
    expiry_date: Optional[str] = None
    manufacturing_date: Optional[date] = None
    manufacturer: Optional[str] = None
    rack_location: Optional[str] = None
    sku: Optional[str] = None
    status: Optional[str] = None
    s_no: Optional[int] = None
    packaging_breakdown: Optional[str] = None
    total_cost: Optional[float] = None
    total_mrp: Optional[float] = None
    margin_percent: Optional[float] = None
    gst_rate: Optional[float] = None

    # CamelCase & extra aliases for seamless front-end interoperability
    stockQuantity: Optional[int] = None
    freeQuantity: Optional[int] = None
    costPrice: Optional[float] = None
    unitPrice: Optional[float] = None
    minimumStock: Optional[int] = None
    batchNumber: Optional[str] = None
    batch_id: Optional[str] = None
    hsnCode: Optional[str] = None
    packagingBreakdown: Optional[str] = None
    manufacturingDate: Optional[Any] = None
    expiryDate: Optional[Any] = None
    gstRate: Optional[float] = None
    reason: Optional[str] = None


class InventoryAuditResponse(BaseModel):
    id: str
    timestamp: datetime
    action: str
    user_name: Optional[str] = None
    user_id: Optional[str] = None
    medicine_id: str
    medicine_name: str
    batch_number: Optional[str] = None
    batch_id: Optional[str] = None
    previous_stock: Optional[int] = None
    new_stock: Optional[int] = None
    quantity_change: Optional[int] = None
    previous_values: Optional[Dict[str, Any]] = None
    updated_values: Optional[Dict[str, Any]] = None
    reason: Optional[str] = None
    notes: Optional[str] = None

    class Config:
        from_attributes = True


class MedicineResponse(MedicineBase):
    id: str
    batches: List[MedicineBatchResponse] = []
    total_stock: Optional[int] = 0
    purchase_value: Optional[float] = 0.0
    retail_value: Optional[float] = 0.0
    gross_margin: Optional[float] = 0.0
    margin_percent: Optional[float] = 0.0
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# -------------------------------------------------------------
# Stock Movement & Dispensing Schemas
# -------------------------------------------------------------
class StockInRequest(BaseModel):
    medicine_id: str
    quantity: int = Field(..., gt=0, description="Quantity to receive")
    free_quantity: Optional[int] = Field(default=0, ge=0)
    batch_no: Optional[str] = None
    expiry_date: Optional[str] = None
    manufacturing_date: Optional[str] = None
    cost_price: Optional[float] = None
    purchase_price: Optional[float] = None
    selling_price: Optional[float] = None
    mrp: Optional[float] = None
    hsn_code: Optional[str] = None
    pack_size: Optional[int] = 10
    supplier_name: Optional[str] = None
    invoice_no: Optional[str] = None
    notes: Optional[str] = "Goods Received (Stock In)"
    performed_by: Optional[str] = "Pharmacist"


class StockAdjustmentRequest(BaseModel):
    medicine_id: str
    quantity_change: int = Field(..., description="Positive to add, negative to subtract")
    batch_id: Optional[str] = None
    batch_no: Optional[str] = None
    reason: str = Field(..., example="Damaged / Broken packaging")
    reference_no: Optional[str] = None
    notes: Optional[str] = None
    performed_by: Optional[str] = "Pharmacist"


class DispenseItem(BaseModel):
    medicine_id: str
    quantity: float = Field(..., gt=0)
    batch_id: Optional[str] = None
    batch_no: Optional[str] = None
    unit_price: Optional[float] = None
    unit_type: Optional[str] = "unit"  # "strip" | "unit"
    units_to_deduct: Optional[int] = None


class DispenseRequest(BaseModel):
    patient_id: Optional[str] = "WALK-IN"
    patient_name: Optional[str] = "Walk-in Customer"
    doctor_name: Optional[str] = "OTC / Walk-in"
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
    total_purchase_value: Optional[float] = 0.0
    projected_gross_margin: Optional[float] = 0.0
