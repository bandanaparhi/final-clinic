'use client';

import React from 'react';
import Link from 'next/link';
import { Calendar, Users, Wallet, UserCheck } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function KPICards() {
  const { jobs, clients, dashboardMetrics } = useApp();

  // Dynamic calculations strictly based on database state
  const totalJobsToday = dashboardMetrics?.today_appointments ?? (jobs ? jobs.length : 0);
  const completedJobs = dashboardMetrics?.completed_appointments ?? (jobs ? jobs.filter((j) => j.status === 'Completed').length : 0);
  const pendingJobs = dashboardMetrics?.pending_appointments ?? (jobs ? jobs.filter((j) => j.status === 'In Progress' || j.status === 'Scheduled').length : 0);
  const cancelledJobs = dashboardMetrics?.cancelled_appointments ?? (jobs ? jobs.filter((j) => j.status === 'Cancelled').length : 0);
  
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

  const todayRevenue = dashboardMetrics?.today_revenue ?? 0;
  const todayBills = dashboardMetrics?.today_bills ?? dashboardMetrics?.today_transactions ?? 0;

  const doctorsOnDuty = dashboardMetrics?.doctors_on_duty ?? 0;
  const availableDoctors = dashboardMetrics?.available_doctors ?? 0;
  const inConsultationDoctors = dashboardMetrics?.in_consultation_doctors ?? 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Card 1: Today's Appointments */}
      <Link
        href="/appointments?view=list"
        className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-[#087E80]/60 hover:shadow-md transition-all cursor-pointer group block"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 group-hover:text-[#087E80] transition-colors">
            Today&apos;s Appointments
          </span>
          <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80] group-hover:bg-[#087E80] group-hover:text-white transition-all">
            <Calendar className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="my-2">
          <div className="text-2xl font-bold text-slate-900 tracking-tight group-hover:text-[#087E80] transition-colors">
            {totalJobsToday}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center gap-3 text-[11px] text-slate-500 font-medium">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            <span>{completedJobs} completed</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
            <span>{pendingJobs} pending</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-slate-400 inline-block" />
            <span>{cancelledJobs} cancelled</span>
          </span>
        </div>
      </Link>

      {/* Card 2: Total Patients */}
      <Link
        href="/clients"
        className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-blue-500/60 hover:shadow-md transition-all cursor-pointer group block"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 group-hover:text-blue-600 transition-colors">
            Total Patients
          </span>
          <div className="w-7 h-7 rounded-md bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-all">
            <Users className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="my-2">
          <div className="text-2xl font-bold text-slate-900 tracking-tight group-hover:text-blue-600 transition-colors">
            {totalPatients}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
          <span>{totalPatients} registered</span>
          <span className="text-blue-600 font-semibold">
            {newPatientsThisMonth > 0 ? `+${newPatientsThisMonth}` : newPatientsThisMonth} added this month
          </span>
        </div>
      </Link>

      {/* Card 3: Today's Revenue & Total Bills Today */}
      <Link
        href="/billing"
        className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-amber-500/60 hover:shadow-md transition-all cursor-pointer group block"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 group-hover:text-amber-600 transition-colors">
            Today&apos;s Revenue
          </span>
          <div className="w-7 h-7 rounded-md bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 group-hover:bg-amber-600 group-hover:text-white transition-all">
            <Wallet className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="my-2 flex items-baseline justify-between">
          <div className="text-2xl font-bold text-slate-900 tracking-tight group-hover:text-amber-600 transition-colors">
            ₹{todayRevenue.toLocaleString()}
          </div>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
            {todayBills} bill{todayBills === 1 ? '' : 's'} today
          </span>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
          <span className="text-amber-700 font-semibold">₹{todayRevenue.toLocaleString()} collected today</span>
          <span className="text-slate-600 font-medium">{todayBills} total bill{todayBills === 1 ? '' : 's'} on today</span>
        </div>
      </Link>

      {/* Card 4: Doctors on Duty */}
      <Link
        href="/staff"
        className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-rose-500/60 hover:shadow-md transition-all cursor-pointer group block"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 group-hover:text-rose-600 transition-colors">
            Doctors on Duty
          </span>
          <div className="w-7 h-7 rounded-md bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 group-hover:bg-rose-600 group-hover:text-white transition-all">
            <UserCheck className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="my-2">
          <div className="text-2xl font-bold text-slate-900 tracking-tight group-hover:text-rose-600 transition-colors">
            {doctorsOnDuty}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            <span>{availableDoctors} available</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
            <span>{inConsultationDoctors} in consultation</span>
          </span>
        </div>
      </Link>
    </div>
  );
}

