from typing import Optional, Dict, Any
from pydantic import BaseModel, Field, model_validator
from datetime import datetime
from app.core.age import MAX_AGE_MONTHS, years_from_months


class AppointmentBase(BaseModel):
    serial_no: Optional[int] = None
    token: Optional[str] = None
    patient_id: Optional[str] = None
    patient_name: str = Field(..., example="Rahul Aryan")
    patient_phone: Optional[str] = None
    patient_dob: Optional[str] = None
    patient_blood_group: Optional[str] = None
    patient_gender: Optional[str] = None
    patient_age: Optional[int] = None
    patient_age_months: Optional[int] = Field(None, ge=0, le=MAX_AGE_MONTHS)
    patient_email: Optional[str] = None
    patient_address: Optional[str] = None
    patient_allergies: Optional[str] = None
    doctor_id: str = Field(..., example="DOC-101")
    doctor_name: str = Field(..., example="Dr. Aryan Sharma")
    specialization: Optional[str] = "General OPD"
    date: str = Field(..., example="2026-10-26")
    start_time: Optional[str] = "9:00 AM"
    end_time: Optional[str] = "9:30 AM"
    start_minutes: Optional[int] = None
    end_minutes: Optional[int] = None
    status: Optional[str] = "Scheduled"
    appointment_type: Optional[str] = "General Consultation"
    notes: Optional[str] = None
    preferred_time_slot: Optional[str] = None
    booked_at: Optional[str] = None
    is_new_patient: Optional[bool] = False
    force_new_uhid: Optional[bool] = False
    vitals: Optional[Dict[str, Any]] = None
    examination: Optional[Dict[str, Any]] = None
    chief_complaint: Optional[str] = None
    recorded_by: Optional[str] = None

    @model_validator(mode="after")
    def _years_from_months(self):
        if self.patient_age_months is not None:
            self.patient_age = years_from_months(self.patient_age_months)
        return self


class AppointmentCreate(AppointmentBase):
    id: Optional[str] = None


class AppointmentUpdate(BaseModel):
    status: Optional[str] = None
    date: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    doctor_id: Optional[str] = None
    doctor_name: Optional[str] = None
    appointment_type: Optional[str] = None
    notes: Optional[str] = None
    patient_id: Optional[str] = None
    patient_name: Optional[str] = None
    patient_phone: Optional[str] = None
    patient_dob: Optional[str] = None
    patient_blood_group: Optional[str] = None
    patient_gender: Optional[str] = None
    patient_age: Optional[int] = None
    patient_age_months: Optional[int] = Field(None, ge=0, le=MAX_AGE_MONTHS)
    patient_email: Optional[str] = None
    patient_address: Optional[str] = None
    patient_allergies: Optional[str] = None
    token: Optional[str] = None
    serial_no: Optional[int] = None
    vitals: Optional[Dict[str, Any]] = None
    examination: Optional[Dict[str, Any]] = None
    chief_complaint: Optional[str] = None
    recorded_by: Optional[str] = None
    # Why the appointment was edited; stored in the audit log with each changed field.
    edit_reason: Optional[str] = None

    @model_validator(mode="after")
    def _years_from_months(self):
        if self.patient_age_months is not None:
            self.patient_age = years_from_months(self.patient_age_months)
        return self


class AppointmentResponse(AppointmentBase):
    id: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
