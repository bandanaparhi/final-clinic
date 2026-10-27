from sqlalchemy import Column, String, Integer, Float
from app.db.base import Base


class ClinicalService(Base):
    __tablename__ = "clinical_services"

    id = Column(String, primary_key=True, index=True)  # 'SRV-101'
    name = Column(String, nullable=False, index=True)
    category = Column(String, nullable=False, index=True)  # 'Consultation', 'Cosmetology', 'Diagnostic', 'Procedure'
    department = Column(String, default="General")
    duration_minutes = Column(Integer, default=30)
    price = Column(Float, nullable=False, default=500.0)
    tax_percent = Column(Float, default=18.0)
    description = Column(String, nullable=True)
