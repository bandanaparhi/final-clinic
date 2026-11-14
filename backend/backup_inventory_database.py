import os
import sys
import json
from datetime import datetime, date
from decimal import Decimal

# Ensure backend path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.db.session import SessionLocal
from app.models.pharmacy import Medicine, MedicineBatch, StockMovement, DispensingRecord
from app.models.billing import Invoice, Payment

def default_serializer(obj):
    if isinstance(obj, (datetime, date)):
        return obj.isoformat()
    if isinstance(obj, Decimal):
        return float(obj)
    raise TypeError(f"Type {type(obj)} not serializable")

def backup_database():
    db = SessionLocal()
    backup_data = {
        "timestamp": datetime.utcnow().isoformat(),
        "medicines": [],
        "medicine_batches": [],
        "stock_movements": [],
        "dispensing_records": [],
        "invoices": [],
        "payments": []
    }

    print("Backing up medicines...")
    for m in db.query(Medicine).all():
        backup_data["medicines"].append({col.name: getattr(m, col.name) for col in m.__table__.columns})

    print(f"Backed up {len(backup_data['medicines'])} medicines.")

    print("Backing up medicine_batches...")
    for b in db.query(MedicineBatch).all():
        backup_data["medicine_batches"].append({col.name: getattr(b, col.name) for col in b.__table__.columns})

    print(f"Backed up {len(backup_data['medicine_batches'])} medicine_batches.")

    print("Backing up stock_movements...")
    for sm in db.query(StockMovement).all():
        backup_data["stock_movements"].append({col.name: getattr(sm, col.name) for col in sm.__table__.columns})

    print(f"Backed up {len(backup_data['stock_movements'])} stock_movements.")

    print("Backing up dispensing_records...")
    for dr in db.query(DispensingRecord).all():
        backup_data["dispensing_records"].append({col.name: getattr(dr, col.name) for col in dr.__table__.columns})

    print(f"Backed up {len(backup_data['dispensing_records'])} dispensing_records.")

    print("Backing up invoices...")
    for inv in db.query(Invoice).all():
        backup_data["invoices"].append({col.name: getattr(inv, col.name) for col in inv.__table__.columns})

    print(f"Backed up {len(backup_data['invoices'])} invoices.")

    print("Backing up payments...")
    for p in db.query(Payment).all():
        backup_data["payments"].append({col.name: getattr(p, col.name) for col in p.__table__.columns})

    print(f"Backed up {len(backup_data['payments'])} payments.")

    backup_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), "inventory_backup_before_cleanup.json")
    with open(backup_file, "w") as f:
        json.dump(backup_data, f, indent=2, default=default_serializer)

    print(f"\n[SUCCESS] Complete database backup saved to: {backup_file}")
    db.close()

if __name__ == "__main__":
    backup_database()

