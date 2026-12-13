'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Users, UserPlus, UserCheck, CalendarClock } from 'lucide-react';
import { useAuth, useClinicData } from '@/context/AppContext';
import { getAppointments } from '@/services/api';

export default function ClientStats({ clients: propClients, isDoctor: propIsDoctor }) {
  const { user } = useAuth();
  const { clients: appClients, dashboardMetrics } = useClinicData();
  const clients = propClients !== undefined ? propClients : appClients;
  const isDoctor = propIsDoctor !== undefined ? propIsDoctor : ((user?.role || '').toLowerCase() === 'doctor');
  const doctorId = user?.doctor_id;
  const doctorName = user?.full_name || user?.name || '';
  const cleanDocName = doctorName.replace(/^dr\.?\s*/i, '').trim().toLowerCase();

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
  const totalCount = isDoctor ? (clients ? clients.length : 0) : (dashboardMetrics?.total_patients ?? (clients ? clients.length : 0));

  // 2. New Patients (This Month)
  const newThisMonth = (() => {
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
  const todayPatients = (() => {
    let relevantApts = appointments.filter((a) => (a.date || '').slice(0, 10) === todayStr);
    if (isDoctor) {
      relevantApts = relevantApts.filter((a) => {
        const jDocId = a.doctor_id || a.doctorId;
        const jDocName = (a.doctor_name || a.doctorName || '').toLowerCase();
        return (doctorId && jDocId === doctorId) || (cleanDocName && jDocName.includes(cleanDocName));
      });
    }
    const uniqueIds = new Set(relevantApts.map((a) => a.patientId || a.patient_id || a.patientName || a.patient_name));
    return uniqueIds.size > 0 ? uniqueIds.size : relevantApts.length;
  })();

  // 4. No. of Follow-ups Left (Pending / scheduled follow-up reviews)
  const followupsLeft = (() => {
    let pendingFu = appointments.filter((a) => {
      const type = (a.appointmentType || a.appointment_type || '').toLowerCase();
      const isFu = type.includes('follow') || type.includes('review');
      return isFu && a.status !== 'Completed' && a.status !== 'Cancelled';
    });
    if (isDoctor) {
      pendingFu = pendingFu.filter((a) => {
        const jDocId = a.doctor_id || a.doctorId;
        const jDocName = (a.doctor_name || a.doctorName || '').toLowerCase();
        return (doctorId && jDocId === doctorId) || (cleanDocName && jDocName.includes(cleanDocName));
      });
    }
    return pendingFu.length;
  })();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 mb-4">
      {/* Card 1: Total Patients */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700">
            {isDoctor ? 'My Consulted Patients' : 'Total Registered Patients'}
          </span>
          <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700">
            <Users className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-2xl font-black text-slate-900 tracking-tight leading-none">
            {totalCount}
          </div>
          <p className="text-[11px] font-semibold text-slate-500 mt-1">
            {isDoctor ? 'Under your clinical care' : 'Master Patient Index'}
          </p>
        </div>
      </div>

      {/* Card 2: New Patients (This Month) */}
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
          <p className="text-[11px] font-semibold text-emerald-700 mt-1">
            {isDoctor ? 'Assigned this month' : 'Registered this month'}
          </p>
        </div>
      </div>

      {/* Card 3: Today's Patients */}
      <div className="bg-white rounded-xl border border-teal-200 bg-teal-50/20 p-4 shadow-2xs flex flex-col justify-between hover:border-teal-400 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-teal-800">
            {isDoctor ? "Today's Consultations" : "Today's Patients"}
          </span>
          <div className="w-8 h-8 rounded-lg bg-teal-100/80 border border-teal-300 flex items-center justify-center text-teal-800">
            <UserCheck className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-2xl font-black text-teal-900 tracking-tight leading-none">
            {todayPatients}
          </div>
          <p className="text-[11px] font-semibold text-teal-700 mt-1">
            {isDoctor ? 'Scheduled for you today' : 'Visiting OPD today'}
          </p>
        </div>
      </div>

      {/* Card 4: No. of Follow-ups Left */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700">
            {isDoctor ? 'My Pending Follow-ups' : 'No. of Follow-ups Left'}
          </span>
          <div className="w-8 h-8 rounded-lg bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-700">
            <CalendarClock className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-2xl font-black text-purple-700 tracking-tight leading-none">
            {followupsLeft}
          </div>
          <p className="text-[11px] font-semibold text-purple-600 mt-1">
            {isDoctor ? 'Due for clinical review' : 'Pending OPD visits'}
          </p>
        </div>
      </div>
    </div>
  );
}
