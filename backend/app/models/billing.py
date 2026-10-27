from sqlalchemy import Column, String, Float, Integer, JSON, DateTime, ForeignKey
from datetime import datetime
from app.db.base import Base


class Invoice(Base):
    __tablename__ = "invoices"

    id = Column(String, primary_key=True, index=True)  # 'INV-2026-101'
    invoice_number = Column(String, unique=True, index=True)
    date = Column(String, nullable=False, index=True)  # '2026-10-26'
    patient_id = Column(String, nullable=True, index=True)
    patient_name = Column(String, nullable=False, index=True)
    patient_phone = Column(String, nullable=True)
    doctor_id = Column(String, nullable=True)
    doctor_name = Column(String, nullable=True)
    
    # Line items stored as structured JSON
    # services: [{'serviceId': '...', 'name': '...', 'qty': 1, 'rate': 800, 'total': 800}]
    services = Column(JSON, default=list)
    
    # medicines: [{'medicineId': '...', 'name': '...', 'qty': 2, 'unitPrice': 150, 'discountPercent': 10, 'netTotal': 270}]
    medicines = Column(JSON, default=list)

    subtotal_services = Column(Float, default=0.0)
    subtotal_medicines = Column(Float, default=0.0)
    total_medicine_discount = Column(Float, default=0.0)
    gross_total = Column(Float, default=0.0)
    tax_total = Column(Float, default=0.0)
    net_payable = Column(Float, default=0.0)
    
    payment_mode = Column(String, default="Cash")  # 'Cash', 'UPI', 'Card', 'NetBanking'
    payment_status = Column(String, default="Paid")  # 'Paid', 'Pending', 'Partially Paid'
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
