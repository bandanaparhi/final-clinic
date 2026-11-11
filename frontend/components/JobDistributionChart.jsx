'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { Plus } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function JobDistributionChart() {
  const { jobs, setIsNewJobModalOpen } = useApp();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Calculate distributions from data (Completed and Scheduled only)
  const completedCount = jobs.filter((j) => j.status === 'Completed').length;
  const scheduledCount = jobs.filter((j) => j.status === 'Scheduled').length;
  const totalJobs = completedCount + scheduledCount;

  const data = [
    {
      name: 'Completed',
      value: completedCount,
      percentage: totalJobs > 0 ? `${Math.round((completedCount / totalJobs) * 100)}%` : '0%',
      color: '#087E80',
      href: '/appointments?view=list&status=Completed',
    },
    {
      name: 'Scheduled',
      value: scheduledCount,
      percentage: totalJobs > 0 ? `${Math.round((scheduledCount / totalJobs) * 100)}%` : '0%',
      color: '#3B82F6',
      href: '/appointments?view=list&status=Scheduled',
    },
  ];

  const chartData = totalJobs > 0 ? data : [{ name: 'None', value: 1, color: '#E2E8F0' }];

  return (
    <div className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm group/card hover:border-[#087E80] transition-all h-full flex flex-col justify-between min-h-[140px]">
      <div className="flex items-center justify-between gap-3 h-full">
        {/* Component 1 (Image 1): Consultation Distribution List & Booking */}
        <div className="flex-1 min-w-0 flex flex-col justify-between space-y-1.5">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#087E80] inline-block shrink-0" />
              <h2 className="text-xs sm:text-sm font-extrabold text-black leading-tight truncate">
                Consultation Distribution
              </h2>
            </div>
            <p className="text-xs font-semibold text-slate-800 mt-0.5 leading-none">
              This month · by status
            </p>
          </div>

          <div className="space-y-1.5 pt-0.5">
            {data.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                className="flex items-center justify-between text-xs font-bold bg-white hover:bg-slate-100 border border-slate-300 rounded-lg px-2.5 py-1 transition-colors group/item shadow-2xs"
                title={`Filter appointments by ${item.name}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-black font-extrabold group-hover/item:text-[#087E80] transition-colors truncate">
                    {item.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 ml-1">
                  <span className="font-black text-black text-xs">
                    {item.percentage}
                  </span>
                  <span className="text-slate-800 text-xs font-semibold">
                    ({item.value})
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => setIsNewJobModalOpen(true)}
              className="w-full py-1.5 px-2.5 rounded-lg border border-slate-300 hover:border-[#087E80] hover:bg-teal-50 text-xs font-bold text-black hover:text-[#087E80] flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5 text-[#087E80]" />
              <span className="truncate">Book Consultation</span>
            </button>
          </div>
        </div>

        {/* Component 2 (Image 2): Doughnut Chart with Center Count */}
        <Link
          href="/appointments?view=list"
          className="relative shrink-0 w-24 sm:w-28 h-24 sm:h-28 flex items-center justify-center cursor-pointer group/chart"
          title="Click to view appointment list"
        >
          {mounted ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={30}
                  outerRadius={46}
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
            <div className="w-16 h-16 rounded-full border-4 border-slate-200 flex items-center justify-center" />
          )}

          {/* Center Total Count Overlay */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none group-hover/chart:scale-105 transition-transform">
            <span className="text-2xl font-black text-black leading-none">
              {totalJobs}
            </span>
            <span className="text-xs text-slate-900 font-bold mt-0.5 leading-none">
              visits
            </span>
          </div>
        </Link>
      </div>
    </div>
  );
}
