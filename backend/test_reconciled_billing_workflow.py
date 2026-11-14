import os
import sys
import unittest
from datetime import datetime, date

# Ensure backend path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.db.session import SessionLocal
from app.models.pharmacy import Medicine, MedicineBatch, StockMovement, DispensingRecord
from app.models.billing import Invoice
from app.api.v1.endpoints.billing import deduct_invoice_inventory

def test_billing_deduction():
    print("=== TESTING BILLING & DISPENSING INTEGRATION ON RECONCILED BATCHES ===")
    db = SessionLocal()

    # Find a test medicine with a known batch, e.g. HAPPYNERV LC batch 26S3GTA391
    happy = db.query(Medicine).filter(Medicine.name == "HAPPYNERV LC").first()
    assert happy is not None
    batch = db.query(MedicineBatch).filter(
        MedicineBatch.medicine_id == happy.id,
        MedicineBatch.batch_number == "26S3GTA391"
    ).first()
    assert batch is not None

    initial_batch_qty = batch.batch_quantity
    initial_med_qty = happy.stock_qty

    print(f"HAPPYNERV LC before test sale:")
    print(f"  Batch {batch.batch_number} Qty: {initial_batch_qty}")
    print(f"  Master Stock Qty: {initial_med_qty}")

    # Create a test simulated invoice
    test_inv = Invoice(
        id="INV-TEST-RECON-001",
        invoice_number="INV-TEST-RECON-001",
        date=str(date.today()),
        patient_name="Test Patient Reconciliation",
        payment_status="paid",
        stock_deducted=False,
        items=[{
            "id": 1,
            "category": "Pharmacy",
            "medicine_id": happy.id,
            "medicineId": happy.id,
            "batch_id": batch.id,
            "batch_number": batch.batch_number,
            "quantity": 2,
            "unit_price": float(batch.mrp),
            "unitPrice": float(batch.mrp),
            "total": float(batch.mrp * 2),
            "description": f"{happy.name} ({batch.batch_number})"
        }]
    )
    db.add(test_inv)
    db.flush()

    # Deduct inventory
    deduct_invoice_inventory(test_inv, db, current_user_name="Pharmacist Test")
    db.commit()

    # Re-fetch
    db.refresh(batch)
    db.refresh(happy)
    db.refresh(test_inv)

    print(f"\nHAPPYNERV LC after test sale of 2 units:")
    print(f"  Batch {batch.batch_number} Qty: {batch.batch_quantity} (Expected: {initial_batch_qty - 2})")
    print(f"  Master Stock Qty: {happy.stock_qty} (Expected: {initial_med_qty - 2})")
    print(f"  Invoice stock_deducted: {test_inv.stock_deducted}")

    assert batch.batch_quantity == initial_batch_qty - 2
    assert happy.stock_qty == initial_med_qty - 2
    assert test_inv.stock_deducted is True

    # Check that a StockMovement was created
    sm = db.query(StockMovement).filter(
        StockMovement.reference_no == "INV-TEST-RECON-001"
    ).first()
    assert sm is not None
    print(f"  Stock Movement Logged: {sm.movement_type}, Qty Change: {sm.quantity_change}, Batch: {sm.batch_no}")

    # CLEANUP test invoice & restore stock
    batch.batch_quantity = initial_batch_qty
    happy.recalculate_stock_and_status()
    db.delete(sm)
    db.delete(test_inv)
    db.commit()
    print("\n[SUCCESS] Test invoice cleaned up, stock restored cleanly.")
    db.close()

if __name__ == "__main__":
    test_billing_deduction()
