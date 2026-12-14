from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime


class PrescriptionItem(BaseModel):
    medicine_id: Optional[str] = None
    medicine_name: str
    dosage: Optional[str] = "1 tablet"
    frequency: Optional[str] = "Twice daily (1-0-1)"
    duration: Optional[str] = "5 days"
    quantity: Optional[int] = 10
    instructions: Optional[str] = "After food"
    special_instructions: Optional[str] = None


class VitalsData(BaseModel):
    bp: Optional[str] = None
    pulse: Optional[str] = None
    temp: Optional[str] = None
    resp_rate: Optional[str] = None
    spo2: Optional[str] = None
    weight: Optional[str] = None
    height: Optional[str] = None
    bmi: Optional[str] = None


class ExaminationData(BaseModel):
    general: Optional[str] = None
    systemic: Optional[str] = None
    clinical_findings: Optional[str] = None


class DiagnosisData(BaseModel):
    primary: Optional[str] = None
    secondary: Optional[List[str]] = Field(default_factory=list)
    notes: Optional[str] = None


class FollowUpData(BaseModel):
    enabled: Optional[bool] = False
    period_days: Optional[int] = 7
    date: Optional[str] = None
    instructions: Optional[str] = None


class ConsultationCreate(BaseModel):
    appointment_id: Optional[str] = None
    patient_id: str
    patient_name: str
    patient_uhid: Optional[str] = None
    patient_age: Optional[int] = None
    patient_gender: Optional[str] = None
    patient_phone: Optional[str] = None
    doctor_id: str
    doctor_name: str
    status: Optional[str] = "draft"  # 'draft' | 'completed'

    chief_complaints: Optional[str] = None
    vitals: Optional[Dict[str, Any]] = Field(default_factory=dict)
    examination: Optional[Dict[str, Any]] = Field(default_factory=dict)
    investigations: Optional[str] = None
    diagnosis: Optional[Dict[str, Any]] = Field(default_factory=dict)
    prescriptions: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    advice: Optional[str] = None
    follow_up: Optional[Dict[str, Any]] = Field(default_factory=dict)


class ConsultationUpdate(BaseModel):
    patient_id: Optional[str] = None
    patient_name: Optional[str] = None
    patient_uhid: Optional[str] = None
    patient_age: Optional[int] = None
    patient_gender: Optional[str] = None
    patient_phone: Optional[str] = None
    doctor_id: Optional[str] = None
    doctor_name: Optional[str] = None
    status: Optional[str] = None

    chief_complaints: Optional[str] = None
    vitals: Optional[Dict[str, Any]] = None
    examination: Optional[Dict[str, Any]] = None
    investigations: Optional[str] = None
    diagnosis: Optional[Dict[str, Any]] = None
    prescriptions: Optional[List[Dict[str, Any]]] = None
    advice: Optional[str] = None
    follow_up: Optional[Dict[str, Any]] = None
    # Required when editing a completed consultation; stored in the audit log.
    edit_reason: Optional[str] = None


class ChangePatientRequest(BaseModel):
    new_patient_id: str
    notes: Optional[str] = None


class ConsultationResponse(BaseModel):
    id: str
    appointment_id: Optional[str] = None
    patient_id: str
    patient_name: str
    patient_uhid: Optional[str] = None
    patient_age: Optional[int] = None
    patient_age_months: Optional[int] = None
    patient_gender: Optional[str] = None
    patient_phone: Optional[str] = None
    doctor_id: str
    doctor_name: str
    status: str

    chief_complaints: Optional[str] = None
    vitals: Optional[Dict[str, Any]] = None
    examination: Optional[Dict[str, Any]] = None
    investigations: Optional[str] = None
    diagnosis: Optional[Dict[str, Any]] = None
    prescriptions: Optional[List[Dict[str, Any]]] = None
    advice: Optional[str] = None
    follow_up: Optional[Dict[str, Any]] = None

    created_by_id: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True

