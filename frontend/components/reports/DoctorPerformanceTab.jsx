'use client';

import React from 'react';
import {
  Stethoscope,
  CheckCircle2,
  CalendarCheck,
  TrendingUp,
  DollarSign,
  Activity,
  Award,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

export default function DoctorPerformanceTab({
  performanceData = {},
  isLoading = false,
}) {
  const doctors = performanceData?.doctors || [];

  return (
    <div className="space-y-6">
      {/* Top Banner / Comparison Chart */}
      <div className="bg-white rounded-xl border border-slate-300 p-5 shadow-sm">
        <div className="mb-4">
          <h3 className="text-sm font-black text-slate-900">Doctor Clinical &amp; Revenue Benchmark</h3>
          <p className="text-xs font-semibold text-slate-600">Compare consultation completion rates and revenue generated across physicians</p>
        </div>

        <div className="h-64 w-full">
          {doctors.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs font-bold text-slate-500">
              No doctor metrics available for this period.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={doctors} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="doctor_name" tick={{ fill: '#334155', fontSize: 11, fontWeight: 'bold' }} />
                <YAxis yAxisId="left" tick={{ fill: '#334155', fontSize: 11, fontWeight: 'bold' }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fill: '#087E80', fontSize: 11, fontWeight: 'bold' }} tickFormatter={(v) => `₹${v}`} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0F172A', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                <Bar yAxisId="left" dataKey="total_appointments" name="Appointments Booked" fill="#64748B" radius={[4, 4, 0, 0]} />
                <Bar yAxisId="left" dataKey="completed_consultations" name="Completed Consultations" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar yAxisId="right" dataKey="attributed_revenue" name="Attributed Revenue (₹)" fill="#087E80" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Doctor Performance Scorecard Table */}
      <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h3 className="text-sm font-black text-slate-900">Physician Performance Matrix</h3>
          <p className="text-xs font-semibold text-slate-600">Comprehensive scorecards for doctor consultations, follow-up retention, and financial contributions</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                <th className="p-3">Doctor</th>
                <th className="p-3">Specialty</th>
                <th className="p-3">OPD Room</th>
                <th className="p-3 text-center">Consultation Fee</th>
                <th className="p-3 text-center">Total Bookings</th>
                <th className="p-3 text-center">Completed</th>
                <th className="p-3 text-center">Follow-ups</th>
                <th className="p-3 text-center">Cancelled</th>
                <th className="p-3 text-right">Fulfillment Rate</th>
                <th className="p-3 text-right">Attributed Revenue</th>
                <th className="p-3 text-right">Realized Cash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {doctors.map((d) => (
                <tr key={d.doctor_id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-3 font-black text-slate-900">{d.doctor_name}</td>
                  <td className="p-3 font-semibold text-slate-700">{d.specialty}</td>
                  <td className="p-3 font-bold text-slate-800">{d.room}</td>
                  <td className="p-3 text-center font-bold text-slate-900">{d.consultation_fee}</td>
                  <td className="p-3 text-center font-bold text-slate-800">{d.total_appointments}</td>
                  <td className="p-3 text-center font-black text-emerald-700">{d.completed_consultations}</td>
                  <td className="p-3 text-center font-bold text-blue-700">{d.follow_ups_count}</td>
                  <td className="p-3 text-center font-bold text-rose-700">{d.cancelled_appointments}</td>
                  <td className="p-3 text-right font-black text-[#087E80]">
                    <span className="inline-block px-2 py-0.5 rounded bg-teal-100 text-teal-900 font-black">
                      {d.completion_rate}%
                    </span>
                  </td>
                  <td className="p-3 text-right font-black text-slate-950">₹{d.attributed_revenue.toLocaleString()}</td>
                  <td className="p-3 text-right font-black text-emerald-800">₹{d.collected_revenue.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

