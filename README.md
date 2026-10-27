# Arogya Clinic - Modern Healthcare Management System

A comprehensive, state-of-the-art clinic management and outpatient department (OPD) management frontend system built with **Next.js 14**, **React 18**, and **Tailwind CSS**.

---

## 🌟 Core Features

- **Dashboard**: High-level clinic analytics, patient footfalls, revenue breakdowns (Day, Week, Month, Year), doctor occupancy, and upcoming tasks.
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
- **Follow-ups & Recalls**: Structured follow-up scheduling, automated SMS/WhatsApp alerts, and recall management.
- **Staff & Doctors**: Doctor directory, working days, daily OPD slot capacity, and room allocations.

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18.17.0 or higher)
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/Jyoti-jitu/clinic-management-system.git

# Navigate to the project directory
cd clinic-management-system

# Install dependencies
npm install

# Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to view the application.

---

## 🛠️ Tech Stack

- **Framework**: Next.js 14 (App Router)
- **UI Library**: React 18
- **Styling**: Tailwind CSS, PostCSS, Autoprefixer
- **Icons**: Lucide React
- **Data Visualization**: Recharts

---

## 📄 License

This project is licensed under the MIT License.
