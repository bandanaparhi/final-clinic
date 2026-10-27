from fastapi import APIRouter
from app.api.v1.endpoints import (
    doctors,
    patients,
    appointments,
    services,
    pharmacy,
    billing,
    dashboard,
)

api_router = APIRouter()

api_router.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard"])
api_router.include_router(doctors.router, prefix="/doctors", tags=["Doctors & Staff"])
api_router.include_router(patients.router, prefix="/patients", tags=["Patients (UHID Registry)"])
api_router.include_router(appointments.router, prefix="/appointments", tags=["Appointments & Schedules"])
api_router.include_router(services.router, prefix="/services", tags=["Clinical Services"])
api_router.include_router(pharmacy.router, prefix="/pharmacy", tags=["Pharmacy & Inventory"])
api_router.include_router(billing.router, prefix="/billing", tags=["Billing & Invoices"])
