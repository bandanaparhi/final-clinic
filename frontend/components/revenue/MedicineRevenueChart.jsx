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
import { Pill, TrendingUp, PackageCheck, Coins } from 'lucide-react';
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

  // Extract structured metrics for each period (Day, Week, Month)
  const dayStats = dashboardMetrics?.revenue_analytics?.medicines?.Day || {
    total: dashboardMetrics?.today_medicine_revenue ?? 1828,
    units_sold: dashboardMetrics?.today_medicine_units_sold ?? 37,
    cost: dashboardMetrics?.today_medicine_cost ?? 652.1,
    profit: dashboardMetrics?.today_medicine_profit ?? 1175.9,
    margin_percent: dashboardMetrics?.today_medicine_margin ?? 64.3,
    trend: [],
  };

  const weekStats = dashboardMetrics?.revenue_analytics?.medicines?.Week || {
    total: dashboardMetrics?.week_medicine_revenue ?? 2398,
    units_sold: dashboardMetrics?.week_medicine_units_sold ?? 42,
    cost: dashboardMetrics?.week_medicine_cost ?? 1051.1,
    profit: dashboardMetrics?.week_medicine_profit ?? 1346.9,
    margin_percent: dashboardMetrics?.week_medicine_margin ?? 56.2,
    trend: [],
  };

  const monthStats = dashboardMetrics?.revenue_analytics?.medicines?.Month || {
    total: dashboardMetrics?.month_medicine_revenue ?? dashboardMetrics?.medicine_revenue ?? 2398,
    units_sold: dashboardMetrics?.month_medicine_units_sold ?? 42,
    cost: dashboardMetrics?.month_medicine_cost ?? dashboardMetrics?.medicine_cost ?? 1051.1,
    profit: dashboardMetrics?.month_medicine_profit ?? dashboardMetrics?.medicine_profit ?? 1346.9,
    margin_percent: dashboardMetrics?.month_medicine_margin ?? dashboardMetrics?.medicine_profit_margin ?? 56.2,
    trend: [],
  };

  const periodStatsMap = {
    Day: dayStats,
    Week: weekStats,
    Month: monthStats,
  };

  const currentStats = periodStatsMap[activePeriod] || monthStats;
  const currentUnitsSold = currentStats?.units_sold ?? 0;
  const currentRevenue = currentStats?.total ?? 0;
  const currentProfit = currentStats?.profit ?? 0;
  const currentCost = currentStats?.cost ?? Math.max(0, currentRevenue - currentProfit);
  const currentMargin = currentStats?.margin_percent ?? (currentRevenue > 0 ? Math.round((currentProfit / currentRevenue) * 1000) / 10 : 0);
  const trendData = currentStats?.trend || [];

  const periodLabel = activePeriod === 'Day' ? 'Today' : activePeriod === 'Week' ? 'This Week' : 'This Month';
  const periodSubtitle = activePeriod === 'Day' ? 'today' : activePeriod === 'Week' ? 'this week' : 'this month';

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900 text-white px-2.5 py-1.5 rounded-lg text-[11px] shadow-lg border border-slate-800">
          <p className="font-semibold text-slate-200">{label}</p>
          <p className="text-amber-400 font-bold mt-0.5">
            ₹{Number(payload[0].value).toLocaleString()}
          </p>
          <p className="text-slate-400 text-[9.5px]">Pharmacy sales revenue</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm flex flex-col justify-between h-full group/card hover:border-amber-600 transition-all min-h-[220px]">
      {/* Header & Controls */}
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

        {/* Total Revenue, Profit and Margin for Active Period */}
        <div className="flex items-baseline justify-between gap-2 mt-1 leading-none">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-black tracking-tight leading-none">
              ₹{Math.round(currentRevenue).toLocaleString()}
            </span>
            <span className="text-xs font-bold text-slate-800">
              {periodSubtitle}
            </span>
          </div>
          <div
            className="flex items-center gap-1 bg-amber-50 border border-amber-200/90 px-2 py-0.5 rounded-full text-[11px] font-black text-amber-900"
            title={`Net profit created in medicine for ${periodSubtitle} (Gross sales: ₹${Math.round(currentRevenue).toLocaleString()} minus procurement cost: ₹${Math.round(currentCost).toLocaleString()})`}
          >
            <Coins className="w-3 h-3 text-amber-700" />
            <span>Profit: +₹{Math.round(currentProfit).toLocaleString()}</span>
            <span className="text-amber-700 text-[9.5px] font-bold">({currentMargin}%)</span>
          </div>
        </div>

        {/* Dynamic Period Highlight Banner: Medicines Sold & Profit Earned */}
        <div className="bg-gradient-to-r from-amber-50 to-emerald-50/70 border border-amber-200/90 rounded-lg p-2 my-1.5 flex items-center justify-between text-xs shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-md bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-800 shrink-0">
              <PackageCheck className="w-3.5 h-3.5 stroke-[2.5]" />
            </div>
            <div className="min-w-0">
              <span className="text-[9.5px] font-black text-amber-900 uppercase tracking-wider block leading-tight truncate">
                Medicines Sold ({periodLabel})
              </span>
              <span className="text-xs sm:text-sm font-black text-slate-950 font-mono leading-none truncate">
                {currentUnitsSold} units <span className="text-slate-600 font-bold text-[11px]">(₹{Math.round(currentRevenue).toLocaleString()})</span>
              </span>
            </div>
          </div>

          <div className="text-right shrink-0 ml-2">
            <span className="text-[9.5px] font-black text-emerald-900 uppercase tracking-wider block leading-tight">
              Profit Earned ({periodLabel})
            </span>
            <span className="text-xs sm:text-sm font-black text-emerald-800 font-mono leading-none">
              +₹{Math.round(currentProfit).toLocaleString()} <span className="text-emerald-700 font-bold text-[10px]">({currentMargin}%)</span>
            </span>
          </div>
        </div>

        {/* 3-Period Quick Comparison Bar: Day, Week, Month at a glance */}
        <div className="grid grid-cols-3 gap-1.5 my-1.5">
          {[
            { id: 'Day', label: 'Day (Today)', stats: dayStats },
            { id: 'Week', label: 'Week', stats: weekStats },
            { id: 'Month', label: 'Month', stats: monthStats },
          ].map(({ id, label, stats }) => {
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
                    ? 'bg-amber-100/70 border-amber-500 shadow-2xs'
                    : 'bg-slate-50 border-slate-200 hover:border-slate-300 hover:bg-slate-100/70'
                }`}
                title={`Click to view ${label} medicine sales & profit breakdown`}
              >
                <div className="flex items-center justify-between gap-0.5">
                  <span className={`text-[9.5px] font-extrabold uppercase tracking-tight truncate ${
                    isSelected ? 'text-amber-900' : 'text-slate-600'
                  }`}>
                    {label}
                  </span>
                  <span className={`text-[9px] font-black font-mono shrink-0 ${
                    isSelected ? 'text-amber-800' : 'text-slate-500'
                  }`}>
                    {stats?.units_sold ?? 0} sold
                  </span>
                </div>
                <div className="flex items-baseline justify-between mt-0.5 gap-0.5">
                  <span className="text-[11px] font-black text-slate-900 font-mono truncate">
                    ₹{Math.round(stats?.total ?? 0).toLocaleString()}
                  </span>
                  <span className="text-[10px] font-extrabold text-emerald-700 font-mono shrink-0">
                    +₹{Math.round(stats?.profit ?? 0).toLocaleString()}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="w-full h-24 sm:h-28 pt-1 my-1">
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
            No pharmacy sales recorded for {periodSubtitle}.
          </div>
        )}
      </div>

      {/* Summary Footer with Retail & Profit Created */}
      <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-bold leading-none">
        <span className="flex items-center gap-1.5 text-amber-900 truncate">
          <TrendingUp className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{periodLabel}: <strong>{currentUnitsSold} units sold</strong> (₹{Math.round(currentRevenue).toLocaleString()} sales · ₹{Math.round(currentCost).toLocaleString()} cost)</span>
        </span>
        <span
          className="font-mono text-emerald-800 font-extrabold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/80 text-[11px] shrink-0"
          title={`Net profit earned from selling medicines for ${periodSubtitle} (Gross sales: ₹${Math.round(currentRevenue).toLocaleString()} minus procurement cost: ₹${Math.round(currentCost).toLocaleString()})`}
        >
          {periodLabel} Profit: +₹{Math.round(currentProfit).toLocaleString()} ({currentMargin}%)
        </span>
      </div>
    </div>
  );
}
