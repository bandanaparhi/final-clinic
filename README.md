# 🏥 Arogya Clinic - Modern Healthcare Management System

A comprehensive, state-of-the-art clinic and outpatient department (OPD) management system built as a full-stack application with a **Next.js 14** frontend, a **Python FastAPI** backend, and a **PostgreSQL** database.

> **Important**: This system operates on **strict database persistence**. All doctors, daily custom OPD slots, appointments, hospital patient IDs (UHID), and daily queue token numbers are computed and stored directly in PostgreSQL. Nothing is stored statically or mock-generated on the client side.

---

## ⚡ Quick Start

For step-by-step beginner instructions on installing dependencies and running the project from scratch, see the dedicated guide:
👉 **[START.md - Quick Start Guide](START.md)**

---

## 📁 Repository Structure

```
Clinic/
├── START.md                     # Step-by-step setup and beginner guide
├── README.md                    # Project overview & documentation
│
├── backend/                     # Python 3.9+ FastAPI RESTful Backend
│   ├── app/
│   │   ├── api/v1/endpoints/    # REST API endpoints (doctors, appointments, patients, billing, etc.)
│   │   ├── core/                # App config, CORS, environment settings
│   │   ├── db/                  # Database session, base model & table initializer
│   │   ├── models/              # SQLAlchemy PostgreSQL models
│   │   ├── schemas/             # Pydantic v2 schemas
│   │   └── main.py              # FastAPI application entrypoint
│   ├── .env                     # Backend environment configuration (PostgreSQL URI)
│   ├── .env.example             # Backend environment template
│   └── requirements.txt         # Python dependencies
│
└── frontend/                    # Next.js 14 App Router, React 18, Tailwind CSS
    ├── app/                     # Next.js pages (/appointments, /staff, /clients, /billing, etc.)
    ├── components/              # UI components, modals, filters, and drawers
    ├── context/                 # Global React AppContext
    ├── services/                # Axios / fetch API client connected to backend
    ├── data/                    # Slot helper functions and configuration utilities
    ├── .env.local               # Frontend environment configuration (API URL)
    ├── .env.example             # Frontend environment template
    ├── package.json             # Node dependencies
    └── tailwind.config.js       # Tailwind CSS theme
```

---

## 🌟 Core Features

### 1. 🩺 Doctors & Staff Directory (`/staff`)
- Real-time doctor directory fetched dynamically from PostgreSQL.
- **Customizable Daily Slots**: Configure unique OPD slots for every day of the week (Monday through Sunday).
  - Add 1, 2, or multiple slots per day (e.g., Morning 09:00 AM – 01:00 PM, Evening 04:00 PM – 08:00 PM).
  - Doctors can be marked Off on specific days (e.g. Sunday) or have single custom sessions.
  - Per-slot patient capacity limits.
- Real-time database updates for doctor profiles, specialties, cabin rooms, and contact details.

### 2. 📅 Appointments & Queue Token Management (`/appointments`)
- **Strict Database Backing**: If no doctors exist in the database, appointments cannot be booked until a doctor is registered.
- **Daily Queue Token Generation**: Sequential tokens (`#1`, `#2`, etc.) are computed directly by PostgreSQL based on the appointment date.
- **Auto Patient Registration**: When an appointment is scheduled, the patient is queried or registered in PostgreSQL with a permanent hospital identifier (`UHID-2026-100X`).
- **Dynamic Slot Matching**: Appointments strictly validate against the assigned doctor's working schedule on that specific day of the week.
- Reschedule, re-slot, and cancel appointments with live database synchronization.

### 3. 👥 Patient Registry & Medical Records (`/clients`)
- Complete patient master directory storing name, contact, age, gender, blood group, vitals, allergy records, and attending doctor.
- Patient history drawer displaying past appointments, prescriptions, and clinical notes.

### 4. 💊 Real-World Pharmacy & Stock Control (`/pharmacy` & `/inventory`)
- **Drug Master Catalogue (`medicines` table)**: Track generic name, dosage forms (Tablet, Capsule, Syrup, Injectable), strengths, manufacturers, and physical rack/shelf locations.
- **Strict Batch & Expiry Tracking**: First-Expiry-First-Out (FEFO) support with batch numbers, manufacture & expiry dates, cost prices, selling prices, and GST rates.
- **Goods Received Note (GRN / Stock In)**: Record supplier procurements with invoice numbers, batch allocations, cost price, and auto-updated ledger balances.
- **POS Prescription Dispensing**: Live stock deduction on checkout with quantity availability guards, patient receipts, and payment method options (Cash, UPI, Card).
- **Physical Audit & Stock Adjustments**: Reconcile counts, write off damages or expired drugs, with mandated audit reasons.
- **Immutable Movement Audit Ledger (`stock_movements` table)**: Every unit change (`STOCK_IN`, `DISPENSED`, `ADJUSTMENT`, `DAMAGED`) is logged with previous stock, balance after, reference receipt number, timestamp, and operator signature.
- **Live Inventory Analytics**: Real-time stock valuation (₹), total units, low-stock threshold triggers, and near-expiry alerts computed directly in PostgreSQL.

