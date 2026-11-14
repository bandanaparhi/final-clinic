from typing import Optional, List, Any, Dict
from datetime import datetime
from pydantic import BaseModel, Field


class LabTestBase(BaseModel):
    test_code: str = Field(..., description="Unique test code e.g. PR105, IM0016")
    test_name: str = Field(..., description="Full test name e.g. THYROID PROFILE TOTAL")
    category: str = Field(default="Profiles & Panels", description="Pathology sub-discipline / category")
    department: Optional[str] = "Pathology & Laboratory Medicine"
    sample_type: Optional[str] = "Blood / Serum"
    fasting_required: Optional[bool] = False
    turnaround_time: Optional[str] = "Same Day (4-6 Hours)"
    mrp: float = Field(default=0.0, ge=0.0)
    price: float = Field(default=0.0, ge=0.0, description="Proposed Rate / Clinic Selling Price")
    description: Optional[str] = None
    preparation_instructions: Optional[str] = None
    reference_range: Optional[str] = None
    clinical_notes: Optional[str] = None
    is_active: Optional[bool] = True


class LabTestCreate(LabTestBase):
    pass


class LabTestUpdate(BaseModel):
    test_code: Optional[str] = None
    test_name: Optional[str] = None
    category: Optional[str] = None
    department: Optional[str] = None
    sample_type: Optional[str] = None
    fasting_required: Optional[bool] = None
    turnaround_time: Optional[str] = None
    mrp: Optional[float] = None
    price: Optional[float] = None
    description: Optional[str] = None
    preparation_instructions: Optional[str] = None
    reference_range: Optional[str] = None
    clinical_notes: Optional[str] = None
    is_active: Optional[bool] = None


class LabTestResponse(LabTestBase):
    id: str
    discount_percent: float = 0.0
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None

    class Config:
        from_attributes = True


class LabTestCategoryCreate(BaseModel):
    name: str
    description: Optional[str] = None
    is_active: Optional[bool] = True


class LabTestCategoryResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    is_active: bool = True
    created_at: Optional[datetime] = None
    created_by: Optional[str] = None

    class Config:
        from_attributes = True


class LabTestAuditLogResponse(BaseModel):
    id: int
    test_id: str
    test_code: Optional[str] = None
    test_name: Optional[str] = None
    action: str
    changed_by: str
    timestamp: datetime
    details: Optional[str] = None
    old_values: Optional[Dict[str, Any]] = None
    new_values: Optional[Dict[str, Any]] = None

    class Config:
        from_attributes = True


class LabTestStats(BaseModel):
    total_tests: int
    active_tests: int
    inactive_tests: int
    categories_count: int
    avg_mrp: float
    avg_price: float
    total_mrp_sum: float
    total_price_sum: float
    total_savings_amount: float
    category_counts: Dict[str, int]

