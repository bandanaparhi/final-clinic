from sqlalchemy.orm import Session
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.models.service import ClinicalService
from app.models.pharmacy import Medicine
from app.models.appointment import Appointment
from app.models.billing import Invoice


def init_db(db: Session) -> None:
    # 1. Doctors start fresh and empty with 0 records


    # 2. Seed Clinical Services if not present
    if db.query(ClinicalService).count() == 0:
        services_data = [
            {"id": "SRV-101", "name": "Dermatology Consultation", "category": "Consultation", "department": "Dermatology", "price": 800.0, "duration_minutes": 20},
            {"id": "SRV-102", "name": "General Medicine Review", "category": "Consultation", "department": "General Medicine", "price": 700.0, "duration_minutes": 20},
            {"id": "SRV-103", "name": "Cardiology & 12-Lead ECG", "category": "Diagnostic", "department": "Cardiology", "price": 1200.0, "duration_minutes": 30},
            {"id": "SRV-104", "name": "Antenatal Examination & Ultrasound", "category": "Diagnostic", "department": "Gynecology", "price": 1500.0, "duration_minutes": 30},
            {"id": "SRV-105", "name": "Chemical Peel & Glow Facial", "category": "Cosmetology", "department": "Dermatology", "price": 2200.0, "duration_minutes": 45},
            {"id": "SRV-106", "name": "PRP Hair Restoration Session", "category": "Procedure", "department": "Dermatology", "price": 4200.0, "duration_minutes": 60},
            {"id": "SRV-107", "name": "Joint Infiltration Injection", "category": "Procedure", "department": "Orthopedics", "price": 2500.0, "duration_minutes": 30},
            {"id": "SRV-108", "name": "Infant MMR Booster Vaccination", "category": "Procedure", "department": "Pediatrics", "price": 950.0, "duration_minutes": 15},
        ]
        for s in services_data:
            db.add(ClinicalService(**s))
        db.commit()

    # 3. Seed Medicines if not present
    if db.query(Medicine).count() == 0:
        medicines_data = [
            {"id": "MED-101", "name": "Amoxicillin 500mg", "category": "Antibiotics", "dosage_form": "Capsule", "strength": "500mg", "stock_qty": 0, "unit_price": 85.0},
            {"id": "MED-102", "name": "Paracetamol 650mg", "category": "Analgesics", "dosage_form": "Tablet", "strength": "650mg", "stock_qty": 0, "unit_price": 32.0},
            {"id": "MED-103", "name": "Azithromycin 500mg", "category": "Antibiotics", "dosage_form": "Tablet", "strength": "500mg", "stock_qty": 0, "unit_price": 120.0},
            {"id": "MED-104", "name": "Telmisartan 40mg", "category": "Cardiovascular", "dosage_form": "Tablet", "strength": "40mg", "stock_qty": 0, "unit_price": 95.0},
            {"id": "MED-105", "name": "Atorvastatin 20mg", "category": "Cardiovascular", "dosage_form": "Tablet", "strength": "20mg", "stock_qty": 0, "unit_price": 140.0},
            {"id": "MED-106", "name": "Metformin 500mg SR", "category": "Antidiabetic", "dosage_form": "Tablet", "strength": "500mg", "stock_qty": 0, "unit_price": 45.0},
            {"id": "MED-107", "name": "Tacrolimus 0.1% Ointment", "category": "Dermatology", "dosage_form": "Ointment", "strength": "0.1%", "stock_qty": 0, "unit_price": 380.0},
            {"id": "MED-108", "name": "Mupirocin 2% Ointment", "category": "Dermatology", "dosage_form": "Ointment", "strength": "2%", "stock_qty": 0, "unit_price": 145.0},
            {"id": "MED-109", "name": "Vitamin D3 60k Cholecalciferol", "category": "Vitamins", "dosage_form": "Capsule", "strength": "60,000 IU", "stock_qty": 0, "unit_price": 110.0},
            {"id": "MED-110", "name": "Inositol & Folic Acid", "category": "Gynecology", "dosage_form": "Sachet", "strength": "2000mg", "stock_qty": 0, "unit_price": 280.0},
        ]
        for m in medicines_data:
            db.add(Medicine(**m))
        db.commit()

    # Patients, Appointments, and Invoices start fresh and empty with 0 records

