'use client';

import React from 'react';
import { hourColumns } from '@/data/mockAvailability';
import DoctorScheduleRow from './DoctorScheduleRow';

export default function DoctorScheduleGrid({
  doctors = [],
  appointments = [],
  selectedDate,
  onSelectAppointment,
  onBookSlot,
  onManageAvailability,
}) {
  // Format date display (e.g. Mon, 26 Oct 2026)
  const formatHeaderDate = (isoDate) => {
    if (!isoDate) return 'Mon, 26 Oct 2026';
    const d = new Date(isoDate);
    if (isNaN(d.getTime())) return 'Mon, 26 Oct 2026';
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    return `${dayNames[d.getDay()]}, ${d.getDate()} ${monthNames[d.getMonth()]} ${d.getFullYear()}`;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-card overflow-hidden">
      {/* Date Header centered above the grid matching the screenshot */}
      <div className="py-2.5 px-4 text-center border-b border-slate-100 bg-white">
        <h2 className="font-bold text-xs text-slate-800 tracking-wide">
          {formatHeaderDate(selectedDate)}
        </h2>
      </div>

      {/* Horizontally scrollable calendar container */}
      <div className="overflow-x-auto relative">
        {/* Timeline Header Row */}
        <div className="flex border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600 sticky top-0 z-20">
          {/* Doctor Column Header */}
          <div className="w-[180px] sm:w-[190px] shrink-0 p-2.5 px-3 border-r border-slate-200 bg-slate-50/90 sticky left-0 z-20 font-bold text-slate-800 text-xs">
            Doctors
          </div>

          {/* Hourly Column Headers */}
          <div className="flex-1 flex min-w-[900px] relative">
            {hourColumns.map((hour) => (
              <div
                key={hour}
                className="w-[100px] sm:w-[110px] shrink-0 py-2.5 px-2 text-center border-r border-slate-200 text-slate-400 font-mono text-[10px]"
              >
                {hour}
              </div>
            ))}

            {/* Current Time Indicator Red Marker at 11:30 AM (Exact screenshot recreation!) */}
            <div
              className="absolute top-0 bottom-0 pointer-events-none z-30 flex flex-col items-center"
              style={{ left: 'calc(180px + 275px)', transform: 'translateX(-50%)' }}
            >
              <div className="bg-rose-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full shadow-xs mb-0.5">
                11:30 AM
              </div>
              <div className="w-px h-full border-l-2 border-dashed border-rose-400/80" />
            </div>
          </div>
        </div>

        {/* Doctor Rows */}
        <div className="divide-y divide-slate-100 relative">
          {doctors.map((doctor) => (
            <DoctorScheduleRow
              key={doctor.id}
              doctor={doctor}
              appointments={appointments}
              onSelectAppointment={onSelectAppointment}
              onBookSlot={onBookSlot}
              onManageAvailability={onManageAvailability}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
