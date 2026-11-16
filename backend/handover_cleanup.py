#!/usr/bin/env python3
"""
handover_cleanup.py

Performs complete database purge for client handover:
1. Deletes all transactional data:
   - payments
   - invoices
   - dispensing_records
   - consultations
   - appointments
   - patients
   - test stock_movements (retaining only original MOV-INIT-% records)
2. Preserves and restores master data:
   - All 74 medicines and 83 batches restored exactly to Medicine_Inventory.xlsx baseline
   - All 63 lab tests and 8 categories preserved
   - All clinical services, doctor profiles, users, roles, and permissions preserved
3. Verifies initial token (#1) and appointment ID (APT-101) generation.
"""

import os
import sys
from datetime import datetime, date
import openpyxl
from dotenv import load_dotenv

# Ensure backend root is in sys.path
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)

load_dotenv(os.path.join(BASE_DIR, "..", ".env.backend"))

from app.db.session import SessionLocal
from app.models.pharmacy import Medicine, MedicineBatch, StockMovement, DispensingRecord
from app.models.billing import Invoice, Payment
from app.models.appointment import Appointment
from app.models.patient import Patient
from app.models.consultation import Consultation
from app.models.auth import AuditLog
from app.models.lab_test import LabTest, LabTestCategory
from app.models.service import ClinicalService
from app.models.doctor import Doctor
from app.models.auth import User
from app.core.cache import fast_cache
from sqlalchemy import text, func

EXCEL_FILE = os.path.abspath(os.path.join(BASE_DIR, "..", "Medicine_Inventory.xlsx"))

