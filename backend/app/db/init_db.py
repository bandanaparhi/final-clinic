from sqlalchemy.orm import Session
from datetime import datetime, date, timedelta
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.models.service import ClinicalService
from app.models.pharmacy import Medicine
from app.models.appointment import Appointment
from app.models.billing import Invoice, Payment


def init_db(db: Session) -> None:
    today_str = date.today().isoformat()
    yesterday_str = (date.today() - timedelta(days=1)).isoformat()

    # 1. Seed Doctors if not present (Exactly 3 unique specialist doctors)
    if db.query(Doctor).count() == 0:
        doctors_data = [
            {
                "id": "DOC-893",
                "name": "Dr. jiyu",
                "specialization": "Dermatology",
                "avatar": "J",
                "avatar_bg": "bg-emerald-600",
                "available": True,
                "status": "Active",
                "room": "OPD-101",
                "phone": "+91 98450 58700",
                "email": "jiyu@clinic.com",
                "consultation_fee": "₹700",
                "working_days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
                "slot1": {"name": "Morning OPD", "startTime": "09:00 AM", "endTime": "01:00 PM", "maxCapacity": 10},
                "slot2": {"name": "Evening OPD", "startTime": "04:00 PM", "endTime": "08:00 PM", "maxCapacity": 10},
            },
            {
                "id": "DOC-102",
                "name": "Dr. Rajesh Sharma",
                "specialization": "Cardiology",
                "avatar": "RS",
                "avatar_bg": "bg-blue-600",
                "available": True,
                "status": "Active",
                "room": "OPD-102",
                "phone": "+91 98765 11002",
                "email": "rajesh.sharma@clinic.com",
                "consultation_fee": "₹1200",
                "working_days": ["Mon", "Wed", "Fri", "Sat"],
                "slot1": {"name": "Specialty OPD", "startTime": "10:00 AM", "endTime": "02:00 PM", "maxCapacity": 8},
                "slot2": {"name": "Evening Review", "startTime": "05:00 PM", "endTime": "08:00 PM", "maxCapacity": 6},
            },
            {
                "id": "DOC-103",
                "name": "Dr. Priya Venkat",
                "specialization": "Pediatrics",
                "avatar": "PV",
                "avatar_bg": "bg-amber-600",
                "available": True,
                "status": "Active",
                "room": "OPD-103",
                "phone": "+91 98765 11003",
                "email": "priya.venkat@clinic.com",
                "consultation_fee": "₹500",
                "working_days": ["Mon", "Tue", "Thu", "Fri", "Sat"],
                "slot1": {"name": "Child Wellness", "startTime": "09:30 AM", "endTime": "01:30 PM", "maxCapacity": 14},
                "slot2": {"name": "Evening Clinic", "startTime": "04:30 PM", "endTime": "07:30 PM", "maxCapacity": 10},
            },
        ]
        for d in doctors_data:
            db.add(Doctor(**d))
        db.commit()

    # 2. Seed Clinical Services if not present
    if db.query(ClinicalService).count() == 0:
        services_data = [
            {"id": "SRV-101", "name": "Dermatology Consultation", "category": "Consultation", "department": "Dermatology", "price": 700.0, "duration_minutes": 20},
            {"id": "SRV-102", "name": "General Medicine Review", "category": "Consultation", "department": "General Medicine", "price": 600.0, "duration_minutes": 20},
            {"id": "SRV-103", "name": "Cardiology & 12-Lead ECG", "category": "Diagnostic", "department": "Cardiology", "price": 1200.0, "duration_minutes": 30},
            {"id": "SRV-104", "name": "Pediatric Growth & Wellness Screening", "category": "Diagnostic", "department": "Pediatrics", "price": 500.0, "duration_minutes": 25},
            {"id": "SRV-105", "name": "Chemical Peel & Glow Facial", "category": "Cosmetology", "department": "Dermatology", "price": 2200.0, "duration_minutes": 45},
            {"id": "SRV-106", "name": "PRP Hair Restoration Session", "category": "Procedure", "department": "Dermatology", "price": 4200.0, "duration_minutes": 60},
            {"id": "SRV-107", "name": "Cardiac Stress Echo Examination", "category": "Diagnostic", "department": "Cardiology", "price": 3200.0, "duration_minutes": 45},
            {"id": "SRV-108", "name": "Infant MMR Booster Vaccination", "category": "Procedure", "department": "Pediatrics", "price": 950.0, "duration_minutes": 15},
        ]
        for s in services_data:
            db.add(ClinicalService(**s))
        db.commit()

    # 3. Seed Medicines if not present
    if db.query(Medicine).count() == 0:
        medicines_data = [
            {"id": "MED-101", "name": "Amoxicillin 500mg", "category": "Antibiotics", "dosage_form": "Capsule", "strength": "500mg", "stock_qty": 4, "reorder_level": 20, "unit_price": 85.0},
            {"id": "MED-102", "name": "Paracetamol 650mg", "category": "Analgesics", "dosage_form": "Tablet", "strength": "650mg", "stock_qty": 12, "reorder_level": 50, "unit_price": 32.0},
            {"id": "MED-103", "name": "Azithromycin 500mg", "category": "Antibiotics", "dosage_form": "Tablet", "strength": "500mg", "stock_qty": 8, "reorder_level": 25, "unit_price": 120.0},
            {"id": "MED-104", "name": "Telmisartan 40mg", "category": "Cardiovascular", "dosage_form": "Tablet", "strength": "40mg", "stock_qty": 18, "reorder_level": 30, "unit_price": 95.0},
            {"id": "MED-105", "name": "Atorvastatin 20mg", "category": "Cardiovascular", "dosage_form": "Tablet", "strength": "20mg", "stock_qty": 50, "reorder_level": 20, "unit_price": 140.0},
            {"id": "MED-106", "name": "Metformin 500mg SR", "category": "Antidiabetic", "dosage_form": "Tablet", "strength": "500mg", "stock_qty": 45, "reorder_level": 25, "unit_price": 45.0},
            {"id": "MED-107", "name": "Tacrolimus 0.1% Ointment", "category": "Dermatology", "dosage_form": "Ointment", "strength": "0.1%", "stock_qty": 3, "reorder_level": 15, "unit_price": 380.0},
            {"id": "MED-108", "name": "Mupirocin 2% Ointment", "category": "Dermatology", "dosage_form": "Ointment", "strength": "2%", "stock_qty": 2, "reorder_level": 10, "unit_price": 145.0},
            {"id": "MED-109", "name": "Vitamin D3 60k Cholecalciferol", "category": "Vitamins", "dosage_form": "Capsule", "strength": "60,000 IU", "stock_qty": 60, "reorder_level": 20, "unit_price": 110.0},
            {"id": "MED-110", "name": "Inositol & Folic Acid", "category": "Gynecology", "dosage_form": "Sachet", "strength": "2000mg", "stock_qty": 35, "reorder_level": 15, "unit_price": 280.0},
        ]
        for m in medicines_data:
            db.add(Medicine(**m))
        db.commit()

    # 4. Seed Patients (Exactly 5 unique patients)
    if db.query(Patient).count() == 0:
        patients_data = [
            {
                "id": "UHID-2026-1001",
                "name": "Vikram Malhotra",
                "avatar": "VM",
                "avatar_bg": "bg-teal-600",
                "age": 34,
                "dob": "1992-05-14",
                "gender": "Male",
                "blood_group": "O+",
                "type": "Dermatology",
                "mobile": "+91 98765 01234",
                "formatted_mobile": "+91 98765 01234",
                "email": "vikram.m@example.com",
                "address": "42 Richmond Road, Indiranagar, Bengaluru",
                "doctor": "Dr. jiyu",
                "diagnosis": "Contact Dermatitis & Eczema",
                "allergies": "Sulfa drugs",
                "vitals": {"bp": "120/80", "pulse": "74 bpm", "temp": "98.4°F"},
                "notes": "Routine follow-up for skin rash.",
            },
            {
                "id": "UHID-2026-1002",
                "name": "Pooja Sharma",
                "avatar": "PS",
                "avatar_bg": "bg-purple-600",
                "age": 28,
                "dob": "1998-09-22",
                "gender": "Female",
                "blood_group": "B+",
                "type": "Dermatology",
                "mobile": "+91 98234 56789",
                "formatted_mobile": "+91 98234 56789",
                "email": "pooja.sharma@example.com",
                "address": "15 Koramangala 4th Block, Bengaluru",
                "doctor": "Dr. jiyu",
                "diagnosis": "Acne Vulgaris & Scarring",
                "allergies": "None",
                "vitals": {"bp": "115/75", "pulse": "70 bpm", "temp": "98.6°F"},
                "notes": "Scheduled chemical peel session.",
            },
            {
                "id": "UHID-2026-1003",
                "name": "Ramesh Iyer",
                "avatar": "RI",
                "avatar_bg": "bg-blue-600",
                "age": 52,
                "dob": "1974-03-10",
                "gender": "Male",
                "blood_group": "A+",
                "type": "Cardiology",
                "mobile": "+91 98451 23456",
                "formatted_mobile": "+91 98451 23456",
                "email": "ramesh.iyer@example.com",
                "address": "88 Malleshwaram 7th Cross, Bengaluru",
                "doctor": "Dr. Rajesh Sharma",
                "diagnosis": "Hypertension Stage 1",
                "allergies": "Penicillin",
                "vitals": {"bp": "138/88", "pulse": "78 bpm", "temp": "98.2°F"},
                "notes": "Follow-up for ECG and blood pressure titration.",
            },
            {
                "id": "UHID-2026-1004",
                "name": "Aarav Gupta",
                "avatar": "AG",
                "avatar_bg": "bg-amber-600",
                "age": 6,
                "dob": "2020-07-18",
                "gender": "Male",
                "blood_group": "AB+",
                "type": "Pediatrics",
                "mobile": "+91 99887 76655",
                "formatted_mobile": "+91 99887 76655",
                "email": "parent.gupta@example.com",
                "address": "12 JP Nagar 3rd Phase, Bengaluru",
                "doctor": "Dr. Priya Venkat",
                "diagnosis": "Viral Pyrexia & Pediatric Asthma",
                "allergies": "Dust",
                "vitals": {"bp": "100/65", "pulse": "88 bpm", "temp": "99.1°F"},
                "notes": "Pediatric consultation and nebulization review.",
            },
            {
                "id": "UHID-2026-1005",
                "name": "Kavita Rao",
                "avatar": "KR",
                "avatar_bg": "bg-indigo-600",
                "age": 45,
                "dob": "1981-01-30",
                "gender": "Female",
                "blood_group": "B-",
                "type": "Cardiology",
                "mobile": "+91 96543 21098",
                "formatted_mobile": "+91 96543 21098",
                "email": "kavita.rao@example.com",
                "address": "77 HSR Layout Sector 2, Bengaluru",
                "doctor": "Dr. Rajesh Sharma",
                "diagnosis": "Coronary Artery Disease & Angina",
                "allergies": "NSAIDs (mild)",
                "vitals": {"bp": "124/82", "pulse": "72 bpm", "temp": "98.4°F"},
                "notes": "Registered cardiology patient undergoing lifestyle management.",
            },
        ]
        for p in patients_data:
            db.add(Patient(**p))
        db.commit()

    # 5. Seed Appointments (Exactly 4 active appointments)
    if db.query(Appointment).count() == 0:
        appointments_data = [
            {
                "id": "APT-501",
                "serial_no": 1,
                "token": "#1",
                "patient_id": "UHID-2026-1001",
                "patient_name": "Vikram Malhotra",
                "patient_phone": "+91 98765 01234",
                "patient_dob": "1992-05-14",
                "patient_blood_group": "O+",
                "patient_gender": "Male",
                "patient_age": 34,
                "doctor_id": "DOC-893",
                "doctor_name": "Dr. jiyu",
                "specialization": "Dermatology",
                "date": today_str,
                "start_time": "09:30 AM",
                "end_time": "10:00 AM",
                "start_minutes": 570,
                "end_minutes": 600,
                "status": "Completed",
                "appointment_type": "Dermatology Consultation",
                "notes": "Follow-up consultation completed. Prescription issued.",
            },
            {
                "id": "APT-502",
                "serial_no": 2,
                "token": "#2",
                "patient_id": "UHID-2026-1002",
                "patient_name": "Pooja Sharma",
                "patient_phone": "+91 98234 56789",
                "patient_dob": "1998-09-22",
                "patient_blood_group": "B+",
                "patient_gender": "Female",
                "patient_age": 28,
                "doctor_id": "DOC-893",
                "doctor_name": "Dr. jiyu",
                "specialization": "Dermatology",
                "date": today_str,
                "start_time": "10:30 AM",
                "end_time": "11:15 AM",
                "start_minutes": 630,
                "end_minutes": 675,
                "status": "In Progress",
                "appointment_type": "Chemical Peel & Glow Facial",
                "notes": "Chemical peel procedure ongoing in Room 101.",
            },
            {
                "id": "APT-503",
                "serial_no": 3,
                "token": "#3",
                "patient_id": "UHID-2026-1003",
                "patient_name": "Ramesh Iyer",
                "patient_phone": "+91 98451 23456",
                "patient_dob": "1974-03-10",
                "patient_blood_group": "A+",
                "patient_gender": "Male",
                "patient_age": 52,
                "doctor_id": "DOC-102",
                "doctor_name": "Dr. Rajesh Sharma",
                "specialization": "Cardiology",
                "date": today_str,
                "start_time": "11:30 AM",
                "end_time": "12:00 PM",
                "start_minutes": 690,
                "end_minutes": 720,
                "status": "Scheduled",
                "appointment_type": "Cardiology & 12-Lead ECG",
                "notes": "Routine ECG & blood pressure review.",
            },
            {
                "id": "APT-504",
                "serial_no": 4,
                "token": "#4",
                "patient_id": "UHID-2026-1004",
                "patient_name": "Aarav Gupta",
                "patient_phone": "+91 99887 76655",
                "patient_dob": "2020-07-18",
                "patient_blood_group": "AB+",
                "patient_gender": "Male",
                "patient_age": 6,
                "doctor_id": "DOC-103",
                "doctor_name": "Dr. Priya Venkat",
                "specialization": "Pediatrics",
                "date": today_str,
                "start_time": "02:00 PM",
                "end_time": "02:30 PM",
                "start_minutes": 840,
                "end_minutes": 870,
                "status": "Scheduled",
                "appointment_type": "Pediatric Growth & Wellness Screening",
                "notes": "Child health assessment and booster vaccination.",
            },
        ]
        for a in appointments_data:
            db.add(Appointment(**a))
        db.commit()

    # 6. Seed Invoices and Payments
    if db.query(Invoice).count() == 0:
        invoices_data = [
            {
                "id": "INV-2026-1026",
                "invoice_number": "INV-2026-1026",
                "date": yesterday_str,
                "time": "09:45 AM",
                "due_date": yesterday_str,
                "invoice_type": "Consultation",
                "patient_id": "UHID-2026-1001",
                "patient_name": "Vikram Malhotra",
                "patient_phone": "+91 98765 01234",
                "doctor_id": "DOC-893",
                "doctor_name": "Dr. jiyu",
                "doctor_specialty": "Dermatology",
                "items": [
                    {"id": 1, "description": "Dermatology Consultation", "category": "Consultation", "quantity": 1, "unitPrice": 700.0, "discount": 0.0, "total": 700.0}
                ],
                "subtotal": 700.0,
                "gross_total": 700.0,
                "net_payable": 700.0,
                "total": 700.0,
                "amount_paid": 700.0,
                "balance_due": 0.0,
                "payment_mode": "Cash",
                "payment_method": "Cash",
                "payment_status": "Paid",
                "payment_date": yesterday_str,
                "summary_service": "Dermatology Consultation",
            },
            {
                "id": "INV-2026-1028",
                "invoice_number": "INV-2026-1028",
                "date": yesterday_str,
                "time": "10:45 AM",
                "due_date": yesterday_str,
                "invoice_type": "Cosmetology",
                "patient_id": "UHID-2026-1002",
                "patient_name": "Pooja Sharma",
                "patient_phone": "+91 98234 56789",
                "doctor_id": "DOC-893",
                "doctor_name": "Dr. jiyu",
                "doctor_specialty": "Dermatology",
                "items": [
                    {"id": 1, "description": "Chemical Peel & Glow Facial", "category": "Cosmetology", "quantity": 1, "unitPrice": 2200.0, "discount": 0.0, "total": 2200.0}
                ],
                "subtotal": 2200.0,
                "gross_total": 2200.0,
                "net_payable": 2200.0,
                "total": 2200.0,
                "amount_paid": 2200.0,
                "balance_due": 0.0,
                "payment_mode": "UPI",
                "payment_method": "UPI",
                "payment_status": "Paid",
                "payment_date": yesterday_str,
                "summary_service": "Chemical Peel & Glow Facial",
            },
            {
                "id": "INV-2026-1029",
                "invoice_number": "INV-2026-1029",
                "date": yesterday_str,
                "time": "11:45 AM",
                "due_date": yesterday_str,
                "invoice_type": "Diagnostic",
                "patient_id": "UHID-2026-1003",
                "patient_name": "Ramesh Iyer",
                "patient_phone": "+91 98451 23456",
                "doctor_id": "DOC-102",
                "doctor_name": "Dr. Rajesh Sharma",
                "doctor_specialty": "Cardiology",
                "items": [
                    {"id": 1, "description": "Cardiology & 12-Lead ECG", "category": "Diagnostic", "quantity": 1, "unitPrice": 1200.0, "discount": 0.0, "total": 1200.0}
                ],
                "subtotal": 1200.0,
                "gross_total": 1200.0,
                "net_payable": 1200.0,
                "total": 1200.0,
                "amount_paid": 1200.0,
                "balance_due": 0.0,
                "payment_mode": "UPI",
                "payment_method": "UPI",
                "payment_status": "Paid",
                "payment_date": yesterday_str,
                "summary_service": "Cardiology & 12-Lead ECG",
            },
        ]
        for inv in invoices_data:
            db.add(Invoice(**inv))
        db.commit()

        # Add corresponding payments
        for inv in invoices_data:
            payment = Payment(
                invoice_id=inv["id"],
                invoice_number=inv["invoice_number"],
                patient_name=inv["patient_name"],
                amount=inv["amount_paid"],
                method=inv["payment_mode"],
                reference=f"TXN-{inv['invoice_number']}",
                notes="Settled at reception",
            )
            db.add(payment)
        db.commit()

