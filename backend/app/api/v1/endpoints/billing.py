from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.db.session import get_db
from app.models.billing import Invoice
from app.schemas.billing import InvoiceCreate, InvoiceResponse

router = APIRouter()


@router.get("/", response_model=List[InvoiceResponse])
def get_invoices(
    date: Optional[str] = Query(None, description="Filter by invoice date"),
    patient_name: Optional[str] = Query(None, description="Search by patient name"),
    payment_status: Optional[str] = Query(None, description="Filter by payment status"),
    db: Session = Depends(get_db),
):
    """
    List billing invoices with optional date, patient, and status filtering.
    """
    query = db.query(Invoice)

    if date:
        query = query.filter(Invoice.date == date)

    if patient_name:
        query = query.filter(Invoice.patient_name.ilike(f"%{patient_name}%"))

    if payment_status and payment_status != "All":
        query = query.filter(Invoice.payment_status == payment_status)

    return query.order_by(Invoice.created_at.desc()).all()


@router.get("/{invoice_id}", response_model=InvoiceResponse)
def get_invoice_by_id(invoice_id: str, db: Session = Depends(get_db)):
    """
    Retrieve single invoice details.
    """
    inv = db.query(Invoice).filter(
        or_(Invoice.id == invoice_id, Invoice.invoice_number == invoice_id)
    ).first()
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Invoice '{invoice_id}' not found",
        )
    return inv


@router.post("/", response_model=InvoiceResponse, status_code=status.HTTP_201_CREATED)
def create_invoice(payload: InvoiceCreate, db: Session = Depends(get_db)):
    """
    Generate an invoice. Automatically computes:
    - Service subtotals
    - Medicine subtotals
    - Medicine-specific % discounts
    - Gross total, GST, and final net payable
    """
    count = db.query(Invoice).count()
    inv_id = payload.id or f"INV-2026-{101 + count}"
    inv_number = payload.invoice_number or f"INV-2026-{101 + count}"

    # Calculate services subtotal
    subtotal_services = sum(
        item.rate * item.quantity for item in payload.services
    )

    # Calculate medicines subtotal and medicine-specific % discounts
    subtotal_medicines = 0.0
    total_med_discount = 0.0
    processed_medicines = []

    for med in payload.medicines:
        line_raw = med.unit_price * med.quantity
        disc_pct = max(0.0, min(100.0, med.discount_percent))
        disc_amt = line_raw * (disc_pct / 100.0)
        net_line = line_raw - disc_amt

        subtotal_medicines += line_raw
        total_med_discount += disc_amt

        processed_medicines.append(
            {
                "medicine_id": med.medicine_id,
                "name": med.name,
                "unit_price": med.unit_price,
                "quantity": med.quantity,
                "discount_percent": disc_pct,
                "discount_amount": disc_amt,
                "net_total": net_line,
            }
        )

    processed_services = [
        {
            "service_id": srv.service_id,
            "name": srv.name,
            "rate": srv.rate,
            "quantity": srv.quantity,
            "total": srv.rate * srv.quantity,
        }
        for srv in payload.services
    ]

    gross_total = subtotal_services + (subtotal_medicines - total_med_discount)
    tax_total = gross_total * 0.18  # 18% standard GST
    net_payable = gross_total + tax_total

    invoice = Invoice(
        id=inv_id,
        invoice_number=inv_number,
        date=payload.date,
        patient_id=payload.patient_id,
        patient_name=payload.patient_name,
        patient_phone=payload.patient_phone,
        doctor_id=payload.doctor_id,
        doctor_name=payload.doctor_name,
        services=processed_services,
        medicines=processed_medicines,
        subtotal_services=subtotal_services,
        subtotal_medicines=subtotal_medicines,
        total_medicine_discount=total_med_discount,
        gross_total=gross_total,
        tax_total=tax_total,
        net_payable=net_payable,
        payment_mode=payload.payment_mode or "Cash",
        payment_status=payload.payment_status or "Paid",
        notes=payload.notes,
    )

    db.add(invoice)
    db.commit()
    db.refresh(invoice)
    return invoice
