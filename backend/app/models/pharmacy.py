from sqlalchemy import Column, String, Integer, Float, Numeric, Date, DateTime, JSON, ForeignKey, Index
from sqlalchemy.orm import relationship
from datetime import datetime, date
from app.db.base import Base
from app.core.date_ranges import ist_today


class Medicine(Base):
    __tablename__ = "medicines"

    id = Column(String, primary_key=True)  # 'MED-101'
    name = Column(String, nullable=False, index=True)
    generic_name = Column(String, nullable=True)  # Salt name e.g. 'Amoxicillin Trihydrate'
    category = Column(String, nullable=False, index=True)  # 'Antibiotics', 'Analgesics', 'Cardiovascular', etc.
    item_code = Column(String, nullable=True, index=True)  # Short code from invoice e.g. 'OQ', 'TCAL'
    hsn_code = Column(String, nullable=True)  # HSN Code e.g. '30049099'
    dosage_form = Column(String, default="Tablet")  # 'Tablet', 'Capsule', 'Syrup', 'Ointment', 'Injection'
    strength = Column(String, default="")  # '500mg', '10mg'
    pack_size = Column(Integer, default=10)  # Standard pack size (e.g. 10 tablets/strip)
    
    # Aggregated / Denormalized stock & pricing for ultra-fast queries & backward compatibility
    stock_qty = Column(Integer, default=0)  # Total available units (batch_qty + free_qty - consumed)
    free_qty = Column(Integer, default=0)  # Total free units across batches
    min_stock_level = Column(Integer, default=20)  # Minimum stock threshold
    reorder_level = Column(Integer, default=20)  # Synonym for min_stock_level
    
    unit_price = Column(Float, nullable=False, default=0.0)  # Selling price / MRP
    selling_price = Column(Numeric(12, 2), default=0.00)  # Selling price
    cost_price = Column(Float, default=0.0)  # Purchase price per pack / unit
    purchase_price = Column(Numeric(12, 2), default=0.00)  # Purchase price
    mrp = Column(Numeric(12, 2), default=0.00)  # Maximum Retail Price
    
    # Taxes
    cgst_percent = Column(Numeric(5, 2), default=0.00)
    sgst_percent = Column(Numeric(5, 2), default=0.00)
    igst_percent = Column(Numeric(5, 2), default=0.00)
    gst_percent = Column(Float, default=12.0)  # Total GST percentage
    
    # Latest / default batch reference
    batch_no = Column(String, default="")
    expiry_date = Column(String, default="")  # Stored as YYYY-MM-DD
    manufacturing_date = Column(Date, nullable=True)
    
    manufacturer = Column(String, nullable=True)
    rack_location = Column(String, nullable=True)
    sku = Column(String, nullable=True)
    status = Column(String, default="In Stock")  # 'In Stock', 'Low Stock', 'Out of Stock', 'Expired'
    s_no = Column(Integer, nullable=True)
    packaging_breakdown = Column(String, nullable=True)
    total_cost = Column(Numeric(12, 2), nullable=True)
    total_mrp = Column(Numeric(12, 2), nullable=True)
    margin_percent = Column(Numeric(6, 2), nullable=True)
    gst_rate = Column(Numeric(5, 2), nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # 1:N Relationship with MedicineBatch
    batches = relationship(
        "MedicineBatch",
        back_populates="medicine",
        cascade="all, delete-orphan",
        order_by="MedicineBatch.expiry_date.asc()",
    )

    def recalculate_stock_and_status(self):
        """Kept for the scripts at the backend root; the recalculation is _enrich_medicine."""
        from app.api.v1.endpoints.pharmacy import _enrich_medicine

        _enrich_medicine(self)


class MedicineBatch(Base):
    __tablename__ = "medicine_batches"

    id = Column(String, primary_key=True)  # 'BAT-101-01' or 'MB-001'
    medicine_id = Column(String, ForeignKey("medicines.id", ondelete="CASCADE"), nullable=False, index=True)
    batch_number = Column(String, nullable=False, index=True)
    hsn_code = Column(String, nullable=True)
    batch_quantity = Column(Integer, nullable=False, default=0)
    free_quantity = Column(Integer, nullable=False, default=0)
    pack_size = Column(Integer, nullable=False, default=10)
    
    purchase_price = Column(Numeric(12, 2), nullable=False, default=0.00)
    mrp = Column(Numeric(12, 2), nullable=False, default=0.00)
    selling_price = Column(Numeric(12, 2), nullable=False, default=0.00)
    
    cgst_percent = Column(Numeric(5, 2), nullable=False, default=0.00)
    sgst_percent = Column(Numeric(5, 2), nullable=False, default=0.00)
    igst_percent = Column(Numeric(5, 2), nullable=False, default=0.00)
    
    manufacturing_date = Column(Date, nullable=True)
    expiry_date = Column(Date, nullable=True, index=True)
    
    minimum_stock_level = Column(Integer, default=20)
    stock_status = Column(String, default="Active")  # 'Active', 'Low Stock', 'Out of Stock', 'Expired'
    s_no = Column(Integer, nullable=True)
    packaging_breakdown = Column(String, nullable=True)
    total_cost = Column(Numeric(12, 2), nullable=True)
    total_mrp = Column(Numeric(12, 2), nullable=True)
    margin_percent = Column(Numeric(6, 2), nullable=True)
    gst_rate = Column(Numeric(5, 2), nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationship back to Medicine
    medicine = relationship("Medicine", back_populates="batches")

    @property
    def total_quantity(self) -> int:
        return (self.batch_quantity or 0) + (self.free_quantity or 0)

    @total_quantity.setter
    def total_quantity(self, val: int):
        pass

    @property
    def is_expired(self) -> bool:
        if not self.expiry_date:
            return False
        return self.expiry_date < ist_today()

    @is_expired.setter
    def is_expired(self, val: bool):
        pass


class StockMovement(Base):
    __tablename__ = "stock_movements"
    # One medicine's movements newest first; also serves plain medicine_id lookups.
    __table_args__ = (Index("ix_stock_movements_medicine_id_created_at", "medicine_id", "created_at"),)

    id = Column(String, primary_key=True)  # 'MOV-1001'
    medicine_id = Column(String, nullable=False)
    medicine_name = Column(String, nullable=False)
    movement_type = Column(String, nullable=False)  # 'Stock In / GRN', 'Dispensed / Sale', 'Damage / Discard', 'Audit Adjustment', 'Return'
    quantity_change = Column(Integer, nullable=False)  # e.g. +50 or -5
    previous_stock = Column(Integer, nullable=False)
    new_stock = Column(Integer, nullable=False)
    batch_no = Column(String, nullable=True)
    reference_no = Column(String, nullable=True)  # Invoice / GRN reference
    notes = Column(String, nullable=True)
    performed_by = Column(String, default="Pharmacist")
    created_at = Column(DateTime, default=datetime.utcnow, index=True)


class DispensingRecord(Base):
    __tablename__ = "dispensing_records"

    id = Column(String, primary_key=True)  # 'DSP-2026-101'
    patient_id = Column(String, nullable=True, index=True)
    patient_name = Column(String, nullable=False)
    doctor_name = Column(String, nullable=True)
    items = Column(JSON, default=list)  # list of {medicine_id, name, batch, quantity, unit_price, total_price}
    total_amount = Column(Float, default=0.0)
    discount_amount = Column(Float, default=0.0)
    net_paid = Column(Float, default=0.0)
    payment_mode = Column(String, default="Cash")  # 'Cash', 'UPI', 'Card'
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
