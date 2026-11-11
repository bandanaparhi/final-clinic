'use client';

import React from 'react';

export default function AppointmentBlock({ appointment, onClick }) {
  const getCardStyle = (status) => {
    switch (status) {
      case 'Completed':
        return {
          bg: 'bg-emerald-50 hover:bg-emerald-100/80',
          border: 'border-l-4 border-l-emerald-500 border-emerald-200/60',
          nameColor: 'text-emerald-950',
          timeColor: 'text-emerald-700',
        };
      case 'In Consultation':
        return {
          bg: 'bg-purple-50 hover:bg-purple-100/80',
          border: 'border-l-4 border-l-purple-500 border-purple-200/60',
          nameColor: 'text-purple-950',
          timeColor: 'text-purple-700',
        };
      case 'Cancelled':
        return {
          bg: 'bg-amber-50 hover:bg-amber-100/80',
          border: 'border-l-4 border-l-amber-500 border-amber-200/60',
          nameColor: 'text-amber-950',
          timeColor: 'text-amber-700',
        };
      case 'No Show':
        return {
          bg: 'bg-rose-50 hover:bg-rose-100/80',
          border: 'border-l-4 border-l-rose-500 border-rose-200/60',
          nameColor: 'text-rose-950',
          timeColor: 'text-rose-700',
        };
      case 'Scheduled':
      default:
        return {
          bg: 'bg-blue-50 hover:bg-blue-100/80',
          border: 'border-l-4 border-l-blue-500 border-blue-200/60',
          nameColor: 'text-blue-950',
          timeColor: 'text-blue-700',
        };
    }
  };

  const style = getCardStyle(appointment.status);

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClick(appointment);
      }}
      className={`min-h-[46px] px-2 py-1.5 rounded-lg border text-left cursor-pointer transition-all shadow-xs flex flex-col justify-between overflow-hidden hover:shadow-md ${style.bg} ${style.border}`}
      title={`${appointment.patientName} (${appointment.date || ''} · ${appointment.startTime} – ${appointment.endTime}) - ${appointment.status}`}
    >
      <div className={`font-bold text-[11px] truncate leading-tight flex items-center justify-between gap-1 ${style.nameColor}`}>
        <span className="truncate">{appointment.patientName}</span>
        {(appointment.token || appointment.serialNo) && (
          <span className="font-mono text-[9px] font-bold opacity-75 shrink-0">
            {appointment.token || `#${appointment.serialNo}`}
          </span>
        )}
      </div>
      <div className={`text-[10px] font-semibold font-mono truncate leading-tight mt-1 flex items-center gap-1 ${style.timeColor}`}>
        <span>{appointment.startTime} – {appointment.endTime}</span>
      </div>
    </div>
  );
}
