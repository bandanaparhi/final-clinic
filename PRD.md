# Product Requirements Document (PRD)
## New Life Clinic — Hospital & Outpatient Management Information System (HMIS)

**Document Version**: 3.0.0  
**Status**: Approved & Production Ready  
**Date**: November 2026  
**Authors**: Clinical Informatics & Product Engineering Team  
**Target Environments**: 
- **Production Web**: `https://clinic.drabhishekanand.co.in` (Vercel)
- **Production Backend**: `https://new-life-clinic-backend.onrender.com` (Render)
- **Production Database**: PostgreSQL 17 (Supabase AWS Transaction Pooler)

---

## 1. Executive Summary & Product Vision

### 1.1 Product Vision
**New Life Clinic** (internally code-named **Arogya Clinic / Goclinicbox**) is an integrated, enterprise-grade Outpatient Department (OPD) Healthcare Management Information System (HMIS). The system bridges front-desk operations, multi-specialty clinical consultations, pharmacy inventory with FEFO dispensing, financial invoicing, and administrative governance into a single cohesive platform.

### 1.2 Core Value Propositions
- **Eliminate Paper-Based Inefficiencies**: Digitize end-to-end patient records, doctor prescriptions, pharmacy inventory, and billing receipts.
- **Deterministic Token Queue Engine**: Eliminate patient wait-time chaos with calendar-date scoped, sequential token numbers (`#1`, `#2`, `#3`, ...) and live status tracking (`Scheduled`, `In Consultation`, `Completed`, `Cancelled`).
- **Resilient Clinical Scheduling**: Prevent double-booking and out-of-hours scheduling with doctor day-by-day availability slots and intelligent session fallback.
- **Strict Role-Based Access Control (RBAC 2.0)**: Ensure zero cross-privilege leakages with six distinct user personas, encrypted session tokens, and tamper-proof audit trails.
- **Integrated Pharmacy & Billing Pipeline**: Automatic transmission of electronic prescriptions to the pharmacy dispensing queue and billing ledger with FEFO batch depletion.

---

## 2. Problem Statement & Opportunity

### 2.1 Current Operational Pain Points
1. **Unpredictable OPD Wait Times**: Manual token distribution leads to patient frustration, double-booked slots, and uneven doctor workloads.
2. **Siloed Medical Records**: Patient history, physical vitals, previous prescriptions, and diagnostic lab reports are fragmented across paper files.
3. **Pharmacy Leakage & Expiry Loss**: Lack of First-Expiry, First-Out (FEFO) batch tracking results in expired stock write-offs and untracked inventory variances.
4. **Billing & Reconciliation Gaps**: Manual invoicing fails to capture line-item discounts, GST compliance, partial milestone payments, or reverse refund audit trails.
5. **Security & Authorization Risks**: Unrestricted administrative accounts allow accidental deletion or unauthorized modification of clinical and financial records.

### 2.2 System Solution
A unified, responsive web platform accessible on desktop, tablet, and mobile devices, engineered with modern web standards, strict database transactions, and comprehensive security logging.

---

## 3. User Personas & RBAC 2.0 Matrix

The platform enforces strict Role-Based Access Control with 6 default roles:

```mermaid
graph TD
    SuperAdmin["👑 Super Admin\n(Full Platform Ownership)"]
    ClinicAdmin["🏢 Clinic Admin\n(Operations & Staffing)"]
    Doctor["🩺 Doctor\n(OPD & E-Prescriptions)"]
    Receptionist["📋 Receptionist\n(Tokens, Registration & Scheduling)"]
    Pharmacist["💊 Pharmacist\n(Inventory, FEFO & Dispensing)"]
    BillingStaff["💳 Billing Staff\n(Invoicing, GST & Collections)"]

    SuperAdmin --> ClinicAdmin
    SuperAdmin --> Doctor
    SuperAdmin --> Receptionist
    SuperAdmin --> Pharmacist
    SuperAdmin --> BillingStaff
```

### 3.1 Persona Profiles & Privileges

