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
  Settings,
} from 'lucide-react';
import { getDoctorSlotsForDay } from '@/data/doctorSlots';

export default function TodayAvailableDoctors({
  doctors = [],
  selectedDate,
  selectedDoctorId = 'All Doctors',
  onSelectDoctor,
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
                Today&apos;s Available Doctors
              </h2>
              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>{availableDoctors.length} On Duty</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5 truncate">
              <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
              <span>{formattedDate}</span>
              <span className="text-slate-300">•</span>
              <span className="font-medium text-slate-600">{currentDayName} OPD Roster</span>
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
                onClick={() => onSelectDoctor && onSelectDoctor(doc.id)}
                className={`group relative rounded-xl border p-3 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-teal-50/70 border-[#087E80] ring-2 ring-[#087E80]/20 shadow-xs'
                    : 'bg-slate-50/50 hover:bg-white border-slate-200 hover:border-teal-300 hover:shadow-xs'
                }`}
              >
                {/* Top Section: Avatar & Info */}
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="relative shrink-0">
                    <div
                      className={`w-9 h-9 rounded-lg font-bold text-xs flex items-center justify-center transition-colors ${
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
                        className={`text-xs font-bold truncate transition-colors ${
                          isSelected ? 'text-[#087E80]' : 'text-slate-900 group-hover:text-[#087E80]'
                        }`}
                      >
                        {doc.name}
                      </h3>
                      {isSelected ? (
                        <span className="shrink-0 text-[10px] font-semibold text-teal-800 bg-teal-100/90 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          Active
                        </span>
                      ) : (
                        <span className="shrink-0 text-[10px] font-medium text-slate-500 bg-white border border-slate-200/80 px-1.5 py-0.5 rounded opacity-80 group-hover:opacity-100">
                          OPD
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-[#087E80] font-medium truncate mt-0.5">
                      {doc.specialization || 'General OPD'}
                    </div>

                    {/* Room & Fee */}
                    <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500">
                      {doc.room && (
                        <span className="flex items-center gap-0.5 font-mono text-slate-600 bg-white/80 px-1 py-0.2 rounded border border-slate-200/60">
                          <MapPin className="w-2.5 h-2.5 text-slate-400" />
                          {doc.room}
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

                {/* Timings row */}
                <div className="mt-2 pt-2 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-1 text-[10px]">
                  <div className="flex flex-wrap items-center gap-1">
                    {slot1Time && (
                      <span className="inline-flex items-center gap-1 bg-white border border-slate-200/80 px-1.5 py-0.5 rounded text-slate-600 font-mono">
                        <Clock className="w-2.5 h-2.5 text-[#087E80]" />
                        <span>{slot1Time}</span>
                      </span>
                    )}
                    {slot2Time && (
                      <span className="inline-flex items-center gap-1 bg-white border border-slate-200/80 px-1.5 py-0.5 rounded text-slate-600 font-mono">
                        <Clock className="w-2.5 h-2.5 text-amber-600" />
                        <span>{slot2Time}</span>
                      </span>
                    )}
                    {!slot1Time && !slot2Time && (
                      <span className="text-slate-400 italic">Full day OPD</span>
                    )}
                  </div>

                  {onManageAvailability && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onManageAvailability(doc);
                      }}
                      className="text-[10px] text-slate-400 hover:text-slate-700 hover:underline flex items-center gap-0.5 ml-auto"
                      title="Edit Doctor Availability"
                    >
                      <Settings className="w-2.5 h-2.5" />
                      <span>Edit</span>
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
