from sqlalchemy import Column, String, Text, DateTime
from datetime import datetime
from app.db.base import Base


class InvoiceLayoutSetting(Base):
    __tablename__ = "invoice_layout_settings"

    id = Column(String, primary_key=True, default="default")

    # Pharmacy Branding
    pharmacy_name = Column(String, default="New Life Pharmacy", nullable=True)
    pharmacy_subtitle = Column(
        String,
        default="Speciality Pharmacy & Outpatient Prescription Dispensary",
        nullable=True,
    )
    pharmacy_heading = Column(
        String,
        default="New Life Clinic · Pharmacy & Dispensary",
        nullable=True,
    )

    # Clinic / OPD Branding
    clinic_name = Column(String, default="Dr. Abhisek Anand", nullable=True)
    clinic_subheading = Column(
        String,
        default="New Life Clinic · Pediatric Surgery",
        nullable=True,
    )
    clinic_subtitle = Column(
        String,
        default="Speciality Dermatology, Trichology & Family Care",
        nullable=True,
    )

    # Contact & Legal Details
    address = Column(
        String,
        default="14/B, Healthcare Boulevard, Sector 4, New Delhi - 110001",
        nullable=True,
    )
    phone = Column(String, default="+91 (800) 246-CLINIC", nullable=True)
    email = Column(String, default="accounts@clinic.newlife.com", nullable=True)
    dl_number = Column(String, default="DL-DL2026-9988", nullable=True)
    gstin = Column(String, default="07AAAAA0000A1Z5", nullable=True)

    # Logo & Media (Supports relative path, absolute URL or base64 data URI)
    logo_url = Column(Text, default="/logo.png", nullable=True)

    # Terms & Conditions / Footer Note
    terms_note = Column(
        Text,
        default="Computer-generated invoice. Goods once sold are not returnable without valid batch receipt.",
        nullable=True,
    )

    # Audit info
    updated_by = Column(String, nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

