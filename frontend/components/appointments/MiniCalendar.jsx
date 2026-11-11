'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function MiniCalendar({
  selectedDate,
  onSelectDate,
  appointments = [],
}) {
  // Parse year and month from selectedDate or use current date
  const initialDate = React.useMemo(() => {
    if (selectedDate) {
      const [y, m, d] = selectedDate.split('-').map(Number);
      return { y, m: m - 1, d };
    }
    const now = new Date();
    return { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
  }, [selectedDate]);

  const [viewYear, setViewYear] = useState(initialDate.y);
  const [viewMonth, setViewMonth] = useState(initialDate.m);

  // Sync view when selectedDate changes externally
  React.useEffect(() => {
    if (selectedDate) {
      const [y, m] = selectedDate.split('-').map(Number);
      setViewYear(y);
      setViewMonth(m - 1);
    }
  }, [selectedDate]);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Days in month
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay();

  // Selected date components
  const [selY, selM, selD] = selectedDate
    ? selectedDate.split('-').map(Number)
    : [initialDate.y, initialDate.m + 1, initialDate.d];

  const now = new Date();
  const todayY = now.getFullYear();
  const todayM = now.getMonth();
  const todayD = now.getDate();

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDateClick = (day) => {
    const formatted = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(
      day
    ).padStart(2, '0')}`;
    onSelectDate(formatted);
  };

  // Has appointments on this day
  const hasAppointments = (day) => {
    const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(
      day
    ).padStart(2, '0')}`;
    return appointments.some((a) => a.date === dateStr);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
      {/* Month Header */}
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-xs text-slate-800 flex items-center gap-1.5 cursor-pointer hover:text-[#087E80]">
          <span>
            {monthNames[viewMonth]} {viewYear}
          </span>
          {selY === todayY && selM === todayM + 1 && selD === todayD ? (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-teal-50 text-[#087E80] border border-teal-200">
              Today
            </span>
          ) : (
            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
              Not Today
            </span>
          )}
        </h3>
        <div className="flex items-center gap-1">
          <button
            onClick={handlePrevMonth}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-slate-100 text-slate-500 transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleNextMonth}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-slate-100 text-slate-500 transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Days of Week Header */}
      <div className="grid grid-cols-7 text-center text-[10px] font-semibold text-slate-400 mb-1.5">
        {daysOfWeek.map((d) => (
          <span key={d} className="py-0.5">
            {d}
          </span>
        ))}
      </div>

      {/* Date Grid */}
      <div className="grid grid-cols-7 text-center text-xs">
        {/* Leading empty cells */}
        {Array.from({ length: firstDayIndex }).map((_, i) => (
          <div key={`empty-${i}`} className="h-7" />
        ))}

        {/* Days */}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const isSelected =
            selY === viewYear && selM === viewMonth + 1 && selD === day;
          const isDateToday =
            todayY === viewYear && todayM === viewMonth && todayD === day;
          const hasAppt = hasAppointments(day);

          return (
            <div
              key={day}
              onClick={() => handleDateClick(day)}
              className="h-7 flex flex-col items-center justify-center cursor-pointer relative"
              title={isDateToday ? "Today" : `${day} ${monthNames[viewMonth]} ${viewYear}`}
            >
              <span
                className={`w-6 h-6 flex items-center justify-center rounded-full text-[11px] font-medium transition-all ${
                  isSelected
                    ? 'bg-[#087E80] text-white font-bold shadow-xs'
                    : isDateToday
                    ? 'text-[#087E80] font-bold border border-teal-500 bg-teal-50/60'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {day}
              </span>
              {!isSelected && hasAppt && (
                <span className="w-1 h-1 rounded-full bg-[#087E80] absolute bottom-0.5" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
