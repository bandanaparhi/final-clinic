import os
import sys
import unittest
from datetime import datetime, date
from decimal import Decimal

# Ensure backend path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.db.session import SessionLocal
from app.models.pharmacy import Medicine, MedicineBatch, StockMovement, DispensingRecord
from app.models.billing import Invoice
from sqlalchemy import func

def verify_reconciliation():
    print("================================================================================")
    print("VERIFYING RECONCILED PHARMACY INVENTORY IN POSTGRESQL")
    print("================================================================================")

    db = SessionLocal()

    meds = db.query(Medicine).all()
    batches = db.query(MedicineBatch).all()
    movements = db.query(StockMovement).all()
    dispensing = db.query(DispensingRecord).all()
    invoices = db.query(Invoice).all()

    print(f"\n1. Database Counts:")
    print(f"   - Medicines: {len(meds)}")
    print(f"   - Medicine Batches: {len(batches)}")
    print(f"   - Stock Movements: {len(movements)}")
    print(f"   - Dispensing Records: {len(dispensing)}")
    print(f"   - Invoices: {len(invoices)}")

    assert len(meds) == 74, f"Expected 74 canonical medicines, got {len(meds)}"
    assert len(batches) == 82, f"Expected 82 reconciled batches, got {len(batches)}"
    assert len(dispensing) == 2, f"Expected 2 dispensing records, got {len(dispensing)}"
    assert len(invoices) == 3, f"Expected 3 invoices, got {len(invoices)}"

    # 2. Duplicate Names Check
    names = [m.name for m in meds]
    assert len(names) == len(set(names)), f"Found duplicate medicine names: {set([n for n in names if names.count(n) > 1])}"
    print("\n2. Unique Names: PASSED (Zero duplicate medicine names).")

    # 3. Check Canonical Mergers
    assert "HAPPYNERV LC" in names, "HAPPYNERV LC should exist"
    assert "HYPPYNERV LC" not in names, "HYPPYNERV LC should have been merged"
    assert "D NEEDLE 18G" in names, "D NEEDLE 18G should exist"
    assert "D.NEEDLE 18G" not in names, "D.NEEDLE 18G should have been merged"
    print("3. Canonical Mergers: PASSED (HYPPYNERV LC and D.NEEDLE 18G cleanly unified).")

    # 4. Check Multi-Batch Medicines
    happy = db.query(Medicine).filter(Medicine.name == "HAPPYNERV LC").first()
    assert len(happy.batches) == 2, f"HAPPYNERV LC should have 2 batches, got {len(happy.batches)}"
    happy_batch_nums = {b.batch_number for b in happy.batches}
    assert happy_batch_nums == {"26S3GTA391", "26S3GTA746"}, f"Unexpected batches for HAPPYNERV LC: {happy_batch_nums}"
    print(f"4. HAPPYNERV LC Batches: PASSED ({happy_batch_nums}, total stock={happy.stock_qty}, free={happy.free_qty})")

    # 5. Check D NEEDLE 18G
    needle = db.query(Medicine).filter(Medicine.name == "D NEEDLE 18G").first()
    assert len(needle.batches) == 1, f"D NEEDLE 18G should have 1 consolidated batch, got {len(needle.batches)}"
    assert needle.batches[0].batch_number == "22634C"
    assert needle.stock_qty == 99, f"D NEEDLE 18G stock should be 99, got {needle.stock_qty}"
    print(f"5. D NEEDLE 18G: PASSED (Batch 22634C, stock={needle.stock_qty})")

    # 6. Check PRACTOMET Multi-Batches
    for p_name in ["PRACTOMET G1 FORTE", "PRACTOMET G2 FORTE", "PRACTOMET G4 FORTE"]:
        p_med = db.query(Medicine).filter(Medicine.name == p_name).first()
        assert len(p_med.batches) == 2, f"{p_name} should have 2 batches, got {len(p_med.batches)}"
        print(f"   - {p_name}: {[b.batch_number for b in p_med.batches]} (Stock: {p_med.stock_qty}, Free: {p_med.free_qty})")

    # 7. Check Foreign Keys & Orphan Batches
    med_ids = {m.id for m in meds}
    orphans = [b for b in batches if b.medicine_id not in med_ids]
    assert len(orphans) == 0, f"Found orphaned batches: {orphans}"
    print("6. Foreign Key Integrity: PASSED (Zero orphaned batches).")

    # 8. Check Historical Dispensing Preservation
    for dr in dispensing:
        print(f"7. Preserved Dispensing: {dr.id} -> Items: {dr.items}")
        for it in dr.items:
            assert ".0" not in str(it.get('batch_no')), f"Found uncleaned .0 in dispensing: {it}"
            assert ".0" not in str(it.get('batch_number')), f"Found uncleaned .0 in dispensing: {it}"

    # 9. Check Total Inventory Stock & Valuation
    total_stock = sum(m.stock_qty for m in meds)
    total_free = sum(m.free_qty for m in meds)
    total_cost = sum(m.total_cost or 0 for m in meds)
    total_mrp = sum(m.total_mrp or 0 for m in meds)
    print("\n8. Reconciled Inventory Valuation in PostgreSQL:")
    print(f"   - Total Paid Stock Units: {total_stock:,}")
    print(f"   - Total Free Units: {total_free:,}")
    print(f"   - Total Physical Units: {total_stock + total_free:,}")
    print(f"   - Total Cost Basis: ₹{total_cost:,.2f}")
    print(f"   - Total MRP Basis: ₹{total_mrp:,.2f}")
    margin = ((total_mrp - total_cost) / total_cost) * 100
    print(f"   - Margin: {margin:.2f}%")

    assert total_stock == 12460, f"Expected 12,460 paid units, got {total_stock}"
    assert total_free == 1099, f"Expected 1,099 free units, got {total_free}"
    assert (total_stock + total_free) == 13559, f"Expected 13,559 total units, got {total_stock + total_free}"

    db.close()
    print("\n[ALL DATABASE VERIFICATION CHECKS PASSED SUCCESSFULLY]")

if __name__ == "__main__":
    verify_reconciliation()

