'use client';

import React, { useState } from 'react';
import {
  Users,
  UserPlus,
  Repeat,
  Calendar,
  Search,
  ChevronLeft,
  ChevronRight,
  Phone,
  Stethoscope,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

export default function PatientTab({
  patientData = {},
  onSearchPatients,
  onPageChange,
  isLoading = false,
}) {
  const [activeSubTab, setActiveSubTab] = useState('visits'); // 'visits' | 'returning' | 'demographics'
  const [searchTerm, setSearchTerm] = useState('');

  const summary = patientData?.summary || {};
  const regTrends = patientData?.registration_trends || [];
  const demographics = patientData?.demographics || { gender: [], age_groups: [] };
  const visitsData = patientData?.visits || { records: [], total: 0, page: 1, total_pages: 1 };
  const returningPatients = patientData?.returning_patients || [];

  const GENDER_COLORS = ['#3B82F6', '#EC4899', '#8B5CF6'];

  const handleSearch = (e) => {
    e.preventDefault();
    if (onSearchPatients) {
      onSearchPatients(searchTerm);
    }
  };

  return (
    <div className="space-y-6">
      {/* Patient Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">Total Registered Patients</span>
          <div className="text-2xl font-black text-slate-900 mt-1">{summary.total_registered_patients || 0}</div>
          <p className="text-[10px] font-semibold text-slate-500 mt-1">Cumulative patient registry count</p>
        </div>

        <div className="bg-white rounded-xl border border-teal-200 bg-teal-50/20 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-teal-800 uppercase tracking-wide">New Registrations in Period</span>
          <div className="text-2xl font-black text-teal-900 mt-1">{summary.new_registrations_period || 0}</div>
          <p className="text-[10px] font-bold text-teal-700 mt-1">First-time clinic enrollments</p>
        </div>

        <div className="bg-white rounded-xl border border-blue-200 bg-blue-50/20 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-blue-800 uppercase tracking-wide">Returning Patients</span>
          <div className="text-2xl font-black text-blue-900 mt-1">{summary.returning_patients_count || 0}</div>
          <p className="text-[10px] font-bold text-blue-700 mt-1">Patients with multiple clinic visits</p>
        </div>

        <div className="bg-white rounded-xl border border-indigo-200 bg-indigo-50/20 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-indigo-800 uppercase tracking-wide">Total Visits in Period</span>
          <div className="text-2xl font-black text-indigo-900 mt-1">{summary.total_visits_period || 0}</div>
          <p className="text-[10px] font-bold text-indigo-700 mt-1">Clinical consultations &amp; OPD appointments</p>
        </div>
      </div>

      {/* Sub-Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto pb-2 scrollbar-none">
        {[
          { id: 'visits', label: 'Patient Visit History', icon: Calendar },
          { id: 'returning', label: 'Returning Patients', icon: Repeat },
          { id: 'demographics', label: 'Demographics & Trends', icon: Users },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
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

      {/* VIEW 1: Patient Visits Table */}
      {activeSubTab === 'visits' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50">
            <div>
              <h3 className="text-sm font-black text-slate-900">Patient Visit Log</h3>
              <p className="text-xs font-semibold text-slate-600">Complete record of consultation visits, attending doctors, and status</p>
            </div>

            <form onSubmit={handleSearch} className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search name, UHID, phone..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full text-xs font-semibold pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#087E80]"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 bg-[#087E80] text-white text-xs font-bold rounded-lg hover:bg-[#06696B]"
              >
                Search
              </button>
            </form>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">UHID</th>
                  <th className="p-3">Patient Name</th>
                  <th className="p-3">Visit Date</th>
                  <th className="p-3">Time</th>
                  <th className="p-3">Attending Doctor</th>
                  <th className="p-3">Appointment Type</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3">Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visitsData.records.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-500 font-bold">
                      No patient visits found in this date range.
                    </td>
                  </tr>
                ) : (
                  visitsData.records.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-black text-[#087E80]">{v.uhid}</td>
                      <td className="p-3 font-bold text-slate-900">{v.patient_name}</td>
                      <td className="p-3 font-semibold text-slate-700">{v.visit_date}</td>
                      <td className="p-3 font-semibold text-slate-600">{v.start_time}</td>
                      <td className="p-3 font-bold text-slate-800">{v.doctor_name}</td>
                      <td className="p-3 font-semibold text-slate-700">{v.appointment_type}</td>
                      <td className="p-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${
                            v.status === 'Completed'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : v.status === 'Cancelled'
                              ? 'bg-rose-100 text-rose-800 border border-rose-300'
                              : 'bg-blue-100 text-blue-800 border border-blue-300'
                          }`}
                        >
                          {v.status}
                        </span>
                      </td>
                      <td className="p-3 font-semibold text-slate-700">{v.phone || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {visitsData.total_pages > 1 && (
            <div className="p-3 border-t border-slate-200 flex items-center justify-between bg-slate-50">
              <span className="text-xs font-bold text-slate-700">
                Showing Page {visitsData.page} of {visitsData.total_pages} ({visitsData.total} total visits)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={visitsData.page <= 1}
                  onClick={() => onPageChange && onPageChange(visitsData.page - 1)}
                  className="px-2.5 py-1 border border-slate-300 rounded text-xs font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-200 flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Previous
                </button>
                <button
                  type="button"
                  disabled={visitsData.page >= visitsData.total_pages}
                  onClick={() => onPageChange && onPageChange(visitsData.page + 1)}
                  className="px-2.5 py-1 border border-slate-300 rounded text-xs font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-200 flex items-center gap-1"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: Returning Patients Table */}
      {activeSubTab === 'returning' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-sm font-black text-slate-900">Returning &amp; Retention Analytics</h3>
            <p className="text-xs font-semibold text-slate-600">Patients with repeat visits, follow-up retention, and consultation history</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">Patient Name</th>
                  <th className="p-3">UHID</th>
                  <th className="p-3">Mobile</th>
                  <th className="p-3 text-center">Total Visits</th>
                  <th className="p-3">First Visit</th>
                  <th className="p-3">Last Visit</th>
                  <th className="p-3">Primary Doctor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {returningPatients.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500 font-bold">
                      No repeat visits recorded yet.
                    </td>
                  </tr>
                ) : (
                  returningPatients.map((rp, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-black text-slate-900">{rp.patient_name}</td>
                      <td className="p-3 font-bold text-[#087E80]">{rp.uhid}</td>
                      <td className="p-3 font-semibold text-slate-700">{rp.phone}</td>
                      <td className="p-3 text-center font-black text-blue-700">{rp.total_visits}</td>
                      <td className="p-3 font-semibold text-slate-700">{rp.first_visit}</td>
                      <td className="p-3 font-semibold text-slate-700">{rp.last_visit}</td>
                      <td className="p-3 font-bold text-slate-800">{rp.doctor}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: Demographics & Registration Trends */}
      {activeSubTab === 'demographics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Gender Distribution Donut */}
          <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
            <h3 className="text-sm font-black text-slate-900 mb-1">Gender Distribution</h3>
            <p className="text-xs font-semibold text-slate-600 mb-4">Patient demographic breakdown by gender</p>

            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={demographics.gender}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={3}
                  >
                    {demographics.gender.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={GENDER_COLORS[index % GENDER_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Age Demographics Bar Chart */}
          <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
            <h3 className="text-sm font-black text-slate-900 mb-1">Age Group Distribution</h3>
            <p className="text-xs font-semibold text-slate-600 mb-4">Patients categorized across age segments</p>

            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={demographics.age_groups} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fill: '#334155', fontSize: 11, fontWeight: 'bold' }} />
                  <YAxis tick={{ fill: '#334155', fontSize: 11, fontWeight: 'bold' }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" name="Patients" fill="#087E80" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