| Role Slug | Display Name | Primary Responsibilities | Scope of Permissions |
| :--- | :--- | :--- | :--- |
| `super_admin` | **Super Administrator** | System governance, master data, user creation, RBAC policy overrides, audit logs. | `*:*` (Full wildcard access across all domains) |
| `clinic_admin` | **Clinic Administrator** | Day-to-day operations, doctor schedule adjustments, staff user accounts, clinic reporting. | `users:manage`, `staff:manage`, `reports:view`, `settings:manage` |
| `doctor` | **Consulting Doctor** | Consultation queue review, clinical examination, e-prescription generation, personal availability schedule. | `consultations:*`, `prescriptions:*`, `patients:view`, `appointments:view`, `doctors:availability` |
| `receptionist` | **Front Desk / Reception** | Patient registration (UHID), token assignment, appointment booking, rescheduling, patient check-in. | `appointments:create`, `appointments:view`, `appointments:edit`, `patients:create`, `patients:edit`, `follow_ups:*` |
| `pharmacist` | **Pharmacy Executive** | Stock-in GRN, FEFO batch tracking, POS prescription fulfillment, inventory stock adjustments. | `pharmacy:view`, `pharmacy:create`, `pharmacy:edit`, `pharmacy:manage`, `inventory:*` |
| `billing_staff` | **Billing & Accounts** | Invoicing, fee collection, milestone partial payments, GST breakdown, receipts, refund processing. | `billing:view`, `billing:create`, `billing:edit`, `billing:approve`, `services:view` |

---

## 4. Detailed Functional Requirements (FRD)

### FR-1: Authentication, Authorization & Security
- **FR-1.1 Password Security**: Passwords hashed using industry-standard `bcrypt` with salt rounds $\ge 12$.
- **FR-1.2 Session Management**: Stateless JSON Web Tokens (JWT) using `HS256`. Short-lived access token (60 mins) and long-lived refresh token (7 days).
- **FR-1.3 Granular Authorization**: Every backend endpoint protected with declarative FastAPI dependency `require_permission("<resource>:<action>")`.
- **FR-1.4 Security Audit Logging**: Sensitive events (`USER_LOGIN`, `USER_CREATE`, `DOCTOR_STATUS_TOGGLE`, `CONSULTATION_SUBMIT`, `STOCK_ADJUSTMENT`, `BILLING_REFUND`) logged into PostgreSQL `audit_logs` table with actor ID, IP address, and timestamp.
- **FR-1.5 First-Login Password Change**: Flag `must_change_password` enforced for admin-scaffolded user accounts.

### FR-2: Staff & Doctor Management
- **FR-2.1 Master Doctor Registry**: Record doctor full name, medical registration number, specialization, assigned OPD room/cabin, contact phone, and consultation fee.
- **FR-2.2 Day-by-Day Session Matrix**: Doctor schedules configured individually for Monday through Sunday with multi-session capacity (e.g., Morning OPD `09:00 AM - 01:00 PM`, Evening OPD `04:00 PM - 08:00 PM`).
- **FR-2.3 Live Availability Hub**: Doctors can toggle live availability status with 1-click pills:
  - 🟢 **Available**: Accepting walk-ins and scheduled queue appointments.
  - 🟡 **In Consultation**: Attending to an active patient in cabin.
  - 🟠 **On Break**: Away on meal, rounds, or tea break.
  - 🔴 **On Leave / Offline**: Off-duty for the calendar day.
- **FR-2.4 Off-Hour Schedule Fallback**: If an appointment is booked outside standard hours or during emergency walk-in, the system automatically falls back to the active session start time rather than raising HTTP 400 errors.

### FR-3: Patient Registration & Universal Health ID (UHID)
- **FR-3.1 Universal Patient Identity**: System automatically allocates unique, non-duplicable UHID sequence (e.g., `UHID-2026-1004`).
- **FR-3.2 Zero-Duplicate Patient Resolution**: Patient identification resolved across mobile phone number and name to prevent duplicate registry entries during appointment creation or front-desk check-in.
- **FR-3.3 Comprehensive Demographics**: Tracks Full Name, Age, Date of Birth, Gender, Blood Group, Mobile Number, Email, Residential Address, Allergies, and Chronic Medical History.
- **FR-3.4 Longitudinal Patient Timeline**: Chronological patient timeline aggregating all historical outpatient visits, doctor notes, vital trends, and dispensed prescriptions.

