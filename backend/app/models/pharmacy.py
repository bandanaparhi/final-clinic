from sqlalchemy import Column, String, Integer, Float, DateTime, JSON
from datetime import datetime
from app.db.base import Base


class Medicine(Base):
    __tablename__ = "medicines"

    id = Column(String, primary_key=True, index=True)  # 'MED-101'
    name = Column(String, nullable=False, index=True)
    generic_name = Column(String, nullable=True)  # Salt name e.g. 'Amoxicillin Trihydrate'
    category = Column(String, nullable=False, index=True)  # 'Antibiotics', 'Analgesics', 'Dermatology', etc.
    dosage_form = Column(String, default="Tablet")  # 'Tablet', 'Capsule', 'Syrup', 'Ointment', 'Injection'
    strength = Column(String, default="")  # '500mg', '10mg'
    stock_qty = Column(Integer, default=0)
    reorder_level = Column(Integer, default=20)
    unit_price = Column(Float, nullable=False, default=0.0)  # Selling Price / MRP
    cost_price = Column(Float, default=0.0)  # Purchase price
    gst_percent = Column(Float, default=12.0)
    batch_no = Column(String, default="BAT-001")
    expiry_date = Column(String, default="2027-12-31")
    manufacturer = Column(String, default="Sun Pharma")
    rack_location = Column(String, default="Shelf A-1")
    sku = Column(String, nullable=True)
    status = Column(String, default="In Stock")
    created_at = Column(DateTime, default=datetime.utcnow)


class StockMovement(Base):
    __tablename__ = "stock_movements"

    id = Column(String, primary_key=True, index=True)  # 'MOV-1001'
    medicine_id = Column(String, nullable=False, index=True)
    medicine_name = Column(String, nullable=False)
    movement_type = Column(String, nullable=False)  # 'Stock In / GRN', 'Dispensed / Sale', 'Damage / Discard', 'Audit Adjustment', 'Return'
    quantity_change = Column(Integer, nullable=False)  # e.g. +50 or -5
    previous_stock = Column(Integer, nullable=False)
    new_stock = Column(Integer, nullable=False)
    batch_no = Column(String, nullable=True)
    reference_no = Column(String, nullable=True)  # Invoice / GRN reference
    notes = Column(String, nullable=True)
    performed_by = Column(String, default="Pharmacist")
    created_at = Column(DateTime, default=datetime.utcnow)


class DispensingRecord(Base):
    __tablename__ = "dispensing_records"

    id = Column(String, primary_key=True, index=True)  # 'DSP-2026-101'
    patient_id = Column(String, nullable=True, index=True)
    patient_name = Column(String, nullable=False)
    doctor_name = Column(String, nullable=True)
    items = Column(JSON, default=list)  # list of {medicine_id, name, batch, quantity, unit_price, total_price}
    total_amount = Column(Float, default=0.0)
    discount_amount = Column(Float, default=0.0)
    net_paid = Column(Float, default=0.0)
    payment_mode = Column(String, default="Cash")  # 'Cash', 'UPI', 'Card'
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
