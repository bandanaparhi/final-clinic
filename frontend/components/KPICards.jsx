'use client';

import React from 'react';
import Link from 'next/link';
import { Users, Wallet, UserCheck, Banknote, Stethoscope, Pill, Activity, Calendar, Coins } from 'lucide-react';
import { useAuth, useClinicData } from '@/context/AppContext';
import { getLocalTodayDate } from '@/services/api';
import dynamic from 'next/dynamic';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const JobDistributionChart = dynamic(() => import('./JobDistributionChart'), { ssr: false, loading: () => <div className="h-full min-h-[220px] rounded-xl border border-slate-200 bg-white animate-pulse" /> });

export function TotalPatientsCard() {
  const { dashboardMetrics } = useClinicData();

  // The server's counts as they are, including 0; "—" until they have loaded.
  const totalPatients = dashboardMetrics?.total_patients ?? '—';
  const thisMonthPatients = dashboardMetrics?.new_patients_this_month ?? '—';
  const todayPatients = dashboardMetrics?.today_patients ?? '—';

  return (
    <Link
      href="/clients"
      className="bg-white rounded-xl border border-slate-300 p-3 sm:p-3.5 shadow-sm flex flex-col justify-between hover:border-blue-600 hover:shadow-md transition-all cursor-pointer group block h-full min-h-[148px]"
      title="View Patient Directory & Records"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs sm:text-sm font-extrabold text-slate-900 group-hover:text-blue-700 transition-colors">
            Total Patients
          </span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
            Registry
          </span>
        </div>
        <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 group-hover:bg-blue-600 group-hover:text-white transition-all shrink-0">
          <Users className="w-3.5 h-3.5" />
        </div>
      </div>

      <div className="my-1.5 flex items-baseline justify-between leading-none gap-2">
        <div className="text-2xl sm:text-3xl font-black text-black tracking-tight group-hover:text-blue-700 transition-colors leading-none truncate">
          {totalPatients}
        </div>
        <span
          className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-800 border border-slate-200 leading-none shrink-0"
          title="All registered clinic patients in database"
        >
          {totalPatients} registered
        </span>
      </div>

      {/* Breakdown: This Month Patients | Today Patients */}
      <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-1.5 text-[9.5px] leading-tight">
        {/* 1. This Month Patients */}
        <div
          className="bg-blue-50/80 border border-blue-200/90 rounded p-1.5 flex flex-col justify-between"
          title="Patients registered or visiting this month"
        >
          <span className="text-blue-900 font-extrabold flex items-center gap-1 truncate text-[10px]">
            <Calendar className="w-2.5 h-2.5 text-blue-700 shrink-0" />
            <span className="truncate">This Month</span>
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-mono font-black text-blue-950 text-xs sm:text-sm leading-none">
              {thisMonthPatients}
            </span>
            <span className="text-[9px] font-bold text-blue-700 leading-none">
              patients
            </span>
          </div>
        </div>

        {/* 2. Today Patients */}
        <div
          className="bg-emerald-50/80 border border-emerald-200/90 rounded p-1.5 flex flex-col justify-between"
          title="Patients visiting or registered today"
        >
          <span className="text-emerald-900 font-extrabold flex items-center gap-1 truncate text-[10px]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 inline-block animate-pulse shrink-0" />
            <span className="truncate">Today</span>
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-mono font-black text-emerald-950 text-xs sm:text-sm leading-none">
              {todayPatients}
            </span>
            <span className="text-[9px] font-bold text-emerald-700 leading-none">
              visiting
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

export function TotalRevenueCard() {
  const { dashboardMetrics, invoices } = useClinicData();

  // Refunded / cancelled bills are not revenue (the server excludes them the same way).
  const VOID_STATUSES = ['refunded', 'cancelled', 'canceled', 'void'];
  // The card covers the current calendar month only.
  const monthPrefix = getLocalTodayDate().slice(0, 7);
  const countedInvoices = Array.isArray(invoices)
    ? invoices.filter((inv) =>
        String(inv.date || inv.created_at || '').startsWith(monthPrefix) &&
        !VOID_STATUSES.includes(String(inv.payment_status || inv.paymentStatus || '').toLowerCase()))
    : [];

  // Once the server's figures are loaded they are used as-is, even when 0.
  // The invoice-based numbers below are only a stand-in until then, and nothing
  // is estimated: medicine profit needs real cost prices, so it waits for the server.
  const m = dashboardMetrics;
  const invoiceTotalFallback = countedInvoices.reduce(
    (sum, inv) => sum + Number(inv.net_payable ?? inv.total ?? inv.amount_paid ?? 0), 0
  );
  // Total billed (incl. medicine cost price and GST); shown in the tooltip only.
  const month = m?.revenue_breakdown_month;
  const totalBilled = m ? Number(m.month_revenue ?? 0) : invoiceTotalFallback;
  const todayBills = m?.today_bills ?? m?.today_transactions ?? 0;
  const totalBills = m?.month_bills ?? countedInvoices.length;

  let invDoctorEarnings = 0;
  let invMedicineRetail = 0;
  countedInvoices.forEach((inv) => {
    const isPharma = (inv.invoice_type || '').toLowerCase() === 'pharmacy'
      || (inv.id && String(inv.id).startsWith('DSP-'))
      || (inv.created_by_role || '').toLowerCase() === 'pharmacist';
    const net = Number(inv.net_payable ?? inv.total ?? inv.amount_paid ?? 0);
    if (isPharma) invMedicineRetail += net;
    else invDoctorEarnings += net;
  });

  // 1. Doctor consultation fees
  const doctorEarnings = m ? Number(month?.doctor_earnings ?? 0) : invDoctorEarnings;

  // 2. Medicine sales, cost and profit
  const medicineRetail = m ? Number(month?.medicine_revenue ?? 0) : invMedicineRetail;
  const medicineProfit = m ? Number(month?.medicine_profit ?? 0) : 0;
  // The server's margin, the same figure the Medicine Revenue card shows.
  const medicineMargin = Number(m?.month_medicine_margin ?? 0);
  const medicineCost = month?.medicine_cost ?? Math.max(0, medicineRetail - medicineProfit);

  // GST collected is part of the total but not of the three boxes below.
  const taxCollected = Number(m?.month_tax_collected ?? 0);

  // 3. Clinical service / procedures (genuine procedures, excluding doctor consultation)
  const clinicalService = m ? Number(month?.clinical_service ?? 0) : 0;

  // Roles without access to purchase costs get no profit from the server: show billed
  // sales instead, never a zero or a derived profit.
  const canViewProfit = !m || month?.medicine_profit != null;

  // Headline = the clinic's earnings: exactly the three boxes below added up
  // (medicine counted at profit, not sale price; GST excluded). Without profit access it is
  // the total billed.
  const totalRevenue = canViewProfit ? doctorEarnings + medicineProfit + clinicalService : totalBilled;
  const todayRevenue = !m
    ? 0
    : canViewProfit
      ? Number(m.doctor_earnings_today ?? 0) + Number(m.medicine_profit_today ?? 0) + Number(m.clinical_service_today ?? 0)
      : Number(m.today_revenue ?? 0);

  const fmt = (v) => `₹${Math.round(v).toLocaleString('en-IN')}`;
  const totalBreakdownTitle = canViewProfit
    ? `Doctor ${fmt(doctorEarnings)} + Med Profit ${fmt(medicineProfit)} + Services ${fmt(clinicalService)} = ${fmt(totalRevenue)}\n` +
      `Billed this month (excluding refunds): ${fmt(totalBilled)}, which also includes ` +
      `medicine cost ${fmt(medicineCost)} and GST ${fmt(taxCollected)}`
    : `Billed this month (excluding refunds), including GST ${fmt(taxCollected)}`;

  return (
    <Link
      href="/billing"
      className="bg-white rounded-xl border border-slate-300 p-3 sm:p-3.5 shadow-sm flex flex-col justify-between hover:border-emerald-600 hover:shadow-md transition-all cursor-pointer group block h-full min-h-[148px]"
      title="View Detailed Revenue Ledger & Breakdown"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs sm:text-sm font-extrabold text-slate-900 group-hover:text-emerald-700 transition-colors">
            Total Revenue
          </span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
            This month
          </span>
        </div>
        <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white transition-all shrink-0">
          <Wallet className="w-3.5 h-3.5" />
        </div>
      </div>

      <div className="my-1.5 flex items-baseline justify-between leading-none gap-2">
        <div
          className="text-2xl sm:text-3xl font-black text-black tracking-tight group-hover:text-emerald-700 transition-colors leading-none truncate"
          title={totalBreakdownTitle}
        >
          ₹{totalRevenue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
        </div>
        <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-800 border border-slate-200 leading-none shrink-0" title={`${todayBills} bills generated today`}>
          {totalBills} bills ({todayRevenue > 0 ? `₹${Math.round(todayRevenue).toLocaleString('en-IN')} today` : '₹0 today'})
        </span>
      </div>

      {/* 3 Revenue Pillars: Doctor Earned | Medicine Profit | Clinical Services */}
      <div className="pt-2 border-t border-slate-200 grid grid-cols-3 gap-1 text-[9.5px] leading-tight">
        {/* 1. Doctor Earned */}
        <div className="bg-teal-50/80 border border-teal-200/90 rounded p-1 flex flex-col justify-between" title="Doctor consultation fees & professional earnings">
          <span className="text-teal-900 font-extrabold flex items-center gap-0.5 truncate">
            <Stethoscope className="w-2.5 h-2.5 text-[#087E80] shrink-0" />
            <span className="truncate">Doctor</span>
          </span>
          <span className="font-mono font-black text-teal-950 text-[11px] mt-0.5">
            ₹{Math.round(doctorEarnings).toLocaleString()}
          </span>
        </div>

        {/* 2. Medicine Profit (sales and cost stay available in the tooltip); sales only without profit access */}
        <div className="bg-emerald-50/90 border border-emerald-300/80 rounded p-1 flex flex-col justify-between" title={canViewProfit ? `Profit from medicine sales: ₹${Math.round(medicineProfit).toLocaleString()} (${medicineMargin}% margin on ₹${Math.round(medicineRetail).toLocaleString()} sales; cost ₹${Math.round(medicineCost).toLocaleString()})` : `Medicine sales: ₹${Math.round(medicineRetail).toLocaleString()}`}>
          <span className="text-emerald-950 font-extrabold flex items-center gap-0.5 truncate">
            <Coins className="w-2.5 h-2.5 text-emerald-700 shrink-0" />
            <span className="truncate">{canViewProfit ? 'Med Profit' : 'Med Sales'}</span>
          </span>
          <div className="flex items-baseline justify-between gap-1 mt-0.5">
            <span className={`font-mono font-black text-[11px] truncate ${!canViewProfit ? 'text-emerald-900' : medicineProfit > 0 ? 'text-emerald-900' : medicineProfit < 0 ? 'text-rose-700' : 'text-slate-800'}`}>
              {canViewProfit
                ? `${medicineProfit > 0 ? '+' : medicineProfit < 0 ? '−' : ''}₹${Math.abs(Math.round(medicineProfit)).toLocaleString()}`
                : `₹${Math.round(medicineRetail).toLocaleString()}`}
            </span>
            {canViewProfit && (
              <span className="text-[8.5px] font-bold text-emerald-700 shrink-0">
                {medicineMargin}%
              </span>
            )}
          </div>
        </div>

        {/* 3. Clinical Services */}
        <div className="bg-sky-50/80 border border-sky-200/90 rounded p-1 flex flex-col justify-between" title="Clinical services, OPD procedures, care & diagnostics">
          <span className="text-sky-900 font-extrabold flex items-center gap-0.5 truncate">
            <Activity className="w-2.5 h-2.5 text-sky-700 shrink-0" />
            <span className="truncate">Services</span>
          </span>
          <span className="font-mono font-black text-sky-950 text-[11px] mt-0.5">
            ₹{Math.round(clinicalService).toLocaleString()}
          </span>
        </div>
      </div>
    </Link>
  );
}

// Backwards compatibility alias
export const TodayRevenueCard = TotalRevenueCard;

export function DoctorsOnDutyCard() {
  const { dashboardMetrics, doctors } = useClinicData();

  const doctorsList = Array.isArray(doctors) ? doctors : [];
  const activeDocs = doctorsList.filter((d) => d.status !== 'Inactive');
  const doctorsOnDuty = dashboardMetrics?.doctors_on_duty ?? activeDocs.length;
  const availableDoctors = dashboardMetrics?.available_doctors ?? '—';
  const inConsultationDoctors = dashboardMetrics?.in_consultation_doctors ?? 0;

  return (
    <Link
      href="/appointments"
      className="bg-white rounded-xl border border-slate-300 p-3 sm:p-3.5 shadow-sm flex flex-col justify-between hover:border-[#087E80] hover:shadow-md transition-all cursor-pointer group block h-full min-h-[148px]"
      title="View Today's Available Doctors & Book Consultation"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-[#087E80] transition-colors">
          Today&apos;s Available Doctors
        </span>
        <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] group-hover:bg-[#087E80] group-hover:text-white transition-all">
          <UserCheck className="w-4 h-4" />
        </div>
      </div>

      <div className="my-2">
        <div className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight group-hover:text-[#087E80] transition-colors leading-none">
          {availableDoctors}
        </div>
        <p className="text-[11px] font-bold text-slate-600 mt-1">Available for OPD Today</p>
      </div>

      <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-semibold leading-none">
        <span className="flex items-center gap-1.5 text-slate-900 font-bold">
          <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block animate-pulse" />
          <span>{doctorsOnDuty} on duty</span>
        </span>
        <span className="flex items-center gap-1.5 text-slate-900 font-bold">
          <span className="w-2 h-2 rounded-full bg-amber-600 inline-block" />
          <span>{inConsultationDoctors} in consult</span>
        </span>
      </div>
    </Link>
  );
}

export function ReceptionistCashCard() {
  const { dashboardMetrics } = useClinicData();
  const m = dashboardMetrics;

  // Today's cash only. All-time collections are in the tooltips, never in place of today's.
  const recepCash = m?.receptionist_cash_today ?? 0;
  const recepBills = m?.receptionist_cash_today_bills ?? 0;
  const pharmaCash = m?.pharmacist_cash_today ?? 0;
  // Actual profit from the server (net sales ex-GST minus recorded batch cost); null shows "—".
  const pharmaProfit = m?.pharmacist_cash_profit_today ?? null;
  const pharmaMargin = m?.pharmacist_cash_margin ?? 0;
  const recepName = m?.receptionist_name || 'Front Desk';
  const pharmaName = m?.pharmacist_name || 'Pharmacy';

  const totalCash = m?.total_cash_today ?? 0;
  const totalCashBills = m?.total_cash_today_bills ?? 0;
  const fmt = (v) => `₹${Math.round(v ?? 0).toLocaleString('en-IN')}`;

  return (
    <Link
      href="/billing?tab=receptionist_cash"
      className="bg-white rounded-xl border border-amber-300 p-3 sm:p-3.5 shadow-sm flex flex-col justify-between hover:border-amber-600 hover:shadow-md transition-all cursor-pointer group block h-full min-h-[148px] bg-amber-50/20"
      title="View Front Desk Receptionist & Pharmacy Cash Collections & Ledger"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs sm:text-sm font-extrabold text-amber-950 group-hover:text-amber-800 transition-colors">
            Receptionist Cash
          </span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
            Cash today
          </span>
        </div>
        <div className="w-7 h-7 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-800 group-hover:bg-amber-600 group-hover:text-white transition-all shrink-0">
          <Banknote className="w-3.5 h-3.5 stroke-[2.5]" />
        </div>
      </div>

      <div className="my-1.5 flex items-baseline justify-between leading-none gap-2">
        <div className="text-2xl sm:text-3xl font-black text-black tracking-tight group-hover:text-amber-700 transition-colors leading-none truncate">
          {m ? fmt(recepCash) : '—'}
        </div>
        <span
          className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 leading-none shrink-0"
          title={`Cash collected today by reception and pharmacy: ${fmt(totalCash)} (${totalCashBills} bills)`}
        >
          {recepBills} bills ({fmt(totalCash)} in-hand)
        </span>
      </div>

      {/* Dual Pillars: Receptionist Cash Collected | Pharmacist Profit Cash Collected */}
      <div className="pt-2 border-t border-amber-200/80 grid grid-cols-2 gap-1.5 text-[9.5px] leading-tight">
        {/* 1. Receptionist Cash Collected */}
        <div
          className="bg-amber-100/60 border border-amber-300/80 rounded p-1.5 flex flex-col justify-between"
          title={`Cash collected today by ${recepName} (${recepBills} bills). All time: ${fmt(m?.receptionist_cash_total)}`}
        >
          <span className="text-amber-950 font-extrabold flex items-center gap-1 truncate text-[10px]">
            <Banknote className="w-2.5 h-2.5 text-amber-800 shrink-0" />
            <span className="truncate">Recep Cash</span>
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-mono font-black text-amber-950 text-xs sm:text-sm leading-none">
              {m ? fmt(recepCash) : '—'}
            </span>
            <span className="text-[9px] font-bold text-amber-800 leading-none">
              {recepBills} bills
            </span>
          </div>
        </div>

        {/* 2. Pharmacist Profit Cash Collected */}
        <div
          className="bg-emerald-50/90 border border-emerald-300/80 rounded p-1.5 flex flex-col justify-between"
          title={`Medicine profit on today's cash sales by ${pharmaName} (cash sales: ${fmt(pharmaCash)} · ${pharmaMargin}% margin). All-time cash sales: ${fmt(m?.pharmacist_cash_total)}`}
        >
          <span className="text-emerald-950 font-extrabold flex items-center gap-1 truncate text-[10px]">
            <Coins className="w-2.5 h-2.5 text-emerald-700 shrink-0" />
            <span className="truncate">Pharma Profit Cash</span>
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-mono font-black text-emerald-900 text-xs sm:text-sm leading-none">
              {pharmaProfit == null
                ? '—'
                : `${pharmaProfit < 0 ? '−' : pharmaProfit > 0 ? '+' : ''}${fmt(Math.abs(pharmaProfit))}`}
            </span>
            <span className="text-[9px] font-bold text-emerald-700 leading-none">
              ({fmt(pharmaCash)})
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

export default function KPICards() {
  const { user } = useAuth();
  const role = (user?.role || '').toLowerCase();
  const isAdmin = ['super_admin', 'clinic_admin', 'billing_staff'].includes(role) || user?.is_super_admin;

  if (isAdmin) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 items-stretch w-full">
        <TotalPatientsCard />
        <TodayRevenueCard />
        <ReceptionistCashCard />
        <DoctorsOnDutyCard />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 items-stretch w-full">
      <TotalPatientsCard />
      <TodayRevenueCard />
      <DoctorsOnDutyCard />
      <JobDistributionChart compact={true} />
    </div>
  );
}
