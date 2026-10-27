from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.db.session import get_db
from app.models.patient import Patient
from app.models.doctor import Doctor
from app.models.appointment import Appointment
from app.models.billing import Invoice
from app.models.pharmacy import Medicine

router = APIRouter()


@router.get("/metrics")
def get_dashboard_metrics(db: Session = Depends(get_db)):
    """
    Overview analytics for dashboard KPI cards.
    """
    total_patients = db.query(Patient).count()
    total_doctors = db.query(Doctor).count()
    total_appointments = db.query(Appointment).count()
    
    # Completed appointments
    completed_appointments = (
        db.query(Appointment).filter(Appointment.status == "Completed").count()
    )
    
    # Revenue sum
    total_revenue = db.query(func.sum(Invoice.net_payable)).scalar() or 0.0

    # Low stock medicines
    low_stock_count = (
        db.query(Medicine).filter(Medicine.stock_qty <= Medicine.reorder_level).count()
    )

    return {
        "total_patients": total_patients,
        "total_doctors": total_doctors,
        "total_appointments": total_appointments,
        "completed_appointments": completed_appointments,
        "total_revenue": round(float(total_revenue), 2),
        "low_stock_alerts": low_stock_count,
        "active_branch": "Arogya Skin Clinic",
    }
