# Arogya Clinic - FastAPI Backend

A high-performance, asynchronous RESTful API backend for the Arogya Clinic Management System built with **Python**, **FastAPI**, **SQLAlchemy**, and **Pydantic**.

---

## 🚀 Features

- **Outpatient (OPD) Scheduling & Appointments**:
  - Daily sequential token and serial numbers (`#1`, `#2`, `#3`...).
  - Filter by date (`YYYY-MM-DD`), doctor, and status (`Scheduled`, `In Consultation`, `Completed`, `Cancelled`).
  - Slot booking, rescheduling, and status transitions.
- **Patient Management (UHID Registry)**:
  - Real-time patient directory with Department / Specialty, Consulting Doctor, Phone, Address, Vitals, and Diagnosis.
  - Automatic UHID generation (`UHID-2026-XXXX`).
- **Billing & Invoices**:
  - Service selection and itemized pharmacy/medicine billing.
  - Automatic calculation of medicine-specific percentage (%) discounts.
  - Gross total, GST, and net payable computation.
- **Doctors & Schedules**:
  - Doctor profiles with Morning and Evening OPD slots, working days, and room numbers.
- **Pharmacy & Inventory**:
  - Drug catalog, stock management, low-stock reorder alerts, and dispensing endpoints.
- **Clinical Services**:
  - OPD consultation fees, procedures, and cosmetology packages.
- **Analytics & KPI Metrics**:
  - Overview of patient footfall, appointments, doctor occupancy, and revenue.

---

## 🛠️ Project Structure

```
backend/
├── app/
│   ├── main.py              # FastAPI app instance, CORS, lifespan handler
│   ├── core/
│   │   ├── config.py        # Pydantic BaseSettings & env configs
│   ├── db/
│   │   ├── base.py          # SQLAlchemy DeclarativeBase
│   │   ├── session.py       # DB engine, sessionmaker, get_db dependency
│   │   └── init_db.py       # Initial seed data for doctors, patients, services
│   ├── models/              # SQLAlchemy ORM Models
│   │   ├── doctor.py
│   │   ├── patient.py
│   │   ├── appointment.py
│   │   ├── service.py
│   │   ├── pharmacy.py
│   │   └── billing.py
│   ├── schemas/             # Pydantic Request & Response Schemas
│   │   ├── doctor.py
│   │   ├── patient.py
│   │   ├── appointment.py
│   │   ├── service.py
│   │   ├── pharmacy.py
│   │   └── billing.py
│   └── api/v1/              # Versioned API routes
│       ├── router.py        # Main API router
│       └── endpoints/       # Endpoint handlers
│           ├── doctors.py
│           ├── patients.py
│           ├── appointments.py
│           ├── services.py
│           ├── pharmacy.py
│           ├── billing.py
│           └── dashboard.py
├── requirements.txt         # Project dependencies
├── .env.example             # Environment variable template
├── .gitignore               # Backend gitignore
└── README.md
```

---

## ⚡ Running the Backend

### 1. Activate the Virtual Environment

```bash
cd backend
source venv/bin/activate
```

### 2. Install Dependencies (if not already installed)

```bash
pip install -r requirements.txt
```

### 3. Start the FastAPI Server

```bash
uvicorn app.main:app --reload --port 8000
```

The API will be available at:
- **Base URL**: [http://localhost:8000](http://localhost:8000)
- **Interactive Swagger Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **ReDoc Documentation**: [http://localhost:8000/redoc](http://localhost:8000/redoc)
- **OpenAPI JSON**: [http://localhost:8000/api/v1/openapi.json](http://localhost:8000/api/v1/openapi.json)
