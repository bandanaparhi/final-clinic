from typing import Optional
from pydantic import BaseModel, Field
from datetime import datetime


class AppointmentBase(BaseModel):
    serial_no: Optional[int] = 1
    token: Optional[str] = "#1"
    patient_id: Optional[str] = None
    patient_name: str = Field(..., example="Rahul Aryan")
    patient_phone: Optional[str] = "+91 98111 22334"
    doctor_id: str = Field(..., example="DOC-101")
    doctor_name: str = Field(..., example="Dr. Rohan Deshpande")
    specialization: Optional[str] = "Dermatology"
    date: str = Field(..., example="2026-10-26")
    start_time: str = Field(..., example="9:00 AM")
    end_time: str = Field(..., example="9:30 AM")
    start_minutes: Optional[int] = 540
    end_minutes: Optional[int] = 570
    status: Optional[str] = "Scheduled"
    appointment_type: Optional[str] = "General Consultation"
    notes: Optional[str] = None


class AppointmentCreate(AppointmentBase):
    id: Optional[str] = None


class AppointmentUpdate(BaseModel):
    status: Optional[str] = None
    date: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    doctor_id: Optional[str] = None
    doctor_name: Optional[str] = None
    notes: Optional[str] = None


class AppointmentResponse(AppointmentBase):
    id: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
