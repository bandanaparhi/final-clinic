'use client';

import React, { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  CartesianGrid,
} from 'recharts';
import { Stethoscope, UserCheck } from 'lucide-react';
import { useUI, useClinicData } from '@/context/AppContext';

const DOCTOR_COLORS = ['#087E80', '#3B82F6', '#8B5CF6', '#F59E0B', '#EC4899', '#10B981', '#06B6D4'];

export default function DoctorRevenueChart() {
  const { revenuePeriod, setRevenuePeriod } = useUI();
  const { dashboardMetrics, doctors = [], invoices = [] } = useClinicData();
  const [period, setPeriod] = useState(revenuePeriod || 'Month');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Keep synced with global dashboard period changes
  useEffect(() => {
    if (revenuePeriod && ['Day', 'Week', 'Month'].includes(revenuePeriod)) {
      setPeriod(revenuePeriod);
    }
  }, [revenuePeriod]);

  const activePeriod = period || revenuePeriod || 'Month';

  // Extract structured doctor analytics from dashboardMetrics
  const dayDocAnalytics = dashboardMetrics?.revenue_analytics?.doctors?.Day;
  const weekDocAnalytics = dashboardMetrics?.revenue_analytics?.doctors?.Week;
  const monthDocAnalytics = dashboardMetrics?.revenue_analytics?.doctors?.Month;

  const docAnalytics = dashboardMetrics?.revenue_analytics?.doctors?.[activePeriod] || {
    total: 0,
    doctors: [],
  };

  const rawDoctors = docAnalytics?.doctors || [];

  // Map raw doctors revenue
  const docRevenueMap = {};
  rawDoctors.forEach((rd) => {
    if (!rd || !rd.name) return;
    const rdName = rd.name.trim();
    const rdRev = Number(rd.revenue) || 0;
    docRevenueMap[rdName] = (docRevenueMap[rdName] || 0) + rdRev;
  });

  // Resilient fallback: If docRevenueMap is empty or 0, compute doctor revenue directly from invoices
  const totalMapRev = Object.values(docRevenueMap).reduce((s, v) => s + v, 0);
  if (totalMapRev === 0 && Array.isArray(invoices) && invoices.length > 0) {
    invoices.forEach((inv) => {
      const isPharma = (inv.invoice_type || '').toLowerCase() === 'pharmacy'
        || (inv.id && String(inv.id).startsWith('DSP-'))
        || (inv.created_by_role || '').toLowerCase() === 'pharmacist';
      if (!isPharma && inv.doctor_name) {
        let dName = inv.doctor_name.trim();
        if (dName.toLowerCase().includes('ananya')) dName = 'Dr. Ananya Mohanty';
        else if (dName.toLowerCase().includes('abhishek')) dName = 'Dr. Abhishek Anand';
        const amt = Number(inv.net_payable || inv.total || inv.amount_paid || 0);
        docRevenueMap[dName] = (docRevenueMap[dName] || 0) + amt;
      }
    });
  }

  // Get active clinic doctors dynamically
  const clinicDocs = (doctors && doctors.length > 0)
    ? doctors.filter((d) => (d.status || 'Active') !== 'Inactive')
    : [];

  let chartData = [];

  if (clinicDocs.length > 0) {
    chartData = clinicDocs.map((doc, idx) => {
      const docName = doc.name || doc.fullName || 'Doctor';
      let rev = docRevenueMap[docName] || 0;
      if (rev === 0) {
        const docClean = docName.toLowerCase().replace('dr.', '').replace('dr', '').trim();
        for (const [rName, rRev] of Object.entries(docRevenueMap)) {
          const rClean = rName.toLowerCase().replace('dr.', '').replace('dr', '').trim();
          if (rClean && (rClean.includes(docClean) || docClean.includes(rClean))) {
            rev += rRev;
          }
        }
      }
      const shortName = docName.length > 15
        ? docName.replace(/^Dr\.\s*/, 'Dr. ').split(' ').slice(0, 2).join(' ')
        : docName;

      return {
        id: doc.id || `doc-${idx}`,
        name: docName,
        shortName,
        specialty: doc.specialization || doc.department || doc.specialty || 'OPD Consultant',
        revenue: Math.round(rev),
        color: DOCTOR_COLORS[idx % DOCTOR_COLORS.length],
      };
    });

    // Also include any doctor from rawDoctors that has revenue and isn't yet in chartData
    rawDoctors.forEach((rd, rIdx) => {
      if (!rd || !rd.name) return;
      const alreadyIncluded = chartData.some((cd) => {
        const cClean = cd.name.toLowerCase().replace('dr.', '').replace('dr', '').trim();
        const rClean = rd.name.toLowerCase().replace('dr.', '').replace('dr', '').trim();
        return cClean === rClean || cClean.includes(rClean) || rClean.includes(cClean);
      });
      if (!alreadyIncluded && Number(rd.revenue) > 0) {
        chartData.push({
          id: `raw-${rIdx}`,
          name: rd.name,
          shortName: rd.name.length > 15 ? rd.name.split(' ').slice(0, 2).join(' ') : rd.name,
          specialty: 'Visiting Consultant',
          revenue: Math.round(Number(rd.revenue)),
          color: DOCTOR_COLORS[(clinicDocs.length + rIdx) % DOCTOR_COLORS.length],
        });
      }
    });
  } else if (rawDoctors.length > 0) {
    chartData = rawDoctors.map((rd, rIdx) => ({
      id: `raw-${rIdx}`,
      name: rd.name,
      shortName: rd.name.length > 15 ? rd.name.split(' ').slice(0, 2).join(' ') : rd.name,
      specialty: 'OPD Consultant',
      revenue: Math.round(Number(rd.revenue) || 0),
      color: DOCTOR_COLORS[rIdx % DOCTOR_COLORS.length],
    }));
  } else {
    // Default fallback to registered clinic doctors if no data yet
    chartData = [
      {
        id: 'DOC-108',
        name: 'Dr. Abhishek Anand',
        shortName: 'Dr. Abhishek',
        specialty: 'Pediatrics',
        revenue: 0,
        color: DOCTOR_COLORS[0],
      },
      {
        id: 'DOC-104',
        name: 'Dr. Ananya Mohanty',
        shortName: 'Dr. Ananya',
        specialty: 'Internal Medicine',
        revenue: 0,
        color: DOCTOR_COLORS[1],
      },
    ];
  }

  const totalCalculated = chartData.reduce((sum, d) => sum + d.revenue, 0);
  const displayTotal = (docAnalytics?.total && docAnalytics.total > 0) ? docAnalytics.total : totalCalculated;

  chartData.forEach((d) => {
    const share = displayTotal > 0 ? Math.round((d.revenue / displayTotal) * 100) : 0;
    d.share = `${share}%`;
    d.shareNum = share;
  });

  chartData.sort((a, b) => b.revenue - a.revenue);

  const doctorsOnDuty = (dashboardMetrics?.doctors_on_duty && dashboardMetrics.doctors_on_duty > 0)
    ? dashboardMetrics.doctors_on_duty
    : (clinicDocs.length > 0 ? clinicDocs.length : (chartData.length > 0 ? chartData.length : 2));

  const periodSubtitle =
    activePeriod === 'Day'
      ? 'today'
      : activePeriod === 'Week'
      ? 'this week'
      : 'this month';

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload;
      return (
        <div className="bg-slate-900 text-white px-2.5 py-1.5 rounded-lg text-[11px] shadow-lg border border-slate-800">
          <p className="font-semibold text-slate-200">{item.name}</p>
          <p className="text-teal-400 font-bold mt-0.5 font-mono">
            ₹{item.revenue.toLocaleString()}
          </p>
          <p className="text-slate-400 text-[9.5px]">
            {item.specialty} · {item.share} of doctor revenue
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm flex flex-col justify-between h-full group/card hover:border-[#087E80] transition-all min-h-[220px]">
      {/* Header & Controls */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0">
              <Stethoscope className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-extrabold text-black uppercase tracking-wider leading-none truncate">
                Total Doctors Revenue
              </h2>
            </div>
          </div>

          {/* Day / Week / Month Segmented Switch */}
          <div className="bg-slate-200/80 p-0.5 rounded-lg border border-slate-300 flex items-center shrink-0">
            {['Day', 'Week', 'Month'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setPeriod(p);
                  if (setRevenuePeriod) setRevenuePeriod(p);
                }}
                className={`px-2 py-0.5 text-xs font-bold rounded-md transition-all cursor-pointer leading-none ${
                  activePeriod === p
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-800 hover:text-black'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Total Value & Subtitle */}
        <div className="flex items-baseline justify-between gap-2 mt-1 leading-none">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-black tracking-tight leading-none">
              ₹{Math.round(displayTotal).toLocaleString()}
            </span>
            <span className="text-xs font-bold text-slate-800">
              {periodSubtitle}
            </span>
          </div>
          <div
            className="flex items-center gap-1 bg-teal-50 border border-teal-200/90 px-2 py-0.5 rounded-full text-[11px] font-black text-teal-900"
            title="Active clinic doctors consultation earnings"
          >
            <UserCheck className="w-3 h-3 text-[#087E80]" />
            <span>{doctorsOnDuty} {doctorsOnDuty === 1 ? 'Doctor' : 'Doctors'} On Duty</span>
          </div>
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="w-full h-28 sm:h-32 pt-1 my-1">
        {mounted && chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 2, right: 12, left: -14, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
              <XAxis
                type="number"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#0F172A', fontSize: 11, fontWeight: 700 }}
                tickFormatter={(val) => `₹${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
              />
              <YAxis
                type="category"
                dataKey="shortName"
                axisLine={false}
                tickLine={false}
                width={84}
                tick={{ fill: '#0F172A', fontSize: 11, fontWeight: 700 }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="revenue" radius={[0, 4, 4, 0]} barSize={15}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs font-bold text-slate-600">
            No doctor revenue recorded.
          </div>
        )}
      </div>

      {/* Doctor Breakdown List with Progress Indicators */}
      <div className="pt-2 border-t border-slate-200 space-y-1.5">
        {chartData.map((doc) => (
          <div
            key={doc.name}
            className="flex items-center justify-between text-xs font-bold leading-none"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: doc.color }}
              />
              <span className="truncate text-black font-extrabold">{doc.name}</span>
              <span className="text-[10px] font-semibold text-slate-500 hidden sm:inline truncate">
                ({doc.specialty})
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 ml-1 font-mono">
              <span className="font-black text-black">₹{doc.revenue.toLocaleString()}</span>
              <span className="text-slate-800 text-xs font-bold">({doc.share})</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