### FR-4: Outpatient Appointment Scheduling & Queue Engine
- **FR-4.1 Deterministic Daily Token Numbers**: Sequential daily serial number (`serial_no`) and token badge (`#1`, `#2`, `#3`) calculated at database transaction level per doctor per date.
- **FR-4.2 Calendar Date Validation**: Strict guard prohibiting booking appointments on past calendar dates.
- **FR-4.3 Time Slot Expiration Engine**: Real-time evaluation of elapsed OPD sessions; elapsed slots on the current day are visually disabled to prevent stale bookings.
- **FR-4.4 Multi-Channel Booking**: Supports Walk-in Registration, Telephone Booking, Doctor Reference, and Online Follow-up.
- **FR-4.5 Appointment Status Progression**:
  $$\text{Scheduled} \longrightarrow \text{In Consultation} \longrightarrow \text{Completed}$$
  $$(\text{or } \text{Cancelled})$$

### FR-5: Clinical Consultation, EHR & E-Prescription (Rx)
- **FR-5.1 Consultation Queue Dashboard**: Real-time queue view sorted by registered token number; one-click `Call In` patient trigger.
- **FR-5.2 Comprehensive Clinical Capture**:
  - **Chief Complaints**: Quick chip selectors and free-text duration/severity note.
  - **Vitals Matrix**: Blood Pressure (systolic/diastolic), Pulse Rate, Oral Temperature (°F), Oxygen Saturation (SpO2 %), Respiratory Rate, Weight (kg), Height (cm), and automatic Body Mass Index (BMI $\text{kg/m}^2$) calculation.
  - **Physical Examination**: General physical evaluation and systemic examination (CVS, RS, P/A, CNS).
  - **Diagnostic Investigations**: Recommended laboratory pathology (CBC, LFT, KFT, Lipid Profile) and radiology (X-Ray, Ultrasound, CT).
  - **Diagnosis Engine**: Primary clinical condition and secondary/differential diagnoses.
- **FR-5.3 E-Prescription (Rx) Module**:
  - Live pharmacy drug search by generic name or trade brand.
  - Granular dosage, administration frequency (e.g., `1-0-1`, `1-0-0`, `0-0-1`, `SOS`), duration, unit quantity, and special meal instructions (AC/PC/HS).
  - Custom non-catalog medicine addition support.
- **FR-5.4 Doctor's Advice & Lifestyle Care**: Standard quick clinical instructions (dietary, hydration, rest, precautions).
- **FR-5.5 Follow-up Scheduling**: Configurable review interval (3, 5, 7, 14, 30 days) with auto-computed review date.
- **FR-5.6 Prescription Generation & Printing**: Print-ready electronic prescription conforming to Medical Council guidelines with clinic letterhead, doctor credentials, and digital verification seal.

### FR-6: Pharmacy Inventory & FEFO Dispensing
- **FR-6.1 Master Medicine Catalog**: Brand name, generic composition, manufacturer, drug category (Tablet, Syrup, Injection, Ointment), strength, and package unit.
- **FR-6.2 Goods Received Note (GRN) Stock-In**: Batch number recording, expiry date, purchase unit cost, maximum retail price (MRP), and received quantity.
- **FR-6.3 First-Expiry, First-Out (FEFO) Enforcement**: System automatically allocates and dispenses medicines from the nearest-expiry available batch.
- **FR-6.4 POS Prescription Dispensing**: Pharmacists view electronic prescriptions generated by doctors and fulfill line items directly. Stock is deducted strictly upon finalized physical dispensing.
- **FR-6.5 Inventory Safety Alerts**: Automated visual indicators for Low Stock ($\le 20$ units), Critical Out of Stock ($0$ units), and Near-Expiry ($\le 60$ days).
- **FR-6.6 Bulk Inventory Import**: Support for importing medicine master records and batch balances via standardized Excel/CSV templates.

