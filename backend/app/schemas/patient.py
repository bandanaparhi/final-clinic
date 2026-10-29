from typing import Optional, Dict, Any
from pydantic import BaseModel, Field
from datetime import datetime


class PatientBase(BaseModel):
    name: str = Field(..., example="Rahul Sharma")
    avatar: Optional[str] = "PT"
    avatar_bg: Optional[str] = "bg-teal-600"
    age: Optional[int] = 34
    dob: Optional[str] = None
    weight: Optional[str] = None  # e.g., '68 kg'
    gender: Optional[str] = "Male"
    blood_group: Optional[str] = "B+"
    type: Optional[str] = None  # Department / Specialty
    mobile: str = Field(..., example="9845011092")
    formatted_mobile: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    doctor: Optional[str] = None  # Consulting Doctor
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
    avatar: Optional[str] = None
    avatar_bg: Optional[str] = None
    age: Optional[int] = None
    dob: Optional[str] = None
    weight: Optional[str] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    type: Optional[str] = None
    mobile: Optional[str] = None
    formatted_mobile: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    doctor: Optional[str] = None
    diagnosis: Optional[str] = None
    allergies: Optional[str] = None
    vitals: Optional[Dict[str, Any]] = None
    notes: Optional[str] = None
    emergency_contact: Optional[str] = None
    alt_phone: Optional[str] = None


class PatientResponse(PatientBase):
    id: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
