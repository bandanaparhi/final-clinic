from typing import Optional, Dict, Any
from pydantic import BaseModel, Field
from datetime import datetime


class PatientBase(BaseModel):
    name: str = Field(..., example="Rahul Sharma")
    avatar: Optional[str] = "RS"
    avatar_bg: Optional[str] = "bg-teal-600"
    age: Optional[int] = 34
    gender: Optional[str] = "Male"
    blood_group: Optional[str] = "B+"
    type: Optional[str] = "Dermatology OPD"  # Department / Specialty
    mobile: str = Field(..., example="9845011092")
    formatted_mobile: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    doctor: Optional[str] = "Dr. Rohan Deshpande"  # Consulting Doctor
    diagnosis: Optional[str] = None
    allergies: Optional[str] = None
    vitals: Optional[Dict[str, Any]] = None
    notes: Optional[str] = None
    emergency_contact: Optional[str] = None
    alt_phone: Optional[str] = None


class PatientCreate(PatientBase):
    id: Optional[str] = None  # Auto-generated UHID if not passed


class PatientUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    type: Optional[str] = None
    mobile: Optional[str] = None
    address: Optional[str] = None
    doctor: Optional[str] = None
    diagnosis: Optional[str] = None
    allergies: Optional[str] = None
    vitals: Optional[Dict[str, Any]] = None
    notes: Optional[str] = None


class PatientResponse(PatientBase):
    id: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