### FR-7: Patient Billing, GST Invoicing & Accounting
- **FR-7.1 Itemized Invoice Generation**: Consolidates consultation fees, clinical procedure tariffs, laboratory charges, and dispensed pharmacy medicines into a single invoice.
- **FR-7.2 Taxation & Discounts**: Configurable GST tax rates (0%, 5%, 12%, 18%) and line-item or invoice-level percentage/flat discounts.
- **FR-7.3 Milestone Payments**: Supports multi-mode payments (Cash, UPI, Credit/Debit Card, Net Banking) with partial advance deposits and balance settlement.
- **FR-7.4 Reverse Refund & Credit Notes**: Structured handling of invoice cancellations and item returns with double-entry audit logs.
- **FR-7.5 Thermal & A4 Receipt Printing**: Instant generation of patient payment receipts and comprehensive tax invoices.

### FR-8: Executive Dashboard, KPIs & Reporting
- **FR-8.1 Real-Time Executive KPIs**: Today's Appointments, Active Queue Patients, Completed Consultations, Total Daily Revenue, and Pharmacy Stock Warnings.
- **FR-8.2 Financial & Operational Analytics**:
  - Revenue breakdown by OPD Consultation vs. Pharmacy vs. Clinical Procedures.
  - Doctor productivity and patient turnover volume.
  - Multi-period comparison (Daily, Weekly, Monthly, Yearly).
- **FR-8.3 Exportable Reports**: Export patient registries, financial ledgers, and inventory audit logs to Excel/CSV.

---

## 5. Non-Functional Requirements (NFR)

### 5.1 Performance & Latency
- **API Response Time**: $\le 150\text{ ms}$ for $95\%$ of read queries (`GET /appointments`, `GET /patients`).
- **Heavy Transaction Time**: $\le 350\text{ ms}$ for multi-table writes (`POST /consultations`, `POST /billing`).
- **Client Bundle Performance**: Next.js 14 server components and client code-splitting ensuring First Contentful Paint (FCP) $< 1.2\text{ s}$ on standard 4G connections.

### 5.2 High Availability & Disaster Recovery
- **Database Resilience**: Managed PostgreSQL on Supabase with automated point-in-time recovery (PITR) and SSL-enforced connection pooling.
- **Stateless Application Tier**: FastAPI backend running containerized on Render with health checks and zero-downtime rolling deploys.
- **Frontend Edge CDN**: Next.js application distributed across Vercel Global Edge Network with asset caching.

### 5.3 Data Integrity & Concurrency
- **ACID Transactions**: Atomic database transactions ensuring that consultation submission, prescription queuing, and appointment status transitions succeed or fail as a single unit.
- **Concurrency Guards**: Slot booking conflicts and pharmacy stock over-allocation guarded by transactional locks.

### 5.4 Security & Regulatory Compliance
- **Transport Encryption**: 100% HTTPS/TLS 1.3 encryption across all client, backend, and database network traffic.
- **Data Privacy**: Password confidentiality via one-way bcrypt hashing; authorization tokens strictly scoped in memory and browser storage.
- **Medical Audit Compliance**: Immutable medical notes once consultation is finalized; modifications tracked via audit change logs.

---

