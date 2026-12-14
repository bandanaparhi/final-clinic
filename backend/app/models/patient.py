from sqlalchemy import Column, String, Integer, JSON, DateTime
from datetime import datetime
from app.db.base import Base


class Patient(Base):
    __tablename__ = "patients"

    id = Column(String, primary_key=True)  # e.g., 'UHID-2026-0049'
    name = Column(String, nullable=False, index=True)
    avatar = Column(String, default="PT")
    avatar_bg = Column(String, default="bg-teal-600")
    age = Column(Integer, nullable=True)  # completed years
    age_months = Column(Integer, nullable=True)  # set only when given in months (app/core/age.py)
    dob = Column(String, nullable=True)
    weight = Column(String, nullable=True)  # e.g., '68 kg'
    gender = Column(String, nullable=True)  # 'Male', 'Female', 'Other'
    blood_group = Column(String, nullable=True)  # 'B+', 'O+', etc.
    type = Column(String, default="General OPD")  # Department / Specialty
    mobile = Column(String, nullable=False, index=True)
    formatted_mobile = Column(String, nullable=True)
    email = Column(String, nullable=True)
    address = Column(String, nullable=True)
    doctor = Column(String, nullable=True)  # Consulting Doctor
    diagnosis = Column(String, nullable=True)
    allergies = Column(String, nullable=True)
    vitals = Column(JSON, default=dict)  # {'bp': '120/80', 'pulse': '72 bpm', ...}
    notes = Column(String, nullable=True)
    emergency_contact = Column(String, nullable=True)
    alt_phone = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
