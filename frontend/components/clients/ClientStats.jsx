'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Users, UserPlus, UserCheck, CalendarClock } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { getAppointments } from '@/services/api';

export default function ClientStats() {
  const { clients, dashboardMetrics } = useApp();
  const [appointments, setAppointments] = useState([]);

  useEffect(() => {
    let isMounted = true;
    getAppointments()
      .then((data) => {
        if (isMounted && Array.isArray(data)) {
          setAppointments(data);
        }
      })
      .catch((err) => console.warn('Could not load appointments for client stats:', err));
    return () => {
      isMounted = false;
    };
  }, []);

  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth();
  const todayStr = `${curYear}-${String(curMonth + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  // 1. Total Registered Patients
  const totalCount = dashboardMetrics?.total_patients ?? (clients ? clients.length : 0);

  // 2. New Patients (This Month)
  const newThisMonth = dashboardMetrics?.new_patients_this_month ?? (() => {
    if (!clients || clients.length === 0) return 0;
    const monthlyList = clients.filter((c) => {
      const dStr = c.created_at || c.createdAt || c.date;
      if (!dStr) return false;
      const d = new Date(dStr);
      return !isNaN(d.getTime()) && d.getFullYear() === curYear && d.getMonth() === curMonth;
    });
    return monthlyList.length > 0 ? monthlyList.length : totalCount;
  })();

  // 3. Today's Patients (Visiting OPD today - Replaces Active OPD Patients)
  const todayPatients = dashboardMetrics?.today_patients ?? (() => {
    const todayApts = appointments.filter((a) => (a.date || '').slice(0, 10) === todayStr);
    const uniqueIds = new Set(todayApts.map((a) => a.patientId || a.patient_id || a.patientName || a.patient_name));
    return uniqueIds.size > 0 ? uniqueIds.size : todayApts.length;
  })();

  // 4. No. of Follow-ups Left (Pending / scheduled follow-up reviews)
  const followupsLeft = dashboardMetrics?.followups_left ?? (() => {
    const pendingFu = appointments.filter((a) => {
      const type = (a.appointmentType || a.appointment_type || '').toLowerCase();
      const isFu = type.includes('follow') || type.includes('review');
      return isFu && a.status !== 'Completed' && a.status !== 'Cancelled';
    });
    return pendingFu.length;
  })();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 mb-4">
      {/* Card 1: Total Patients */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700">Total Registered Patients</span>
          <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700">
            <Users className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-2xl font-black text-slate-900 tracking-tight leading-none">
            {totalCount}
          </div>
          <p className="text-[11px] font-semibold text-slate-500 mt-1">Master Patient Index</p>
        </div>
      </div>

      {/* Card 2: New This Month */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700">New Patients (This Month)</span>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <UserPlus className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-2xl font-black text-emerald-700 tracking-tight leading-none">
            +{newThisMonth}
          </div>
          <p className="text-[11px] font-semibold text-emerald-700 mt-1">Registered this month</p>
        </div>
      </div>

      {/* Card 3: Today's Patients (Replaces Active OPD Patients) */}
      <div className="bg-white rounded-xl border border-teal-200 bg-teal-50/20 p-4 shadow-2xs flex flex-col justify-between hover:border-teal-400 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-teal-900">Today&apos;s Patients</span>
          <div className="w-8 h-8 rounded-lg bg-teal-100 border border-teal-300 flex items-center justify-center text-teal-800">
            <UserCheck className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-2xl font-black text-slate-900 tracking-tight leading-none">
            {todayPatients}
          </div>
          <p className="text-[11px] font-bold text-teal-800 mt-1 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 inline-block animate-pulse" />
            <span>Visiting OPD today</span>
          </p>
        </div>
      </div>

      {/* Card 4: No. of Follow-ups Left */}
      <Link
        href="/follow-ups"
        className="bg-white rounded-xl border border-amber-200 bg-amber-50/20 p-4 shadow-2xs flex flex-col justify-between hover:border-amber-400 hover:shadow-xs transition-all cursor-pointer group block"
        title="View pending patient follow-ups"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-amber-950 group-hover:text-amber-800 transition-colors">
            Follow-ups Left
          </span>
          <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-900 group-hover:bg-amber-600 group-hover:text-white transition-all">
            <CalendarClock className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-2xl font-black text-slate-900 tracking-tight leading-none group-hover:text-amber-700 transition-colors">
            {followupsLeft}
          </div>
          <p className="text-[11px] font-bold text-amber-900 mt-1 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-600 inline-block" />
            <span>Pending reviews to attend</span>
          </p>
        </div>
      </Link>
    </div>
  );
}
