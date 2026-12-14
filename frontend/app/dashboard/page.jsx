'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import FollowUpBadge from '@/components/dashboard/FollowUpBadge';
import KPICards from '@/components/KPICards';
import ScheduleTable from '@/components/ScheduleTable';
import UpcomingActivities from '@/components/UpcomingActivities';
import LowStockAlerts from '@/components/LowStockAlerts';
import NearExpiryAlerts from '@/components/NearExpiryAlerts';
import QuickActions from '@/components/dashboard/QuickActions';
import { useAuth, useClinicData } from '@/context/AppContext';
import { Pencil,
  ShieldCheck,
  Stethoscope,
  Pill,
  CreditCard,
  UserCheck,
  Building2,
  Plus,
  UserPlus,
  Calendar,
  CheckCircle2,
  CalendarPlus,
  PackagePlus,
  Receipt,
  X,
  RefreshCw,
  CloudOff,
} from 'lucide-react';
import dynamic from 'next/dynamic';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const DoctorRevenueChart = dynamic(() => import('@/components/revenue/DoctorRevenueChart'), { ssr: false, loading: () => <div className="h-full min-h-[220px] rounded-xl border border-slate-200 bg-white animate-pulse" /> });
const MedicineRevenueChart = dynamic(() => import('@/components/revenue/MedicineRevenueChart'), { ssr: false, loading: () => <div className="h-full min-h-[220px] rounded-xl border border-slate-200 bg-white animate-pulse" /> });
const ServiceRevenueChart = dynamic(() => import('@/components/revenue/ServiceRevenueChart'), { ssr: false, loading: () => <div className="h-full min-h-[220px] rounded-xl border border-slate-200 bg-white animate-pulse" /> });
const JobDistributionChart = dynamic(() => import('@/components/JobDistributionChart'), { ssr: false, loading: () => <div className="h-full min-h-[220px] rounded-xl border border-slate-200 bg-white animate-pulse" /> });
const EditAppointmentById = dynamic(() => import('@/components/appointments/EditAppointmentById'), { ssr: false, loading: () => null });
const DoctorDashboardView = dynamic(() => import('@/components/dashboard/DoctorDashboardView'), { ssr: false, loading: () => null });