def run_handover_cleanup():
    print("=" * 60)
    print("CLINIC MANAGEMENT SYSTEM - CLIENT HANDOVER DATA PURGE")
    print("=" * 60)
    
    if not os.path.exists(EXCEL_FILE):
        raise FileNotFoundError(f"Excel file not found at: {EXCEL_FILE}")
        
    wb = openpyxl.load_workbook(EXCEL_FILE, data_only=True)
    ws = wb['Medicine Inventory']
    excel_rows = list(ws.iter_rows(values_only=True))[1:]
    print(f"Loaded {len(excel_rows)} batch rows from Medicine_Inventory.xlsx")
    
    excel_batches = {}
    total_excel_stock = 0
    total_excel_free = 0
    for r in excel_rows:
        s_no = int(r[0])
        name = str(r[2]).strip() if r[2] else ''
        batch_no = str(r[4]).strip() if r[4] else ''
        stock_qty = int(r[5] or 0)
        free_qty = int(r[7] or 0) if str(r[7] or '').isdigit() else 0
        total_excel_stock += stock_qty
        total_excel_free += free_qty
        excel_batches[s_no] = {
            's_no': s_no,
            'name': name,
            'batch_no': batch_no,
            'stock_qty': stock_qty,
            'free_qty': free_qty
        }
    print(f"Excel Baseline: {total_excel_stock} paid units, {total_excel_free} free units across {len(excel_batches)} batches.")

    db = SessionLocal()
    try:
        # Step 1: Delete all payments
        p_cnt = db.execute(text("DELETE FROM payments")).rowcount
        print(f"1. Deleted payments: {p_cnt}")
        
        # Step 2: Delete all invoices
        inv_cnt = db.execute(text("DELETE FROM invoices")).rowcount
        print(f"2. Deleted invoices: {inv_cnt}")
        
        # Step 3: Delete all dispensing records
        dsp_cnt = db.execute(text("DELETE FROM dispensing_records")).rowcount
        print(f"3. Deleted dispensing records: {dsp_cnt}")
        
        # Step 4: Delete all consultations & prescriptions
        cns_cnt = db.execute(text("DELETE FROM consultations")).rowcount
        print(f"4. Deleted consultations: {cns_cnt}")
        
        # Step 5: Delete all appointments
        apt_cnt = db.execute(text("DELETE FROM appointments")).rowcount
        print(f"5. Deleted appointments: {apt_cnt}")
        
        # Step 6: Delete all patients
        pat_cnt = db.execute(text("DELETE FROM patients")).rowcount
        print(f"6. Deleted patients: {pat_cnt}")
        
        # Step 7: Delete test stock movements (retain original MOV-INIT-% records)
        mov_cnt = db.execute(text("DELETE FROM stock_movements WHERE id NOT LIKE 'MOV-INIT-%'")).rowcount
        print(f"7. Deleted test stock movements: {mov_cnt}")
        
        # Step 8: Reset all 83 batches to exact Excel quantities
        batches = db.query(MedicineBatch).all()
        reset_batches_count = 0
        for b in batches:
            if b.s_no and b.s_no in excel_batches:
                eb = excel_batches[b.s_no]
                b.batch_quantity = eb['stock_qty']
                b.free_quantity = eb['free_qty']
                b.stock_status = "In Stock" if b.batch_quantity > 20 else ("Low Stock" if b.batch_quantity > 0 else "Out of Stock")
                reset_batches_count += 1
            else:
                # Match by batch_number as fallback
                matched_eb = next((x for x in excel_batches.values() if x['batch_no'] == b.batch_number), None)
                if matched_eb:
                    b.batch_quantity = matched_eb['stock_qty']
                    b.free_quantity = matched_eb['free_qty']
                    b.stock_status = "In Stock" if b.batch_quantity > 20 else ("Low Stock" if b.batch_quantity > 0 else "Out of Stock")
                    reset_batches_count += 1
        print(f"8. Reset {reset_batches_count} inventory batches to exact Excel baseline.")
        
        # Step 9: Re-aggregate Medicine stock quantities from batches
        medicines = db.query(Medicine).all()
        for m in medicines:
            m_batches = [b for b in batches if b.medicine_id == m.id]
            tot_stock = sum(b.batch_quantity for b in m_batches)
            tot_free = sum(b.free_quantity for b in m_batches)
            m.stock_qty = tot_stock
            m.free_qty = tot_free
            m.status = "In Stock" if tot_stock > 20 else ("Low Stock" if tot_stock > 0 else "Out of Stock")
        print(f"9. Re-aggregated stock across all {len(medicines)} medicines.")
        
        # Step 10: Clean test audit logs and create handover milestone log
        db.execute(text("DELETE FROM audit_logs WHERE action != 'SYSTEM_INITIALIZATION'"))
        handover_log = AuditLog(
            id=f"AUDIT-INIT-{int(datetime.utcnow().timestamp())}",
            action="SYSTEM_INITIALIZATION",
            resource="CLINIC_DATABASE",
            resource_id="ALL",
            user_id="usr_super_admin",
            username="jitu@gmail.com",
            details={
                "message": "Clinical database reset to pristine state for client handover. All test patients, appointments, consultations, invoices, and payments wiped. Medicine inventory reconciled to Medicine_Inventory.xlsx (12,466 paid units, 1,099 free units, 83 batches). Lab tests, clinical services, doctor profiles, and roles fully intact.",
                "timestamp": datetime.utcnow().isoformat()
            },
            created_at=datetime.utcnow()
        )
        db.add(handover_log)
        
        db.commit()
        print("Database commit completed successfully.")
        
        # Step 11: Clear all fast_cache keys
        fast_cache.clear()
        print("In-memory application cache cleared.")
        
        # Step 12: Verify Post-Cleanup State
        print("\n" + "=" * 60)
        print("VERIFICATION AUDIT:")
        print("=" * 60)
        
        verification_counts = {
            "patients": db.query(Patient).count(),
            "appointments": db.query(Appointment).count(),
            "consultations": db.query(Consultation).count(),
            "invoices": db.query(Invoice).count(),
            "payments": db.query(Payment).count(),
            "dispensing_records": db.query(DispensingRecord).count(),
            "stock_movements": db.query(StockMovement).count(),
            "medicines": db.query(Medicine).count(),
            "medicine_batches": db.query(MedicineBatch).count(),
            "total_medicine_stock": db.query(func.sum(Medicine.stock_qty)).scalar() or 0,
            "total_batch_stock": db.query(func.sum(MedicineBatch.batch_quantity)).scalar() or 0,
            "total_free_stock": db.query(func.sum(Medicine.free_qty)).scalar() or 0,
            "lab_tests": db.query(LabTest).count(),
            "lab_test_categories": db.query(LabTestCategory).count(),
            "clinical_services": db.query(ClinicalService).count(),
            "doctors": db.query(Doctor).count(),
            "users": db.query(User).count()
        }
        
        for k, v in verification_counts.items():
            print(f"  {k}: {v}")
            
        # Assertions to ensure pristine handover state
        assert verification_counts["patients"] == 0, "Patients must be 0"
        assert verification_counts["appointments"] == 0, "Appointments must be 0"
        assert verification_counts["consultations"] == 0, "Consultations must be 0"
        assert verification_counts["invoices"] == 0, "Invoices must be 0"
        assert verification_counts["payments"] == 0, "Payments must be 0"
        assert verification_counts["dispensing_records"] == 0, "Dispensing records must be 0"
        assert verification_counts["total_medicine_stock"] == 12466, f"Expected 12466 stock, got {verification_counts['total_medicine_stock']}"
        assert verification_counts["total_batch_stock"] == 12466, f"Expected 12466 batch stock, got {verification_counts['total_batch_stock']}"
        assert verification_counts["total_free_stock"] == 1099, f"Expected 1099 free stock, got {verification_counts['total_free_stock']}"
        assert verification_counts["medicines"] == 74, f"Expected 74 medicines, got {verification_counts['medicines']}"
        assert verification_counts["medicine_batches"] == 83, f"Expected 83 batches, got {verification_counts['medicine_batches']}"
        assert verification_counts["lab_tests"] == 63, f"Expected 63 lab tests, got {verification_counts['lab_tests']}"
        assert verification_counts["clinical_services"] == 8, f"Expected 8 clinical services, got {verification_counts['clinical_services']}"
        assert verification_counts["doctors"] == 3, f"Expected 3 doctors, got {verification_counts['doctors']}"
        assert verification_counts["users"] == 9, f"Expected 9 users, got {verification_counts['users']}"
        
        print("\nALL HANDOVER ASSERTIONS PASSED WITH 100% SUCCESS!")
        
        # Step 13: Verify Next Token and Next Appointment ID Calculation
        today_str = date.today().isoformat()
        session_query = db.query(func.max(Appointment.serial_no)).filter(
            Appointment.date == today_str,
            Appointment.status != "Cancelled"
        )
        max_serial = session_query.scalar() or 0
        next_serial = max_serial + 1
        initial_token = f"#{next_serial}"
        
        existing_apt_ids = db.query(Appointment.id).all()
        max_apt = 100
        for (a_id,) in existing_apt_ids:
            if a_id and "APT-" in a_id:
                try:
                    num = int(a_id.split("-")[-1])
                    if num > max_apt:
                        max_apt = num
                except (ValueError, IndexError):
                    pass
        initial_apt_id = f"APT-{max_apt + 1}"
        
        print("\nFIRST BOOKING CALCULATION TEST:")
        print(f"  Initial Token for new booking: {initial_token}")
        print(f"  Initial Appointment ID for new booking: {initial_apt_id}")
        assert initial_token == "#1", f"Initial token must be #1, got {initial_token}"
        assert initial_apt_id == "APT-101", f"Initial appointment ID must be APT-101, got {initial_apt_id}"
        print("  TOKEN STARTING AT #1 VERIFIED!")

    except Exception as e:
        db.rollback()
        print(f"\nERROR during handover cleanup: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    run_handover_cleanup()

