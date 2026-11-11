'use client';

import React, { useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  XCircle,
  Stethoscope,
  Activity,
  UserCheck,
  Calendar,
  AlertTriangle,
} from 'lucide-react';

export default function AppointmentTab({
  appointmentData = {},
  isLoading = false,
}) {
  const [subTab, setSubTab] = useState('doctor_wise'); // 'doctor_wise' | 'opd' | 'availability' | 'follow_ups'

  const summary = appointmentData?.summary || {};
  const docBreakdown = appointmentData?.doctor_breakdown || [];
  const opdMetrics = appointmentData?.opd_metrics || {};
  const availability = appointmentData?.doctor_availability || [];
  const followUps = appointmentData?.follow_ups || [];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">Total Bookings</span>
          <div className="text-2xl font-black text-slate-900 mt-1">{summary.total_appointments || 0}</div>
          <p className="text-[10px] font-semibold text-slate-500 mt-1">Appointments scheduled</p>
        </div>

        <div className="bg-white rounded-xl border border-emerald-200 bg-emerald-50/20 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wide">Completed</span>
          <div className="text-2xl font-black text-emerald-900 mt-1">{summary.completed || 0}</div>
          <p className="text-[10px] font-bold text-emerald-700 mt-1">Consultations finished</p>
        </div>

        <div className="bg-white rounded-xl border border-blue-200 bg-blue-50/20 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-blue-800 uppercase tracking-wide">Scheduled / Waiting</span>
          <div className="text-2xl font-black text-blue-900 mt-1">{summary.scheduled || 0}</div>
          <p className="text-[10px] font-bold text-blue-700 mt-1">Upcoming in queue</p>
        </div>

        <div className="bg-white rounded-xl border border-rose-200 bg-rose-50/20 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-rose-800 uppercase tracking-wide">Cancelled</span>
          <div className="text-2xl font-black text-rose-900 mt-1">{summary.cancelled || 0}</div>
          <p className="text-[10px] font-bold text-rose-700 mt-1">Patient or clinic cancelled</p>
        </div>

        <div className="bg-white rounded-xl border-2 border-[#087E80] bg-teal-50/30 p-4 shadow-sm">
          <span className="text-[11px] font-black text-[#087E80] uppercase tracking-wide">Completion Rate</span>
          <div className="text-2xl font-black text-slate-950 mt-1">{summary.completion_rate || 0}%</div>
          <p className="text-[10px] font-bold text-slate-700 mt-1">Consultation fulfillment</p>
        </div>
      </div>

      {/* Sub-Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto pb-2 scrollbar-none">
        {[
          { id: 'doctor_wise', label: 'Doctor-wise Appointments', icon: Stethoscope },
          { id: 'opd', label: 'Daily OPD & Queue', icon: Activity },
          { id: 'availability', label: 'Doctor Availability & Slots', icon: UserCheck },
          { id: 'follow_ups', label: 'Follow-up Scheduler', icon: Calendar },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = subTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-all shrink-0 ${
                isActive
                  ? 'bg-[#087E80] text-white shadow-sm'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUB-VIEW 1: Doctor-wise Appointments */}
      {subTab === 'doctor_wise' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-sm font-black text-slate-900">Doctor-wise Appointment &amp; Consultation Throughput</h3>
            <p className="text-xs font-semibold text-slate-600">Breakdown of appointments booked, completed, and conversion rate</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">Doctor Name</th>
                  <th className="p-3">Specialty</th>
                  <th className="p-3 text-center">Total Booked</th>
                  <th className="p-3 text-center">Completed</th>
                  <th className="p-3 text-center">Scheduled</th>
                  <th className="p-3 text-center">Cancelled</th>
                  <th className="p-3 text-right">Completion Rate (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {docBreakdown.map((d, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-black text-slate-900">{d.doctor_name}</td>
                    <td className="p-3 font-semibold text-slate-700">{d.specialty}</td>
                    <td className="p-3 text-center font-bold text-slate-900">{d.total}</td>
                    <td className="p-3 text-center font-black text-emerald-700">{d.completed}</td>
                    <td className="p-3 text-center font-semibold text-blue-700">{d.scheduled}</td>
                    <td className="p-3 text-center font-semibold text-rose-700">{d.cancelled}</td>
                    <td className="p-3 text-right font-black text-[#087E80]">
                      <span className="inline-block px-2 py-0.5 rounded bg-teal-100 text-teal-900">
                        {d.completion_rate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: OPD & Queue */}
      {subTab === 'opd' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white rounded-xl border border-slate-300 p-4">
              <span className="text-[11px] font-bold text-slate-700 uppercase">Today's Tokens</span>
              <div className="text-xl font-black text-slate-900 mt-1">{opdMetrics.today_total_tokens || 0}</div>
            </div>
            <div className="bg-white rounded-xl border border-amber-200 bg-amber-50/20 p-4">
              <span className="text-[11px] font-bold text-amber-800 uppercase">Waiting in Queue</span>
              <div className="text-xl font-black text-amber-900 mt-1">{opdMetrics.waiting_patients || 0}</div>
            </div>
            <div className="bg-white rounded-xl border border-blue-200 bg-blue-50/20 p-4">
              <span className="text-[11px] font-bold text-blue-800 uppercase">In Consultation</span>
              <div className="text-xl font-black text-blue-900 mt-1">{opdMetrics.patients_in_consultation || 0}</div>
            </div>
            <div className="bg-white rounded-xl border border-emerald-200 bg-emerald-50/20 p-4">
              <span className="text-[11px] font-bold text-emerald-800 uppercase">Completed Consultations</span>
              <div className="text-xl font-black text-emerald-900 mt-1">{opdMetrics.completed_today || 0}</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-300 p-4">
              <span className="text-[11px] font-bold text-slate-700 uppercase">Avg Waiting Time</span>
              <div className="text-xl font-black text-slate-900 mt-1">{opdMetrics.avg_waiting_minutes || 14} mins</div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 3: Doctor Availability */}
      {subTab === 'availability' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-sm font-black text-slate-900">Doctor Availability, Working Days &amp; Slot Capacity</h3>
            <p className="text-xs font-semibold text-slate-600">Weekly roster, room assignments, and consultation load</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">Doctor Name</th>
                  <th className="p-3">Specialty</th>
                  <th className="p-3">Working Days</th>
                  <th className="p-3">OPD Cabin</th>
                  <th className="p-3 text-center">Consultation Fee</th>
                  <th className="p-3 text-center">Booked Slots</th>
                  <th className="p-3 text-center">Available Capacity</th>
                  <th className="p-3 text-right">Utilization Rate</th>
                  <th className="p-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {availability.map((a, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-black text-slate-900">{a.doctor_name}</td>
                    <td className="p-3 font-semibold text-slate-700">{a.specialty}</td>
                    <td className="p-3 font-semibold text-slate-800">{a.working_days}</td>
                    <td className="p-3 font-bold text-slate-900">{a.room}</td>
                    <td className="p-3 text-center font-bold text-slate-900">{a.consultation_fee}</td>
                    <td className="p-3 text-center font-bold text-blue-700">{a.booked_slots}</td>
                    <td className="p-3 text-center font-bold text-slate-700">{a.available_slots}</td>
                    <td className="p-3 text-right font-black text-[#087E80]">{a.utilization_rate}%</td>
                    <td className="p-3 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${
                        a.status === 'Available' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}>
                        {a.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-VIEW 4: Follow-ups */}
      {subTab === 'follow_ups' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-sm font-black text-slate-900">Follow-up Patients &amp; Scheduled Reviews</h3>
            <p className="text-xs font-semibold text-slate-600">Track pending, completed, and overdue clinical reviews</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">Patient Name</th>
                  <th className="p-3">UHID</th>
                  <th className="p-3">Doctor</th>
                  <th className="p-3">Scheduled Date</th>
                  <th className="p-3">Time</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {followUps.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500 font-bold">
                      No follow-up review appointments found.
                    </td>
                  </tr>
                ) : (
                  followUps.map((f, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-black text-slate-900">{f.patient_name}</td>
                      <td className="p-3 font-bold text-[#087E80]">{f.uhid}</td>
                      <td className="p-3 font-bold text-slate-800">{f.doctor_name}</td>
                      <td className="p-3 font-semibold text-slate-700">{f.scheduled_date}</td>
                      <td className="p-3 font-semibold text-slate-600">{f.time}</td>
                      <td className="p-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${
                          f.status === 'Completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : f.status === 'Overdue'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {f.status}
                        </span>
                      </td>
                      <td className="p-3 text-slate-600 font-semibold">{f.notes}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

