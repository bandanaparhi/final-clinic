'use client';

import React, { useState, useEffect } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useApp } from '@/context/AppContext';

export default function RevenueOverviewChart() {
  const { revenuePeriod, setRevenuePeriod, revenueChartData, dashboardMetrics } = useApp();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const data = (revenueChartData && revenueChartData[revenuePeriod]) || revenueChartData?.Month || [];

  const todayRev = dashboardMetrics?.today_revenue ?? 0;
  const weekRev = dashboardMetrics?.week_revenue ?? todayRev;
  const monthRev = dashboardMetrics?.month_revenue ?? todayRev;

  const periodStats = {
    Day: { value: `₹${todayRev.toLocaleString()}`, subtitle: 'today' },
    Week: { value: `₹${weekRev.toLocaleString()}`, subtitle: 'this week' },
    Month: { value: `₹${monthRev.toLocaleString()}`, subtitle: 'this month' },
  };

  const currentStat = periodStats[revenuePeriod] || periodStats.Month;

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900 text-white px-2 py-1 rounded-md text-[11px] shadow-lg border border-slate-800">
          <p className="font-semibold text-slate-200">{label}</p>
          <p className="text-teal-400 font-bold">
            ₹{payload[0].value.toLocaleString()}
          </p>
          <p className="text-slate-400 text-[9px]">
            {payload[0].payload.jobs} jobs
          </p>
        </div>
      );
    }
    return null;
  };

  // Customized dot for the last point matching reference design (orange dot at peak)
  const CustomizedDot = ({ cx, cy, index, dataLength }) => {
    if (index === dataLength - 1) {
      return (
        <g>
          <circle cx={cx} cy={cy} r={4.5} fill="#F59E0B" fillOpacity={0.25} />
          <circle cx={cx} cy={cy} r={2.5} fill="#F59E0B" stroke="#FFFFFF" strokeWidth={1.2} />
        </g>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-2.5 sm:p-3 shadow-card flex flex-col justify-between">
      {/* Top Header: Title, Value & Time Controls */}
      <div className="flex items-center justify-between flex-wrap gap-1.5 mb-1">
        <div>
          <h2 className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide leading-none">
            Clinic Revenue Overview
          </h2>
          <div className="flex items-baseline gap-1.5 mt-0.5 leading-none">
            <span className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-none">
              {currentStat.value}
            </span>
            <span className="text-[10px] text-slate-400 font-medium">
              {currentStat.subtitle}
            </span>
          </div>
        </div>

        {/* Day / Week / Month Segmented Switch */}
        <div className="bg-slate-100/90 p-0.5 rounded-lg border border-slate-200/60 flex items-center">
          {['Day', 'Week', 'Month'].map((period) => (
            <button
              key={period}
              type="button"
              onClick={() => setRevenuePeriod(period)}
              className={`px-2 py-0.5 text-[10px] font-semibold rounded-md transition-all cursor-pointer ${
                revenuePeriod === period
                  ? 'bg-white text-slate-800 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {period}
            </button>
          ))}
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="w-full h-24 sm:h-28 pt-0.5">
        {mounted ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 4, right: 6, left: -24, bottom: 0 }}
            >
              <defs>
                <linearGradient id="tealAreaGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#087E80" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#087E80" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#F1F5F9"
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#94A3B8', fontSize: 9, fontWeight: 500 }}
                dy={3}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#94A3B8', fontSize: 9 }}
                tickFormatter={(val) => `₹${val >= 1000 ? `${val / 1000}k` : val}`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#087E80"
                strokeWidth={1.8}
                fillOpacity={1}
                fill="url(#tealAreaGradient)"
                dot={({ key, ...restProps }) => (
                  <CustomizedDot
                    key={key}
                    {...restProps}
                    dataLength={data.length}
                  />
                )}
                activeDot={{
                  r: 3.5,
                  fill: '#087E80',
                  stroke: '#FFFFFF',
                  strokeWidth: 1.5,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400">
            Loading revenue data...
          </div>
        )}
      </div>
    </div>
  );
}
