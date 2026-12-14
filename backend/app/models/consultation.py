from sqlalchemy import Column, String, Integer, DateTime, Text, JSON, ForeignKey
from datetime import datetime
from app.db.base import Base


class Consultation(Base):
    __tablename__ = "consultations"

    id = Column(String, primary_key=True)  # e.g. 'CNS-2026-1001'
    # SET NULL: deleting an appointment keeps the medical record.
    appointment_id = Column(
        String,
        ForeignKey("appointments.id", ondelete="SET NULL", deferrable=True, initially="DEFERRED"),
        nullable=True,
        index=True,
    )
    patient_id = Column(
        String,
        ForeignKey("patients.id", ondelete="CASCADE", deferrable=True, initially="DEFERRED"),
        nullable=False,
        index=True,
    )
    patient_name = Column(String, nullable=False)
    patient_uhid = Column(String, nullable=True)
    patient_age = Column(Integer, nullable=True)
    patient_age_months = Column(Integer, nullable=True)
    patient_gender = Column(String, nullable=True)
    patient_phone = Column(String, nullable=True)
    doctor_id = Column(String, nullable=False, index=True)
    doctor_name = Column(String, nullable=False)
    status = Column(String, default="draft", index=True)  # 'draft', 'completed'

    # Clinical fields
    chief_complaints = Column(Text, nullable=True)
    vitals = Column(JSON, default=dict)  # bp, pulse, temp, resp_rate, spo2, weight, height, bmi
    examination = Column(JSON, default=dict)  # general, systemic, clinical_findings
    investigations = Column(Text, nullable=True)  # lab and imaging findings
    diagnosis = Column(JSON, default=dict)  # primary, secondary (list), notes
    prescriptions = Column(JSON, default=list)  # list of {medicine_id, medicine_name, dosage, frequency, duration, quantity, instructions, special_instructions}
    advice = Column(Text, nullable=True)
    follow_up = Column(JSON, default=dict)  # enabled (bool), period_days, date, instructions

    created_by_id = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)

