'use client';

import React from 'react';
import { Check, Plus, Settings } from 'lucide-react';
import { timeSlots } from '@/data/mockAvailability';
import AppointmentBlock from './AppointmentBlock';

export default function DoctorScheduleRow({
  doctor,
  appointments = [],
  onSelectAppointment,
  onBookSlot,
  onManageAvailability,
}) {
  // Filter appointments for this doctor
  const doctorAppointments = appointments.filter(
    (a) => a.doctorId === doctor.id
  );

  // Helper to find an appointment for a specific time slot
  const findAppointment = (slotLabel) => {
    return doctorAppointments.find((a) => a.startTime === slotLabel);
  };

  return (
    <div className="flex border-b border-slate-100 hover:bg-slate-50/40 transition-colors group">
      {/* Sticky Doctor Info Column */}
      <div className="w-[180px] sm:w-[190px] shrink-0 p-3 flex items-center justify-between border-r border-slate-200 bg-white sticky left-0 z-10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-full ${
              doctor.avatarBg || 'bg-teal-600'
            } text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs`}
          >
            {doctor.avatar}
          </div>

          <div className="min-w-0 flex-1">
            <div className="font-bold text-xs text-slate-900 truncate flex items-center gap-1">
              <span className="truncate">{doctor.name}</span>
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {doctor.specialization}
            </div>
          </div>
        </div>

        {/* Small checkmark / availability icon */}
        <div className="flex items-center gap-1 shrink-0 ml-1">
          {doctor.available && (
            <span
              className="w-4 h-4 rounded-full bg-teal-50 text-[#087E80] flex items-center justify-center"
              title="Available for booking"
            >
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </span>
          )}
          {onManageAvailability && (
            <button
              onClick={() => onManageAvailability(doctor)}
              className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-[#087E80] p-1 rounded transition-opacity"
              title="Manage Schedule"
            >
              <Settings className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Time Slot Columns Grid */}
      <div className="flex-1 flex min-w-[900px] relative">
        {/* Render 18 half-hour slots */}
        {timeSlots.map((slot, index) => {
          // Check if this is the 1:00 PM slot (start of 1-hour lunch break)
          if (slot.label === '1:00 PM') {
            return (
              <div
                key={slot.label}
                className="w-[100px] sm:w-[110px] shrink-0 h-14 bg-slate-100/70 border-r border-slate-200/70 flex flex-col items-center justify-center text-slate-400 text-center select-none"
              >
                <span className="text-[10px] font-semibold text-slate-500 leading-tight">
                  Lunch Break
                </span>
                <span className="text-[9px] text-slate-400 font-mono leading-tight">
                  1:00 - 2:00 PM
                </span>
              </div>
            );
          }

          // Skip 1:30 PM since 1:00 PM spans the entire 1:00-2:00 PM hour
          if (slot.label === '1:30 PM') {
            return null;
          }

          const appointment = findAppointment(slot.label);
          const isSlotOnHour = slot.minute === 0;

          return (
            <div
              key={slot.label}
              className={`w-[50px] sm:w-[55px] shrink-0 h-14 p-1 relative flex items-center justify-center transition-colors ${
                isSlotOnHour
                  ? 'border-r border-slate-200'
                  : 'border-r border-slate-100'
              }`}
            >
              {appointment ? (
                <div className="w-full h-full">
                  <AppointmentBlock
                    appointment={appointment}
                    onClick={onSelectAppointment}
                  />
                </div>
              ) : (
                /* Available slot clickable area */
                <button
                  type="button"
                  onClick={() => onBookSlot(doctor, slot.label)}
                  className="w-full h-full rounded hover:bg-teal-50/60 hover:border hover:border-dashed hover:border-teal-300 group/slot flex items-center justify-center transition-all cursor-pointer"
                  title={`Book ${slot.label} with ${doctor.name}`}
                >
                  <Plus className="w-3 h-3 text-[#087E80] opacity-0 group-hover/slot:opacity-100 transition-opacity" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
