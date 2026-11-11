'use client';

import React, { useState, useEffect } from 'react';
import { X, CalendarClock, Clock, Calendar, Sun, Moon, AlertCircle } from 'lucide-react';
import {
  getDoctorSlotsForDay,
  getDayKeyFromDate,
  isSlotExpiredForDate,
  getAutoSelectedSlotId,
} from '@/data/doctorSlots';
import { getLocalTodayDate } from '@/services/api';

export default function RescheduleAppointmentModal({
  appointment,
  isOpen,
  onClose,
  onSaveReschedule,
  doctors = [],
}) {
  const [newDate, setNewDate] = useState(() => getLocalTodayDate());
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [newTime, setNewTime] = useState('09:00 AM');
  const [dateError, setDateError] = useState('');

  // Doctor resolution strictly from database doctors or appointment metadata
  const doc =
    doctors.find((d) => d.id === appointment?.doctorId) ||
    doctors.find((d) => d.name === appointment?.doctorName) ||
    null;

  const dayKey = getDayKeyFromDate(newDate);
  const availableSlots = getDoctorSlotsForDay(doc, newDate);
  const isDoctorAvailable = availableSlots.length > 0;

  useEffect(() => {
    if (appointment) {
      const today = getLocalTodayDate();
      const initialDate = appointment.date && appointment.date >= today ? appointment.date : today;
      setNewDate(initialDate);
      setNewTime(appointment.startTime || '09:00 AM');
      if (appointment.slotId) {
        setSelectedSlotId(appointment.slotId);
      }
      setDateError('');
    }
  }, [appointment]);

  useEffect(() => {
    if (availableSlots.length > 0) {
      const autoId = getAutoSelectedSlotId(availableSlots, newDate, selectedSlotId);
      setSelectedSlotId(autoId);
      const matched = availableSlots.find((s) => s.id === autoId);
      if (matched) {
        setNewTime(matched.startTime);
      }
    } else {
      setSelectedSlotId('');
    }
  }, [availableSlots, newDate]);

  const handleSlotSelect = (slot) => {
    if (isSlotExpiredForDate(slot, newDate)) return;
    setSelectedSlotId(slot.id);
    if (slot.startTime) {
      setNewTime(slot.startTime);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !appointment) return null;

  const handleSubmit = (e) => {
    e.preventDefault();

    const today = getLocalTodayDate();
    if (!newDate || newDate < today) {
      setDateError('Cannot reschedule to a past date. Please select today or a future date.');
      return;
    }

    const activeSlotConfig = availableSlots.find((s) => s.id === selectedSlotId);
    if (activeSlotConfig && isSlotExpiredForDate(activeSlotConfig, newDate)) {
      setDateError(`The ${activeSlotConfig.name || 'selected slot'} ended at ${activeSlotConfig.endTime}. Please select an active slot.`);
      return;
    }
    if (!selectedSlotId && availableSlots.length > 0) {
      setDateError('All slots for today have ended. Please choose another date.');
      return;
    }

    const finalSlotConfig = activeSlotConfig || availableSlots[0] || {
      id: selectedSlotId || 'SLOT_1',
      name: 'OPD Slot',
      startTime: newTime || '09:00 AM',
      endTime: '01:00 PM',
    };

    onSaveReschedule(appointment.id, {
      date: newDate,
      slotId: finalSlotConfig.id,
      slotName: finalSlotConfig.name || 'OPD Slot',
      slotRange: `${finalSlotConfig.startTime} – ${finalSlotConfig.endTime}`,
      startTime: newTime || finalSlotConfig.startTime,
      endTime: finalSlotConfig.endTime,
      status: 'Scheduled',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-xs">
                Reschedule Appointment
              </h3>
              <p className="text-[10px] text-slate-500">
                {appointment.patientName} · {appointment.doctorName || appointment.doctor || 'Doctor'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs text-slate-800">
          <div>
            <label className="block text-slate-700 font-semibold mb-1 flex items-center justify-between">
              <span>New Appointment Date</span>
              <span className="text-[11px] font-semibold text-[#087E80]">
                Day: {dayKey}
              </span>
            </label>
            <input
              type="date"
              min={getLocalTodayDate()}
              value={newDate}
              onChange={(e) => {
                const val = e.target.value;
                const today = getLocalTodayDate();
                if (val && val < today) {
                  setNewDate(today);
                  setDateError('Cannot select a past date. Date reset to today.');
                } else {
                  setNewDate(val);
                  setDateError('');
                }
              }}
              className={`w-full px-2.5 py-1.5 rounded-lg border ${
                dateError ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
              } text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]`}
              required
            />
            {dateError && (
              <p className="text-[11px] text-rose-500 font-medium mt-1">{dateError}</p>
            )}
          </div>

          {/* Slot Selector */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1.5 flex items-center justify-between">
              <span>Doctor OPD Slot</span>
              <span className="text-slate-400 font-normal">
                {isDoctorAvailable
                  ? `(${availableSlots.length} slot${availableSlots.length > 1 ? 's' : ''} on ${dayKey})`
                  : `(Doctor Off on ${dayKey})`}
              </span>
            </label>

            {!isDoctorAvailable ? (
              <div className="p-3 rounded-lg border border-amber-200 bg-amber-50/50 flex items-center gap-2 text-amber-800 text-[11px]">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Doctor has no available slots on {dayKey}. Please select another date.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {availableSlots.length > 0 && availableSlots.every((s) => isSlotExpiredForDate(s, newDate)) && (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>All OPD consultation sessions for today have concluded. Please select another date.</span>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {availableSlots.map((slot) => {
                    const isExpired = isSlotExpiredForDate(slot, newDate);
                    const isSelected = selectedSlotId === slot.id && !isExpired;
                    const isEvening = slot.name.toLowerCase().includes('evening') || slot.name.toLowerCase().includes('night');
                    return (
                      <div
                        key={slot.id}
                        onClick={() => !isExpired && handleSlotSelect(slot)}
                        className={`p-2.5 rounded-lg border transition-all ${
                          isExpired
                            ? 'bg-slate-100/70 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed select-none'
                            : isSelected
                            ? 'border-[#087E80] bg-teal-50/50 ring-1 ring-[#087E80] cursor-pointer select-none'
                            : 'border-slate-200 bg-white hover:border-slate-300 cursor-pointer select-none'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="flex items-center gap-1.5 font-bold text-[11px]">
                            {isExpired ? (
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                            ) : isEvening ? (
                              <Moon className="w-3.5 h-3.5 text-indigo-500" />
                            ) : (
                              <Sun className="w-3.5 h-3.5 text-amber-500" />
                            )}
                            <span className={isExpired ? 'text-slate-500' : 'text-slate-900'}>{slot.name}</span>
                          </span>
                          {isExpired ? (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 uppercase">
                              Ended ({slot.endTime})
                            </span>
                          ) : isSelected ? (
                            <span className="w-2 h-2 rounded-full bg-[#087E80]" />
                          ) : null}
                        </div>
                        <div className={`font-mono font-bold text-xs ${isExpired ? 'text-slate-400' : 'text-[#087E80]'}`}>
                          {slot.startTime} – {slot.endTime}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Consultation arrival time */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Consultation Time
            </label>
            <div className="relative">
              <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                required
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isDoctorAvailable}
              className="px-3.5 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs shadow-xs transition-colors"
            >
              Update Slot
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
