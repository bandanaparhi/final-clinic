import sys
from datetime import datetime, timezone, timedelta
from app.db.session import SessionLocal
from app.models.patient import Patient
from app.models.appointment import Appointment
from app.models.doctor import Doctor
from app.api.v1.endpoints.patients import generate_daily_patient_id
from app.core.cache import fast_cache

def create_trial_patient():
    db = SessionLocal()
    try:
        print("=== Creating Temporary Patient for Trial ===")
        
        # 1. Generate UHID
        uhid = generate_daily_patient_id(db)
        print(f"Generated Sequential UHID: {uhid}")
        
        # Verify if an existing trial patient with this phone or UHID exists
        existing = db.query(Patient).filter(Patient.mobile == "9876543210").first()
        if existing:
            print(f"Updating existing trial patient {existing.id}...")
            patient = existing
        else:
            patient = Patient(id=uhid)
            db.add(patient)
            
        patient.name = "Aarav Sharma (Trial Patient)"
        patient.avatar = "AS"
        patient.avatar_bg = "bg-teal-600"
        patient.age = 32
        patient.dob = "1994-06-12"
        patient.gender = "Male"
        patient.blood_group = "O+"
        patient.weight = "70 kg"
        patient.mobile = "9876543210"
        patient.formatted_mobile = "+91 98765 43210"
        patient.email = "aarav.trial@clinic.test"
        patient.address = "Flat 304, Palm Grove Residency, Sector 14, New Delhi - 110001"
        patient.type = "Cardiology OPD"
        patient.doctor = "Dr. Rajesh Sharma (DOC-102)"
        patient.diagnosis = "Routine Cardiac Health Checkup & OPD Trial"
        patient.allergies = "No Known Drug Allergies (NKDA)"
        patient.vitals = {
            "bp": "120/80 mmHg",
            "pulse": "72 bpm",
            "spo2": "99%",
            "temp": "98.4 °F",
            "resp_rate": "16 /min",
            "weight": "70 kg",
            "height": "175 cm",
            "bmi": "22.9"
        }
        patient.emergency_contact = "Priya Sharma (Spouse) - +91 98111 22334"
        patient.alt_phone = "+91 98111 22334"
        patient.notes = "Temporary trial patient created for clinical workflow testing. Safe for test consultations, prescriptions, pharmacy dispensing, and billing invoices."
        patient.created_at = datetime.utcnow()
        
        db.flush()
        print(f"✅ Patient record saved: {patient.name} [{patient.id}]")
        
        # 2. Check Doctor DOC-102
        doc = db.query(Doctor).filter(Doctor.id == "DOC-102").first()
        doc_id = doc.id if doc else "DOC-102"
        doc_name = doc.name if doc else "Dr. Rajesh Sharma"
        doc_spec = doc.specialization if doc else "Cardiology"
        
        # 3. Create or Update Trial Appointment for Today (2026-11-14)
        today_str = "2026-11-14"
        existing_apt = db.query(Appointment).filter(
            Appointment.patient_id == patient.id,
            Appointment.date == today_str
        ).first()
        
        if not existing_apt:
            # Check maximum serial number today
            max_serial = db.query(Appointment).filter(Appointment.date == today_str).count()
            apt_id = f"APT-TRIAL-{uhid.split('-')[-1]}"
            apt = Appointment(
                id=apt_id,
                serial_no=max_serial + 1,
                token=f"#{max_serial + 1}",
                patient_id=patient.id,
                patient_name=patient.name,
                patient_phone=patient.formatted_mobile,
                patient_dob=patient.dob,
                patient_blood_group=patient.blood_group,
                patient_gender=patient.gender,
                patient_age=patient.age,
                doctor_id=doc_id,
                doctor_name=doc_name,
                specialization=doc_spec,
                date=today_str,
                start_time="10:00 AM",
                end_time="10:30 AM",
                start_minutes=600,
                end_minutes=630,
                status="Scheduled",
                appointment_type="Cardiology OPD Consultation",
                chief_complaint="Routine cardiovascular checkup and ECG evaluation",
                vitals=patient.vitals,
                notes="Trial appointment created for OPD consultation & prescription workflow test.",
                created_at=datetime.utcnow()
            )
            db.add(apt)
            print(f"✅ Trial Appointment created: {apt.id} ({apt.token}) for {doc_name} on {today_str}")
        else:
            print(f"Appointment already exists: {existing_apt.id} ({existing_apt.token})")
            
        db.commit()
        
        # Invalidate caches so UI reflects immediately
        fast_cache.clear()
        print("✅ Cache cleared. Trial patient is active across all modules.")
        
        print("\n--- Summary of Trial Patient ---")
        print(f"UHID: {patient.id}")
        print(f"Name: {patient.name}")
        print(f"Age/Gender: {patient.age} yrs / {patient.gender}")
        print(f"Blood Group: {patient.blood_group}")
        print(f"Mobile: {patient.mobile} ({patient.formatted_mobile})")
        print(f"Email: {patient.email}")
        print(f"Consulting Doctor: {patient.doctor}")
        print(f"Diagnosis / Complaint: {patient.diagnosis}")
        print(f"Allergies: {patient.allergies}")
        print(f"Vitals: {patient.vitals}")
        print(f"Address: {patient.address}")
        print(f"Appointment: Token #1 on {today_str} at 10:00 AM with {doc_name}")
        
    except Exception as e:
        db.rollback()
        print(f"❌ Error creating trial patient: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    create_trial_patient()

