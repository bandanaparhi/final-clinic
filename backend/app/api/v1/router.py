from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth,
    users,
    doctors,
    patients,
    appointments,
    services,
    lab_tests,
    pharmacy,
    billing,
    dashboard,
    consultations,
    reports,
    realtime,
)

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication & Session"])
api_router.include_router(users.router, prefix="/users", tags=["User Management & RBAC"])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard"])
api_router.include_router(reports.router, prefix="/reports", tags=["Reports & Analytics"])
api_router.include_router(consultations.router, prefix="/consultations", tags=["Consultations & E-Prescriptions"])
api_router.include_router(doctors.router, prefix="/doctors", tags=["Doctors & Staff"])
api_router.include_router(patients.router, prefix="/patients", tags=["Patients (UHID Registry)"])
api_router.include_router(appointments.router, prefix="/appointments", tags=["Appointments & Schedules"])
api_router.include_router(services.router, prefix="/services", tags=["Clinical Services"])
api_router.include_router(lab_tests.router, prefix="/lab-tests", tags=["Lab Tests & Diagnostics"])
api_router.include_router(pharmacy.router, prefix="/pharmacy", tags=["Pharmacy & Inventory"])
api_router.include_router(billing.router, prefix="/billing", tags=["Billing & Invoices"])
api_router.include_router(billing.router, prefix="/invoices", tags=["Invoices"])
api_router.include_router(realtime.router, prefix="/realtime", tags=["Realtime Sync & Notifications"])
