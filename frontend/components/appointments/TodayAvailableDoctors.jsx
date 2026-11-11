'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  Stethoscope,
  Clock,
  CheckCircle2,
  MapPin,
  ChevronRight,
  Sparkles,
  Filter,
  X,
  Calendar,
  CalendarPlus,
  Plus,
  Settings,
} from 'lucide-react';
import { getDoctorSlotsForDay } from '@/data/doctorSlots';

export default function TodayAvailableDoctors({
  doctors = [],
  selectedDate,
  selectedDoctorId = 'All Doctors',
  onSelectDoctor,
  onBookDoctor,
  onFilterDoctor,
  onManageAvailability,
}) {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Parse current day name and formatted date
  const { currentDayName, formattedDate } = useMemo(() => {
    if (!selectedDate) {
      const today = new Date();
      return {
        currentDayName: dayNames[today.getDay()],
        formattedDate: today.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
      };
    }
    const parts = selectedDate.split('-');
    if (parts.length === 3) {
      const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      if (!isNaN(dt)) {
        return {
          currentDayName: dayNames[dt.getDay()],
          formattedDate: dt.toLocaleDateString('en-IN', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
        };
      }
    }
    const fallbackDay = dayNames[new Date().getDay()];
    return { currentDayName: fallbackDay, formattedDate: selectedDate };
  }, [selectedDate]);

  // Filter available doctors for today / selected date
  const availableDoctors = useMemo(() => {
    return doctors.filter((doc) => {
      if (doc.available === false) return false;
      const slots = getDoctorSlotsForDay(doc, currentDayName);
      if (slots && slots.length > 0) return true;
      const workingDays = doc.workingDays || doc.working_days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      return Array.isArray(workingDays) && workingDays.includes(currentDayName);
    });
  }, [doctors, currentDayName]);

  // Find active selected doctor if filtered
  const activeDoctor = useMemo(() => {
    if (!selectedDoctorId || selectedDoctorId === 'All Doctors') return null;
    return doctors.find((d) => d.id === selectedDoctorId);
  }, [doctors, selectedDoctorId]);

  const todayIso = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }, []);

  const isToday = selectedDate === todayIso;

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 sm:p-4 shadow-2xs space-y-3 transition-all">
      {/* Head Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shadow-2xs shrink-0">
            <Stethoscope className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-bold text-sm text-slate-900 leading-tight">
                {isToday ? "Today's Available Doctors" : `Available Doctors on ${currentDayName}`}
              </h2>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                isToday
                  ? 'text-emerald-700 bg-emerald-50 border border-emerald-200/80'
                  : 'text-amber-800 bg-amber-50 border border-amber-200/80'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isToday ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                <span>
                  {availableDoctors.length} {isToday ? 'On Duty Today' : 'Scheduled'}
                </span>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5 truncate">
              <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
              <span>{formattedDate}</span>
              <span className="text-slate-300">•</span>
              <span className="font-medium text-slate-600">
                {currentDayName} OPD Roster {isToday ? '(Today)' : '(Scheduled Roster)'}
              </span>
            </p>
          </div>
        </div>

        {/* Right side controls: Filter Status & Rosters link */}
        <div className="flex items-center gap-2 text-xs shrink-0">
          {activeDoctor && (
            <button
              type="button"
              onClick={() => onSelectDoctor && onSelectDoctor('All Doctors')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 text-[#087E80] border border-teal-200 text-[11px] font-medium hover:bg-teal-100 transition-colors"
              title="Click to reset filter and show all doctors"
            >
              <Filter className="w-3 h-3" />
              <span>Showing: {activeDoctor.name}</span>
              <X className="w-3 h-3 ml-0.5 text-teal-600 hover:text-teal-900" />
            </button>
          )}

          <Link
            href="/staff"
            className="text-[11px] font-semibold text-[#087E80] hover:text-[#066567] hover:underline flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-50 transition-colors"
          >
            <span>Doctor Rosters</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Available Doctors Cards Row / Grid */}
      {availableDoctors.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {availableDoctors.map((doc) => {
            const isSelected = selectedDoctorId === doc.id;
            const slots = getDoctorSlotsForDay(doc, currentDayName);

            // Extract slot times
            const slot1 = slots[0] || (doc.slot1?.startTime ? doc.slot1 : null);
            const slot2 = slots[1] || (doc.slot2?.startTime ? doc.slot2 : null);

            const slot1Time = slot1?.startTime && slot1?.endTime ? `${slot1.startTime} - ${slot1.endTime}` : null;
            const slot2Time = slot2?.startTime && slot2?.endTime ? `${slot2.startTime} - ${slot2.endTime}` : null;

            return (
              <div
                key={doc.id}
                onClick={() => {
                  if (onBookDoctor) {
                    onBookDoctor(doc);
                  } else if (onSelectDoctor) {
                    onSelectDoctor(doc.id);
                  }
                }}
                className={`group relative rounded-xl border p-3.5 transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-teal-50/80 border-[#087E80] ring-2 ring-[#087E80]/20 shadow-sm'
                    : 'bg-white hover:bg-slate-50 border-slate-300 hover:border-[#087E80] hover:shadow-md'
                }`}
              >
                <div>
                  {/* Top Section: Avatar & Info */}
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <div
                        className={`w-9 h-9 rounded-lg font-black text-xs flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-[#087E80] text-white shadow-xs'
                            : 'bg-teal-50 text-[#087E80] border border-teal-200 group-hover:bg-[#087E80] group-hover:text-white'
                        }`}
                      >
                        {doc.avatar || doc.name?.replace('Dr.', '').trim().charAt(0) || 'D'}
                      </div>
                      <span
                        className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full"
                        title="Available Today"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <h3
                          className={`text-xs font-black truncate transition-colors ${
                            isSelected ? 'text-[#087E80]' : 'text-black group-hover:text-[#087E80]'
                          }`}
                        >
                          {doc.name}
                        </h3>
                        {isSelected ? (
                          <span className="shrink-0 text-[10px] font-black text-teal-900 bg-teal-100 px-1.5 py-0.5 rounded flex items-center gap-0.5 border border-teal-300">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            Selected
                          </span>
                        ) : (
                          <span className="shrink-0 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                            On Duty
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] text-[#087E80] font-extrabold truncate mt-0.5">
                        {doc.specialization || 'General OPD'}
                      </div>

                      {/* Room & Fee */}
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-700">
                        {doc.room && (
                          <span className="flex items-center gap-0.5 font-mono font-bold text-slate-800 bg-slate-100 px-1 py-0.2 rounded border border-slate-200">
                            <MapPin className="w-2.5 h-2.5 text-slate-500" />
                            {doc.room}
                          </span>
                        )}
                        {(doc.consultationFee || doc.consultation_fee) && (
                          <span className="font-extrabold text-emerald-800">
                            {doc.consultationFee || doc.consultation_fee}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Timings row */}
                  <div className="mt-2.5 pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-1 text-[10px]">
                    <div className="flex flex-wrap items-center gap-1">
                      {slot1Time && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onBookDoctor) {
                              onBookDoctor(doc, slot1.startTime);
                            } else if (onSelectDoctor) {
                              onSelectDoctor(doc.id, slot1.startTime);
                            }
                          }}
                          className="inline-flex items-center gap-1 bg-white hover:bg-teal-50 border border-slate-200/90 hover:border-teal-400 px-1.5 py-0.5 rounded text-slate-800 font-mono font-bold transition-colors shadow-2xs cursor-pointer"
                          title={`Select ${slot1.name || 'Morning Slot'} (${slot1Time})`}
                        >
                          <Clock className="w-2.5 h-2.5 text-[#087E80]" />
                          <span>{slot1Time}</span>
                        </button>
                      )}
                      {slot2Time && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onBookDoctor) {
                              onBookDoctor(doc, slot2.startTime);
                            } else if (onSelectDoctor) {
                              onSelectDoctor(doc.id, slot2.startTime);
                            }
                          }}
                          className="inline-flex items-center gap-1 bg-white hover:bg-amber-50 border border-slate-200/90 hover:border-amber-400 px-1.5 py-0.5 rounded text-slate-800 font-mono font-bold transition-colors shadow-2xs cursor-pointer"
                          title={`Select ${slot2.name || 'Evening Slot'} (${slot2Time})`}
                        >
                          <Clock className="w-2.5 h-2.5 text-amber-600" />
                          <span>{slot2Time}</span>
                        </button>
                      )}
                      {!slot1Time && !slot2Time && (
                        <span className="text-slate-500 italic font-semibold">Full day OPD</span>
                      )}
                    </div>

                    {onManageAvailability && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onManageAvailability(doc);
                        }}
                        className="text-[10px] text-slate-500 hover:text-black hover:underline flex items-center gap-0.5 ml-auto font-bold cursor-pointer"
                        title="Edit Doctor Availability"
                      >
                        <Settings className="w-2.5 h-2.5" />
                        <span>Edit</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Direct Action Bar: Book Appointment button */}
                <div className="mt-3 pt-2 border-t border-slate-200 flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onBookDoctor) {
                        onBookDoctor(doc);
                      } else if (onSelectDoctor) {
                        onSelectDoctor(doc.id);
                      }
                    }}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer"
                    title={`Open New Appointment for ${doc.name}`}
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Book Appointment</span>
                  </button>

                  {onFilterDoctor && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onFilterDoctor(doc.id);
                      }}
                      className={`p-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                        selectedDoctorId === doc.id
                          ? 'bg-teal-100 text-[#087E80] border-teal-300'
                          : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-300'
                      }`}
                      title={`Filter table below by ${doc.name}`}
                    >
                      <Filter className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-4 px-3 bg-slate-50/70 border border-dashed border-slate-200 rounded-lg text-center text-xs text-slate-500">
          <p className="font-medium">No doctors scheduled on {currentDayName} ({formattedDate}).</p>
          <div className="mt-1 flex items-center justify-center gap-3 text-[11px]">
            <Link href="/staff" className="text-[#087E80] hover:underline font-semibold">
              Manage Doctor Rosters →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
