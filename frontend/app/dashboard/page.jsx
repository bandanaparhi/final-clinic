'use client';

import React from 'react';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import KPICards from '@/components/KPICards';
import DoctorRevenueChart from '@/components/revenue/DoctorRevenueChart';
import MedicineRevenueChart from '@/components/revenue/MedicineRevenueChart';
import ServiceRevenueChart from '@/components/revenue/ServiceRevenueChart';
import ScheduleTable from '@/components/ScheduleTable';
import UpcomingActivities from '@/components/UpcomingActivities';
import LowStockAlerts from '@/components/LowStockAlerts';
import NearExpiryAlerts from '@/components/NearExpiryAlerts';
import DoctorDashboardView from '@/components/dashboard/DoctorDashboardView';
import { useApp } from '@/context/AppContext';
import {
  ShieldCheck,
  Stethoscope,
  Pill,
  CreditCard,
  UserCheck,
  Building2,
  Users,
  Plus,
  UserPlus,
  Calendar,
} from 'lucide-react';

export default function DashboardPage() {
  const { user, hasPermission } = useApp();
  const role = user?.role || 'super_admin';

  // Role metadata banner
  const getRoleHeader = () => {
    switch (role) {
      case 'doctor':
        return {
          title: `Dr. ${user?.full_name?.replace('Dr. ', '') || 'Clinician'} — OPD Console`,
          subtitle: 'Active consultation queue, clinical triage and electronic prescription hub.',
          icon: Stethoscope,
          color: 'text-teal-700 bg-teal-50 border-teal-200',
        };
      case 'pharmacist':
        return {
          title: 'Pharmacy Dispensing & Inventory Roster',
          subtitle: 'FEFO batch dispensing, inventory replenishment, and expiry risk monitoring.',
          icon: Pill,
          color: 'text-amber-700 bg-amber-50 border-amber-200',
        };
      case 'receptionist':
        return {
          title: 'Front Desk OPD Token & Appointment Desk',
          subtitle: 'Patient registration, real-time doctor availability and walk-in scheduling.',
          icon: UserCheck,
          color: 'text-blue-700 bg-blue-50 border-blue-200',
        };
      case 'billing_staff':
        return {
          title: 'Cashier Desk & Invoices Ledger',
          subtitle: 'Daily collections, GST tax invoices, pending receivables and payments.',
          icon: CreditCard,
          color: 'text-emerald-700 bg-emerald-50 border-emerald-200',
        };
      case 'clinic_admin':
        return {
          title: 'Clinic Operations & Administration',
          subtitle: 'Complete departmental overview, staff scheduling, and facility utilization.',
          icon: Building2,
          color: 'text-indigo-700 bg-indigo-50 border-indigo-200',
        };
      case 'super_admin':
      default:
        return {
          title: 'Executive Healthcare Administration',
          subtitle: 'Multi-departmental telemetry, financial performance and RBAC security monitoring.',
          icon: ShieldCheck,
          color: 'text-rose-700 bg-rose-50 border-rose-200',
        };
    }
  };

  const headerInfo = getRoleHeader();
  const HeaderIcon = headerInfo.icon;

  return (
    <DashboardLayout title="Clinical Dashboard">
      <div className="w-full min-w-0 space-y-2.5 sm:space-y-3">
        {/* Role-Specific Operational Greeting Banner */}
        <div className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center border shrink-0 ${headerInfo.color}`}>
              <HeaderIcon className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black text-black leading-tight">
                  {headerInfo.title}
                </h2>
                <span className="text-xs font-black px-2 py-0.5 rounded border capitalize bg-slate-200 text-black border-slate-300">
                  {user?.role_name || user?.role || 'Staff'}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-slate-800 mt-1">{headerInfo.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 flex-wrap">
            {role === 'doctor' ? (
              <>
                <Link
                  href="/consultation"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white text-xs sm:text-sm font-black shadow-sm transition-all"
                >
                  <Stethoscope className="w-4 h-4 stroke-[2.5]" />
                  <span>Start Consultation</span>
                </Link>
                <Link
                  href="/appointments"
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs sm:text-sm font-black transition-colors"
                >
                  <Calendar className="w-4 h-4 text-black stroke-[2.5]" />
                  <span>My Appointments</span>
                </Link>
              </>
            ) : (
              <>
                {hasPermission('users:create') && (
                  <Link
                    href="/users?create=true"
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white text-xs sm:text-sm font-black shadow-sm transition-colors"
                    title="Create staff or clinician account"
                  >
                    <UserPlus className="w-4 h-4 stroke-[2.5]" />
                    <span>Create User</span>
                  </Link>
                )}
                {hasPermission('appointments:create') && (
                  <Link
                    href="/appointments/new"
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-black shadow-sm transition-colors ${
                      hasPermission('users:create')
                        ? 'border border-slate-300 bg-white hover:bg-slate-100 text-black'
                        : 'bg-[#087E80] hover:bg-[#06696B] text-white'
                    }`}
                  >
                    <Plus className="w-4 h-4 stroke-[3]" />
                    <span>Book Appointment</span>
                  </Link>
                )}
                {hasPermission('patients:create') && (
                  <Link
                    href="/clients/create"
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs sm:text-sm font-black transition-colors"
                  >
                    <Users className="w-4 h-4 text-black" />
                    <span>New UHID</span>
                  </Link>
                )}
              </>
            )}
          </div>
        </div>

        {/* Conditional View: Doctor OPD Console vs Executive Dashboard */}
        {role === 'doctor' ? (
          <DoctorDashboardView user={user} />
        ) : (
          <>
            {/* ========================================================================= */}
            {/* ROW 1 – SUMMARY (4 equal columns across full width)                       */}
            {/* [ Total Patients ] [ Today's Revenue ] [ Doctors on Duty ] [ Consultation ]*/}
            {/* ========================================================================= */}
            <section aria-label="Row 1 Summary Metrics" className="w-full">
              <KPICards />
            </section>

            {/* ========================================================================= */}
            {/* ROW 2 – CLINIC REVENUE OVERVIEW (3 equal columns across full width)       */}
            {/* [ Total Doctors Revenue ] [ Medicine Revenue ] [ Clinic Services ]       */}
            {/* ========================================================================= */}
            <section aria-label="Row 2 Revenue Overview" className="w-full">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3 items-stretch w-full">
                <DoctorRevenueChart />
                <MedicineRevenueChart />
                <ServiceRevenueChart />
              </div>
            </section>

            {/* ========================================================================= */}
            {/* ROW 3 – CLINIC OPERATIONS (ScheduleTable 2 cols, UpcomingActivities 1 col)*/}
            {/* ========================================================================= */}
            <section aria-label="Row 3 Clinic Operations" className="w-full">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 sm:gap-3 items-stretch w-full">
                <div className="lg:col-span-2 h-full">
                  <ScheduleTable />
                </div>
                <div className="lg:col-span-1 h-full">
                  <UpcomingActivities />
                </div>
              </div>
            </section>

            {/* ========================================================================= */}
            {/* ROW 4 – INVENTORY MONITORING (2 equal columns across full width)           */}
            {/* [ Low Stock Alerts ] [ Near Expiry Dates ]                                */}
            {/* ========================================================================= */}
            <section aria-label="Row 4 Inventory Monitoring" className="w-full">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 items-stretch w-full">
                <LowStockAlerts />
                <NearExpiryAlerts />
              </div>
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
