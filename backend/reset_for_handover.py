from app.db.session import SessionLocal
from sqlalchemy import text
from app.core.cache import fast_cache
from app.models.pharmacy import Medicine, MedicineBatch
from app.models.auth import AuditLog
from datetime import datetime

def reset_database():
    db = SessionLocal()
    try:
        print("=== CLINICAL SYSTEM HANDOVER CLEANUP ===")
        
        # 1. Delete billing payments & invoices
        p_cnt = db.execute(text("DELETE FROM payments")).rowcount
        print(f"Deleted payments: {p_cnt}")
        
        inv_cnt = db.execute(text("DELETE FROM invoices")).rowcount
        print(f"Deleted invoices: {inv_cnt}")
        
        # 2. Delete pharmacy dispensing records
        dsp_cnt = db.execute(text("DELETE FROM dispensing_records")).rowcount
        print(f"Deleted dispensing records: {dsp_cnt}")
        
        # 3. Delete clinical consultations & prescriptions
        cns_cnt = db.execute(text("DELETE FROM consultations")).rowcount
        print(f"Deleted consultations & prescriptions: {cns_cnt}")
        
        # 4. Delete appointments & queue tokens
        apt_cnt = db.execute(text("DELETE FROM appointments")).rowcount
        print(f"Deleted appointments: {apt_cnt}")
        
        # 5. Delete patients
        pat_cnt = db.execute(text("DELETE FROM patients")).rowcount
        print(f"Deleted patients: {pat_cnt}")
        
        # 6. Delete test dispensing stock movements
        mov_cnt = db.execute(text("DELETE FROM stock_movements WHERE movement_type LIKE '%Dispens%' OR reference_no LIKE 'DSP%'")).rowcount
        print(f"Deleted test dispensing stock movements: {mov_cnt}")
        
        # 7. Restore stock for medicines that were dispensed in test transactions
        # CANNULA FIXATOR (MED-173): 11 units
        med_cannula = db.query(Medicine).filter(Medicine.id == "MED-173").first()
        if med_cannula:
            med_cannula.stock_qty = (med_cannula.stock_qty or 0) + 11
            batch = db.query(MedicineBatch).filter(MedicineBatch.medicine_id == "MED-173").first()
            if batch:
                batch.batch_quantity = (batch.batch_quantity or 0) + 11
        
        # Amoxicillin 500mg (MED-101): 15 units
        med_amox = db.query(Medicine).filter(Medicine.id == "MED-101").first()
        if med_amox:
            med_amox.stock_qty = (med_amox.stock_qty or 0) + 15
            batch = db.query(MedicineBatch).filter(MedicineBatch.medicine_id == "MED-101").first()
            if batch:
                batch.batch_quantity = (batch.batch_quantity or 0) + 15

        # 8. Clean test audit logs and create handover milestone log
        db.execute(text("DELETE FROM audit_logs WHERE action != 'SYSTEM_INITIALIZATION'"))
        handover_log = AuditLog(
            id=f"AUDIT-INIT-{int(datetime.utcnow().timestamp())}",
            action="SYSTEM_INITIALIZATION",
            resource="CLINIC_DATABASE",
            resource_id="ALL",
            user_id="usr_super_admin",
            username="jitu@gmail.com",
            details={"message": "Clinical database cleared and initialized for client production handover. Patient, consultation, prescription, appointment, and invoice tables reset to initial state."},
            created_at=datetime.utcnow()
        )
        db.add(handover_log)
        
        db.commit()
        print("Database commit successful.")
        
        # 9. Invalidate application memory caches
        fast_cache.clear()
        print("In-memory caches cleared.")
        
        # 10. Verify post-reset table counts
        tables_to_verify = [
            "patients", "appointments", "consultations", "invoices", "payments", 
            "dispensing_records", "users", "doctors", "clinical_services", "medicines"
        ]
        print("\n=== POST-RESET TABLE COUNTS ===")
        for tbl in tables_to_verify:
            c = db.execute(text(f"SELECT COUNT(*) FROM {tbl}")).scalar()
            print(f"  {tbl}: {c}")
            
    except Exception as e:
        db.rollback()
        print(f"ERROR resetting database: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    reset_database()
