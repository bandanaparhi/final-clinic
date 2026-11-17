from datetime import datetime
from sqlalchemy import Column, String, Boolean, JSON, Integer, Text, DateTime, ForeignKey
from sqlalchemy.orm import deferred
from app.db.base import Base


class Doctor(Base):
    __tablename__ = "doctors"

    id = Column(String, primary_key=True, index=True)  # e.g., 'DOC-101'
    name = Column(String, nullable=False, index=True)  # e.g., 'Dr. Full Name'
    specialization = Column(String, nullable=False, index=True)  # 'Cardiology'
    avatar = Column(String, default="DR")
    avatar_bg = Column(String, default="bg-teal-600")
    profile_photo = deferred(Column(Text, nullable=True))
    letterhead_image = deferred(Column(Text, nullable=True))
    gender = Column(String, default="Male")
    dob = Column(String, nullable=True)
    address = Column(Text, nullable=True)
    emergency_contact = Column(String, nullable=True)
    available = Column(Boolean, default=True)
    status = Column(String, default="Active")
    room = Column(String, default="OPD-101")
    phone = Column(String, default="+91 98765 43210")
    email = Column(String, default="")

    # Professional details
    qualifications = Column(String, default="MBBS, MD")
    degrees = Column(JSON, default=list)
    experience_years = Column(String, default="8 yrs")
    registration_number = Column(String, default="DMC-12345")
    medical_council = Column(String, default="Medical Council of India")
    languages = Column(JSON, default=list)
    bio = Column(Text, nullable=True)
    clinical_expertise = Column(JSON, default=list)
    areas_of_interest = Column(JSON, default=list)

    # Clinical & Services
    procedures_offered = Column(JSON, default=list)
    services_offered = Column(JSON, default=list)
    department = Column(String, default="General OPD")
    consultation_fee = Column(String, default="₹700")
    consultation_duration = Column(Integer, default=15)
    opd_guidelines = Column(Text, nullable=True)
    patient_instructions = Column(Text, nullable=True)
    follow_up_instructions = Column(Text, nullable=True)

    # Prescription Quick Selects & Presets
    quick_complaints = Column(JSON, default=list)
    quick_advice = Column(JSON, default=list)

    # Schedule & Availability
    working_days = Column(JSON, default=list)
    slot1 = Column(JSON, default=dict)
    slot2 = Column(JSON, default=dict)
    day_slots = Column(JSON, default=dict)
    leaves = Column(JSON, default=list)
    special_availability = Column(JSON, default=dict)

    # Documents
    documents = Column(JSON, default=list)


class DoctorProfileAudit(Base):
    __tablename__ = "doctor_profile_audits"

    id = Column(String, primary_key=True)
    doctor_id = Column(String, ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    modified_by_id = Column(String, nullable=True)
    modified_by_name = Column(String, nullable=True)
    user_role = Column(String, nullable=True)
    field_updated = Column(String, nullable=False)
    previous_value = Column(Text, nullable=True)
    new_value = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, index=True)
