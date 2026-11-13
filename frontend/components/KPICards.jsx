'use client';

import React from 'react';
import Link from 'next/link';
import { Users, Wallet, UserCheck, Banknote } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import JobDistributionChart from './JobDistributionChart';

export function TotalPatientsCard() {
  const { clients, dashboardMetrics } = useApp();

  const totalPatients = dashboardMetrics?.total_patients ?? (clients ? clients.length : 0);
  const newPatientsThisMonth = dashboardMetrics?.new_patients_this_month ?? (() => {
    if (!clients || clients.length === 0) return 0;
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();
    const monthlyList = clients.filter((c) => {
      const dStr = c.created_at || c.createdAt || c.date;
      if (!dStr) return false;
      const d = new Date(dStr);
      return !isNaN(d.getTime()) && d.getFullYear() === curYear && d.getMonth() === curMonth;
    });
    return monthlyList.length > 0 ? monthlyList.length : totalPatients;
  })();

  return (
    <Link
      href="/clients"
      className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm flex flex-col justify-between hover:border-blue-600 hover:shadow-md transition-all cursor-pointer group block h-full min-h-[140px]"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
          Total Patients
        </span>
        <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 group-hover:bg-blue-600 group-hover:text-white transition-all">
          <Users className="w-4 h-4" />
        </div>
      </div>

      <div className="my-2">
        <div className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight group-hover:text-blue-700 transition-colors leading-none">
          {totalPatients}
        </div>
      </div>

      <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-semibold leading-none">
        <span className="text-slate-800">{totalPatients} registered</span>
        <span className="text-blue-700 font-bold">
          {newPatientsThisMonth > 0 ? `+${newPatientsThisMonth}` : newPatientsThisMonth} this month
        </span>
      </div>
    </Link>
  );
}

export function TodayRevenueCard() {
  const { dashboardMetrics } = useApp();

  const todayRevenue = dashboardMetrics?.today_revenue ?? 0;
  const todayBills = dashboardMetrics?.today_bills ?? dashboardMetrics?.today_transactions ?? 0;

  return (
    <Link
      href="/billing"
      className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm flex flex-col justify-between hover:border-amber-600 hover:shadow-md transition-all cursor-pointer group block h-full min-h-[140px]"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-amber-700 transition-colors">
          Today&apos;s Revenue
        </span>
        <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 group-hover:bg-amber-600 group-hover:text-white transition-all">
          <Wallet className="w-4 h-4" />
        </div>
      </div>

      <div className="my-2 flex items-baseline justify-between leading-none gap-2">
        <div className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight group-hover:text-amber-700 transition-colors leading-none truncate">
          ₹{todayRevenue.toLocaleString()}
        </div>
        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 leading-none shrink-0">
          {todayBills} bill{todayBills === 1 ? '' : 's'}
        </span>
      </div>

      <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-semibold leading-none">
        <span className="text-amber-900 font-bold">₹{todayRevenue.toLocaleString()} collected</span>
        <span className="text-slate-800">{todayBills} bills today</span>
      </div>
    </Link>
  );
}

export function DoctorsOnDutyCard() {
  const { dashboardMetrics } = useApp();

  const doctorsOnDuty = dashboardMetrics?.doctors_on_duty ?? 0;
  const availableDoctors = dashboardMetrics?.available_doctors ?? 0;
  const inConsultationDoctors = dashboardMetrics?.in_consultation_doctors ?? 0;

  return (
    <Link
      href="/appointments"
      className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm flex flex-col justify-between hover:border-[#087E80] hover:shadow-md transition-all cursor-pointer group block h-full min-h-[140px]"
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
          <span>{availableDoctors} on duty</span>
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
  const { dashboardMetrics } = useApp();

  const cashToday = dashboardMetrics?.receptionist_cash_today ?? 0;
  const cashBills = dashboardMetrics?.receptionist_cash_today_bills ?? 0;
  const recepName = dashboardMetrics?.receptionist_name || 'Kavita Sen';

  return (
    <Link
      href="/billing?tab=receptionist_cash"
      className="bg-white rounded-xl border border-amber-300 p-3.5 sm:p-4 shadow-sm flex flex-col justify-between hover:border-amber-600 hover:shadow-md transition-all cursor-pointer group block h-full min-h-[140px] bg-amber-50/20"
      title="View Front Desk Receptionist Cash Collections & Ledger"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs sm:text-sm font-bold text-amber-950 group-hover:text-amber-800 transition-colors">
          Receptionist Cash
        </span>
        <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-800 group-hover:bg-amber-600 group-hover:text-white transition-all">
          <Banknote className="w-4 h-4 stroke-[2.5]" />
        </div>
      </div>

      <div className="my-2 flex items-baseline justify-between leading-none gap-2">
        <div className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight group-hover:text-amber-700 transition-colors leading-none truncate">
          ₹{cashToday.toLocaleString()}
        </div>
        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 leading-none shrink-0">
          {cashBills} bill{cashBills === 1 ? '' : 's'}
        </span>
      </div>

      <div className="pt-2 border-t border-amber-200/60 flex items-center justify-between text-xs font-semibold leading-none">
        <span className="text-amber-950 font-bold truncate">By: {recepName}</span>
        <span className="text-slate-800 shrink-0 font-medium">Front Desk Cash</span>
      </div>
    </Link>
  );
}

export default function KPICards() {
  const { user } = useApp();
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
