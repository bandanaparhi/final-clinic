'use client';

import React from 'react';
import AppointmentBlock from './AppointmentBlock';
import { getLocalTodayDate } from '@/services/api';

export default function WeekScheduleView({
  selectedDate,
  appointments = [],
  doctors = [],
  onSelectAppointment,
  onSelectDate,
}) {
  // Get 7 days starting from Monday of the selected date's week
  const curr = new Date(selectedDate || getLocalTodayDate());
  const day = curr.getDay();
  // Adjust so Monday is first day of week
  const diff = curr.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(curr.setDate(diff));

  const weekDays = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dayNum = String(d.getDate()).padStart(2, '0');
    const iso = `${y}-${m}-${dayNum}`;
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return {
      date: iso,
      dayName: dayNames[i],
      dayNumber: d.getDate(),
      monthName: d.toLocaleString('en-US', { month: 'short' }),
      isCurrentSelected: iso === selectedDate,
    };
  });

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-card overflow-hidden">
      <div className="p-3 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
        <h3 className="font-bold text-xs text-slate-800">
          Week View ({weekDays[0].dayName}, {weekDays[0].dayNumber} {weekDays[0].monthName} to {weekDays[6].dayName}, {weekDays[6].dayNumber} {weekDays[6].monthName})
        </h3>
        <span className="text-[11px] text-slate-500">
          Click any date column to drill into that day
        </span>
      </div>

      <div className="overflow-x-auto">
        <div className="grid grid-cols-7 divide-x divide-slate-100 min-w-[700px]">
        {weekDays.map((col) => {
          const dayAppointments = appointments.filter((a) => a.date === col.date);

          return (
            <div
              key={col.date}
              className={`p-2 flex flex-col min-h-[420px] transition-colors ${
                col.isCurrentSelected ? 'bg-teal-50/20' : 'bg-white'
              }`}
            >
              {/* Day Header */}
              <div
                onClick={() => onSelectDate(col.date)}
                className={`p-2 rounded-lg text-center cursor-pointer mb-2 transition-all ${
                  col.isCurrentSelected
                    ? 'bg-[#087E80] text-white shadow-xs'
                    : 'hover:bg-slate-100 text-slate-700'
                }`}
              >
                <div className="text-[10px] uppercase font-bold tracking-wider">
                  {col.dayName}
                </div>
                <div className="text-base font-bold leading-tight">
                  {col.dayNumber}
                </div>
              </div>

              {/* Day Appointments List */}
              <div className="space-y-1.5 flex-1 overflow-y-auto max-h-[500px]">
                {dayAppointments.length === 0 ? (
                  <div className="h-20 flex items-center justify-center text-[10px] text-slate-300">
                    No slots
                  </div>
                ) : (
                  dayAppointments.map((apt) => (
                    <AppointmentBlock
                      key={apt.id}
                      appointment={apt}
                      onClick={onSelectAppointment}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
        </div>
      </div>
    </div>
  );
}
