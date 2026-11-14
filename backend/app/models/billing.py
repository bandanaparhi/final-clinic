from sqlalchemy import Column, String, Float, Integer, JSON, DateTime, ForeignKey, Boolean
from datetime import datetime
from app.db.base import Base


class Invoice(Base):
    __tablename__ = "invoices"

    id = Column(String, primary_key=True, index=True)  # 'INV-2026-101'
    invoice_number = Column(String, unique=True, index=True)
    date = Column(String, nullable=False, index=True)  # '2026-10-26'
    time = Column(String, nullable=True)  # '10:30 AM'
    due_date = Column(String, nullable=True)  # '2026-10-26'
    invoice_type = Column(String, default="Consultation")  # 'Consultation', 'Procedure', 'Medicines', etc.
    stock_deducted = Column(Boolean, default=False, nullable=True)

    patient_id = Column(String, nullable=True, index=True)
    patient_name = Column(String, nullable=False, index=True)
    patient_phone = Column(String, nullable=True)
    doctor_id = Column(String, nullable=True)
    doctor_name = Column(String, nullable=True)
    doctor_specialty = Column(String, nullable=True)

    # Line items stored as structured JSON list
    # items: [{'id': 1, 'description': '...', 'category': 'Consultation', 'quantity': 1, 'unitPrice': 800, 'discount': 0, 'total': 800}]
    items = Column(JSON, default=list)

    # Legacy breakdown columns maintained for backwards compatibility
    services = Column(JSON, default=list)
    medicines = Column(JSON, default=list)
    subtotal_services = Column(Float, default=0.0)
    subtotal_medicines = Column(Float, default=0.0)
    total_medicine_discount = Column(Float, default=0.0)

    # Financial breakdown
    subtotal = Column(Float, default=0.0)
    discount = Column(Float, default=0.0)
    tax_percentage = Column(Float, default=0.0)
    tax = Column(Float, default=0.0)
    gross_total = Column(Float, default=0.0)
    tax_total = Column(Float, default=0.0)
    net_payable = Column(Float, default=0.0)
    total = Column(Float, default=0.0)
    amount_paid = Column(Float, default=0.0)
    balance_due = Column(Float, default=0.0)

    payment_mode = Column(String, default="Cash")  # 'Cash', 'UPI', 'Card', 'Bank Transfer'
    payment_method = Column(String, default="Cash")  # Alias matching UI property
    payment_status = Column(String, default="Paid")  # 'Paid', 'Pending', 'Partially Paid', 'Cancelled', 'Refunded'
    transaction_reference = Column(String, nullable=True)
    payment_date = Column(String, nullable=True)

    summary_service = Column(String, nullable=True)
    summary_items = Column(String, nullable=True)
    notes = Column(String, nullable=True)
    created_by_id = Column(String, nullable=True)
    created_by_name = Column(String, nullable=True)
    created_by_role = Column(String, nullable=True)
    received_by = Column(String, nullable=True)  # Name and role of staff/receptionist who collected payment
    created_at = Column(DateTime, default=datetime.utcnow)


class Payment(Base):
    __tablename__ = "payments"

    id = Column(String, primary_key=True, index=True)  # 'PAY-2026-001'
    invoice_id = Column(String, ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False, index=True)
    invoice_number = Column(String, nullable=False, index=True)
    patient_id = Column(String, nullable=True)
    patient_name = Column(String, nullable=False)
    amount = Column(Float, nullable=False, default=0.0)
    method = Column(String, nullable=False, default="UPI")  # 'UPI', 'Cash', 'Card', 'Bank Transfer'
    transaction_reference = Column(String, nullable=True)
    date = Column(String, nullable=False)  # '2026-10-26'
    time = Column(String, nullable=True)
    status = Column(String, default="Completed")  # 'Completed', 'Refunded', 'Failed'
    notes = Column(String, nullable=True)
    created_by_id = Column(String, nullable=True)
    created_by_name = Column(String, nullable=True)
    created_by_role = Column(String, nullable=True)
    received_by = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
