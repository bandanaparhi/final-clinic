from sqlalchemy.orm import Session
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.models.service import ClinicalService
from app.models.pharmacy import Medicine
from app.models.appointment import Appointment
from app.models.billing import Invoice


def init_db(db: Session) -> None:
    # 1. Seed Doctors if not present
    if db.query(Doctor).count() == 0:
        doctors_data = [
            {
                "id": "DOC-101",
                "name": "Dr. Rohan Deshpande",
                "specialization": "Dermatology",
                "avatar": "RD",
                "avatar_bg": "bg-teal-600",
                "available": True,
                "status": "Active",
                "room": "OPD-101",
                "phone": "+91 98765 43210",
                "email": "rohan.d@clinic.com",
                "working_days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
                "slot1": {"name": "Morning OPD", "startTime": "09:00 AM", "endTime": "01:00 PM", "maxCapacity": 10},
                "slot2": {"name": "Evening OPD", "startTime": "04:00 PM", "endTime": "08:00 PM", "maxCapacity": 10},
            },
            {
                "id": "DOC-102",
                "name": "Dr. Meera Iyer",
                "specialization": "General Medicine",
                "avatar": "MI",
                "avatar_bg": "bg-purple-600",
                "available": True,
                "status": "Active",
                "room": "OPD-102",
                "phone": "+91 98765 43211",
                "email": "meera.i@clinic.com",
                "working_days": ["Mon", "Tue", "Wed", "Thu", "Fri"],
                "slot1": {"name": "Morning OPD", "startTime": "09:00 AM", "endTime": "01:00 PM", "maxCapacity": 10},
                "slot2": {"name": "Evening OPD", "startTime": "02:00 PM", "endTime": "06:00 PM", "maxCapacity": 10},
            },
            {
                "id": "DOC-103",
                "name": "Dr. Amit Kumar",
                "specialization": "Cardiology",
                "avatar": "AK",
                "avatar_bg": "bg-blue-600",
                "available": True,
                "status": "Active",
                "room": "OPD-103",
                "phone": "+91 98765 43212",
                "email": "amit.k@clinic.com",
                "working_days": ["Mon", "Wed", "Fri", "Sat"],
                "slot1": {"name": "Morning OPD", "startTime": "10:00 AM", "endTime": "01:30 PM", "maxCapacity": 8},
                "slot2": {"name": "Evening OPD", "startTime": "04:30 PM", "endTime": "08:30 PM", "maxCapacity": 8},
            },
            {
                "id": "DOC-104",
                "name": "Dr. Priya Sharma",
                "specialization": "Gynecology",
                "avatar": "PS",
                "avatar_bg": "bg-rose-600",
                "available": True,
                "status": "Active",
                "room": "OPD-104",
                "phone": "+91 98765 43213",
                "email": "priya.s@clinic.com",
                "working_days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
                "slot1": {"name": "Morning OPD", "startTime": "09:30 AM", "endTime": "01:30 PM", "maxCapacity": 10},
                "slot2": {"name": "Evening OPD", "startTime": "04:00 PM", "endTime": "07:30 PM", "maxCapacity": 10},
            },
            {
                "id": "DOC-105",
                "name": "Dr. Vikram Singh",
                "specialization": "Orthopedics",
                "avatar": "VS",
                "avatar_bg": "bg-amber-600",
                "available": True,
                "status": "Active",
                "room": "OPD-105",
                "phone": "+91 98765 43214",
                "email": "vikram.s@clinic.com",
                "working_days": ["Mon", "Tue", "Thu", "Sat"],
                "slot1": {"name": "Morning OPD", "startTime": "09:30 AM", "endTime": "01:00 PM", "maxCapacity": 8},
                "slot2": {"name": "Evening OPD", "startTime": "03:00 PM", "endTime": "06:30 PM", "maxCapacity": 8},
            },
            {
                "id": "DOC-106",
                "name": "Dr. Ananya Patel",
                "specialization": "Pediatrics",
                "avatar": "AP",
                "avatar_bg": "bg-emerald-600",
                "available": True,
                "status": "Active",
                "room": "OPD-106",
                "phone": "+91 98765 43215",
                "email": "ananya.p@clinic.com",
                "working_days": ["Mon", "Tue", "Wed", "Fri", "Sat"],
                "slot1": {"name": "Morning OPD", "startTime": "09:00 AM", "endTime": "01:00 PM", "maxCapacity": 10},
                "slot2": {"name": "Evening OPD", "startTime": "03:30 PM", "endTime": "07:00 PM", "maxCapacity": 10},
            },
        ]
        for d in doctors_data:
            db.add(Doctor(**d))
        db.commit()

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
            {"id": "MED-101", "name": "Amoxicillin 500mg", "category": "Antibiotics", "dosage_form": "Capsule", "strength": "500mg", "stock_qty": 140, "unit_price": 85.0},
            {"id": "MED-102", "name": "Paracetamol 650mg", "category": "Analgesics", "dosage_form": "Tablet", "strength": "650mg", "stock_qty": 450, "unit_price": 32.0},
            {"id": "MED-103", "name": "Azithromycin 500mg", "category": "Antibiotics", "dosage_form": "Tablet", "strength": "500mg", "stock_qty": 95, "unit_price": 120.0},
            {"id": "MED-104", "name": "Telmisartan 40mg", "category": "Cardiovascular", "dosage_form": "Tablet", "strength": "40mg", "stock_qty": 180, "unit_price": 95.0},
            {"id": "MED-105", "name": "Atorvastatin 20mg", "category": "Cardiovascular", "dosage_form": "Tablet", "strength": "20mg", "stock_qty": 110, "unit_price": 140.0},
            {"id": "MED-106", "name": "Metformin 500mg SR", "category": "Antidiabetic", "dosage_form": "Tablet", "strength": "500mg", "stock_qty": 300, "unit_price": 45.0},
            {"id": "MED-107", "name": "Tacrolimus 0.1% Ointment", "category": "Dermatology", "dosage_form": "Ointment", "strength": "0.1%", "stock_qty": 45, "unit_price": 380.0},
            {"id": "MED-108", "name": "Mupirocin 2% Ointment", "category": "Dermatology", "dosage_form": "Ointment", "strength": "2%", "stock_qty": 60, "unit_price": 145.0},
            {"id": "MED-109", "name": "Vitamin D3 60k Cholecalciferol", "category": "Vitamins", "dosage_form": "Capsule", "strength": "60,000 IU", "stock_qty": 220, "unit_price": 110.0},
            {"id": "MED-110", "name": "Inositol & Folic Acid", "category": "Gynecology", "dosage_form": "Sachet", "strength": "2000mg", "stock_qty": 80, "unit_price": 280.0},
        ]
        for m in medicines_data:
            db.add(Medicine(**m))
        db.commit()

    # 4. Seed Patients if not present
    if db.query(Patient).count() == 0:
        patients_data = [
            {
                "id": "UHID-2026-0049",
                "name": "Rahul Sharma",
                "avatar": "RS",
                "avatar_bg": "bg-teal-600",
                "age": 34,
                "gender": "Male",
                "blood_group": "B+",
                "type": "Dermatology OPD",
                "mobile": "9845011092",
                "formatted_mobile": "+91 98450 11092",
                "address": "Green Glen Villa #14, Sector 3, Whitefield",
                "doctor": "Dr. Rohan Deshpande",
                "diagnosis": "Atopic Dermatitis & Facial Erythema",
                "allergies": "Penicillin, Sulfa drugs",
                "vitals": {"bp": "122/80", "pulse": "74 bpm", "weight": "72 kg", "height": "176 cm"},
                "notes": "Responding well to topical tacrolimus 0.1%. Advised high SPF sun protection.",
            },
            {
                "id": "UHID-2026-0048",
                "name": "Priya Das",
                "avatar": "PD",
                "avatar_bg": "bg-purple-600",
                "age": 29,
                "gender": "Female",
                "blood_group": "O+",
                "type": "Cosmetology",
                "mobile": "9811044521",
                "formatted_mobile": "+91 98110 44521",
                "address": "Apex Towers, Suite 402, Outer Ring Road",
                "doctor": "Dr. Rohan Deshpande",
                "diagnosis": "Acne Scar Revision",
                "allergies": "None reported",
                "vitals": {"bp": "116/74", "pulse": "78 bpm", "weight": "58 kg", "height": "163 cm"},
                "notes": "Session 2 completed. Mild erythema; post-procedure soothing gel applied.",
            },
            {
                "id": "UHID-2026-0047",
                "name": "Amit Verma",
                "avatar": "AV",
                "avatar_bg": "bg-amber-600",
                "age": 42,
                "gender": "Male",
                "blood_group": "A+",
                "type": "General Medicine",
                "mobile": "9875675765",
                "formatted_mobile": "+91 98756 75765",
                "address": "Silver Oak Enclave, Block B, HSR Layout",
                "doctor": "Dr. Meera Iyer",
                "diagnosis": "Essential Hypertension & Dyslipidemia",
                "allergies": "Aspirin",
                "vitals": {"bp": "136/88", "pulse": "82 bpm", "weight": "84 kg", "height": "178 cm"},
                "notes": "Telmisartan titration needed if home BP averages > 130/80.",
            },
            {
                "id": "UHID-2026-0046",
                "name": "Sunita Rao",
                "avatar": "SR",
                "avatar_bg": "bg-rose-500",
                "age": 55,
                "gender": "Female",
                "blood_group": "AB+",
                "type": "Cardiology",
                "mobile": "9897932435",
                "formatted_mobile": "+91 98979 32435",
                "address": "Prestige Shantiniketan, Tower 12, Whitefield",
                "doctor": "Dr. Amit Kumar",
                "diagnosis": "Ischemic Heart Disease (Post-PTCA)",
                "allergies": "Sulfa",
                "vitals": {"bp": "128/82", "pulse": "68 bpm", "weight": "66 kg", "height": "158 cm"},
                "notes": "Stable. EF 55%. Advised cardiac rehabilitation and brisk walking.",
            },
        ]
        for p in patients_data:
            db.add(Patient(**p))
        db.commit()

    # 5. Seed initial Appointments if not present
    if db.query(Appointment).count() == 0:
        apts_data = [
            {
                "id": "APT-501",
                "serial_no": 1,
                "token": "#1",
                "patient_id": "UHID-2026-0049",
                "patient_name": "Rahul Aryan",
                "patient_phone": "+91 98111 22334",
                "doctor_id": "DOC-101",
                "doctor_name": "Dr. Rohan Deshpande",
                "specialization": "Dermatology",
                "date": "2026-10-26",
                "start_time": "9:00 AM",
                "end_time": "9:30 AM",
                "status": "Completed",
                "appointment_type": "Acne Consultation",
                "notes": "Prescribed topical tretinoin. Advised non-comedogenic sunscreen.",
            },
            {
                "id": "APT-502",
                "serial_no": 2,
                "token": "#2",
                "patient_id": "UHID-2026-0048",
                "patient_name": "Lashkar Singh",
                "patient_phone": "+91 98222 33445",
                "doctor_id": "DOC-101",
                "doctor_name": "Dr. Rohan Deshpande",
                "specialization": "Dermatology",
                "date": "2026-10-26",
                "start_time": "10:00 AM",
                "end_time": "10:30 AM",
                "status": "In Consultation",
                "appointment_type": "Eczema Flare-up",
                "notes": "Skin patch test requested. Barrier emollient recommended.",
            },
            {
                "id": "APT-601",
                "serial_no": 1,
                "token": "#1",
                "patient_name": "Suresh Nair",
                "patient_phone": "+91 98450 11092",
                "doctor_id": "DOC-101",
                "doctor_name": "Dr. Rohan Deshpande",
                "specialization": "Dermatology",
                "date": "2026-10-27",
                "start_time": "9:00 AM",
                "end_time": "9:30 AM",
                "status": "Completed",
                "appointment_type": "Acne Scar Treatment",
                "notes": "Fractional CO2 laser follow-up.",
            },
            {
                "id": "APT-602",
                "serial_no": 2,
                "token": "#2",
                "patient_name": "Kavita Patel",
                "patient_phone": "+91 98110 44521",
                "doctor_id": "DOC-101",
                "doctor_name": "Dr. Rohan Deshpande",
                "specialization": "Dermatology",
                "date": "2026-10-27",
                "start_time": "10:00 AM",
                "end_time": "10:30 AM",
                "status": "In Consultation",
                "appointment_type": "Chemical Peel & Glow",
                "notes": "Glycolic 35% pass completed.",
            },
        ]
        for a in apts_data:
            db.add(Appointment(**a))
        db.commit()

    # 6. Seed initial Invoices if not present
    if db.query(Invoice).count() == 0:
        inv_data = [
            {
                "id": "INV-2026-101",
                "invoice_number": "INV-2026-101",
                "date": "2026-10-26",
                "patient_id": "UHID-2026-0049",
                "patient_name": "Rahul Sharma",
                "patient_phone": "+91 98450 11092",
                "doctor_id": "DOC-101",
                "doctor_name": "Dr. Rohan Deshpande",
                "services": [{"service_id": "SRV-101", "name": "Dermatology Consultation", "rate": 800.0, "quantity": 1, "total": 800.0}],
                "medicines": [{"medicine_id": "MED-107", "name": "Tacrolimus 0.1% Ointment", "unit_price": 380.0, "quantity": 1, "discount_percent": 10.0, "discount_amount": 38.0, "net_total": 342.0}],
                "subtotal_services": 800.0,
                "subtotal_medicines": 380.0,
                "total_medicine_discount": 38.0,
                "gross_total": 1142.0,
                "tax_total": 205.56,
                "net_payable": 1347.56,
                "payment_mode": "UPI",
                "payment_status": "Paid",
                "notes": "First consultation and topical medication.",
            }
        ]
        for i in inv_data:
            db.add(Invoice(**i))
        db.commit()
