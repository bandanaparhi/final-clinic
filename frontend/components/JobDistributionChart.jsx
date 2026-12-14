'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { Plus, ArrowRight, PieChart as PieChartIcon } from 'lucide-react';
import { useClinicData } from '@/context/AppContext';
import { getLocalTodayDate } from '@/services/api';

export default function JobDistributionChart({ compact = false }) {
  const { jobs = [], dashboardMetrics } = useClinicData();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // This month's appointments, from the loaded list (or the server's counts before it arrives).
  const month = getLocalTodayDate().slice(0, 7);
  const monthJobs = (jobs || []).filter((j) => String(j.date || '').startsWith(month));
  const completedCount = jobs?.length
    ? monthJobs.filter((j) => j.status === 'Completed').length
    : (dashboardMetrics?.month_completed_appointments ?? 0);
  const scheduledCount = jobs?.length
    ? monthJobs.filter((j) => ['Scheduled', 'In Progress', 'In Consultation'].includes(j.status)).length
    : (dashboardMetrics?.month_scheduled_appointments ?? 0);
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

  // Compact Mode (for smaller row slots)
  if (compact) {
    return (
      <div className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm group/card hover:border-[#087E80] transition-all h-full flex flex-col justify-between min-h-[140px]">
        <div className="flex items-center justify-between gap-3 h-full">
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
              <Link
                href="/appointments/new"
                className="w-full py-1.5 px-2.5 rounded-lg border border-slate-300 hover:border-[#087E80] hover:bg-teal-50 text-xs font-bold text-black hover:text-[#087E80] flex items-center justify-center gap-1.5 transition-all shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5 text-[#087E80]" />
                <span className="truncate">Book Consultation</span>
              </Link>
            </div>
          </div>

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

  // Full Row 3 Card Mode (replacing Upcoming Activities)
  return (
    <div className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm group/card hover:border-[#087E80] transition-all h-full flex flex-col justify-between min-h-[340px]">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-slate-200 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-teal-100 border border-teal-300 flex items-center justify-center text-[#087E80] shrink-0">
              <PieChartIcon className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-black text-black leading-tight truncate">
                Consultation Distribution
              </h2>
              <p className="text-xs font-bold text-slate-800 mt-0.5 leading-tight truncate">
                This month · by status
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-black text-black bg-slate-200 border border-slate-300 px-2 py-0.5 rounded leading-none">
              {totalJobs} visits
            </span>
            <Link
              href="/appointments?view=list"
              className="text-xs font-bold text-[#087E80] hover:text-[#066567] flex items-center gap-1 hover:underline"
              title="View all appointments"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Doughnut Chart */}
        <div className="flex items-center justify-center my-3">
          <Link
            href="/appointments?view=list"
            className="relative w-36 h-36 flex items-center justify-center cursor-pointer group/chart"
            title="Click to view appointment list"
          >
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={42}
                    outerRadius={62}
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
              <div className="w-24 h-24 rounded-full border-4 border-slate-200 flex items-center justify-center" />
            )}

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none group-hover/chart:scale-105 transition-transform">
              <span className="text-3xl font-black text-black leading-none">
                {totalJobs}
              </span>
              <span className="text-xs text-slate-900 font-bold mt-1 leading-none">
                visits
              </span>
            </div>
          </Link>
        </div>

        {/* Breakdown Legend Items */}
        <div className="space-y-2 pt-1">
          {data.map((item) => (
            <Link
              key={item.name}
              href={item.href}
              className="flex items-center justify-between text-xs font-bold bg-white hover:bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 transition-colors group/item shadow-2xs"
              title={`Filter appointments by ${item.name}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-black font-extrabold group-hover/item:text-[#087E80] transition-colors truncate">
                  {item.name} Consultations
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-1">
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
      </div>

      {/* Booking CTA Button */}
      <div className="pt-3 border-t border-slate-100">
        <Link
          href="/appointments/new"
          className="w-full py-2 px-3 rounded-xl border border-slate-300 hover:border-[#087E80] hover:bg-teal-50 text-xs font-bold text-black hover:text-[#087E80] flex items-center justify-center gap-1.5 transition-all shadow-2xs"
        >
          <Plus className="w-4 h-4 text-[#087E80] stroke-[2.5]" />
          <span className="font-extrabold truncate">Book Consultation</span>
        </Link>
      </div>
    </div>
  );
}
