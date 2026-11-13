'use client';

import React, { useState, useEffect } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Pill, TrendingUp } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function MedicineRevenueChart() {
  const { dashboardMetrics, revenuePeriod, setRevenuePeriod, user } = useApp();
  const roleSlug = (user?.role || '').toLowerCase();
  const [period, setPeriod] = useState('Month');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (roleSlug === 'receptionist') return null;

  const activePeriod = period || revenuePeriod || 'Month';

  const medAnalytics = dashboardMetrics?.revenue_analytics?.medicines?.[activePeriod] || {
    total: 1320,
    trend: [
      { label: 'Wk 1', revenue: 0 },
      { label: 'Wk 2', revenue: 1320 },
      { label: 'Wk 3', revenue: 1320 },
      { label: 'Wk 4', revenue: 1320 },
    ],
  };

  const totalRevenue = medAnalytics?.total ?? 0;
  const medProfit = medAnalytics?.profit ?? dashboardMetrics?.medicine_profit ?? Math.round(totalRevenue * 0.582);
  const profitMargin = medAnalytics?.margin_percent ?? dashboardMetrics?.medicine_profit_margin ?? 58.2;
  const trendData = medAnalytics?.trend || [];

  const periodSubtitle =
    activePeriod === 'Day'
      ? 'today'
      : activePeriod === 'Week'
      ? 'this week'
      : 'this month';

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900 text-white px-2.5 py-1.5 rounded-lg text-[11px] shadow-lg border border-slate-800">
          <p className="font-semibold text-slate-200">{label}</p>
          <p className="text-amber-400 font-bold mt-0.5">
            ₹{payload[0].value.toLocaleString()}
          </p>
          <p className="text-slate-400 text-[9.5px]">Pharmacy sales</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm flex flex-col justify-between h-full group/card hover:border-amber-600 transition-all min-h-[220px]">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
              <Pill className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-extrabold text-black uppercase tracking-wider leading-none truncate">
                Medicine Revenue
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

        {/* Value, Profit Created and Subtitle */}
        <div className="flex items-baseline justify-between gap-2 mt-1 leading-none">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-black tracking-tight leading-none">
              ₹{totalRevenue.toLocaleString()}
            </span>
            <span className="text-xs font-bold text-slate-800">
              {periodSubtitle}
            </span>
          </div>
          <div className="flex items-center gap-1 bg-amber-50 border border-amber-200/90 px-2 py-0.5 rounded-full text-[11px] font-black text-amber-900" title="Profit created in medicine (Gross revenue minus procurement cost)">
            <span>Profit: ₹{Math.round(medProfit).toLocaleString()}</span>
            <span className="text-amber-700 text-[9.5px] font-bold">({profitMargin}%)</span>
          </div>
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="w-full h-28 sm:h-32 pt-1 my-1">
        {mounted && trendData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={trendData}
              margin={{ top: 4, right: 6, left: -16, bottom: 0 }}
            >
              <defs>
                <linearGradient id="amberMedicineGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#0F172A', fontSize: 11, fontWeight: 700 }}
                dy={3}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#0F172A', fontSize: 11, fontWeight: 700 }}
                tickFormatter={(val) => `₹${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#D97706"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#amberMedicineGradient)"
                dot={false}
                activeDot={{
                  r: 4.5,
                  fill: '#D97706',
                  stroke: '#FFFFFF',
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs font-bold text-slate-600">
            No pharmacy sales recorded.
          </div>
        )}
      </div>

      {/* Summary Footer with Retail & Profit Created */}
      <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-bold leading-none">
        <span className="flex items-center gap-1.5 text-amber-800">
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Sales: ₹{totalRevenue.toLocaleString()}</span>
        </span>
        <span className="font-mono text-emerald-800 font-extrabold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/80 text-[11px]" title="Gross profit created on pharmacy medicines">
          Profit Created: ₹{Math.round(medProfit).toLocaleString()}
        </span>
      </div>
    </div>
  );
}

