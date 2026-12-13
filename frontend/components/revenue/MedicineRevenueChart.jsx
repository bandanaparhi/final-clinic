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
import { Pill, TrendingUp, Coins } from 'lucide-react';
import { useAuth, useUI, useClinicData } from '@/context/AppContext';

// Profit with its sign: a loss shows as −₹, never "+₹-".
const signedRupees = (v) => {
  const n = Math.round(Number(v) || 0);
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}₹${Math.abs(n).toLocaleString()}`;
};

export default function MedicineRevenueChart() {
  const { user } = useAuth();
  const { revenuePeriod, setRevenuePeriod } = useUI();
  const { dashboardMetrics, invoices = [] } = useClinicData();
  const roleSlug = (user?.role || '').toLowerCase();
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

  if (roleSlug === 'receptionist') return null;

  const activePeriod = period || revenuePeriod || 'Month';

  const defaultDayTrend = [
    { label: '08 AM', revenue: 0 },
    { label: '10 AM', revenue: 0 },
    { label: '12 PM', revenue: 0 },
    { label: '02 PM', revenue: 0 },
    { label: '04 PM', revenue: 0 },
    { label: 'Now', revenue: 0 },
  ];
  const defaultWeekTrend = [
    { label: 'Mon', revenue: 0 },
    { label: 'Tue', revenue: 0 },
    { label: 'Wed', revenue: 0 },
    { label: 'Thu', revenue: 0 },
    { label: 'Fri', revenue: 0 },
    { label: 'Sat', revenue: 0 },
    { label: 'Sun', revenue: 0 },
  ];
  const defaultMonthTrend = [
    { label: 'Wk 1', revenue: 0 },
    { label: 'Wk 2', revenue: 0 },
    { label: 'Wk 3', revenue: 0 },
    { label: 'Wk 4', revenue: 0 },
  ];

  const defaultTrendMap = {
    Day: defaultDayTrend,
    Week: defaultWeekTrend,
    Month: defaultMonthTrend,
  };


  // Extract structured metrics for each period (Day, Week, Month)
  const dayStats = dashboardMetrics?.revenue_analytics?.medicines?.Day || {
    total: dashboardMetrics?.today_medicine_revenue ?? 0,
    units_sold: dashboardMetrics?.today_medicine_units_sold ?? 0,
    cost: dashboardMetrics?.today_medicine_cost ?? 0,
    profit: dashboardMetrics?.today_medicine_profit ?? 0,
    margin_percent: dashboardMetrics?.today_medicine_margin ?? 0,
    items: dashboardMetrics?.today_medicine_items ?? [],
    trend: defaultDayTrend,
  };

  const weekStats = dashboardMetrics?.revenue_analytics?.medicines?.Week || {
    total: dashboardMetrics?.week_medicine_revenue ?? 0,
    units_sold: dashboardMetrics?.week_medicine_units_sold ?? 0,
    cost: dashboardMetrics?.week_medicine_cost ?? 0,
    profit: dashboardMetrics?.week_medicine_profit ?? 0,
    margin_percent: dashboardMetrics?.week_medicine_margin ?? 0,
    items: dashboardMetrics?.week_medicine_items ?? [],
    trend: defaultWeekTrend,
  };

  const monthStats = dashboardMetrics?.revenue_analytics?.medicines?.Month || {
    total: dashboardMetrics?.month_medicine_revenue ?? dashboardMetrics?.medicine_revenue ?? 0,
    units_sold: dashboardMetrics?.month_medicine_units_sold ?? 0,
    cost: dashboardMetrics?.month_medicine_cost ?? dashboardMetrics?.medicine_cost ?? 0,
    profit: dashboardMetrics?.month_medicine_profit ?? dashboardMetrics?.medicine_profit ?? 0,
    margin_percent: dashboardMetrics?.month_medicine_margin ?? dashboardMetrics?.medicine_profit_margin ?? 0,
    items: dashboardMetrics?.month_medicine_items ?? [],
    trend: defaultMonthTrend,
  };

  // No substitution: a period with no medicine sales shows ₹0. (This used to replace an
  // empty week/month with all-time sales and an assumed 17.6% margin.)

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
  const currentItems = currentStats?.items || [];
  const trendData = (currentStats?.trend && currentStats.trend.length > 0)
    ? currentStats.trend
    : (defaultTrendMap[activePeriod] || defaultMonthTrend);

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
            <span>Profit: {signedRupees(currentProfit)}</span>
            <span className="text-amber-700 text-[9.5px] font-bold">({currentMargin}%)</span>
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
        ) : null}
      </div>

      {/* Top Dispensed Medicines Breakdown List */}
      <div className="pt-2 border-t border-slate-200 space-y-1.5">
        {currentItems && currentItems.length > 0 ? (
          currentItems.slice(0, 2).map((med, index) => (
            <div
              key={med.name || index}
              className="flex items-center justify-between text-xs font-bold leading-none"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                <span className="truncate text-black font-extrabold">{med.name}</span>
                <span className="text-[10px] font-semibold text-slate-500 truncate">
                  ({med.units_sold} sold)
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 ml-1 font-mono">
                <span className="font-black text-black">₹{Math.round(med.revenue).toLocaleString()}</span>
                <span className={`text-[10px] font-black px-1 py-0.5 rounded border ${med.profit < 0 ? 'text-rose-700 bg-rose-50 border-rose-200/70' : med.profit > 0 ? 'text-emerald-700 bg-emerald-50 border-emerald-200/70' : 'text-slate-700 bg-slate-50 border-slate-200'}`}>
                  {signedRupees(med.profit)}
                </span>
              </div>
            </div>
          ))
        ) : (
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400 leading-none py-1">
            <span>No dispensed medicines yet</span>
            <span className="font-mono">₹0</span>
          </div>
        )}
      </div>

      {/* Summary Footer with Retail & Profit Created */}
      <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-bold leading-none">
        <span className="flex items-center gap-1.5 text-amber-900 truncate">
          <TrendingUp className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{periodLabel}: <strong>{currentUnitsSold} units sold</strong> (₹{Math.round(currentRevenue).toLocaleString()} sales)</span>
        </span>
        <span
          className="font-mono text-emerald-800 font-extrabold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/80 text-[11px] shrink-0"
          title={`Net profit earned from selling medicines for ${periodSubtitle} (Gross sales: ₹${Math.round(currentRevenue).toLocaleString()} minus procurement cost: ₹${Math.round(currentCost).toLocaleString()})`}
        >
          {periodLabel} Profit: {signedRupees(currentProfit)} ({currentMargin}%)
        </span>
      </div>
    </div>
  );
}
