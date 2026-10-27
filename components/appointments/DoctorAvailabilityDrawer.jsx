'use client';

import React, { useState, useEffect } from 'react';
import { X, Clock, Calendar, Save, Check, Stethoscope } from 'lucide-react';

export default function DoctorAvailabilityDrawer({
  doctor,
  isOpen,
  onClose,
  onSaveAvailability,
}) {
  const [workingDays, setWorkingDays] = useState([
    'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat',
  ]);
  const [slot1Start, setSlot1Start] = useState('09:00 AM');
  const [slot1End, setSlot1End] = useState('01:00 PM');
  const [slot1Capacity, setSlot1Capacity] = useState(10);
  const [slot2Start, setSlot2Start] = useState('04:00 PM');
  const [slot2End, setSlot2End] = useState('08:00 PM');
  const [slot2Capacity, setSlot2Capacity] = useState(10);
  const [isOnLeave, setIsOnLeave] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (doctor) {
      setWorkingDays(doctor.workingDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
      setSlot1Start(doctor.slot1?.startTime || '09:00 AM');
      setSlot1End(doctor.slot1?.endTime || '01:00 PM');
      setSlot1Capacity(doctor.slot1?.maxCapacity || 10);
      setSlot2Start(doctor.slot2?.startTime || '04:00 PM');
      setSlot2End(doctor.slot2?.endTime || '08:00 PM');
      setSlot2Capacity(doctor.slot2?.maxCapacity || 10);
      setIsOnLeave(doctor.status === 'On Leave');
      setErrors({});
    }
  }, [doctor]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !doctor) return null;

  const allDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const toggleDay = (day) => {
    if (workingDays.includes(day)) {
      setWorkingDays(workingDays.filter((d) => d !== day));
    } else {
      setWorkingDays([...workingDays, day]);
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    const newErrors = {};

    if (workingDays.length === 0 && !isOnLeave) {
      newErrors.days = 'Select at least one working day or mark on leave';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    onSaveAvailability(doctor.id, {
      workingDays,
      slot1: {
        name: 'Morning OPD',
        startTime: slot1Start,
        endTime: slot1End,
        maxCapacity: Number(slot1Capacity) || 10,
      },
      slot2: {
        name: 'Evening OPD',
        startTime: slot2Start,
        endTime: slot2End,
        maxCapacity: Number(slot2Capacity) || 10,
      },
      status: isOnLeave ? 'On Leave' : 'Active',
      available: !isOnLeave,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className="w-screen max-w-full sm:max-w-md sm:w-[480px] bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-14 px-5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Manage Doctor Availability
                </h3>
                <p className="text-[11px] text-slate-500">{doctor.name}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form */}
          <form
            id="availability-form"
            onSubmit={handleSave}
            className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-800"
          >
            {/* Doctor Profile Banner */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-full ${
                  doctor.avatarBg || 'bg-teal-600'
                } text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs`}
              >
                {doctor.avatar}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-slate-900 text-sm">{doctor.name}</div>
                <div className="text-[11px] text-slate-500">
                  {doctor.specialization} · Room {doctor.room || 'OPD-101'}
                </div>
              </div>
            </div>

            {/* Leave Toggle */}
            <div className="border border-slate-200/80 rounded-lg p-3 flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-800 block">Doctor On Leave</span>
                <span className="text-[11px] text-slate-500">
                  Suspends available booking slots for this clinician
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsOnLeave(!isOnLeave)}
                className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${
                  isOnLeave ? 'bg-rose-500' : 'bg-slate-300'
                }`}
              >
                <div
                  className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                    isOnLeave ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Working Days */}
            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Working Days
              </label>
              <div className="grid grid-cols-7 gap-1.5">
                {allDays.map((day) => {
                  const isChecked = workingDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      disabled={isOnLeave}
                      onClick={() => toggleDay(day)}
                      className={`py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                        isChecked && !isOnLeave
                          ? 'bg-teal-50 border-[#087E80] text-[#087E80]'
                          : 'border-slate-200 text-slate-500 hover:bg-slate-50 opacity-60'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
              {errors.days && (
                <p className="text-[10px] text-rose-500 mt-1">{errors.days}</p>
              )}
            </div>

            {/* SLOT 1 (MORNING OPD) CONFIGURATION */}
            <div className="bg-amber-50/40 border border-amber-200/80 rounded-xl p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-amber-900 flex items-center gap-1.5 uppercase tracking-wide">
                  ☀️ Slot 1: Morning Session
                </span>
                <span className="text-[10px] text-amber-700 bg-amber-100 px-2 py-0.2 rounded-full font-bold">
                  Morning Shift
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Start Time
                  </label>
                  <input
                    type="text"
                    value={slot1Start}
                    disabled={isOnLeave}
                    onChange={(e) => setSlot1Start(e.target.value)}
                    placeholder="09:00 AM"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    End Time
                  </label>
                  <input
                    type="text"
                    value={slot1End}
                    disabled={isOnLeave}
                    onChange={(e) => setSlot1End(e.target.value)}
                    placeholder="01:00 PM"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Max Patient Tokens in Morning Slot
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={slot1Capacity}
                  disabled={isOnLeave}
                  onChange={(e) => setSlot1Capacity(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] disabled:bg-slate-100"
                />
              </div>
            </div>

            {/* SLOT 2 (EVENING OPD) CONFIGURATION */}
            <div className="bg-indigo-50/40 border border-indigo-200/80 rounded-xl p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-indigo-900 flex items-center gap-1.5 uppercase tracking-wide">
                  🌙 Slot 2: Evening Session
                </span>
                <span className="text-[10px] text-indigo-700 bg-indigo-100 px-2 py-0.2 rounded-full font-bold">
                  Evening Shift
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Start Time
                  </label>
                  <input
                    type="text"
                    value={slot2Start}
                    disabled={isOnLeave}
                    onChange={(e) => setSlot2Start(e.target.value)}
                    placeholder="04:00 PM"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    End Time
                  </label>
                  <input
                    type="text"
                    value={slot2End}
                    disabled={isOnLeave}
                    onChange={(e) => setSlot2End(e.target.value)}
                    placeholder="08:00 PM"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Max Patient Tokens in Evening Slot
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={slot2Capacity}
                  disabled={isOnLeave}
                  onChange={(e) => setSlot2Capacity(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] disabled:bg-slate-100"
                />
              </div>
            </div>
          </form>

          {/* Footer */}
          <div className="border-t border-slate-100 bg-white px-5 py-3.5 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="availability-form"
              className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-4 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Availability</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
