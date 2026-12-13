from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field, model_validator


class DoctorBase(BaseModel):
    name: str = Field(..., example="Dr. Aryan Sharma")
    specialization: str = Field(..., example="General OPD")
    avatar: Optional[str] = None
    avatar_bg: Optional[str] = "bg-teal-600"
    profile_photo: Optional[str] = None
    letterhead_image: Optional[str] = None
    gender: Optional[str] = "Male"
    dob: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    available: Optional[bool] = True
    status: Optional[str] = "Active"
    room: Optional[str] = "OPD-101"
    phone: Optional[str] = None
    email: Optional[str] = None

    # Professional Details
    qualifications: Optional[str] = "MBBS, MD"
    degrees: Optional[List[Any]] = None
    experience_years: Optional[str] = "8 yrs"
    registration_number: Optional[str] = "DMC-12345"
    medical_council: Optional[str] = "Medical Council of India"
    languages: Optional[List[str]] = None
    bio: Optional[str] = None
    clinical_expertise: Optional[List[str]] = None
    areas_of_interest: Optional[List[str]] = None

    # Clinical & Services
    procedures_offered: Optional[List[str]] = None
    services_offered: Optional[List[Any]] = None
    department: Optional[str] = "General OPD"
    consultation_fee: Optional[str] = "₹700"
    consultationFee: Optional[str] = None
    consultation_duration: Optional[int] = 15
    opd_guidelines: Optional[str] = None
    patient_instructions: Optional[str] = None
    follow_up_instructions: Optional[str] = None

    # Prescription Quick Selects & Presets
    quick_complaints: Optional[List[str]] = None
    quick_advice: Optional[List[str]] = None

    # Schedules & Availability
    working_days: Optional[List[str]] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    slot1: Optional[Dict[str, Any]] = None
    slot2: Optional[Dict[str, Any]] = None
    day_slots: Optional[Dict[str, Any]] = None
    daySlots: Optional[Dict[str, Any]] = None
    leaves: Optional[List[Any]] = None
    special_availability: Optional[Dict[str, Any]] = None

    # Documents
    documents: Optional[List[Any]] = None


class DoctorCreate(DoctorBase):
    id: Optional[str] = None


class DoctorUpdate(BaseModel):
    name: Optional[str] = None
    specialization: Optional[str] = None
    avatar: Optional[str] = None
    avatar_bg: Optional[str] = None
    profile_photo: Optional[str] = None
    letterhead_image: Optional[str] = None
    gender: Optional[str] = None
    dob: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    available: Optional[bool] = None
    status: Optional[str] = None
    room: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None

    # Professional Details
    qualifications: Optional[str] = None
    degrees: Optional[List[Any]] = None
    experience_years: Optional[str] = None
    registration_number: Optional[str] = None
    medical_council: Optional[str] = None
    languages: Optional[List[str]] = None
    bio: Optional[str] = None
    clinical_expertise: Optional[List[str]] = None
    areas_of_interest: Optional[List[str]] = None

    # Clinical & Services
    procedures_offered: Optional[List[str]] = None
    services_offered: Optional[List[Any]] = None
    department: Optional[str] = None
    consultation_fee: Optional[str] = None
    consultationFee: Optional[str] = None
    consultation_duration: Optional[int] = None
    opd_guidelines: Optional[str] = None
    patient_instructions: Optional[str] = None
    follow_up_instructions: Optional[str] = None

    # Prescription Quick Selects & Presets
    quick_complaints: Optional[List[str]] = None
    quick_advice: Optional[List[str]] = None

    # Schedules & Availability
    working_days: Optional[List[str]] = None
    slot1: Optional[Dict[str, Any]] = None
    slot2: Optional[Dict[str, Any]] = None
    day_slots: Optional[Dict[str, Any]] = None
    daySlots: Optional[Dict[str, Any]] = None
    leaves: Optional[List[Any]] = None
    special_availability: Optional[Dict[str, Any]] = None

    # Documents
    documents: Optional[List[Any]] = None


class DoctorResponse(DoctorBase):
    id: str

    @model_validator(mode="before")
    @classmethod
    def populate_doctor_fields(cls, data: Any) -> Any:
        slot1 = getattr(data, "slot1", None)
        if slot1 is None and isinstance(data, dict):
            slot1 = data.get("slot1")
        if isinstance(slot1, dict) and "day_slots" in slot1:
            if hasattr(data, "__dict__"):
                data.__dict__["day_slots"] = slot1["day_slots"]
                data.__dict__["daySlots"] = slot1["day_slots"]
            elif isinstance(data, dict):
                data["day_slots"] = slot1["day_slots"]
                data["daySlots"] = slot1["day_slots"]

        day_slots = getattr(data, "day_slots", None)
        if day_slots is None and isinstance(data, dict):
            day_slots = data.get("day_slots")
        if day_slots:
            if hasattr(data, "__dict__"):
                data.__dict__["daySlots"] = day_slots
            elif isinstance(data, dict):
                data["daySlots"] = day_slots

        fee = getattr(data, "consultation_fee", None)
        if fee is None and isinstance(data, dict):
            fee = data.get("consultation_fee") or data.get("consultationFee")
        if fee:
            if hasattr(data, "__dict__"):
                data.__dict__["consultationFee"] = fee
            elif isinstance(data, dict):
                data["consultationFee"] = fee
        return data

    class Config:
        from_attributes = True


class DoctorProfileAuditResponse(BaseModel):
    id: str
    doctor_id: str
    modified_by_id: Optional[str] = None
    modified_by_name: Optional[str] = None
    user_role: Optional[str] = None
    field_updated: str
    previous_value: Optional[str] = None
    new_value: Optional[str] = None
    created_at: Any

    class Config:
        from_attributes = True
