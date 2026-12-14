from sqlalchemy import Column, String, Integer, DateTime, JSON, ForeignKey, Index
from datetime import datetime
from app.db.base import Base


class Appointment(Base):
    __tablename__ = "appointments"
    # Queue tokens and daily schedules are looked up by date + doctor.
    __table_args__ = (Index("ix_appointments_date_doctor_id", "date", "doctor_id"),)

    id = Column(String, primary_key=True)  # 'APT-501'
    serial_no = Column(Integer, nullable=False, default=1)
    token = Column(String, nullable=False, default="#1")
    patient_id = Column(
        String,
        ForeignKey("patients.id", ondelete="CASCADE", deferrable=True, initially="DEFERRED"),
        nullable=True,
        index=True,
    )
    patient_name = Column(String, nullable=False, index=True)
    patient_phone = Column(String, nullable=True)
    patient_dob = Column(String, nullable=True)
    patient_blood_group = Column(String, nullable=True)
    patient_gender = Column(String, nullable=True)
    patient_age = Column(Integer, nullable=True)
    patient_age_months = Column(Integer, nullable=True)
    doctor_id = Column(String, nullable=False, index=True)
    doctor_name = Column(String, nullable=False)
    specialization = Column(String, nullable=True)
    date = Column(String, nullable=False, index=True)  # 'YYYY-MM-DD'
    start_time = Column(String, nullable=False)  # '9:00 AM'
    end_time = Column(String, nullable=False)    # '9:30 AM'
    start_minutes = Column(Integer, default=540)
    end_minutes = Column(Integer, default=570)
    status = Column(String, default="Scheduled", index=True)  # 'Scheduled', 'In Consultation', 'Completed', 'Cancelled'
    appointment_type = Column(String, default="General Consultation")
    notes = Column(String, nullable=True)
    preferred_time_slot = Column(String, nullable=True)  # Actual time when appointment was booked
    booked_at = Column(String, nullable=True)  # Timestamp when patient booked the appointment
    vitals = Column(JSON, default=dict)  # bp, pulse, temp, spo2, resp_rate, weight, height, bmi
    examination = Column(JSON, default=dict)  # general, systemic, clinical_findings
    chief_complaint = Column(String, nullable=True)
    recorded_by = Column(String, nullable=True)  # Staff who entered triage vitals & findings
    created_at = Column(DateTime, default=datetime.utcnow)
