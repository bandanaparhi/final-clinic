'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, PlusCircle, CheckCircle, Clock, Calendar } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function ScheduleTable() {
  const { jobs, searchQuery, setIsNewJobModalOpen } = useApp();

  // Filter jobs by search query
  const filteredJobs = jobs.filter((job) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      job.client.toLowerCase().includes(query) ||
      job.location.toLowerCase().includes(query) ||
      job.service.toLowerCase().includes(query) ||
      job.team.toLowerCase().includes(query) ||
      job.status.toLowerCase().includes(query)
    );
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Completed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Completed
          </span>
        );
      case 'In Progress':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/60">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            In Progress
          </span>
        );
      case 'Scheduled':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/60">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            Scheduled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 shadow-card flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-2">
        <h2 className="text-xs font-semibold text-slate-800">
          Today&apos;s Consultation Schedule
        </h2>
        <Link
          href="/appointments"
          className="text-xs font-medium text-[#087E80] hover:text-[#06696B] flex items-center gap-1 transition-colors"
        >
          <span>View all</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Table Area */}
      <div className="overflow-x-auto min-h-[220px]">
        {filteredJobs.length === 0 ? (
          <div className="py-14 text-center flex flex-col items-center justify-center">
            <p className="text-xs text-slate-500">
              No consultations scheduled.{' '}
              <button
                onClick={() => setIsNewJobModalOpen(true)}
                className="text-[#087E80] font-semibold hover:underline inline-flex items-center gap-1 ml-1"
              >
                Book one →
              </button>
            </p>
          </div>
        ) : (
          <table className="w-full min-w-[600px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="pb-2.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Time
                </th>
                <th className="pb-2.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Patient
                </th>
                <th className="pb-2.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  OPD Cabin
                </th>
                <th className="pb-2.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Doctor / Consultant
                </th>
                <th className="pb-2.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Specialty / Procedure
                </th>
                <th className="pb-2.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-right">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredJobs.map((job) => (
                <tr
                  key={job.id}
                  className="hover:bg-slate-50/80 transition-colors group"
                >
                  {/* TIME */}
                  <td className="py-2.5 pr-3 text-slate-600 font-medium whitespace-nowrap">
                    {job.time}
                  </td>

                  {/* CLIENT */}
                  <td className="py-2.5 pr-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-[10px] shrink-0 border border-slate-200">
                        {job.clientAvatar || 'CL'}
                      </div>
                      <span className="font-semibold text-slate-800">
                        {job.client}
                      </span>
                    </div>
                  </td>

                  {/* LOCATION */}
                  <td className="py-2.5 pr-3 text-slate-500 whitespace-nowrap max-w-[160px] truncate">
                    {job.location}
                  </td>

                  {/* TEAM */}
                  <td className="py-2.5 pr-3 text-slate-600 whitespace-nowrap">
                    <span className="text-[11px] font-medium bg-slate-50 px-2 py-0.5 rounded border border-slate-200/60">
                      {job.team}
                    </span>
                  </td>

                  {/* SERVICE */}
                  <td className="py-2.5 pr-3 text-slate-700 font-medium whitespace-nowrap">
                    {job.service}
                  </td>

                  {/* STATUS */}
                  <td className="py-2.5 text-right whitespace-nowrap">
                    {getStatusBadge(job.status)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
