'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';
import { Clock, MapPin, Users } from 'lucide-react';
import JobStatusBadge from './JobStatusBadge';

export default function JobsCalendarView({ jobs = [] }) {
  const { setSelectedJobForDetails } = useApp();

  const timeSlots = [
    '08:00 AM',
    '09:00 AM',
    '10:00 AM',
    '11:00 AM',
    '12:00 PM',
    '01:00 PM',
    '02:00 PM',
    '03:00 PM',
    '04:00 PM',
    '05:00 PM',
  ];

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-card p-4 overflow-hidden">
      <div className="border-b border-slate-100 pb-3 mb-3 flex items-center justify-between">
        <h3 className="text-xs font-bold text-slate-800">
          Hourly Dispatch Schedule — Mon, 26 Oct 2026
        </h3>
        <span className="text-[11px] text-slate-400">
          {jobs.length} jobs scheduled
        </span>
      </div>

      <div className="divide-y divide-slate-100">
        {timeSlots.map((slot) => {
          // Match jobs whose time starts roughly with this slot hour
          const slotHour = slot.split(':')[0];
          const slotAmPm = slot.split(' ')[1];

          const matchingJobs = jobs.filter((j) => {
            if (!j.time) return false;
            return j.time.includes(slotHour) && j.time.includes(slotAmPm);
          });

          return (
            <div key={slot} className="py-2.5 flex items-start gap-4">
              <div className="w-20 shrink-0 text-slate-400 font-mono text-xs font-semibold pt-1">
                {slot}
              </div>

              <div className="flex-1 flex flex-wrap gap-2">
                {matchingJobs.length > 0 ? (
                  matchingJobs.map((job) => (
                    <div
                      key={job.id}
                      onClick={() => setSelectedJobForDetails(job)}
                      className="bg-slate-50 hover:bg-teal-50/50 border border-slate-200 hover:border-[#087E80]/40 rounded-lg p-2.5 text-xs transition-all cursor-pointer flex-1 min-w-[240px] max-w-sm"
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="font-bold text-slate-900 truncate">
                          {job.client}
                        </span>
                        <JobStatusBadge status={job.status} />
                      </div>
                      <div className="text-[11px] text-[#087E80] font-semibold truncate">
                        {job.service}
                      </div>
                      <div className="text-[10px] text-slate-500 flex items-center justify-between mt-1">
                        <span>{job.team}</span>
                        <span className="font-bold text-slate-800">{job.price}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="h-9 flex items-center text-[11px] text-slate-300 italic">
                    Open dispatch window
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