### 5. 💳 Comprehensive Clinic Billing, Invoicing & Payments (`/billing`)
- **Strict Database Persistence**: Every invoice, payment transaction, discount, and status change is persisted in PostgreSQL (`invoices` and `payments` tables).
- **Itemized Multi-Category Billing**: Support for Consultations, Procedures, Laboratory Tests, and Pharmacy Medicines with line-item quantities, rates, and individual medicine discounts.
- **Dynamic Calculation Engine**: Real-time computation of Subtotal, Item-level Discounts, Taxable Amount, GST %, Grand Total, Amount Paid, and Balance Due.
- **Partial & Milestone Payments**: Split bill payments across multiple installments (Advance, Balance at Discharge) with auto-transition from `Pending` → `Partially Paid` → `Paid`.
- **Dedicated Payments Ledger (`payments` table)**: Immutable record of each transaction containing method (UPI, Cash, Card, Bank Transfer), reference/UTR number, cashier signature, and timestamp.
- **Invoice Audits & Refunds**: Cancel invoices with mandatory reasons or issue partial/full refunds with reverse transaction entries in the financial ledger.
- **Live Financial Analytics**: Real-time revenue collected, pending receivables, payment method distribution breakdown, and invoice settlement percentages calculated dynamically with zero static fallbacks.

---

## 🚀 Installation & Running

### 1. Configure Environment Files

**Backend Environment (`backend/.env`):**
```bash
cd backend
cp .env.example .env
```
Ensure your `DATABASE_URL` is set to your PostgreSQL database.

**Frontend Environment (`frontend/.env.local`):**
```bash
cd ../frontend
cp .env.example .env.local
```
Sets `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1`.

---

### 2. Start the Backend (Terminal 1)

```bash
cd backend

# Create & activate virtual environment
python3 -m venv venv
source venv/bin/activate       # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create database tables
python -m app.db.init_db

# Start FastAPI server
uvicorn app.main:app --port 8000 --reload
```

- **Backend API**: [http://127.0.0.1:8000](http://127.0.0.1:8000)
- **Interactive Swagger Docs**: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

---

### 3. Start the Frontend (Terminal 2)

```bash
cd frontend

# Install Node dependencies
npm install

# Start development server
npm run dev
```

- **Web Application**: [http://localhost:3000](http://localhost:3000)

---

## 📡 REST API Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/doctors/` | List all doctors with custom daily slots |
| `POST` | `/api/v1/doctors/` | Register new doctor with daily schedules |
| `PUT` | `/api/v1/doctors/{id}` | Update doctor details and daily availability |
| `DELETE` | `/api/v1/doctors/{id}` | Remove doctor from clinic database |
| `GET` | `/api/v1/appointments/` | List appointments (filterable by date & doctor) |
| `POST` | `/api/v1/appointments/` | Book appointment (generates UHID & Token `#N`) |
| `PUT` | `/api/v1/appointments/{id}` | Reschedule / update appointment status |
| `DELETE` | `/api/v1/appointments/{id}` | Cancel / delete appointment |
| `GET` | `/api/v1/patients/` | List registered clinic patients |
| `POST` | `/api/v1/patients/` | Register new patient (generates UHID) |
| `GET` | `/api/v1/pharmacy/medicines` | Query live drug inventory and stock balances |
| `POST` | `/api/v1/pharmacy/medicines` | Register new medicine into master catalogue |
| `POST` | `/api/v1/pharmacy/stock-in` | Receive supplier stock (GRN) with batch tracking |
| `POST` | `/api/v1/pharmacy/dispense` | POS Dispense with live stock deduction & receipts |
| `POST` | `/api/v1/pharmacy/stock-adjustment` | Physical stock audit reconciliation |
| `GET` | `/api/v1/pharmacy/movements` | Immutable audit trail of all inventory movements |
| `GET` | `/api/v1/pharmacy/dispensing` | Historical POS prescription sales & receipts |
| `GET` | `/api/v1/pharmacy/analytics` | Live inventory valuation and low-stock analytics |
| `GET` | `/api/v1/billing/` | Retrieve invoices with filters (date, patient, status, type) |
| `POST` | `/api/v1/billing/` | Generate itemized invoice with auto payment creation |
| `GET` | `/api/v1/billing/{id}` | Retrieve single invoice details |
| `PUT` | `/api/v1/billing/{id}` | Update invoice line items, pricing, or discounts |
| `POST` | `/api/v1/billing/{id}/payment` | Record payment against invoice with auto-status transition |
| `POST` | `/api/v1/billing/{id}/cancel` | Cancel invoice with mandatory cancellation audit reason |
| `POST` | `/api/v1/billing/{id}/refund` | Issue partial or full refund with reverse payment entry |
| `GET` | `/api/v1/billing/analytics` | Live billing analytics (revenue, pending, method breakdown) |
| `GET` | `/api/v1/billing/payments` | Real-time transaction ledger of all payment receipts |
| `GET` | `/api/v1/billing/services` | Retrieve clinical services catalogue for billing |

---

## 🛠️ Technology Stack

- **Frontend**: Next.js 14 (App Router), React 18, Tailwind CSS, Lucide Icons, Recharts
- **Backend**: Python 3.9+, FastAPI, SQLAlchemy ORM, Pydantic v2, Uvicorn
- **Database**: PostgreSQL (Supabase / Local Postgres instance)

---

## 📄 License

This project is licensed under the MIT License.
