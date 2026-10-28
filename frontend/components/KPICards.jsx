'use client';

import React from 'react';
import Link from 'next/link';
import { Calendar, Users, Wallet, UserCheck } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function KPICards() {
  const { jobs, clients } = useApp();

  // Dynamic calculations strictly based on state
  const totalJobsToday = jobs ? jobs.length : 0;
  const completedJobs = jobs ? jobs.filter((j) => j.status === 'Completed').length : 0;
  const pendingJobs = jobs ? jobs.filter((j) => j.status === 'In Progress' || j.status === 'Scheduled').length : 0;
  const cancelledJobs = jobs ? jobs.filter((j) => j.status === 'Cancelled').length : 0;
  const activePatients = clients ? clients.length : 0;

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

      {/* Card 2: Active Patients */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Active Patients</span>
          <div className="w-7 h-7 rounded-md bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
            <Users className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="my-2">
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {activePatients}
          </div>
        </div>

        {/* Flat Sparkline for zero state */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-medium">
          <span>0 active patients</span>
          <span>0 new this week</span>
        </div>
      </div>

      {/* Card 3: Revenue Today */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Revenue Today</span>
          <div className="w-7 h-7 rounded-md bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
            <Wallet className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="my-2">
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            ₹0
          </div>
        </div>

        {/* Flat Sparkline for zero state */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-medium">
          <span>₹0 collected today</span>
          <span>0 transactions</span>
        </div>
      </div>

      {/* Card 4: Doctors on Duty */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Doctors on Duty</span>
          <div className="w-7 h-7 rounded-md bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
            <UserCheck className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="my-2">
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            0
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-slate-300 inline-block" />
            <span>0 available</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-slate-300 inline-block" />
            <span>0 in consultation</span>
          </span>
        </div>
      </div>
    </div>
  );
}
