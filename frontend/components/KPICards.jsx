'use client';

import React from 'react';
import { Calendar, Users, Wallet, UserCheck } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function KPICards() {
  const { jobs } = useApp();

  // Dynamic calculations based on state
  const totalJobsToday = 24 + (jobs.length > 5 ? jobs.length - 5 : 0);
  const completedJobs = 16;
  const pendingJobs = 6 + (jobs.length > 5 ? jobs.length - 5 : 0);
  const cancelledJobs = 2;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Card 1: Today's Appointments */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Today&apos;s Appointments</span>
          <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
            <Calendar className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="my-2">
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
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
      </div>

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
            128
          </div>
        </div>

        {/* Miniature Blue Sparkline */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
          <div className="w-full h-5">
            <svg className="w-full h-full overflow-visible" viewBox="0 0 100 20" preserveAspectRatio="none">
              <defs>
                <linearGradient id="blueSpark" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <path
                d="M0,15 Q15,16 25,12 T50,11 T75,8 T100,6 L100,20 L0,20 Z"
                fill="url(#blueSpark)"
              />
              <path
                d="M0,15 Q15,16 25,12 T50,11 T75,8 T100,6"
                fill="none"
                stroke="#3B82F6"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <circle cx="100" cy="6" r="2.5" fill="#3B82F6" />
            </svg>
          </div>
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
            ₹18,500
          </div>
        </div>

        {/* Miniature Orange Sparkline */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
          <div className="w-full h-5">
            <svg className="w-full h-full overflow-visible" viewBox="0 0 100 20" preserveAspectRatio="none">
              <defs>
                <linearGradient id="amberSpark" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <path
                d="M0,16 Q20,15 35,14 T65,11 T85,12 T100,8 L100,20 L0,20 Z"
                fill="url(#amberSpark)"
              />
              <path
                d="M0,16 Q20,15 35,14 T65,11 T85,12 T100,8"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <circle cx="100" cy="8" r="2.5" fill="#F59E0B" />
            </svg>
          </div>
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
            8
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            <span>8 available</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
            <span>4 in consultation</span>
          </span>
        </div>
      </div>
    </div>
  );
}
