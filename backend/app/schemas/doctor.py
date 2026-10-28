from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, model_validator


class DoctorBase(BaseModel):
    name: str = Field(..., example="Dr. Aryan Sharma")
    specialization: str = Field(..., example="General OPD")
    avatar: Optional[str] = None
    avatar_bg: Optional[str] = "bg-teal-600"
    available: Optional[bool] = True
    status: Optional[str] = "Active"
    room: Optional[str] = "OPD-101"
    phone: Optional[str] = None
    email: Optional[str] = None
    working_days: Optional[List[str]] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    slot1: Optional[Dict[str, Any]] = None
    slot2: Optional[Dict[str, Any]] = None
    day_slots: Optional[Dict[str, Any]] = None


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
    day_slots: Optional[Dict[str, Any]] = None


class DoctorResponse(DoctorBase):
    id: str

    @model_validator(mode="before")
    @classmethod
    def populate_day_slots(cls, data: Any) -> Any:
        slot1 = getattr(data, "slot1", None)
        if slot1 is None and isinstance(data, dict):
            slot1 = data.get("slot1")
        if isinstance(slot1, dict) and "day_slots" in slot1:
            if hasattr(data, "__dict__"):
                data.__dict__["day_slots"] = slot1["day_slots"]
            elif isinstance(data, dict):
                data["day_slots"] = slot1["day_slots"]
        return data

    class Config:
        from_attributes = True
