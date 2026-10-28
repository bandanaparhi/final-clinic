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
        <div className="bg-slate-900 text-white px-3 py-2 rounded-lg text-xs shadow-lg border border-slate-800">
          <p className="font-semibold text-slate-200">{label}</p>
          <p className="text-teal-400 font-bold mt-0.5">
            ₹{payload[0].value.toLocaleString()}
          </p>
          <p className="text-slate-400 text-[10px] mt-0.5">
            {payload[0].payload.jobs} jobs logged
          </p>
        </div>
      );
    }
    return null;
  };

  // Customized dot for the last point matching the reference screenshot (an orange dot at the peak)
  const CustomizedDot = ({ cx, cy, index, dataLength }) => {
    if (index === dataLength - 1) {
      return (
        <g>
          <circle cx={cx} cy={cy} r={6} fill="#F59E0B" fillOpacity={0.25} />
          <circle cx={cx} cy={cy} r={3.5} fill="#F59E0B" stroke="#FFFFFF" strokeWidth={1.5} />
        </g>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-card flex flex-col justify-between">
      {/* Top Header: Title, Value & Time Controls */}
      <div className="flex items-start justify-between flex-wrap gap-3 mb-2">
        <div>
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
            Clinic Revenue Overview
          </h2>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-slate-900 tracking-tight">
              {currentStat.value}
            </span>
            <span className="text-xs text-slate-400 font-medium">
              {currentStat.subtitle}
            </span>
          </div>
        </div>

        {/* Day / Week / Month Segmented Switch */}
        <div className="bg-slate-100/90 p-0.5 rounded-lg border border-slate-200/60 flex items-center">
          {['Day', 'Week', 'Month'].map((period) => (
            <button
              key={period}
              onClick={() => setRevenuePeriod(period)}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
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
      <div className="w-full h-56 pt-2">
        {mounted ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 10, right: 12, left: -24, bottom: 0 }}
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
                tick={{ fill: '#94A3B8', fontSize: 10, fontWeight: 500 }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#94A3B8', fontSize: 10 }}
                tickFormatter={(val) => `₹${val >= 1000 ? `${val / 1000}k` : val}`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#087E80"
                strokeWidth={2.4}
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
                  r: 4.5,
                  fill: '#087E80',
                  stroke: '#FFFFFF',
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
            Loading revenue data...
          </div>
        )}
      </div>
    </div>
  );
}
