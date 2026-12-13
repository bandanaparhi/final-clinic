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
import { Activity, Layers } from 'lucide-react';
import { useUI, useClinicData } from '@/context/AppContext';

const COLORS = ['#0D9488', '#6366F1', '#EC4899', '#3B82F6', '#F59E0B'];

export default function ServiceRevenueChart() {
  const { revenuePeriod, setRevenuePeriod } = useUI();
  const { dashboardMetrics } = useClinicData();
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

  const srvAnalytics = dashboardMetrics?.revenue_analytics?.services?.[activePeriod] || {
    total: 0,
    services: [],
  };

  const totalRevenue = srvAnalytics?.total ?? 0;
  const rawServices = srvAnalytics?.services || [];

  const chartData = rawServices.map((srv, idx) => {
    const share = totalRevenue > 0 ? Math.round((srv.revenue / totalRevenue) * 100) : 0;
    return {
      name: srv.name,
      revenue: srv.revenue,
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
            {item.share} of clinical services
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm flex flex-col justify-between h-full group/card hover:border-teal-600 transition-all min-h-[220px]">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shrink-0">
              <Activity className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-extrabold text-black uppercase tracking-wider leading-none truncate">
                Clinic Services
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
            ₹{totalRevenue.toLocaleString()}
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
              margin={{ top: 2, right: 12, left: -10, bottom: 0 }}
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
                dataKey="name"
                axisLine={false}
                tickLine={false}
                width={86}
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
            No service revenue recorded.
          </div>
        )}
      </div>

      {/* Services Breakdown List */}
      <div className="pt-2 border-t border-slate-200 space-y-1.5">
        {chartData && chartData.length > 0 ? (
          chartData.slice(0, 2).map((srv) => (
            <div
              key={srv.name}
              className="flex items-center justify-between text-xs font-bold leading-none"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: srv.color }}
                />
                <span className="truncate text-black font-extrabold">{srv.name}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 ml-1 font-mono">
                <span className="font-black text-black">₹{srv.revenue.toLocaleString()}</span>
                <span className="text-slate-800 text-xs font-bold">({srv.share})</span>
              </div>
            </div>
          ))
        ) : (
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400 leading-none py-1">
            <span>No clinical services recorded yet</span>
            <span className="font-mono">₹0</span>
          </div>
        )}
      </div>
    </div>
  );
}

