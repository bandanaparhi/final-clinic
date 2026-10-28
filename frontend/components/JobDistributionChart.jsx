'use client';

import React, { useState, useEffect } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { useApp } from '@/context/AppContext';

export default function JobDistributionChart() {
  const { jobs } = useApp();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Calculate distributions from data
  const completedCount = jobs.filter((j) => j.status === 'Completed').length;
  const inProgressCount = jobs.filter((j) => j.status === 'In Progress').length;
  const scheduledCount = jobs.filter((j) => j.status === 'Scheduled').length;
  const totalJobs = completedCount + inProgressCount + scheduledCount;

  const data = [
    {
      name: 'Completed',
      value: completedCount,
      percentage: totalJobs > 0 ? `${Math.round((completedCount / totalJobs) * 100)}%` : '0%',
      color: '#087E80',
    },
    {
      name: 'In Progress',
      value: inProgressCount,
      percentage: totalJobs > 0 ? `${Math.round((inProgressCount / totalJobs) * 100)}%` : '0%',
      color: '#F59E0B',
    },
    {
      name: 'Scheduled',
      value: scheduledCount,
      percentage: totalJobs > 0 ? `${Math.round((scheduledCount / totalJobs) * 100)}%` : '0%',
      color: '#3B82F6',
    },
  ];

  const chartData = totalJobs > 0 ? data : [{ name: 'None', value: 1, color: '#E2E8F0' }];

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-card flex flex-col justify-between">
      {/* Header */}
      <div>
        <h2 className="text-xs font-semibold text-slate-800">
          Consultation Distribution
        </h2>
        <p className="text-[11px] text-slate-400 mt-0.5">
          This month · by status
        </p>
      </div>

      {/* Doughnut Chart Canvas with Center Text */}
      <div className="relative w-full h-36 flex items-center justify-center my-2">
        {mounted ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={48}
                outerRadius={68}
                paddingAngle={totalJobs > 0 ? 3 : 0}
                dataKey="value"
                stroke="none"
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="w-28 h-28 rounded-full border-8 border-slate-100 flex items-center justify-center" />
        )}

        {/* Center Total Count Overlay */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-xl font-bold text-slate-900 leading-none">
            {totalJobs}
          </span>
          <span className="text-[10px] text-slate-400 font-medium mt-0.5">
            visits
          </span>
        </div>
      </div>

      {/* Legend Rows matching screenshot exactly */}
      <div className="space-y-2 pt-2 border-t border-slate-100">
        {data.map((item) => (
          <div
            key={item.name}
            className="flex items-center justify-between text-xs font-medium text-slate-600"
          >
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-slate-700">{item.name}</span>
            </div>
            <span className="font-semibold text-slate-900 text-xs">
              {item.percentage}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