function formatSyncAge(ts) {
  if (!ts) return '';
  const secs = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (secs < 60) return 'just now';
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** Small status pill: is what's on screen confirmed against the database? */
function DashboardSyncBadge({ sync, onRetry }) {
  const [, forceTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => forceTick((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, []);
  if (!sync || sync.status === 'idle') return null;

  if (sync.status === 'syncing') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700" role="status">
        <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#087E80]" />
        {sync.fromCache && sync.lastSyncedAt
          ? `Showing saved data from ${formatSyncAge(sync.lastSyncedAt)} · updating…`
          : 'Updating…'}
      </span>
    );
  }
  if (sync.status === 'error') {
    return (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-800 hover:text-amber-950 cursor-pointer"
        title="Retry loading the latest data"
      >
        <CloudOff className="w-3.5 h-3.5" />
        {sync.lastSyncedAt
          ? `Couldn't refresh · showing data from ${formatSyncAge(sync.lastSyncedAt)} · Retry`
          : "Couldn't load the latest data · Retry"}
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800" role="status">
      <CheckCircle2 className="w-3.5 h-3.5" />
      Up to date · {formatSyncAge(sync.lastSyncedAt)}
    </span>
  );
}

function DashboardContent() {
  const { user, hasPermission } = useAuth();
  const { refreshDashboardData, dashboardSync } = useClinicData();

  // Re-check on every visit. Cheap: the server's cache is always current (cleared on
  // each write), and saved/cached data is already on screen while this runs.
  useEffect(() => {
    if (typeof refreshDashboardData === 'function') {
      refreshDashboardData();
    }
  }, [refreshDashboardData]);

  const role = (user?.role || 'super_admin').toLowerCase();
  const isSuperAdmin = Boolean(user?.is_super_admin || ['super_admin', 'clinic_admin', 'billing_staff'].includes(role));
  const searchParams = useSearchParams();
  const bookedParam = searchParams?.get('booked') === 'true';
  const patientNameParam = searchParams?.get('patientName');
  const [showBookedAlert, setShowBookedAlert] = useState(true);
  const bookedId = searchParams?.get('appointmentId');
  const [editingId, setEditingId] = useState(null);

  return (
    <DashboardLayout title="Clinical Dashboard" titleExtra={<FollowUpBadge />}>
      <div className="w-full min-w-0 space-y-2.5 sm:space-y-3">
        {/* Post-Booking Success Toast Banner */}
        {bookedParam && showBookedAlert && (
          <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 sm:p-3.5 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 shadow-2xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-emerald-950 truncate">
                  Appointment &amp; payment {patientNameParam ? `for "${patientNameParam}"` : ''} recorded successfully!
                </p>
                <p className="text-[11px] text-emerald-700 font-medium">
                  Patient added to doctor OPD queue. Ready on dashboard to book the next appointment.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {bookedId && hasPermission('appointments:edit') && (
                <button
                  type="button"
                  onClick={() => setEditingId(bookedId)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-bold transition-colors shadow-2xs cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Edit / Change Slot</span>
                </button>
              )}
              <Link
                href="/appointments/new"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-2xs"
              >
                <CalendarPlus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>+ Book Next Patient</span>
              </Link>
              <button
                type="button"
                onClick={() => setShowBookedAlert(false)}
                className="p-1.5 text-emerald-700 hover:text-emerald-950 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer"
                title="Dismiss alert"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Role-specific shortcuts (replaces the old greeting banner) */}
        <QuickActions
          user={user}
          role={role}
          hasPermission={hasPermission}
          statusSlot={
            role !== 'doctor' ? (
              <DashboardSyncBadge sync={dashboardSync} onRetry={() => refreshDashboardData(true)} />
            ) : null
          }
        />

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
            {/* ROW 2 – CLINIC REVENUE OVERVIEW                                           */}
            {/* [ Total Doctors Revenue ] [ Medicine Revenue ] [ Clinic Services ]       */}
            {/* ========================================================================= */}
            <section aria-label="Row 2 Revenue Overview" className="w-full">
              <div
                className={`grid grid-cols-1 ${
                  role === 'receptionist' ? 'md:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-3'
                } gap-2.5 sm:gap-3 items-stretch w-full`}
              >
                <DoctorRevenueChart />
                {role !== 'receptionist' && <MedicineRevenueChart />}
                <ServiceRevenueChart />
              </div>
            </section>

            {/* ========================================================================= */}
            {/* ROW 3 – CLINIC OPERATIONS (ScheduleTable 2 cols, Consultation Distribution 1 col)*/}
            {/* ========================================================================= */}
            <section aria-label="Row 3 Clinic Operations" className="w-full">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 sm:gap-3 items-stretch w-full">
                <div className="lg:col-span-2 h-full">
                  <ScheduleTable />
                </div>
                <div className="lg:col-span-1 h-full">
                  {isSuperAdmin ? <JobDistributionChart /> : <UpcomingActivities />}
                </div>
              </div>
            </section>

            {/* ========================================================================= */}
            {/* ROW 4 – INVENTORY MONITORING (2 equal columns across full width)           */}
            {/* [ Low Stock Alerts ] [ Near Expiry Dates ] (Hidden for Receptionist)      */}
            {/* ========================================================================= */}
            {role !== 'receptionist' && (
              <section aria-label="Row 4 Inventory Monitoring" className="w-full">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 items-stretch w-full">
                  <LowStockAlerts />
                  <NearExpiryAlerts />
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {editingId && <EditAppointmentById appointmentId={editingId} onClose={() => setEditingId(null)} />}
    </DashboardLayout>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <DashboardContent />
    </Suspense>
  );
}
