from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class DoctorBase(BaseModel):
    name: str = Field(..., example="Dr. Rohan Deshpande")
    specialization: str = Field(..., example="Dermatology")
    avatar: Optional[str] = "RD"
    avatar_bg: Optional[str] = "bg-teal-600"
    available: Optional[bool] = True
    status: Optional[str] = "Active"
    room: Optional[str] = "OPD-101"
    phone: Optional[str] = "+91 98765 43210"
    email: Optional[str] = "rohan.d@clinic.com"
    working_days: Optional[List[str]] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    slot1: Optional[Dict[str, Any]] = None
    slot2: Optional[Dict[str, Any]] = None


class DoctorCreate(DoctorBase):
    id: Optional[str] = None


class DoctorUpdate(BaseModel):
    name: Optional[str] = None
    specialization: Optional[str] = None
    available: Optional[bool] = None
    status: Optional[str] = None
    room: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    working_days: Optional[List[str]] = None
    slot1: Optional[Dict[str, Any]] = None
    slot2: Optional[Dict[str, Any]] = None


class DoctorResponse(DoctorBase):
    id: str

    class Config:
        from_attributes = True
