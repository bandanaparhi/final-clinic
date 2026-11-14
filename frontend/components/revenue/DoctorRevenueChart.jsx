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
import { Stethoscope, UserCheck, TrendingUp } from 'lucide-react';
import { useApp } from '@/context/AppContext';

// Registered Clinic Doctors
const CLINIC_DOCTORS = [
  {
    id: 'DOC-108',
    name: 'Dr. Abhishek Anand',
    shortName: 'Dr. Abhishek',
    specialty: 'Pediatrics',
    color: '#087E80',
  },
  {
    id: 'DOC-102',
    name: 'Dr. Rajesh Sharma',
    shortName: 'Dr. Rajesh',
    specialty: 'Cardiology',
    color: '#3B82F6',
  },
];

export default function DoctorRevenueChart() {
  const { dashboardMetrics, revenuePeriod, setRevenuePeriod } = useApp();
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
    total: 5900,
    doctors: [
      { name: 'Dr. Abhishek Anand', revenue: 3500 },
      { name: 'Dr. Rajesh Sharma', revenue: 2400 },
    ],
  };

  const rawDoctors = docAnalytics?.doctors || [];

  // Strictly aggregate revenue into the registered clinic doctors (no duplicates, no rogue names)
  const doctorRevenueMap = {
    'Dr. Abhishek Anand': 0,
    'Dr. Rajesh Sharma': 0,
  };

  rawDoctors.forEach((doc) => {
    if (!doc || !doc.name) return;
    const n = doc.name.toLowerCase().trim();
    const rev = Number(doc.revenue) || 0;
    if (n.includes('abhishek')) {
      doctorRevenueMap['Dr. Abhishek Anand'] += rev;
    } else if (n.includes('rajesh')) {
      doctorRevenueMap['Dr. Rajesh Sharma'] += rev;
    }
  });

  const totalCalculated = doctorRevenueMap['Dr. Abhishek Anand'] + doctorRevenueMap['Dr. Rajesh Sharma'];
  const displayTotal = (docAnalytics?.total && docAnalytics.total > 0) ? docAnalytics.total : totalCalculated;

  const chartData = CLINIC_DOCTORS.map((doc) => {
    const revenue = Math.round(doctorRevenueMap[doc.name] || 0);
    const share = displayTotal > 0 ? Math.round((revenue / displayTotal) * 100) : 0;
    return {
      name: doc.name,
      shortName: doc.shortName,
      specialty: doc.specialty,
      revenue,
      share: `${share}%`,
      shareNum: share,
      color: doc.color,
    };
  }).sort((a, b) => b.revenue - a.revenue);

  // Period stats for the 3-period quick switcher
  const dayTotal = dayDocAnalytics?.total ?? dashboardMetrics?.doctor_earnings_today ?? 5900;
  const weekTotal = weekDocAnalytics?.total ?? 5900;
  const monthTotal = monthDocAnalytics?.total ?? dashboardMetrics?.doctor_earnings ?? 5900;

  const periodSubtitle =
    activePeriod === 'Day'
      ? 'today'
      : activePeriod === 'Week'
      ? 'this week'
      : 'this month';

  const periodLabel = activePeriod === 'Day' ? 'Today' : activePeriod === 'Week' ? 'This Week' : 'This Month';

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
            <span>2 Doctors On Duty</span>
          </div>
        </div>

        {/* 3-Period Quick Comparison Bar */}
        <div className="grid grid-cols-3 gap-1.5 my-1.5">
          {[
            { id: 'Day', label: 'Day (Today)', total: dayTotal },
            { id: 'Week', label: 'Week', total: weekTotal },
            { id: 'Month', label: 'Month', total: monthTotal },
          ].map(({ id, label, total }) => {
            const isSelected = activePeriod === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setPeriod(id);
                  if (setRevenuePeriod) setRevenuePeriod(id);
                }}
                className={`p-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-teal-100/70 border-teal-500 shadow-2xs'
                    : 'bg-slate-50 border-slate-200 hover:border-slate-300 hover:bg-slate-100/70'
                }`}
                title={`Click to view ${label} doctor revenue`}
              >
                <div className="flex items-center justify-between gap-0.5">
                  <span className={`text-[9.5px] font-extrabold uppercase tracking-tight truncate ${
                    isSelected ? 'text-teal-900' : 'text-slate-600'
                  }`}>
                    {label}
                  </span>
                </div>
                <div className="flex items-baseline justify-between mt-0.5 gap-0.5">
                  <span className="text-[11px] font-black text-slate-900 font-mono truncate">
                    ₹{Math.round(total).toLocaleString()}
                  </span>
                  <span className={`text-[9px] font-bold ${
                    isSelected ? 'text-teal-800' : 'text-slate-400'
                  }`}>
                    OPD
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="w-full h-24 sm:h-28 pt-1 my-1">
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
