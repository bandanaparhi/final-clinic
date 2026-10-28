import sys
from app.db.session import SessionLocal
from app.models.doctor import Doctor
from app.models.patient import Patient

def seed_data():
    db = SessionLocal()
    try:
        # 5 Doctors with different specializations and fees
        doctors_data = [
            {
                "id": "DOC-101",
                "name": "Dr. Ananya Roy",
                "specialization": "Dermatology",
                "avatar": "AR",
                "avatar_bg": "bg-purple-600",
                "available": True,
                "status": "Active",
                "room": "OPD-102",
                "phone": "+91 98451 11223",
                "email": "ananya.roy@clinic.com",
                "working_days": ["Mon", "Tue", "Wed", "Thu", "Fri"],
                "consultation_fee": "₹800",
                "slot1": {
                    "name": "Morning OPD",
                    "startTime": "09:00 AM",
                    "endTime": "01:00 PM",
                    "maxCapacity": 12
                },
                "slot2": {
                    "name": "Evening OPD",
                    "startTime": "04:00 PM",
                    "endTime": "08:00 PM",
                    "maxCapacity": 10
                }
            },
            {
                "id": "DOC-102",
                "name": "Dr. Rajesh Sharma",
                "specialization": "Cardiology",
                "avatar": "RS",
                "avatar_bg": "bg-rose-600",
                "available": True,
                "status": "Active",
                "room": "OPD-201",
                "phone": "+91 98452 22334",
                "email": "rajesh.sharma@clinic.com",
                "working_days": ["Mon", "Tue", "Wed", "Fri", "Sat"],
                "consultation_fee": "₹1200",
                "slot1": {
                    "name": "Morning OPD",
                    "startTime": "09:30 AM",
                    "endTime": "01:30 PM",
                    "maxCapacity": 10
                },
                "slot2": {
                    "name": "Evening OPD",
                    "startTime": "05:00 PM",
                    "endTime": "08:30 PM",
                    "maxCapacity": 8
                }
            },
            {
                "id": "DOC-103",
                "name": "Dr. Priya Venkat",
                "specialization": "Pediatrics",
                "avatar": "PV",
                "avatar_bg": "bg-amber-600",
                "available": True,
                "status": "Active",
                "room": "OPD-105",
                "phone": "+91 98453 33445",
                "email": "priya.venkat@clinic.com",
                "working_days": ["Mon", "Wed", "Thu", "Fri", "Sat"],
                "consultation_fee": "₹500",
                "slot1": {
                    "name": "Morning OPD",
                    "startTime": "09:00 AM",
                    "endTime": "01:00 PM",
                    "maxCapacity": 15
                },
                "slot2": {
                    "name": "Evening OPD",
                    "startTime": "04:00 PM",
                    "endTime": "07:30 PM",
                    "maxCapacity": 10
                }
            },
            {
                "id": "DOC-104",
                "name": "Dr. Vikram Sethi",
                "specialization": "Orthopedics",
                "avatar": "VS",
                "avatar_bg": "bg-blue-600",
                "available": True,
                "status": "Active",
                "room": "OPD-302",
                "phone": "+91 98454 44556",
                "email": "vikram.sethi@clinic.com",
                "working_days": ["Tue", "Wed", "Thu", "Fri", "Sat"],
                "consultation_fee": "₹900",
                "slot1": {
                    "name": "Morning OPD",
                    "startTime": "10:00 AM",
                    "endTime": "02:00 PM",
                    "maxCapacity": 10
                },
                "slot2": {
                    "name": "Evening OPD",
                    "startTime": "05:00 PM",
                    "endTime": "08:00 PM",
                    "maxCapacity": 8
                }
            },
            {
                "id": "DOC-105",
                "name": "Dr. Sunita Kulkarni",
                "specialization": "Neurology",
                "avatar": "SK",
                "avatar_bg": "bg-indigo-600",
                "available": True,
                "status": "Active",
                "room": "OPD-401",
                "phone": "+91 98455 55667",
                "email": "sunita.kulkarni@clinic.com",
                "working_days": ["Mon", "Tue", "Thu", "Fri"],
                "consultation_fee": "₹1500",
                "slot1": {
                    "name": "Morning OPD",
                    "startTime": "10:00 AM",
                    "endTime": "01:30 PM",
                    "maxCapacity": 8
                },
                "slot2": {
                    "name": "Evening OPD",
                    "startTime": "04:30 PM",
                    "endTime": "07:30 PM",
                    "maxCapacity": 6
                }
            }
        ]

        for d_info in doctors_data:
            existing_doc = db.query(Doctor).filter(Doctor.id == d_info["id"]).first()
            if existing_doc:
                for k, v in d_info.items():
                    setattr(existing_doc, k, v)
                print(f"Updated doctor {d_info['name']} ({d_info['id']}) - Fee: {d_info['consultation_fee']}")
            else:
                new_doc = Doctor(**d_info)
                db.add(new_doc)
                print(f"Added doctor {d_info['name']} ({d_info['id']}) - Fee: {d_info['consultation_fee']}")

        # 5 Patients
        patients_data = [
            {
                "id": "UHID-2026-1003",
                "name": "Aarav Patel",
                "avatar": "AP",
                "avatar_bg": "bg-emerald-600",
                "age": 28,
                "dob": "1998-05-14",
                "gender": "Male",
                "blood_group": "O+",
                "type": "Dermatology",
                "mobile": "+91 98111 22334",
                "formatted_mobile": "+91 98111 22334",
                "email": "aarav.patel@example.com",
                "address": "#12, 4th Cross, Indiranagar, Bengaluru",
                "doctor": "Dr. Ananya Roy",
                "diagnosis": "Acne Vulgaris",
                "allergies": "Dust, Pollen",
                "vitals": {"bp": "118/78", "pulse": "72 bpm", "spo2": "99%"},
                "notes": "Follow-up consultation for skin clearing regimen"
            },
            {
                "id": "UHID-2026-1004",
                "name": "Sneha Rao",
                "avatar": "SR",
                "avatar_bg": "bg-pink-600",
                "age": 45,
                "dob": "1981-11-20",
                "gender": "Female",
                "blood_group": "B+",
                "type": "Cardiology",
                "mobile": "+91 98222 33445",
                "formatted_mobile": "+91 98222 33445",
                "email": "sneha.rao@example.com",
                "address": "#405, Prestige Towers, Koramangala, Bengaluru",
                "doctor": "Dr. Rajesh Sharma",
                "diagnosis": "Mild Hypertension",
                "allergies": "Sulfa drugs",
                "vitals": {"bp": "136/88", "pulse": "76 bpm", "spo2": "98%"},
                "notes": "Quarterly cardiology review and ECG check"
            },
            {
                "id": "UHID-2026-1005",
                "name": "Rohan Gupta",
                "avatar": "RG",
                "avatar_bg": "bg-amber-600",
                "age": 8,
                "dob": "2018-03-09",
                "gender": "Male",
                "blood_group": "A+",
                "type": "Pediatrics",
                "mobile": "+91 98333 44556",
                "formatted_mobile": "+91 98333 44556",
                "email": "gupta.parents@example.com",
                "address": "#78, HSR Layout Sector 2, Bengaluru",
                "doctor": "Dr. Priya Venkat",
                "diagnosis": "Seasonal Viral Pharyngitis",
                "allergies": "Peanuts",
                "vitals": {"temp": "99.2 F", "pulse": "88 bpm", "spo2": "99%"},
                "notes": "Childhood fever and throat irritation, prescribed syrup"
            },
            {
                "id": "UHID-2026-1006",
                "name": "Kavita Joshi",
                "avatar": "KJ",
                "avatar_bg": "bg-teal-600",
                "age": 52,
                "dob": "1974-08-25",
                "gender": "Female",
                "blood_group": "AB+",
                "type": "Orthopedics",
                "mobile": "+91 98444 55667",
                "formatted_mobile": "+91 98444 55667",
                "email": "kavita.joshi@example.com",
                "address": "#19, Malleshwaram 8th Main, Bengaluru",
                "doctor": "Dr. Vikram Sethi",
                "diagnosis": "Knee Osteoarthritis (Grade 1)",
                "allergies": "None",
                "vitals": {"bp": "124/82", "pulse": "74 bpm", "spo2": "98%"},
                "notes": "Joint pain management, recommended knee physiotherapy"
            },
            {
                "id": "UHID-2026-1007",
                "name": "Manish Verma",
                "avatar": "MV",
                "avatar_bg": "bg-indigo-600",
                "age": 39,
                "dob": "1987-01-15",
                "gender": "Male",
                "blood_group": "O-",
                "type": "Neurology",
                "mobile": "+91 98555 66778",
                "formatted_mobile": "+91 98555 66778",
                "email": "manish.verma@example.com",
                "address": "#204, Whitefield Main Road, Bengaluru",
                "doctor": "Dr. Sunita Kulkarni",
                "diagnosis": "Migraine with Aura",
                "allergies": "Ibuprofen",
                "vitals": {"bp": "120/80", "pulse": "70 bpm", "spo2": "99%"},
                "notes": "Recurring unilateral headache episodes, neuro review"
            }
        ]

        for p_info in patients_data:
            existing_pt = db.query(Patient).filter(Patient.id == p_info["id"]).first()
            if existing_pt:
                for k, v in p_info.items():
                    setattr(existing_pt, k, v)
                print(f"Updated patient {p_info['name']} ({p_info['id']})")
            else:
                new_pt = Patient(**p_info)
                db.add(new_pt)
                print(f"Added patient {p_info['name']} ({p_info['id']})")

        db.commit()
        print("Successfully committed 5 doctors and 5 patients!")
    except Exception as e:
        db.rollback()
        print("Error seeding data:", e)
        sys.exit(1)
    finally:
        db.close()

if __name__ == "__main__":
    seed_data()
