'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Stethoscope,
  ChevronDown,
  Check,
  Search,
  Clock,
  MapPin,
  Calendar,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { getDoctorSlotsForDay, getDayKeyFromDate } from '@/data/doctorSlots';

export default function DoctorSelector({
  doctors = [],
  selectedDoctorId,
  onSelectDoctor,
  date,
  error,
  disabled = false,
  label = 'Consulting Doctor',
  required = true,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef(null);

  // Compute day key from date (e.g. "Mon")
  const dayKey = useMemo(() => {
    return getDayKeyFromDate(date || new Date().toISOString().split('T')[0]);
  }, [date]);

  // Formatted date string for display
  const formattedDate = useMemo(() => {
    if (!date) return 'Today';
    const parts = date.split('-');
    if (parts.length === 3) {
      const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      if (!isNaN(dt)) {
        return dt.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        });
      }
    }
    return date;
  }, [date]);

  // Current selected doctor object
  const currentDoctor = useMemo(() => {
    if (!doctors || doctors.length === 0) return null;
    return doctors.find((d) => d.id === selectedDoctorId) || null;
  }, [doctors, selectedDoctorId]);

  // Is current doctor available on selected date?
  const isCurrentDoctorAvailable = useMemo(() => {
    if (!currentDoctor) return false;
    const slots = getDoctorSlotsForDay(currentDoctor, date);
    return slots && slots.length > 0;
  }, [currentDoctor, date]);

  // Group doctors into Available Today vs Other Doctors
  const { availableToday, otherDoctors } = useMemo(() => {
    const avail = [];
    const others = [];

    const query = searchTerm.trim().toLowerCase();

    doctors.forEach((doc) => {
      // Filter by search query if any
      if (query) {
        const nameMatch = (doc.name || '').toLowerCase().includes(query);
        const specMatch = (doc.specialization || '').toLowerCase().includes(query);
        const roomMatch = (doc.room || '').toLowerCase().includes(query);
        if (!nameMatch && !specMatch && !roomMatch) return;
      }

      const slots = getDoctorSlotsForDay(doc, date);
      if (slots && slots.length > 0) {
        avail.push({ ...doc, slotsForDay: slots });
      } else {
        others.push(doc);
      }
    });

    return { availableToday: avail, otherDoctors: others };
  }, [doctors, date, searchTerm]);

  // Close dropdown on click outside or Escape key
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') setIsOpen(false);
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (docId) => {
    if (typeof onSelectDoctor === 'function') {
      onSelectDoctor(docId);
    }
    setIsOpen(false);
    setSearchTerm('');
  };

  return (
    <div className="relative w-full" ref={dropdownRef}>
      {label && (
        <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
          <span>
            {label} {required && <span className="text-rose-500">*</span>}
          </span>
          <span className="text-[11px] font-normal text-slate-500">
            {availableToday.length} available on {dayKey}
          </span>
        </label>
      )}

      {/* Trigger Button: Modern Card Replacement for old <select> */}
      <button
        type="button"
        disabled={disabled || doctors.length === 0}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full text-left rounded-xl border p-2.5 sm:p-3 transition-all flex items-center justify-between gap-3 bg-white shadow-2xs ${
          error
            ? 'border-rose-400 ring-1 ring-rose-400 bg-rose-50/20'
            : isOpen
            ? 'border-[#087E80] ring-2 ring-[#087E80]/20 shadow-xs'
            : 'border-slate-200 hover:border-teal-300 hover:bg-slate-50/50'
        } ${disabled ? 'bg-slate-100 cursor-not-allowed opacity-75' : 'cursor-pointer'}`}
      >
        {currentDoctor ? (
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="relative shrink-0">
              <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 text-[#087E80] font-bold text-xs flex items-center justify-center">
                {currentDoctor.avatar || currentDoctor.name?.replace('Dr.', '').trim().charAt(0) || 'D'}
              </div>
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 border-2 border-white rounded-full ${
                  isCurrentDoctorAvailable ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
                title={isCurrentDoctorAvailable ? 'Available on chosen date' : 'Not scheduled on this day'}
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-slate-900 truncate">
                  {currentDoctor.name}
                </span>
                {isCurrentDoctorAvailable ? (
                  <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded-full inline-flex items-center gap-1 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Available Today
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded-full shrink-0">
                    Off on {dayKey}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500 truncate">
                <span className="text-[#087E80] font-medium">
                  {currentDoctor.specialization || 'General OPD'}
                </span>
                {currentDoctor.room && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="flex items-center gap-0.5 text-slate-400 font-mono text-[10px]">
                      <MapPin className="w-2.5 h-2.5" />
                      {currentDoctor.room}
                    </span>
                  </>
                )}
                {(currentDoctor.consultationFee || currentDoctor.consultation_fee) && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="font-semibold text-emerald-700 text-[10px]">
                      {currentDoctor.consultationFee || currentDoctor.consultation_fee}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-slate-400 text-xs py-1">
            <Stethoscope className="w-4 h-4 text-slate-400" />
            <span>Select Consulting Doctor...</span>
          </div>
        )}

        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[11px] font-semibold text-[#087E80] hidden sm:inline hover:underline">
            {isOpen ? 'Close' : 'Change'}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-[#087E80]' : ''
            }`}
          />
        </div>
      </button>

      {error && <p className="text-[11px] text-rose-600 mt-1">{error}</p>}

      {/* Popover / Dropdown Menu */}
      {isOpen && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 bg-white rounded-xl border border-slate-200/95 shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Header Bar */}
          <div className="p-3 bg-gradient-to-r from-teal-50/70 via-white to-slate-50 border-b border-slate-100">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-[#087E80] text-white flex items-center justify-center">
                  <Stethoscope className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 leading-tight">
                    Today&apos;s Available Doctors
                  </h4>
                  <p className="text-[10px] text-slate-500">
                    {formattedDate} ({dayKey} Roster)
                  </p>
                </div>
              </div>

              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>{availableToday.length} On Duty</span>
              </span>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by doctor name or specialty..."
                className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                autoFocus
              />
            </div>
          </div>

          {/* Doctors List Scroll Container */}
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 p-2 space-y-1">
            {/* Section 1: Today's Available Doctors */}
            {availableToday.length > 0 && (
              <div>
                <div className="px-2 py-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase flex items-center justify-between">
                  <span>Available on {dayKey}</span>
                  <span className="text-emerald-600 font-semibold">{availableToday.length} Active</span>
                </div>

                <div className="space-y-1 mt-1">
                  {availableToday.map((doc) => {
                    const isSelected = doc.id === selectedDoctorId;
                    const slot1 = doc.slotsForDay[0];
                    const slot2 = doc.slotsForDay[1];
                    const slot1Text = slot1?.startTime && slot1?.endTime ? `${slot1.startTime} - ${slot1.endTime}` : null;
                    const slot2Text = slot2?.startTime && slot2?.endTime ? `${slot2.startTime} - ${slot2.endTime}` : null;

                    return (
                      <div
                        key={doc.id}
                        onClick={() => handleSelect(doc.id)}
                        className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-teal-50/80 border-[#087E80] ring-1 ring-[#087E80]/20'
                            : 'bg-white hover:bg-slate-50 border-slate-200/80 hover:border-teal-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            {/* Avatar */}
                            <div className="relative shrink-0 mt-0.5">
                              <div
                                className={`w-8 h-8 rounded-lg font-bold text-xs flex items-center justify-center ${
                                  isSelected
                                    ? 'bg-[#087E80] text-white'
                                    : 'bg-teal-50 text-[#087E80] border border-teal-200'
                                }`}
                              >
                                {doc.avatar || doc.name?.replace('Dr.', '').trim().charAt(0) || 'D'}
                              </div>
                              <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-emerald-500 border-2 border-white rounded-full" />
                            </div>

                            {/* Info */}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-slate-900 truncate">
                                  {doc.name}
                                </span>
                                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded">
                                  On Duty
                                </span>
                              </div>

                              <div className="text-[11px] text-[#087E80] font-medium truncate mt-0.5">
                                {doc.specialization || 'General OPD'}
                              </div>

                              {/* Room & Fee */}
                              <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500">
                                {doc.room && (
                                  <span className="flex items-center gap-0.5 font-mono text-slate-600 bg-slate-100 px-1 py-0.2 rounded">
                                    <MapPin className="w-2.5 h-2.5 text-slate-400" />
                                    {doc.room}
                                  </span>
                                )}
                                {(doc.consultationFee || doc.consultation_fee) && (
                                  <span className="font-semibold text-emerald-700">
                                    Fee: {doc.consultationFee || doc.consultation_fee}
                                  </span>
                                )}
                              </div>

                              {/* Slot Timings */}
                              {(slot1Text || slot2Text) && (
                                <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] text-slate-600">
                                  {slot1Text && (
                                    <span className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200/70 px-1.5 py-0.2 rounded font-mono">
                                      <Clock className="w-2.5 h-2.5 text-[#087E80]" />
                                      {slot1Text}
                                    </span>
                                  )}
                                  {slot2Text && (
                                    <span className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200/70 px-1.5 py-0.2 rounded font-mono">
                                      <Clock className="w-2.5 h-2.5 text-amber-600" />
                                      {slot2Text}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Selected check */}
                          {isSelected && (
                            <div className="w-5 h-5 rounded-full bg-[#087E80] text-white flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Section 2: Other Doctors (Not Scheduled on chosen day) */}
            {otherDoctors.length > 0 && (
              <div className="pt-2">
                <div className="px-2 py-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase flex items-center justify-between">
                  <span>Other Doctors (Off on {dayKey})</span>
                  <span className="text-slate-400 font-normal">{otherDoctors.length}</span>
                </div>

                <div className="space-y-1 mt-1 opacity-70 hover:opacity-100 transition-opacity">
                  {otherDoctors.map((doc) => {
                    const isSelected = doc.id === selectedDoctorId;

                    return (
                      <div
                        key={doc.id}
                        onClick={() => handleSelect(doc.id)}
                        className={`p-2 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-amber-50/70 border-amber-300 ring-1 ring-amber-300'
                            : 'bg-slate-50/50 hover:bg-slate-100/70 border-slate-200/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-500 font-bold text-xs flex items-center justify-center shrink-0">
                              {doc.name?.replace('Dr.', '').trim().charAt(0) || 'D'}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-700 truncate">
                                {doc.name}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {doc.specialization} • Off on {dayKey}
                              </div>
                            </div>
                          </div>

                          <span className="text-[10px] text-slate-400 bg-white border border-slate-200 px-1.5 py-0.5 rounded shrink-0">
                            Select anyway
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* No Doctors Found in search */}
            {availableToday.length === 0 && otherDoctors.length === 0 && (
              <div className="py-6 text-center text-xs text-slate-400 space-y-1">
                <AlertCircle className="w-5 h-5 text-slate-300 mx-auto" />
                <p>No doctors found matching &ldquo;{searchTerm}&rdquo;</p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-2 bg-slate-50 border-t border-slate-100 text-[10px] text-slate-400 flex items-center justify-between px-3">
            <span>Showing available doctors for {dayKey}</span>
            <span className="text-[#087E80] font-medium">Click to select</span>
          </div>
        </div>
      )}
    </div>
  );
}
