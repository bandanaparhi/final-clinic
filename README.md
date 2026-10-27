# Arogya Clinic - Modern Healthcare Management System

A comprehensive, state-of-the-art clinic and outpatient department (OPD) management system structured as a clean full-stack application with a **Next.js 14** frontend and a **Python FastAPI** backend.

---

## 📁 Repository Structure

```
clinic-management-system/
├── frontend/                # Next.js 14 App Router, React 18, Tailwind CSS
│   ├── app/                 # Pages and layouts (Appointments, Patients, Billing, Pharmacy, etc.)
│   ├── components/          # Reusable UI components & drawers
│   ├── context/             # App global state context
│   ├── data/                # Mock data & deterministic schedule generators
│   ├── package.json
│   ├── tailwind.config.js
│   └── jsconfig.json
├── backend/                 # Python 3.9+ FastAPI RESTful backend
│   ├── app/
│   │   ├── api/v1/          # Endpoints (doctors, patients, appointments, billing, pharmacy)
│   │   ├── core/            # Configuration & settings
│   │   ├── db/              # SQLAlchemy session & seed data
│   │   ├── models/          # SQLAlchemy database models
│   │   ├── schemas/         # Pydantic request/response schemas
│   │   └── main.py          # FastAPI application entrypoint
│   ├── requirements.txt
│   └── README.md
├── .gitignore
└── README.md
```

---

## 🌟 Core Features

- **Dashboard**: High-level clinic analytics, patient footfalls, revenue breakdowns, and upcoming tasks.
- **Appointments & Doctor Schedules**:
  - Multi-view scheduling: **List**, **Board (Kanban)**, and **Doctor Slot Schedule (Calendar)**.
  - Interactive doctor slot management (Morning OPD & Evening OPD).
  - Dynamic appointment and patient filtering synchronized across any selected date.
  - Quick slot booking, rescheduling, and status management (Scheduled, In Consultation, Completed, Cancelled).
- **Patient Management (UHID Registry)**:
  - Patient directory with Department / Specialty, Consulting Doctor, Phone, Address, Vitals, and Diagnosis.
  - New patient registration modal with real-time validation.
  - Patient drawer with medical history, past prescriptions, and consultation notes.
- **Billing & Invoices**:
  - Interactive invoice creation with clinic services selector and pop-up modal.
  - Pharmacy & Medicine itemized billing with custom percentage (%) discount calculation.
  - Clean summary of gross total, applied discounts, GST, and net payable amount.
- **Pharmacy & Prescriptions**: Medicine inventory, stock alerts, dosage management, and unit pricing.
- **Clinical Services**: Comprehensive list of OPD consultations, cosmetology, procedures, diagnostic tests, and pricing.
- **Follow-ups & Recalls**: Structured follow-up scheduling, automated alerts, and recall management.
- **Staff & Doctors**: Doctor directory, working days, daily OPD slot capacity, and room allocations.

---

## 🚀 Getting Started

### 1. Frontend Setup (Next.js)

```bash
cd frontend
npm install
npm run dev
```

The frontend will run on [http://localhost:3000](http://localhost:3000).

### 2. Backend Setup (FastAPI)

```bash
cd backend
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

The backend API will run on [http://localhost:8000](http://localhost:8000).
Interactive Swagger docs: [http://localhost:8000/docs](http://localhost:8000/docs).

---

## 🛠️ Tech Stack

- **Frontend**: Next.js 14, React 18, Tailwind CSS, Lucide React, Recharts
- **Backend**: Python 3.9+, FastAPI, SQLAlchemy, Pydantic v2, Uvicorn
- **Database**: SQLite (local development) / PostgreSQL ready

---

## 📄 License

This project is licensed under the MIT License.
