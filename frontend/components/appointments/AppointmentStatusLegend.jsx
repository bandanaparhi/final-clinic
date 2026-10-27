'use client';

import React from 'react';
import { appointmentStatusColors } from '@/data/mockAvailability';

export default function AppointmentStatusLegend({
  activeStatusFilter = 'All',
  onSelectStatus,
}) {
  const statuses = [
    { name: 'Scheduled', color: 'bg-blue-500' },
    { name: 'In Consultation', color: 'bg-purple-500' },
    { name: 'Completed', color: 'bg-emerald-500' },
    { name: 'Cancelled', color: 'bg-amber-500' },
    { name: 'No Show', color: 'bg-rose-500' },
  ];

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card space-y-2.5">
      <h3 className="font-bold text-xs text-slate-900">Appointment Status</h3>

      <div className="grid grid-cols-2 gap-2 text-[11px]">
        {statuses.map((item) => (
          <div
            key={item.name}
            onClick={() => onSelectStatus && onSelectStatus(item.name)}
            className="flex items-center gap-1.5 text-slate-700 hover:text-slate-900 cursor-pointer select-none"
          >
            <span className={`w-2 h-2 rounded-full ${item.color} shrink-0`} />
            <span className="truncate">{item.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
