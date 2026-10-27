'use client';

import React, { useState, useEffect } from 'react';
import { X, CalendarClock, Clock, Calendar, Sun, Moon } from 'lucide-react';
import { mockDoctors } from '@/data/mockDoctors';

export default function RescheduleAppointmentModal({
  appointment,
  isOpen,
  onClose,
  onSaveReschedule,
}) {
  const [newDate, setNewDate] = useState('2026-10-26');
  const [selectedSlot, setSelectedSlot] = useState('SLOT_1'); // 'SLOT_1' | 'SLOT_2'
  const [newTime, setNewTime] = useState('09:00 AM');

  // Doctor slot configurations
  const doc = mockDoctors.find((d) => d.id === appointment?.doctorId) || mockDoctors[0];

  const slot1Config = doc?.slot1 || {
    name: 'Morning OPD',
    startTime: '09:00 AM',
    endTime: '01:00 PM',
  };

  const slot2Config = doc?.slot2 || {
    name: 'Evening OPD',
    startTime: '04:00 PM',
    endTime: '08:00 PM',
  };

  useEffect(() => {
    if (appointment) {
      setNewDate(appointment.date || '2026-10-26');
      setNewTime(appointment.startTime || '09:00 AM');
      const isEvening =
        appointment.startTime &&
        appointment.startTime.toLowerCase().includes('pm') &&
        !appointment.startTime.includes('12:');
      setSelectedSlot(isEvening ? 'SLOT_2' : 'SLOT_1');
    }
  }, [appointment]);

  const handleSlotSelect = (slotKey) => {
    setSelectedSlot(slotKey);
    if (slotKey === 'SLOT_1') {
      setNewTime(slot1Config.startTime);
    } else {
      setNewTime(slot2Config.startTime);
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

    const activeSlotConfig = selectedSlot === 'SLOT_1' ? slot1Config : slot2Config;

    onSaveReschedule(appointment.id, {
      date: newDate,
      slotId: selectedSlot,
      slotName: selectedSlot === 'SLOT_1' ? 'Slot 1: Morning OPD' : 'Slot 2: Evening OPD',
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
                {appointment.patientName} · {appointment.doctorName}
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
            <label className="block text-slate-700 font-semibold mb-1">
              New Date
            </label>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              required
            />
          </div>

          {/* 2-Slot Selector */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1.5">
              Select Doctor OPD Slot (2 slots)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {/* Slot 1: Morning */}
              <div
                onClick={() => handleSlotSelect('SLOT_1')}
                className={`p-2.5 rounded-lg border cursor-pointer select-none transition-all ${
                  selectedSlot === 'SLOT_1'
                    ? 'border-[#087E80] bg-teal-50/50 ring-1 ring-[#087E80]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 text-slate-900 font-bold text-[11px] mb-1">
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  <span>Slot 1: Morning</span>
                </div>
                <div className="font-mono font-bold text-xs text-[#087E80]">
                  {slot1Config.startTime} – {slot1Config.endTime}
                </div>
              </div>

              {/* Slot 2: Evening */}
              <div
                onClick={() => handleSlotSelect('SLOT_2')}
                className={`p-2.5 rounded-lg border cursor-pointer select-none transition-all ${
                  selectedSlot === 'SLOT_2'
                    ? 'border-[#087E80] bg-indigo-50/40 ring-1 ring-[#087E80]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 text-slate-900 font-bold text-[11px] mb-1">
                  <Moon className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Slot 2: Evening</span>
                </div>
                <div className="font-mono font-bold text-xs text-indigo-700">
                  {slot2Config.startTime} – {slot2Config.endTime}
                </div>
              </div>
            </div>
          </div>

          {/* Consultation arrival time */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Consultation Arrival Time
            </label>
            <div className="relative">
              <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                placeholder={selectedSlot === 'SLOT_1' ? slot1Config.startTime : slot2Config.startTime}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                required
              />
            </div>
            <div className="flex flex-wrap gap-1 mt-1.5">
              {(selectedSlot === 'SLOT_1'
                ? ['09:00 AM', '09:30 AM', '10:00 AM', '11:00 AM', '12:00 PM']
                : ['04:00 PM', '04:30 PM', '05:00 PM', '06:00 PM', '07:00 PM']
              ).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setNewTime(t)}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium transition-colors ${
                    newTime === t
                      ? 'bg-[#087E80] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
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
              className="px-3.5 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white font-semibold text-xs shadow-xs transition-colors"
            >
              Update Slot
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
