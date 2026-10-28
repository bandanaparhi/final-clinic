'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Clock,
  Calendar,
  Save,
  Check,
  Stethoscope,
  Sun,
  Moon,
  Plus,
  Trash2,
  Copy,
  CalendarClock,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { WEEK_DAYS, createDefaultDaySlots } from '@/data/doctorSlots';

export default function DoctorAvailabilityDrawer({
  doctor,
  isOpen,
  onClose,
  onSaveAvailability,
}) {
  const [daySlots, setDaySlots] = useState(createDefaultDaySlots);
  const [activeDayTab, setActiveDayTab] = useState('Mon');
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [isOnLeave, setIsOnLeave] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (doctor) {
      const existing = doctor.daySlots || doctor.day_slots || doctor.slot1?.day_slots;
      if (existing) {
        setDaySlots(JSON.parse(JSON.stringify(existing)));
      } else {
        const workingDays = doctor.workingDays || doctor.working_days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const s1 = doctor.slot1 || { name: 'Morning OPD', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 };
        const s2 = doctor.slot2 || { name: 'Evening OPD', startTime: '04:00 PM', endTime: '08:00 PM', maxCapacity: 10 };

        const converted = {};
        WEEK_DAYS.forEach((d) => {
          const isWorking = workingDays.includes(d.key);
          converted[d.key] = {
            enabled: isWorking,
            slots: isWorking
              ? [
                  { id: `${d.key}_1`, name: s1.name || 'Morning OPD', startTime: s1.startTime || '09:00 AM', endTime: s1.endTime || '01:00 PM', maxCapacity: s1.maxCapacity || 10 },
                  { id: `${d.key}_2`, name: s2.name || 'Evening OPD', startTime: s2.startTime || '04:00 PM', endTime: s2.endTime || '08:00 PM', maxCapacity: s2.maxCapacity || 10 },
                ]
              : [
                  { id: `${d.key}_1`, name: 'Morning OPD', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 },
                ],
          };
        });
        setDaySlots(converted);
      }
      setIsOnLeave(doctor.status === 'On Leave');
      setActiveDayTab('Mon');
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

  const currentDayConfig = daySlots[activeDayTab] || { enabled: true, slots: [] };

  const toggleDayEnabled = (dayKey) => {
    setDaySlots((prev) => {
      const cur = prev[dayKey] || { enabled: false, slots: [] };
      const nextEnabled = !cur.enabled;
      let slots = cur.slots;
      if (nextEnabled && slots.length === 0) {
        slots = [
          { id: `${dayKey}_1`, name: 'OPD Consultation', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 },
        ];
      }
      return {
        ...prev,
        [dayKey]: {
          ...cur,
          enabled: nextEnabled,
          slots,
        },
      };
    });
  };

  const addSlotToDay = (dayKey) => {
    setDaySlots((prev) => {
      const cur = prev[dayKey] || { enabled: true, slots: [] };
      const slots = cur.slots || [];
      const isSecondSlot = slots.length >= 1;
      const newSlot = {
        id: `${dayKey}_s${slots.length + 1}`,
        name: isSecondSlot ? 'Evening OPD' : 'Morning OPD',
        startTime: isSecondSlot ? '04:00 PM' : '09:00 AM',
        endTime: isSecondSlot ? '08:00 PM' : '01:00 PM',
        maxCapacity: 10,
      };
      return {
        ...prev,
        [dayKey]: {
          ...cur,
          enabled: true,
          slots: [...slots, newSlot],
        },
      };
    });
  };

  const removeSlotFromDay = (dayKey, slotIndex) => {
    setDaySlots((prev) => {
      const cur = prev[dayKey] || { enabled: true, slots: [] };
      const updated = cur.slots.filter((_, idx) => idx !== slotIndex);
      return {
        ...prev,
        [dayKey]: {
          ...cur,
          slots: updated,
        },
      };
    });
  };

  const updateSlotField = (dayKey, slotIndex, field, value) => {
    setDaySlots((prev) => {
      const cur = prev[dayKey] || { enabled: true, slots: [] };
      const updated = cur.slots.map((s, idx) => {
        if (idx !== slotIndex) return s;
        return {
          ...s,
          [field]: field === 'maxCapacity' ? Number(value) || 1 : value,
        };
      });
      return {
        ...prev,
        [dayKey]: {
          ...cur,
          slots: updated,
        },
      };
    });
  };

  const handleCopyDayToAll = () => {
    const cur = daySlots[activeDayTab];
    if (!cur) return;
    setDaySlots((prev) => {
      const updated = { ...prev };
      WEEK_DAYS.forEach((d) => {
        if (d.key !== activeDayTab) {
          updated[d.key] = {
            enabled: cur.enabled,
            slots: cur.slots.map((s, idx) => ({
              ...s,
              id: `${d.key}_s${idx + 1}`,
            })),
          };
        }
      });
      return updated;
    });
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2000);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const newErrors = {};

    const activeDays = WEEK_DAYS.filter(
      (d) => daySlots[d.key]?.enabled && (daySlots[d.key]?.slots?.length || 0) > 0
    ).map((d) => d.key);

    if (activeDays.length === 0 && !isOnLeave) {
      newErrors.slots = 'Configure at least one active slot for at least one working day or mark on leave';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const firstActiveDay = activeDays[0] || 'Mon';
    const firstDaySlots = daySlots[firstActiveDay]?.slots || [];
    const fallbackSlot1 = firstDaySlots[0] || {
      name: 'Morning OPD',
      startTime: '09:00 AM',
      endTime: '01:00 PM',
      maxCapacity: 10,
    };
    const fallbackSlot2 = firstDaySlots[1] || {
      name: 'Evening OPD',
      startTime: '04:00 PM',
      endTime: '08:00 PM',
      maxCapacity: 10,
    };

    onSaveAvailability(doctor.id, {
      workingDays: activeDays,
      slot1: fallbackSlot1,
      slot2: fallbackSlot2,
      daySlots,
      day_slots: daySlots,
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

            {/* Day-by-Day Customizable OPD Slots */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-[#087E80]" />
                    <span>Daily OPD Consultation Slots</span>
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Configure slots independently for each day of the week
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isOnLeave}
                  onClick={handleCopyDayToAll}
                  className="flex items-center gap-1 text-[11px] font-semibold text-[#087E80] hover:text-[#06696B] bg-teal-50 hover:bg-teal-100/70 border border-teal-200/80 px-2.5 py-1 rounded-lg transition-colors disabled:opacity-40"
                  title="Copy selected day's slots to all other days"
                >
                  {copyFeedback ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700">Copied to All!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy to All Days</span>
                    </>
                  )}
                </button>
              </div>

              {/* Day Tabs */}
              <div className="grid grid-cols-7 gap-1.5 p-1 bg-slate-100 rounded-xl">
                {WEEK_DAYS.map((d) => {
                  const dayConfig = daySlots[d.key] || { enabled: false, slots: [] };
                  const isDayEnabled = dayConfig.enabled && !isOnLeave;
                  const slotCount = dayConfig.slots?.length || 0;
                  const isSelectedTab = activeDayTab === d.key;

                  return (
                    <button
                      key={d.key}
                      type="button"
                      disabled={isOnLeave}
                      onClick={() => setActiveDayTab(d.key)}
                      className={`py-1.5 px-1 rounded-lg text-center transition-all flex flex-col items-center justify-center relative ${
                        isSelectedTab
                          ? 'bg-white text-slate-900 font-bold shadow-xs border border-slate-200/80'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                      }`}
                    >
                      <span className="text-xs">{d.short}</span>
                      <span
                        className={`text-[9px] mt-0.5 px-1 py-0.2 rounded font-semibold ${
                          !isDayEnabled
                            ? 'bg-slate-200/80 text-slate-400'
                            : slotCount > 0
                            ? 'bg-teal-50 text-[#087E80]'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {!isDayEnabled ? 'Off' : `${slotCount}s`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active Day Configuration Panel */}
              <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-3.5 space-y-3">
                {/* Active Day Header + Enable Toggle */}
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#087E80]" />
                    <h5 className="font-bold text-slate-900 text-xs">
                      {WEEK_DAYS.find((d) => d.key === activeDayTab)?.label} Schedule
                    </h5>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500 font-medium">
                      {currentDayConfig.enabled ? 'Available' : 'Doctor Off'}
                    </span>
                    <button
                      type="button"
                      disabled={isOnLeave}
                      onClick={() => toggleDayEnabled(activeDayTab)}
                      className={`w-9 h-5 flex items-center rounded-full p-0.5 transition-colors ${
                        currentDayConfig.enabled && !isOnLeave
                          ? 'bg-[#087E80]'
                          : 'bg-slate-300'
                      }`}
                    >
                      <div
                        className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                          currentDayConfig.enabled && !isOnLeave
                            ? 'translate-x-4'
                            : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {!currentDayConfig.enabled || isOnLeave ? (
                  <div className="py-6 text-center text-slate-400 text-xs bg-white rounded-lg border border-dashed border-slate-200">
                    <AlertCircle className="w-5 h-5 mx-auto text-slate-300 mb-1" />
                    Doctor is set to <strong>OFF</strong> on {WEEK_DAYS.find((d) => d.key === activeDayTab)?.label}.
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Toggle the switch above to enable consultation slots for this day.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Slots List for this day */}
                    {currentDayConfig.slots && currentDayConfig.slots.length > 0 ? (
                      currentDayConfig.slots.map((slot, sIdx) => {
                        const isMorning =
                          slot.startTime?.toLowerCase().includes('am') ||
                          slot.startTime?.includes('12:');
                        return (
                          <div
                            key={slot.id || sIdx}
                            className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5 shadow-2xs"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5 font-bold text-xs text-slate-800">
                                {isMorning ? (
                                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                                ) : (
                                  <Moon className="w-3.5 h-3.5 text-indigo-500" />
                                )}
                                <span>Slot {sIdx + 1}:</span>
                                <input
                                  type="text"
                                  value={slot.name || ''}
                                  onChange={(e) =>
                                    updateSlotField(activeDayTab, sIdx, 'name', e.target.value)
                                  }
                                  placeholder="e.g. Morning OPD"
                                  className="text-xs font-semibold text-slate-800 border-b border-transparent hover:border-slate-300 focus:border-[#087E80] focus:outline-none px-1 py-0.5"
                                />
                              </div>

                              <button
                                type="button"
                                onClick={() => removeSlotFromDay(activeDayTab, sIdx)}
                                className="text-slate-400 hover:text-rose-500 p-1 rounded hover:bg-rose-50 transition-colors"
                                title="Delete this slot"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div>
                                <label className="text-[10px] text-slate-400 block mb-0.5">
                                  Start Time
                                </label>
                                <input
                                  type="text"
                                  value={slot.startTime}
                                  onChange={(e) =>
                                    updateSlotField(activeDayTab, sIdx, 'startTime', e.target.value)
                                  }
                                  placeholder="09:00 AM"
                                  className="w-full px-2 py-1 rounded border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                                />
                              </div>

                              <div>
                                <label className="text-[10px] text-slate-400 block mb-0.5">
                                  End Time
                                </label>
                                <input
                                  type="text"
                                  value={slot.endTime}
                                  onChange={(e) =>
                                    updateSlotField(activeDayTab, sIdx, 'endTime', e.target.value)
                                  }
                                  placeholder="01:00 PM"
                                  className="w-full px-2 py-1 rounded border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                                />
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-1 text-[11px]">
                              <span className="text-slate-500">
                                Max Capacity (Tokens):
                              </span>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min="1"
                                  max="50"
                                  value={slot.maxCapacity || 10}
                                  onChange={(e) =>
                                    updateSlotField(activeDayTab, sIdx, 'maxCapacity', e.target.value)
                                  }
                                  className="w-14 px-1.5 py-0.5 rounded border border-slate-200 text-center text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                                />
                                <span className="text-slate-400 text-[10px]">tokens</span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="py-4 text-center text-slate-400 text-xs bg-white rounded-lg border border-dashed border-slate-200">
                        No slots configured for this day yet.
                      </div>
                    )}

                    {/* Add Slot Button */}
                    <button
                      type="button"
                      disabled={isOnLeave}
                      onClick={() => addSlotToDay(activeDayTab)}
                      className="w-full py-1.5 rounded-lg border border-dashed border-teal-300 hover:border-[#087E80] bg-teal-50/40 hover:bg-teal-50 text-[#087E80] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        Add Slot to {WEEK_DAYS.find((d) => d.key === activeDayTab)?.label}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {errors.slots && (
                <p className="text-[10px] text-rose-500 mt-1">{errors.slots}</p>
              )}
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
