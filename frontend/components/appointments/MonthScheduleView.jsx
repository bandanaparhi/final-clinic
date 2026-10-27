'use client';

import React from 'react';

export default function MonthScheduleView({
  selectedDate,
  appointments = [],
  onSelectDate,
  onSwitchToDayView,
}) {
  const [y, m] = selectedDate
    ? selectedDate.split('-').map(Number)
    : [2026, 10];
  const year = y;
  const month = m - 1; // 0-indexed

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();

  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const getAppointmentsForDay = (day) => {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(
      day
    ).padStart(2, '0')}`;
    return appointments.filter((a) => a.date === iso);
  };

  const handleDayClick = (day) => {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(
      day
    ).padStart(2, '0')}`;
    onSelectDate(iso);
    if (onSwitchToDayView) onSwitchToDayView();
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-card overflow-hidden">
      <div className="p-3 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
        <h3 className="font-bold text-xs text-slate-800">
          Monthly Overview (October 2026)
        </h3>
        <span className="text-[11px] text-slate-500">
          Click on any day to open its doctor schedule in Day view
        </span>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[620px]">
          {/* Weekday headers */}
          <div className="grid grid-cols-7 border-b border-slate-100 text-center py-2 text-[10px] uppercase font-bold text-slate-400 bg-slate-50/40">
            {daysOfWeek.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          {/* Month Days Grid */}
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
        {/* Empty cells before month starts */}
        {Array.from({ length: firstDay }).map((_, i) => (
          <div key={`empty-${i}`} className="min-h-[90px] bg-slate-50/30 p-2" />
        ))}

        {/* Days */}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const dayAppointments = getAppointmentsForDay(day);
          const isSelected = selectedDate === `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

          return (
            <div
              key={day}
              onClick={() => handleDayClick(day)}
              className={`min-h-[90px] p-2 hover:bg-slate-50 cursor-pointer transition-colors flex flex-col justify-between ${
                isSelected ? 'bg-teal-50/30 ring-1 ring-inset ring-[#087E80]' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    isSelected
                      ? 'bg-[#087E80] text-white shadow-xs'
                      : 'text-slate-800'
                  }`}
                >
                  {day}
                </span>

                {dayAppointments.length > 0 && (
                  <span className="text-[10px] bg-teal-50 text-[#087E80] font-bold px-1.5 py-0.2 rounded-full border border-teal-200">
                    {dayAppointments.length}
                  </span>
                )}
              </div>

              <div className="space-y-1 mt-1 overflow-hidden">
                {dayAppointments.slice(0, 2).map((a) => (
                  <div
                    key={a.id}
                    className="text-[9.5px] truncate px-1 py-0.5 rounded bg-blue-50 text-blue-700 font-medium border border-blue-100"
                  >
                    {a.startTime} · {a.patientName}
                  </div>
                ))}
                {dayAppointments.length > 2 && (
                  <div className="text-[9px] text-slate-400 font-semibold pl-1">
                    +{dayAppointments.length - 2} more
                  </div>
                )}
              </div>
            </div>
          );
        })}
          </div>
        </div>
      </div>
    </div>
  );
}
