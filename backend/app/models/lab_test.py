from datetime import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, Text, DateTime, JSON
from app.db.base import Base


class LabTest(Base):
    __tablename__ = "lab_tests"

    id = Column(String, primary_key=True, index=True)  # e.g. 'LT-PR105'
    test_code = Column(String(50), unique=True, nullable=False, index=True)  # e.g. 'PR105'
    test_name = Column(String(255), nullable=False, index=True)
    category = Column(String(100), nullable=False, index=True)  # 'Profiles & Panels', 'Biochemistry', 'Immunology', etc.
    department = Column(String(100), default="Pathology & Laboratory Medicine", index=True)
    sample_type = Column(String(100), default="Blood / Serum")  # 'Serum', 'EDTA Whole Blood', 'Urine', 'Stool', etc.
    fasting_required = Column(Boolean, default=False)
    turnaround_time = Column(String(100), default="Same Day (4-6 Hours)")
    mrp = Column(Float, nullable=False, default=0.0)
    price = Column(Float, nullable=False, default=0.0)  # Proposed Rate / Clinic Selling Price
    description = Column(Text, nullable=True)
    preparation_instructions = Column(Text, nullable=True)
    reference_range = Column(Text, nullable=True)
    clinical_notes = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, index=True)

    # Audit & Tracking
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    created_by = Column(String(100), default="Super Admin")
    updated_by = Column(String(100), default="Super Admin")

    @property
    def discount_percent(self) -> float:
        if self.mrp and self.mrp > 0 and self.price is not None:
            disc = ((self.mrp - self.price) / self.mrp) * 100.0
            return round(max(0.0, disc), 1)
        return 0.0


class LabTestCategory(Base):
    __tablename__ = "lab_test_categories"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), unique=True, nullable=False, index=True)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    created_by = Column(String(100), default="Super Admin")


class LabTestAuditLog(Base):
    __tablename__ = "lab_test_audit_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    test_id = Column(String(100), nullable=False, index=True)
    test_code = Column(String(50), nullable=True, index=True)
    test_name = Column(String(255), nullable=True)
    action = Column(String(50), nullable=False)  # 'CREATE', 'UPDATE', 'ACTIVATE', 'DEACTIVATE', 'DELETE'
    changed_by = Column(String(100), nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    details = Column(Text, nullable=True)
    old_values = Column(JSON, nullable=True)
    new_values = Column(JSON, nullable=True)

