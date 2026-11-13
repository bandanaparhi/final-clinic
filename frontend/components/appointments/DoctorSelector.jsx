'use client';

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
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
  X,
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
  const [openUpwards, setOpenUpwards] = useState(false);
  const [maxListHeight, setMaxListHeight] = useState(240);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef(null);
  const popoverRef = useRef(null);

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
        const specMatch = (doc.specialization || doc.specialty || '').toLowerCase().includes(query);
        const roomMatch = (doc.room || '').toLowerCase().includes(query);
        const phoneMatch = (doc.phone || '').toLowerCase().includes(query);
        if (!nameMatch && !specMatch && !roomMatch && !phoneMatch) return;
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

  // Smart calculation: Decide whether to open Upwards or Downwards to never overflow the screen
  const calculatePosition = useCallback(() => {
    if (!dropdownRef.current) return;
    const rect = dropdownRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const spaceBelow = viewportHeight - rect.bottom - 16;
    const spaceAbove = rect.top - 16;

    // Popover needs approx 260px min to be comfortable
    const shouldOpenUp = spaceBelow < 270 && spaceAbove > spaceBelow;
    setOpenUpwards(shouldOpenUp);

    // Calculate available height for the scrollable list (subtracting ~90px for header + search + footer)
    const availableVerticalSpace = shouldOpenUp ? spaceAbove : spaceBelow;
    const calculatedListHeight = Math.max(140, Math.min(240, availableVerticalSpace - 95));
    setMaxListHeight(calculatedListHeight);
  }, []);

  // Update position on open, scroll, or resize
  useEffect(() => {
    if (isOpen) {
      calculatePosition();

      // Ensure the dropdown is smoothly brought into view
      const scrollTimer = setTimeout(() => {
        if (dropdownRef.current) {
          dropdownRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }, 40);

      window.addEventListener('resize', calculatePosition);
      window.addEventListener('scroll', calculatePosition, true);

      return () => {
        clearTimeout(scrollTimer);
        window.removeEventListener('resize', calculatePosition);
        window.removeEventListener('scroll', calculatePosition, true);
      };
    }
  }, [isOpen, calculatePosition]);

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
        data-form-focusable="true"
        disabled={disabled || doctors.length === 0}
        onClick={() => {
          calculatePosition();
          setIsOpen((prev) => !prev);
        }}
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
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-teal-50 border border-teal-200 text-[#087E80] font-bold text-xs flex items-center justify-center">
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

      {/* Popover / Dropdown Menu: Screen-safe positioning (Opens UP or DOWN automatically) */}
      {isOpen && (
        <div
          ref={popoverRef}
          className={`absolute left-0 right-0 z-[70] bg-white rounded-xl border border-slate-200/95 shadow-2xl overflow-hidden animate-in fade-in duration-150 ${
            openUpwards
              ? 'bottom-full mb-2 slide-in-from-bottom-2'
              : 'top-full mt-2 slide-in-from-top-2'
          }`}
          style={{
            maxHeight: 'calc(100vh - 120px)',
          }}
        >
          {/* Header Bar */}
          <div className="p-2.5 sm:p-3 bg-gradient-to-r from-teal-50/70 via-white to-slate-50 border-b border-slate-100">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-[#087E80] text-white flex items-center justify-center shrink-0">
                  <Stethoscope className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-slate-900 leading-tight truncate">
                    Today&apos;s Available Doctors
                  </h4>
                  <p className="text-[10px] text-slate-500 truncate">
                    {formattedDate} ({dayKey} Roster)
                  </p>
                </div>
              </div>

              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0">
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
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (availableToday.length > 0) {
                      handleSelect(availableToday[0].id);
                    } else if (otherDoctors.length > 0) {
                      handleSelect(otherDoctors[0].id);
                    }
                  }
                }}
                placeholder="Search by doctor name, specialty, or room..."
                className="w-full text-xs pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                autoFocus
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2 top-2 p-0.5 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Doctors List Scroll Container with Dynamic Height */}
          <div
            className="overflow-y-auto divide-y divide-slate-100 p-2 space-y-1"
            style={{ maxHeight: `${maxListHeight}px` }}
          >
            {/* Section 1: Today's Available Doctors */}
            {availableToday.length > 0 && (
              <div>
                <div className="px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase flex items-center justify-between">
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
                        className={`p-2 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-teal-50/80 border-[#087E80] ring-1 ring-[#087E80]/20'
                            : 'bg-white hover:bg-slate-50 border-slate-200/80 hover:border-teal-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {/* Avatar */}
                            <div className="relative shrink-0">
                              <div
                                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg font-bold text-xs flex items-center justify-center ${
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
                                <span className="text-[9px] font-semibold text-emerald-700 bg-emerald-50 px-1 py-0.2 rounded">
                                  On Duty
                                </span>
                              </div>

                              <div className="text-[10px] text-[#087E80] font-medium truncate">
                                {doc.specialization || 'General OPD'}
                                {doc.room && <span className="text-slate-400 font-mono ml-1.5">({doc.room})</span>}
                              </div>

                              {/* Slot Timings & Fee */}
                              <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[9px] text-slate-500">
                                {(slot1Text || slot2Text) && (
                                  <span className="inline-flex items-center gap-0.5 font-mono text-slate-600 bg-slate-100 px-1 py-0.2 rounded">
                                    <Clock className="w-2.5 h-2.5 text-[#087E80]" />
                                    <span>{slot1Text || slot2Text}</span>
                                  </span>
                                )}
                                {(doc.consultationFee || doc.consultation_fee) && (
                                  <span className="font-semibold text-emerald-700">
                                    {doc.consultationFee || doc.consultation_fee}
                                  </span>
                                )}
                              </div>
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
              <div className="pt-1.5">
                <div className="px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase flex items-center justify-between">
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
                        className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-amber-50/70 border-amber-300 ring-1 ring-amber-300'
                            : 'bg-slate-50/50 hover:bg-slate-100/70 border-slate-200/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-6 h-6 rounded-md bg-slate-100 text-slate-500 font-bold text-[10px] flex items-center justify-center shrink-0">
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

                          <span className="text-[9px] text-slate-400 bg-white border border-slate-200 px-1 py-0.2 rounded shrink-0">
                            Select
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
              <div className="py-4 text-center text-xs text-slate-400 space-y-1">
                <AlertCircle className="w-4 h-4 text-slate-300 mx-auto" />
                <p>No doctors found matching &ldquo;{searchTerm}&rdquo;</p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-1.5 sm:p-2 bg-slate-50 border-t border-slate-100 text-[10px] text-slate-400 flex items-center justify-between px-3">
            <span>Showing available doctors for {dayKey}</span>
            <span className="text-[#087E80] font-medium">Click to select</span>
          </div>
        </div>
      )}
    </div>
  );
}
