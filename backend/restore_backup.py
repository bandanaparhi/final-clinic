import json
import os
import sys

# Ensure backend path is loaded
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.db.session import SessionLocal
from app.db.base import Base
from app.db.session import engine
from app.models.doctor import Doctor
from app.models.appointment import Appointment
from app.models.patient import Patient

def restore():
    print("1. Creating tables in new database if not exist...")
    Base.metadata.create_all(bind=engine)

    backup_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "database_backup.json")
    if not os.path.exists(backup_path):
        print(f"Error: Backup file not found at {backup_path}")
        return

    with open(backup_path, "r") as f:
        data = json.load(f)

    db = SessionLocal()
    try:
        # Restore Doctors
        print(f"2. Restoring {len(data.get('doctors', []))} doctors...")
        for doc_data in data.get("doctors", []):
            existing = db.query(Doctor).filter(Doctor.id == doc_data["id"]).first()
            if not existing:
                doc = Doctor(**doc_data)
                db.add(doc)
        db.commit()

        # Restore Patients
        print(f"3. Restoring {len(data.get('patients', []))} patients...")
        for pat_data in data.get("patients", []):
            existing = db.query(Patient).filter(Patient.id == pat_data["id"]).first()
            if not existing:
                pat = Patient(**pat_data)
                db.add(pat)
        db.commit()

        # Restore Appointments
        print(f"4. Restoring {len(data.get('appointments', []))} appointments...")
        for apt_data in data.get("appointments", []):
            existing = db.query(Appointment).filter(Appointment.id == apt_data["id"]).first()
            if not existing:
                apt = Appointment(**apt_data)
                db.add(apt)
        db.commit()

        print("✅ Data successfully restored into the new database!")
    except Exception as e:
        db.rollback()
        print(f"❌ Error during restore: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    restore()
