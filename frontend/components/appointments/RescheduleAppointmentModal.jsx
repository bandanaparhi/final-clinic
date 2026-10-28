'use client';

import React, { useState, useEffect } from 'react';
import { X, CalendarClock, Clock, Calendar, Sun, Moon, AlertCircle } from 'lucide-react';
import { getDoctorSlotsForDay, getDayKeyFromDate } from '@/data/doctorSlots';

export default function RescheduleAppointmentModal({
  appointment,
  isOpen,
  onClose,
  onSaveReschedule,
  doctors = [],
}) {
  const [newDate, setNewDate] = useState('2026-10-26');
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [newTime, setNewTime] = useState('09:00 AM');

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
      setNewDate(appointment.date || '2026-10-26');
      setNewTime(appointment.startTime || '09:00 AM');
      if (appointment.slotId) {
        setSelectedSlotId(appointment.slotId);
      }
    }
  }, [appointment]);

  useEffect(() => {
    if (availableSlots.length > 0) {
      const match = availableSlots.find((s) => s.id === selectedSlotId);
      if (!match) {
        setSelectedSlotId(availableSlots[0].id);
        setNewTime(availableSlots[0].startTime);
      }
    } else {
      setSelectedSlotId('');
    }
  }, [availableSlots, selectedSlotId, newDate]);

  const handleSlotSelect = (slot) => {
    setSelectedSlotId(slot.id);
    setNewTime(slot.startTime);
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

    const activeSlotConfig =
      availableSlots.find((s) => s.id === selectedSlotId) ||
      availableSlots[0] || {
        id: selectedSlotId || 'SLOT_1',
        name: 'OPD Slot',
        startTime: newTime || '09:00 AM',
        endTime: '01:00 PM',
      };

    onSaveReschedule(appointment.id, {
      date: newDate,
      slotId: activeSlotConfig.id,
      slotName: activeSlotConfig.name || 'OPD Slot',
      slotRange: `${activeSlotConfig.startTime} – ${activeSlotConfig.endTime}`,
      startTime: newTime || activeSlotConfig.startTime,
      endTime: activeSlotConfig.endTime,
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
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              required
            />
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {availableSlots.map((slot) => {
                  const isSelected = selectedSlotId === slot.id;
                  const isEvening = slot.name.toLowerCase().includes('evening') || slot.name.toLowerCase().includes('night');
                  return (
                    <div
                      key={slot.id}
                      onClick={() => handleSlotSelect(slot)}
                      className={`p-2.5 rounded-lg border cursor-pointer select-none transition-all ${
                        isSelected
                          ? 'border-[#087E80] bg-teal-50/50 ring-1 ring-[#087E80]'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-slate-900 font-bold text-[11px] mb-1">
                        {isEvening ? (
                          <Moon className="w-3.5 h-3.5 text-indigo-500" />
                        ) : (
                          <Sun className="w-3.5 h-3.5 text-amber-500" />
                        )}
                        <span>{slot.name}</span>
                      </div>
                      <div className="font-mono font-bold text-xs text-[#087E80]">
                        {slot.startTime} – {slot.endTime}
                      </div>
                    </div>
                  );
                })}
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
