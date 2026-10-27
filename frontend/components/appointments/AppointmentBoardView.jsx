'use client';

import React from 'react';
import { Clock, Plus, User, Stethoscope, Phone, Check } from 'lucide-react';

export default function AppointmentBoardView({
  appointments = [],
  selectedDate,
  onSelectAppointment,
  onReschedule,
  onOpenNewAppointment,
  onMarkCompleted,
}) {
  const columns = [
    { id: 'Scheduled', label: 'Scheduled / Booked', color: 'border-blue-400 bg-blue-50/40 text-blue-800' },
    { id: 'In Consultation', label: 'In Consultation', color: 'border-purple-400 bg-purple-50/40 text-purple-800' },
    { id: 'Completed', label: 'Completed', color: 'border-emerald-400 bg-emerald-50/40 text-emerald-800' },
    { id: 'Cancelled', label: 'Cancelled / No Show', color: 'border-amber-400 bg-amber-50/40 text-amber-800' },
  ];

  const getAppointmentsForStatus = (status) => {
    return appointments.filter((a) => {
      if (selectedDate && a.date && a.date !== selectedDate) {
        return false;
      }
      if (status === 'Cancelled') {
        return a.status === 'Cancelled' || a.status === 'No Show';
      }
      return a.status === status;
    });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {columns.map((col) => {
        const colAppointments = getAppointmentsForStatus(col.id);

        return (
          <div
            key={col.id}
            className="bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col min-h-[480px]"
          >
            {/* Column Header */}
            <div className={`p-3 border-b border-slate-100 flex items-center justify-between ${col.color}`}>
              <h3 className="font-bold text-xs">{col.label}</h3>
              <span className="text-[11px] font-mono font-bold bg-white/70 px-2 py-0.5 rounded-full shadow-2xs">
                {colAppointments.length}
              </span>
            </div>

            {/* Slot Cards List */}
            <div className="p-3 space-y-2.5 flex-1 overflow-y-auto max-h-[600px] bg-slate-50/40">
              {colAppointments.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  No appointments in this column
                </div>
              ) : (
                colAppointments.map((apt) => (
                  <div
                    key={apt.id}
                    onClick={() => onSelectAppointment(apt)}
                    className="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs hover:shadow-md hover:border-[#087E80] transition-all cursor-pointer flex flex-col justify-between"
                  >
                    {/* Time Slot Range: Start Time to End Time */}
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2">
                      <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#087E80]">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{apt.startTime} – {apt.endTime}</span>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-[10px]">
                        {(apt.token || apt.serialNo) && (
                          <span className="font-bold text-slate-700 bg-slate-100 px-1.5 py-0.2 rounded">
                            {apt.token || `#${apt.serialNo}`}
                          </span>
                        )}
                        <span className="text-slate-400">{apt.id}</span>
                      </div>
                    </div>

                    {/* Patient & Doctor Details */}
                    <div className="space-y-1">
                      <h4 className="font-bold text-xs text-slate-900 truncate">
                        {apt.patientName}
                      </h4>
                      <p className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Stethoscope className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{apt.doctorName}</span>
                      </p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {apt.appointmentType || 'Consultation'}
                      </p>
                    </div>

                    {/* Action buttons */}
                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectAppointment(apt);
                        }}
                        className="text-[#087E80] font-semibold hover:underline"
                      >
                        Details →
                      </button>

                      {apt.status !== 'Completed' && onMarkCompleted && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onMarkCompleted(apt.id);
                          }}
                          className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200 hover:bg-emerald-100"
                        >
                          Complete
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Quick Add CTA */}
            <div className="p-2 border-t border-slate-100 bg-white">
              <button
                onClick={onOpenNewAppointment}
                className="w-full py-1.5 rounded-lg border border-dashed border-slate-200 hover:border-teal-400 hover:bg-teal-50/30 text-slate-600 hover:text-[#087E80] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Appointment</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
