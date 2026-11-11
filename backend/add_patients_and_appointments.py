import sys
from datetime import datetime
from app.db.session import SessionLocal
from app.models.patient import Patient
from app.models.appointment import Appointment
from app.models.doctor import Doctor

def add_data():
    db = SessionLocal()
    try:
        # Define 7 new patients
        patients_data = [
            {
                "id": "UHID-2026-1008",
                "name": "Aditi Deshmukh",
                "avatar": "AD",
                "avatar_bg": "bg-violet-600",
                "age": 29,
                "dob": "1997-04-12",
                "gender": "Female",
                "weight": "54 kg",
                "blood_group": "B+",
                "type": "Dermatology",
                "mobile": "+91 98661 11223",
                "formatted_mobile": "+91 98661 11223",
                "email": "aditi.deshmukh@example.com",
                "address": "#88, RMV 2nd Stage, Bengaluru",
                "doctor": "Dr. Ananya Roy",
                "diagnosis": "Eczema flare-up",
                "allergies": "Latex, Wool",
                "vitals": {"bp": "116/76", "pulse": "74 bpm", "spo2": "99%"},
                "notes": "Scheduled for dermatology review"
            },
            {
                "id": "UHID-2026-1009",
                "name": "Karan Singhania",
                "avatar": "KS",
                "avatar_bg": "bg-emerald-600",
                "age": 42,
                "dob": "1984-09-18",
                "gender": "Male",
                "weight": "76 kg",
                "blood_group": "O+",
                "type": "Cardiology",
                "mobile": "+91 98662 22334",
                "formatted_mobile": "+91 98662 22334",
                "email": "karan.singhania@example.com",
                "address": "#302, Palm Meadows, Whitefield, Bengaluru",
                "doctor": "Dr. Rajesh Sharma",
                "diagnosis": "Dyslipidemia checkup",
                "allergies": "None",
                "vitals": {"bp": "130/84", "pulse": "72 bpm", "spo2": "98%"},
                "notes": "Cardiac routine check scheduled"
            },
            {
                "id": "UHID-2026-1010",
                "name": "Anaya Kapoor",
                "avatar": "AK",
                "avatar_bg": "bg-pink-600",
                "age": 6,
                "dob": "2020-07-22",
                "gender": "Female",
                "weight": "19 kg",
                "blood_group": "A+",
                "type": "Pediatrics",
                "mobile": "+91 98663 33445",
                "formatted_mobile": "+91 98663 33445",
                "email": "kapoor.parents@example.com",
                "address": "#54, 5th Main, JP Nagar 3rd Phase, Bengaluru",
                "doctor": "Dr. Priya Venkat",
                "diagnosis": "Allergic Rhinitis",
                "allergies": "Dust Mites",
                "vitals": {"temp": "98.6 F", "pulse": "92 bpm", "spo2": "99%"},
                "notes": "Pediatric consultation scheduled"
            },
            {
                "id": "UHID-2026-1011",
                "name": "Deepak Sundaram",
                "avatar": "DS",
                "avatar_bg": "bg-blue-600",
                "age": 58,
                "dob": "1968-12-05",
                "gender": "Male",
                "weight": "81 kg",
                "blood_group": "AB-",
                "type": "Orthopedics",
                "mobile": "+91 98664 44556",
                "formatted_mobile": "+91 98664 44556",
                "email": "deepak.sundaram@example.com",
                "address": "#14, 11th Cross, Malleshwaram, Bengaluru",
                "doctor": "Dr. Vikram Sethi",
                "diagnosis": "Lumbar Spondylosis",
                "allergies": "Aspirin",
                "vitals": {"bp": "128/82", "pulse": "70 bpm", "spo2": "98%"},
                "notes": "Orthopedic follow-up appointment"
            },
            {
                "id": "UHID-2026-1012",
                "name": "Pooja Nambiar",
                "avatar": "PN",
                "avatar_bg": "bg-amber-600",
                "age": 34,
                "dob": "1992-03-30",
                "gender": "Female",
                "weight": "58 kg",
                "blood_group": "O-",
                "type": "Neurology",
                "mobile": "+91 98665 55667",
                "formatted_mobile": "+91 98665 55667",
                "email": "pooja.nambiar@example.com",
                "address": "#71, Green Glen Layout, Bellandur, Bengaluru",
                "doctor": "Dr. Sunita Kulkarni",
                "diagnosis": "Tension headache",
                "allergies": "None",
                "vitals": {"bp": "118/74", "pulse": "68 bpm", "spo2": "99%"},
                "notes": "Registered patient - No active appointment"
            },
            {
                "id": "UHID-2026-1013",
                "name": "Harish Chandra",
                "avatar": "HC",
                "avatar_bg": "bg-teal-600",
                "age": 63,
                "dob": "1963-08-14",
                "gender": "Male",
                "weight": "70 kg",
                "blood_group": "B-",
                "type": "Cardiology",
                "mobile": "+91 98666 66778",
                "formatted_mobile": "+91 98666 66778",
                "email": "harish.chandra@example.com",
                "address": "#22, Defence Colony, Indiranagar, Bengaluru",
                "doctor": "Dr. Rajesh Sharma",
                "diagnosis": "Routine follow-up pending",
                "allergies": "Penicillin",
                "vitals": {"bp": "134/86", "pulse": "74 bpm", "spo2": "97%"},
                "notes": "Registered patient - No active appointment"
            },
            {
                "id": "UHID-2026-1014",
                "name": "Tanvi Kulkarni",
                "avatar": "TK",
                "avatar_bg": "bg-rose-600",
                "age": 24,
                "dob": "2002-11-09",
                "gender": "Female",
                "weight": "51 kg",
                "blood_group": "A-",
                "type": "Dermatology",
                "mobile": "+91 98667 77889",
                "formatted_mobile": "+91 98667 77889",
                "email": "tanvi.kulkarni@example.com",
                "address": "#401, Brigade Millennium, JP Nagar, Bengaluru",
                "doctor": "Dr. Ananya Roy",
                "diagnosis": "Skin consultation pending",
                "allergies": "None",
                "vitals": {"bp": "112/72", "pulse": "76 bpm", "spo2": "99%"},
                "notes": "Registered patient - No active appointment"
            }
        ]

        # Add / Upsert Patients
        for p in patients_data:
            existing = db.query(Patient).filter(Patient.id == p["id"]).first()
            if existing:
                for k, v in p.items():
                    setattr(existing, k, v)
                print(f"Updated patient: {p['name']} ({p['id']})")
            else:
                db.add(Patient(**p))
                print(f"Added patient: {p['name']} ({p['id']})")

        # 4 Appointments for the first 4 patients (the remaining 3 have NO appointments)
        appointments_data = [
            {
                "id": "APT-505",
                "serial_no": 5,
                "token": "#5",
                "patient_id": "UHID-2026-1008",
                "patient_name": "Aditi Deshmukh",
                "patient_phone": "+91 98661 11223",
                "patient_dob": "1997-04-12",
                "patient_blood_group": "B+",
                "patient_gender": "Female",
                "patient_age": 29,
                "doctor_id": "DOC-101",
                "doctor_name": "Dr. Ananya Roy",
                "specialization": "Dermatology",
                "date": "2026-10-29",
                "start_time": "11:00 AM",
                "end_time": "11:30 AM",
                "start_minutes": 660,
                "end_minutes": 690,
                "status": "Scheduled",
                "appointment_type": "Dermatology Consultation",
                "notes": "Eczema consultation and treatment prescription"
            },
            {
                "id": "APT-506",
                "serial_no": 6,
                "token": "#6",
                "patient_id": "UHID-2026-1009",
                "patient_name": "Karan Singhania",
                "patient_phone": "+91 98662 22334",
                "patient_dob": "1984-09-18",
                "patient_blood_group": "O+",
                "patient_gender": "Male",
                "patient_age": 42,
                "doctor_id": "DOC-102",
                "doctor_name": "Dr. Rajesh Sharma",
                "specialization": "Cardiology",
                "date": "2026-10-29",
                "start_time": "11:30 AM",
                "end_time": "12:00 PM",
                "start_minutes": 690,
                "end_minutes": 720,
                "status": "Scheduled",
                "appointment_type": "Cardiology Consultation",
                "notes": "Lipid review and ECG assessment"
            },
            {
                "id": "APT-507",
                "serial_no": 7,
                "token": "#7",
                "patient_id": "UHID-2026-1010",
                "patient_name": "Anaya Kapoor",
                "patient_phone": "+91 98663 33445",
                "patient_dob": "2020-07-22",
                "patient_blood_group": "A+",
                "patient_gender": "Female",
                "patient_age": 6,
                "doctor_id": "DOC-103",
                "doctor_name": "Dr. Priya Venkat",
                "specialization": "Pediatrics",
                "date": "2026-10-29",
                "start_time": "12:00 PM",
                "end_time": "12:30 PM",
                "start_minutes": 720,
                "end_minutes": 750,
                "status": "Scheduled",
                "appointment_type": "Pediatric Consultation",
                "notes": "Childhood allergy check and prescription"
            },
            {
                "id": "APT-508",
                "serial_no": 8,
                "token": "#8",
                "patient_id": "UHID-2026-1011",
                "patient_name": "Deepak Sundaram",
                "patient_phone": "+91 98664 44556",
                "patient_dob": "1968-12-05",
                "patient_blood_group": "AB-",
                "patient_gender": "Male",
                "patient_age": 58,
                "doctor_id": "DOC-104",
                "doctor_name": "Dr. Vikram Sethi",
                "specialization": "Orthopedics",
                "date": "2026-10-29",
                "start_time": "02:30 PM",
                "end_time": "03:00 PM",
                "start_minutes": 870,
                "end_minutes": 900,
                "status": "Scheduled",
                "appointment_type": "Orthopedic Consultation",
                "notes": "Lumbar spine check and mobility review"
            }
        ]

        for apt in appointments_data:
            existing = db.query(Appointment).filter(Appointment.id == apt["id"]).first()
            if existing:
                for k, v in apt.items():
                    setattr(existing, k, v)
                print(f"Updated appointment: {apt['id']} for {apt['patient_name']}")
            else:
                db.add(Appointment(**apt))
                print(f"Added appointment: {apt['id']} for {apt['patient_name']}")

        db.commit()
        print("\nSUCCESS: Added 7 patients (4 with active scheduled appointments, 3 without appointments)!")
    except Exception as e:
        db.rollback()
        print("ERROR:", e)
        sys.exit(1)
    finally:
        db.close()

if __name__ == "__main__":
    add_data()
