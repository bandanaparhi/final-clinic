from sqlalchemy import Column, String, Integer, Float, Date
from app.db.base import Base


class Medicine(Base):
    __tablename__ = "medicines"

    id = Column(String, primary_key=True, index=True)  # 'MED-101'
    name = Column(String, nullable=False, index=True)
    category = Column(String, nullable=False, index=True)  # 'Antibiotics', 'Analgesics', 'Dermatology', etc.
    dosage_form = Column(String, default="Tablet")  # 'Tablet', 'Syrup', 'Ointment', 'Injection'
    strength = Column(String, default="")  # '500mg', '10mg'
    stock_qty = Column(Integer, default=0)
    reorder_level = Column(Integer, default=20)
    unit_price = Column(Float, nullable=False, default=0.0)
    gst_percent = Column(Float, default=12.0)
    batch_no = Column(String, default="BAT-001")
    expiry_date = Column(String, default="2027-12-31")
    manufacturer = Column(String, default="Sun Pharma")
