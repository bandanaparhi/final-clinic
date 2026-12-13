from datetime import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, Text, DateTime, JSON
from app.db.base import Base


class ClinicalService(Base):
    __tablename__ = "clinical_services"

    id = Column(String, primary_key=True)  # 'SRV-101'
    service_code = Column(String(100), nullable=True, index=True)
    name = Column(String, nullable=False, index=True)
    category = Column(String, nullable=False, index=True)  # 'Consultation', 'Cosmetology', 'Diagnostic', 'Procedure', etc.
    department = Column(String, default="General", index=True)
    duration_minutes = Column(Integer, default=30)
    price = Column(Float, nullable=False, default=500.0)
    additional_charges = Column(Float, default=0.0)
    tax_percent = Column(Float, default=18.0)
    description = Column(String, nullable=True)
    detailed_description = Column(Text, nullable=True)

    # Configuration & Clinical Rules
    is_active = Column(Boolean, default=True, index=True)
    is_archived = Column(Boolean, default=False, index=True)
    availability = Column(String(100), default="All Working Days")
    booking_available = Column(Boolean, default=True)
    applicable_patient_type = Column(String(100), default="All Patients")
    preparation_instructions = Column(Text, nullable=True)
    post_procedure_instructions = Column(Text, nullable=True)
    clinical_notes = Column(Text, nullable=True)

    # Audit & Tracking
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    created_by = Column(String(100), default="Super Admin")
    updated_by = Column(String(100), default="Super Admin")

    @property
    def final_price(self) -> float:
        base = (self.price or 0.0) + (self.additional_charges or 0.0)
        gst = base * ((self.tax_percent or 0.0) / 100.0)
        return round(base + gst, 2)


class ClinicalServiceCategory(Base):
    __tablename__ = "clinical_service_categories"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), unique=True, nullable=False)  # UNIQUE constraint already indexes it
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    created_by = Column(String(100), default="Super Admin")


class ServiceAuditLog(Base):
    __tablename__ = "service_audit_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    service_id = Column(String(100), nullable=False, index=True)
    service_name = Column(String(255), nullable=True)
    action = Column(String(50), nullable=False)  # CREATE, UPDATE, ACTIVATE, DEACTIVATE, ARCHIVE, RESTORE, DELETE
    changed_by = Column(String(100), default="Super Admin")
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    details = Column(Text, nullable=True)
    old_values = Column(JSON, nullable=True)
    new_values = Column(JSON, nullable=True)
