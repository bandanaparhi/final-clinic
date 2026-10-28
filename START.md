# 🚀 Arogya Clinic Management System - Quick Start Guide

This step-by-step guide walks you through setting up and running the Arogya Clinic Management System from scratch on a clean machine after cloning the repository.

---

## 📋 System Prerequisites

Before starting, ensure you have the following installed on your machine:

- **Git** (`git --version`)
- **Node.js 18+** or **Node 20+** & **npm** (`node -v` && `npm -v`)
- **Python 3.9+** or **Python 3.10 / 3.11** (`python3 --version`)
- **PostgreSQL Database** (or Supabase PostgreSQL connection string)

---

## 📥 1. Clone the Repository

```bash
git clone <your-repository-url>
cd Clinic
```

---

## ⚙️ 2. Backend Setup (FastAPI & PostgreSQL)

The backend is built with **FastAPI**, **SQLAlchemy ORM**, **Pydantic v2**, and connects to a **PostgreSQL** database.

### Step 2.1: Navigate to Backend Directory
```bash
cd backend
```

### Step 2.2: Create and Activate Python Virtual Environment

**On macOS / Linux:**
```bash
python3 -m venv venv
source venv/bin/activate
```

**On Windows (PowerShell):**
```powershell
python -m venv venv
venv\Scripts\Activate.ps1
```

**On Windows (Command Prompt):**
```cmd
python -m venv venv
venv\Scripts\activate.bat
```

### Step 2.3: Install Python Dependencies
```bash
pip install --upgrade pip
pip install -r requirements.txt
```

### Step 2.4: Configure Backend Environment Variables (`.env`)

A sample configuration is provided in `backend/.env.example`. Create your `.env` file:

```bash
cp .env.example .env
```

Ensure your `backend/.env` file has the correct database connection:

```env
PROJECT_NAME="Arogya Clinic Management System API"
API_V1_STR="/api/v1"
ENVIRONMENT="development"
DEBUG=True

BACKEND_CORS_ORIGINS=["http://localhost:3000", "http://127.0.0.1:3000"]

# PostgreSQL / Supabase Connection URI (Transaction Pooler):
DATABASE_URL="postgresql://postgres.nurqkumqvlcrtxisddrz:jovixclinicm@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres"

# Supabase Project Metadata
SUPABASE_URL="https://nurqkumqvlcrtxisddrz.supabase.co"
SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im51cnFrdW1xdmxjcnR4aXNkZHJ6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMyMDc4NzUsImV4cCI6MjEwODc4Mzg3NX0.DxuTjAwphKpKDXLnWZBejiEmMp2HZeBAPI6DetvIbQE"
```

### Step 2.5: Initialize Database Tables
Run the database initialization script to create all PostgreSQL tables (`doctors`, `appointments`, `patients`, `invoices`, `medicines`, etc.):

```bash
python -m app.db.init_db
```

### Step 2.6: Start the FastAPI Backend Server
```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

- **Backend API**: [http://127.0.0.1:8000](http://127.0.0.1:8000)
- **Interactive Swagger Docs**: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- **Health Check Endpoint**: [http://127.0.0.1:8000/health](http://127.0.0.1:8000/health)

*(Keep this terminal open and running)*

---

## 🎨 3. Frontend Setup (Next.js 14 & React)

Open a **new terminal tab or window** for the frontend.

### Step 3.1: Navigate to Frontend Directory
```bash
cd Clinic/frontend
```

### Step 3.2: Configure Frontend Environment Variables (`.env.local`)
Create `.env.local` to point the frontend to the running FastAPI backend:

```bash
cp .env.example .env.local
```

Content of `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
```

### Step 3.3: Install Node Packages
```bash
npm install
```

### Step 3.4: Start Next.js Development Server
```bash
npm run dev
```

The frontend will start at:
- **Web Application**: [http://localhost:3000](http://localhost:3000)

---

## 🔄 4. First Time Usage & Verification

To verify that the database is fully connected and dynamic:

1. **Add a Doctor**:
   - Open [http://localhost:3000/staff](http://localhost:3000/staff).
   - Click **Add Doctor**.
   - Fill in name (e.g. `Dr. Ananya Roy`), specialty (`Dermatology`), contact details.
   - Configure **Day-by-Day OPD Slots** (e.g. 2 slots on Monday, 1 slot on Tuesday, off on Sunday).
   - Save the doctor. The doctor is immediately stored in the PostgreSQL database.

2. **Schedule an Appointment**:
   - Open [http://localhost:3000/appointments](http://localhost:3000/appointments).
   - Notice that the doctor filter dynamically reflects only doctors stored in the database.
   - Click **New Appointment**.
   - Enter patient name, phone number, choose the doctor and an available OPD slot.
   - Click **Confirm Booking**.
   - The backend validates the doctor, registers the patient in PostgreSQL (`UHID-2026-100X`), generates a sequential daily token number (`#1`, `#2`), and permanently stores the appointment.
   - Refresh the page to confirm that data persists permanently with zero loss.

---

## 🛠️ 5. Troubleshooting & FAQ

### Port 8000 or 3000 already in use
- **Find process on port 8000**:
  ```bash
  lsof -i :8000
  kill -9 <PID>
  ```
- **Find process on port 3000**:
  ```bash
  lsof -i :3000
  kill -9 <PID>
  ```

### Database Connection Error
- Check that your `DATABASE_URL` in `backend/.env` is correct and accessible.
- If using Supabase, ensure the project is active and that your IP is allowed or using the pooler connection string.

### Missing Python Modules
- Always ensure your virtual environment is activated before running commands:
  ```bash
  source venv/bin/activate  # macOS / Linux
  venv\Scripts\activate     # Windows
  pip install -r requirements.txt
  ```
