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
import { useApp } from '@/context/AppContext';

const COLORS = ['#087E80', '#3B82F6', '#8B5CF6', '#EC4899', '#F59E0B'];

export default function DoctorRevenueChart() {
  const { dashboardMetrics, revenuePeriod, setRevenuePeriod } = useApp();
  const [period, setPeriod] = useState('Month');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync with global period if available
  const activePeriod = period || revenuePeriod || 'Month';

  const docAnalytics = dashboardMetrics?.revenue_analytics?.doctors?.[activePeriod] || {
    total: 0,
    doctors: [
      { name: 'Dr. Abhishek Anand', revenue: 0 },
      { name: 'Dr. Rajesh Sharma', revenue: 0 },
    ],
  };

  const rawDoctors = docAnalytics?.doctors || [];

  // Exclude unwanted generic entries like "General Physician" or pharmacy items
  const validDoctors = rawDoctors.filter(
    (doc) => doc && doc.name && !doc.name.toLowerCase().includes('general physician')
  );

  // Group and normalize doctor names to guarantee no duplicates
  const doctorMap = new Map();
  validDoctors.forEach((doc) => {
    let canonicalName = (doc.name || '').trim();
    if (canonicalName.toLowerCase().includes('abhishek')) {
      canonicalName = 'Dr. Abhishek Anand';
    } else if (canonicalName.toLowerCase().includes('rajesh')) {
      canonicalName = 'Dr. Rajesh Sharma';
    }
    const current = doctorMap.get(canonicalName) || 0;
    doctorMap.set(canonicalName, current + (Number(doc.revenue) || 0));
  });

  // Ensure all registered clinic doctors exist in the list
  if (!doctorMap.has('Dr. Abhishek Anand')) doctorMap.set('Dr. Abhishek Anand', 0);
  if (!doctorMap.has('Dr. Rajesh Sharma')) doctorMap.set('Dr. Rajesh Sharma', 0);

  // Sort descending by revenue
  const sortedDoctors = Array.from(doctorMap.entries())
    .map(([name, rev]) => ({ name, revenue: Math.round(rev) }))
    .sort((a, b) => b.revenue - a.revenue);

  const totalCalculated = sortedDoctors.reduce((acc, d) => acc + d.revenue, 0);
  const displayTotal = (docAnalytics?.total && docAnalytics.total > 0) ? docAnalytics.total : totalCalculated;

  // Format data for bar chart
  const chartData = sortedDoctors.map((doc, idx) => {
    const share = displayTotal > 0 ? Math.round((doc.revenue / displayTotal) * 100) : 0;
    return {
      name: doc.name,
      shortName: doc.name,
      revenue: doc.revenue,
      share: `${share}%`,
      color: COLORS[idx % COLORS.length],
    };
  });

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
          <p className="text-teal-400 font-bold mt-0.5">
            ₹{item.revenue.toLocaleString()}
          </p>
          <p className="text-slate-400 text-[9.5px]">
            {item.share} of total doctors revenue
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm flex flex-col justify-between h-full group/card hover:border-[#087E80] transition-all min-h-[220px]">
      {/* Header */}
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

        {/* Value and Subtitle */}
        <div className="flex items-baseline gap-2 mt-1 leading-none">
          <span className="text-2xl sm:text-3xl font-black text-black tracking-tight leading-none">
            ₹{displayTotal.toLocaleString()}
          </span>
          <span className="text-xs font-bold text-slate-800">
            {periodSubtitle}
          </span>
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="w-full h-28 sm:h-32 pt-1 my-1">
        {mounted && chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 2, right: 12, left: -4, bottom: 0 }}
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
                width={120}
                tick={{ fill: '#0F172A', fontSize: 11, fontWeight: 700 }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="revenue" radius={[0, 4, 4, 0]} barSize={14}>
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

      {/* Doctor Breakdown List */}
      <div className="pt-2 border-t border-slate-200 space-y-1.5">
        {chartData.map((doc) => (
          <div
            key={doc.name}
            className="flex items-center justify-between text-xs font-bold leading-none"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: doc.color }}
              />
              <span className="truncate text-black font-extrabold">{doc.name}</span>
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

