'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';
import { Clock, MapPin, Users, DollarSign, MoreHorizontal } from 'lucide-react';
import JobStatusBadge from './JobStatusBadge';

export default function JobsBoardView({ jobs = [] }) {
  const { setSelectedJobForDetails, setSelectedJobForEdit, updateJob } = useApp();

  const columns = [
    { title: 'Scheduled & Confirmed', statuses: ['Scheduled', 'Confirmed'], color: 'border-blue-400' },
    { title: 'In Progress', statuses: ['In Progress'], color: 'border-amber-400' },
    { title: 'Awaiting Inspection', statuses: ['Awaiting Inspection'], color: 'border-purple-400' },
    { title: 'Completed', statuses: ['Completed'], color: 'border-emerald-400' },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {columns.map((col) => {
        const colJobs = jobs.filter((j) => col.statuses.includes(j.status));

        return (
          <div
            key={col.title}
            className="bg-slate-100/70 rounded-xl p-3 border border-slate-200/80 flex flex-col min-h-[480px]"
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full border-2 ${col.color}`} />
                <span>{col.title}</span>
              </span>
              <span className="text-[10px] bg-white border border-slate-200 font-bold px-1.5 py-0.5 rounded text-slate-600">
                {colJobs.length}
              </span>
            </div>

            <div className="space-y-2.5 flex-1 overflow-y-auto">
              {colJobs.map((job) => (
                <div
                  key={job.id}
                  onClick={() => setSelectedJobForDetails(job)}
                  className="bg-white rounded-lg p-3 border border-slate-200 shadow-2xs hover:shadow-xs hover:border-slate-300 transition-all cursor-pointer group"
                >
                  <div className="flex items-start justify-between gap-1 mb-1.5">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-6 h-6 rounded-full ${
                          job.avatarBg || 'bg-teal-600'
                        } text-white flex items-center justify-center font-bold text-[10px] shrink-0`}
                      >
                        {job.avatar}
                      </div>
                      <div>
                        <div className="font-bold text-xs text-slate-900 group-hover:text-[#087E80] transition-colors leading-tight">
                          {job.client}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {job.token} · {job.id}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-slate-900">
                      {job.price}
                    </span>
                  </div>

                  <div className="text-[11px] font-semibold text-slate-700 mb-2 truncate">
                    {job.service}
                  </div>

                  <div className="space-y-1 text-[10px] text-slate-500 border-t border-slate-100 pt-2">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <span>{job.formattedDateTime}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Users className="w-3 h-3 text-slate-400" />
                      <span className="truncate">{job.team}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      <span className="truncate">{job.location}</span>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between">
                    <JobStatusBadge status={job.status} />
                    <span className={`text-[10px] font-bold ${
                      job.paymentStatus === 'Paid' ? 'text-emerald-600' : 'text-rose-500'
                    }`}>
                      {job.paymentStatus}
                    </span>
                  </div>
                </div>
              ))}

              {colJobs.length === 0 && (
                <div className="h-32 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                  No jobs in this stage
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
