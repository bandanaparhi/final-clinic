from sqlalchemy import Column, String, Boolean, JSON, Integer
from app.db.base import Base


class Doctor(Base):
    __tablename__ = "doctors"

    id = Column(String, primary_key=True, index=True)  # e.g., 'DOC-101'
    name = Column(String, nullable=False, index=True)  # e.g., 'Dr. Full Name'
    specialization = Column(String, nullable=False, index=True)  # 'Dermatology'
    avatar = Column(String, default="DR")
    avatar_bg = Column(String, default="bg-teal-600")
    available = Column(Boolean, default=True)
    status = Column(String, default="Active")
    room = Column(String, default="OPD-101")
    phone = Column(String, default="+91 98765 43210")
    email = Column(String, default="")
    working_days = Column(JSON, default=list)  # ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    slot1 = Column(JSON, default=dict)  # {'name': 'Morning OPD', 'startTime': '09:00 AM', ...}
    slot2 = Column(JSON, default=dict)  # {'name': 'Evening OPD', 'startTime': '04:00 PM', ...}
    day_slots = Column(JSON, default=dict)  # Structured weekly schedule with multiple sessions & breaks
    consultation_fee = Column(String, default="₹700")