## 6. System Architecture & Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ DOCTORS : "links to (if doctor role)"
    USERS ||--o{ AUDIT_LOGS : "generates"
    DOCTORS ||--o{ APPOINTMENTS : "conducts"
    DOCTORS ||--o{ CONSULTATIONS : "records"
    PATIENTS ||--o{ APPOINTMENTS : "books"
    PATIENTS ||--o{ CONSULTATIONS : "undergoes"
    PATIENTS ||--o{ INVOICES : "billed to"
    APPOINTMENTS ||--o| CONSULTATIONS : "originates"
    APPOINTMENTS ||--o| INVOICES : "billed via"
    MEDICINES ||--o{ MEDICINE_BATCHES : "has batches"
    MEDICINE_BATCHES ||--o{ PHARMACY_STOCK_LOGS : "audits"
    CONSULTATIONS ||--o{ PRESCRIPTION_ITEMS : "contains"
    INVOICES ||--o{ INVOICE_ITEMS : "itemizes"
    INVOICES ||--o{ PAYMENTS : "settles"

    USERS {
        string id PK
        string username
        string email
        string hashed_password
        string role
        string doctor_id FK
        boolean is_active
        datetime created_at
    }

    DOCTORS {
        string id PK
        string name
        string specialization
        string room
        string phone
        string consultation_fee
        json day_slots
    }

    PATIENTS {
        string id PK "UHID-YYYY-XXXX"
        string name
        string mobile
        integer age
        string gender
        string blood_group
        json vitals
    }

    APPOINTMENTS {
        string id PK "APT-XXXX"
        string token "#N"
        integer serial_no
        date date
        string start_time
        string status
        string doctor_id FK
        string patient_id FK
    }

    CONSULTATIONS {
        string id PK "CNS-YYYY-XXXX"
        string appointment_id FK
        string patient_id FK
        string doctor_id FK
        string status
        text chief_complaints
        json vitals
        json examination
        json diagnosis
        json follow_up
        datetime created_at
    }

    MEDICINES {
        string id PK "MED-XXXX"
        string name
        string generic_name
        string category
        integer current_stock
    }

    INVOICES {
        string id PK "INV-XXXX"
        string patient_id FK
        float total_amount
        float discount_amount
        float tax_amount
        float net_amount
        float paid_amount
        string payment_status
    }
```

---

## 7. End-to-End User Journey Workflows

### 7.1 Complete Clinical Patient Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Patient
    actor Receptionist
    actor Doctor
    actor Pharmacist
    actor BillingStaff
    participant System as HMIS Platform (FastAPI & PostgreSQL)

    Patient->>Receptionist: Arrives at clinic / requests appointment
    Receptionist->>System: Searches patient by phone; if new, auto-enrolls UHID
    Receptionist->>System: Selects Doctor, date & active OPD slot
    System->>System: Computes next serial_no & allocates token badge (e.g. #1)
    System-->>Receptionist: Returns confirmed Appointment with Token #1
    Receptionist-->>Patient: Hands physical queue slip

    Doctor->>System: Reviews Today's Queue; clicks 'Call In' (Token #1)
    System->>System: Updates appointment status to 'In Consultation'
    Patient->>Doctor: Enters OPD Cabin
    Doctor->>System: Records Complaints, Vitals, Exam, Diagnosis & Prescriptions
    Doctor->>System: Clicks 'Complete & Generate Rx'
    System->>System: Generates CNS-2026-XXXX; updates status to 'Completed'
    System-->>Doctor: Renders Electronic Prescription with Clinic Letterhead

    Patient->>Pharmacist: Proceeds to Pharmacy with digital/printed Rx
    Pharmacist->>System: Pulls active Rx; verifies FEFO batches
    Pharmacist->>System: Confirms physical dispensing; stock is deducted

    Patient->>BillingStaff: Proceeds to Front Desk for discharge & billing
    BillingStaff->>System: Generates itemized invoice (Consultation + Medicines)
    BillingStaff->>System: Records payment (Cash/UPI/Card); applies discounts
    System-->>BillingStaff: Issues finalized GST Tax Invoice & Receipt
    BillingStaff-->>Patient: Hands payment receipt & scheduled follow-up reminder
```

---

## 8. Implementation Tech Stack

| Tier | Technology Component | Purpose | Version |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | **Next.js** (App Router) | Server-rendered and client-side reactive UI | `14.2.35` |
| **UI Library** | **React** | Component-driven declarative views | `18.3.1` |
| **Styling & Icons** | **Tailwind CSS + Lucide React** | Responsive design system & medical icon set | `3.4.1` / `0.344.0` |
| **Charts & KPIs** | **Recharts** | Interactive revenue, patient flow & volume charts | `2.12.7` |
| **Backend Engine** | **FastAPI** | High-performance asynchronous REST API | `0.115.0+` |
| **Language Runtime** | **Python** | Server-side business logic and controllers | `3.11+` |
| **ORM & Migrations** | **SQLAlchemy + Alembic** | Object-Relational Mapping & schema migrations | `2.0+` / `1.13+` |
| **Data Validation** | **Pydantic v2** | Request and response schema contracts | `2.8+` |
| **Database Server** | **PostgreSQL** | Relational transactional database (Supabase) | `17.0` |
| **Testing Engine** | **Puppeteer Core + Chrome** | Real-browser headless end-to-end automation | `24.x` |

---

## 9. Quality Assurance & Test Acceptance Matrix

The system undergoes strict automated verification across 12 milestone acceptance tests:

```mermaid
flowchart LR
    S1["1. Admin Login"] --> S2["2. Create Doctor"]
    S2 --> S3["3. Create Doctor User"]
    S3 --> S4["4. Create Receptionist"]
    S4 --> S5["5. Receptionist Login"]
    S5 --> S6["6. Book Appointment"]
    S6 --> S7["7. Logout"]
    S7 --> S8["8. Doctor Login"]
    S8 --> S9["9. Queue Check"]
    S9 --> S10["10. Fill Consultation"]
    S10 --> S11["11. Submit Rx"]
    S11 --> S12["12. Verify Stored"]
```

| Test ID | Scenario Description | Expected Outcome | Verification Metric |
| :--- | :--- | :--- | :--- |
| **TC-01** | Super Admin Authentication | Issues JWT token, redirects to `/dashboard` | HTTP 200, JWT token in `localStorage` |
| **TC-02** | Doctor Creation & Roster Linkage | Doctor saved with room, fee, and weekly slots | Record present in `doctors` table |
| **TC-03** | User Doctor Account Provisioning | User account created and linked to `doctor_id` | Foreign key reference verified in `users` |
| **TC-04** | Receptionist Account Creation | Receptionist user created with reception privileges | Role confirmed as `receptionist` |
| **TC-05** | Receptionist Session Authentication | Receptionist logs in and lands on receptionist dashboard | Access token acquired; profile verified |
| **TC-06** | Outpatient Appointment Booking | Daily token `#N` generated; UHID resolved | Appointment record visible in `/appointments` |
| **TC-07** | Session Logout Termination | Active tokens cleared from storage | Redirected cleanly to `/login` |
| **TC-08** | Doctor Session Authentication | Doctor logs in and scopes to own roster | Scoped to doctor ID; lands on `/dashboard` |
| **TC-09** | Consultation Queue Ingestion | Patient shows up in today's OPD queue list | Patient card rendered in `/consultation` queue |
| **TC-10** | Full Clinical Consultation Entry | Vitals, examination, diagnosis, Rx recorded | All controlled inputs update React state |
| **TC-11** | E-Prescription Finalization | Status transitions to `Completed`; Rx rendered | HTTP 201 Created; Print modal displayed |
| **TC-12** | Database Persistence Verification | CNS record retrieved from database | Consultation ID matches sequence `CNS-YYYY-XXXX` |

---

## 10. Future Product Roadmap

### Release 3.1 (Near-Term Enhancements)
- **WhatsApp Queue Notification**: Automated SMS/WhatsApp notifications alerting patients when their token is 3 numbers away.
- **Laboratory Information System (LIS) Integration**: Direct bidirectional sync of lab test orders and incoming PDF diagnostic reports.
- **Barcode & QR Scanning**: Barcode scanning for instant drug batch selection and patient wristband/token verification.

### Release 4.0 (Enterprise Expansion)
- **Telemedicine & Video Consultation**: Integrated WebRTC video consultations with screen-sharing and instant digital prescriptions.
- **ABDM / NDHM Gateway**: Integration with Ayushman Bharat Digital Mission (ABDM) for Ayushman Bharat Health Account (ABHA) IDs.
- **Multi-Branch Polyclinic Networking**: Centralized tenant management for healthcare networks operating across multiple physical branches.

