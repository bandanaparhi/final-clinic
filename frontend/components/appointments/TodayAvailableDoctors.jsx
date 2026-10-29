'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Stethoscope, Clock, CheckCircle2, MapPin, ChevronRight, Sparkles } from 'lucide-react';

export default function TodayAvailableDoctors({
  doctors = [],
  selectedDate,
  onSelectDoctor,
  onManageAvailability,
}) {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Parse current day name
  const currentDayName = useMemo(() => {
    if (!selectedDate) {
      return dayNames[new Date().getDay()];
    }
    const parts = selectedDate.split('-');
    if (parts.length === 3) {
      const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      if (!isNaN(dt)) {
        return dayNames[dt.getDay()];
      }
    }
    return dayNames[new Date().getDay()];
  }, [selectedDate]);

  // Filter available doctors for today / selected date
  const availableDoctors = useMemo(() => {
    return doctors.filter((doc) => {
      if (doc.available === false) return false;
      if (Array.isArray(doc.working_days) && doc.working_days.length > 0) {
        return doc.working_days.includes(currentDayName);
      }
      return true;
    });
  }, [doctors, currentDayName]);

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
            <Stethoscope className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="font-bold text-xs text-slate-900 leading-none">
              Today's Available Doctors
            </h3>
            <span className="text-[10px] text-slate-400">
              {currentDayName} OPD Roster
            </span>
          </div>
        </div>

        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>{availableDoctors.length} On Duty</span>
        </span>
      </div>

      {/* Available Doctors List */}
      <div className="space-y-2.5 max-h-[380px] overflow-y-auto divide-y divide-slate-100">
        {availableDoctors.length > 0 ? (
          availableDoctors.map((doc) => {
            const slot1Time = doc.slot1 ? `${doc.slot1.startTime} - ${doc.slot1.endTime}` : null;
            const slot2Time = doc.slot2 ? `${doc.slot2.startTime} - ${doc.slot2.endTime}` : null;

            return (
              <div
                key={doc.id}
                onClick={() => onSelectDoctor && onSelectDoctor(doc.id)}
                className="pt-2.5 first:pt-0 group hover:bg-slate-50/80 p-2 rounded-lg transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {/* Avatar with live status dot */}
                    <div className="relative shrink-0">
                      <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 text-[#087E80] font-bold text-xs flex items-center justify-center">
                        {doc.avatar || doc.name?.charAt(0) || 'D'}
                      </div>
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
                    </div>

                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate group-hover:text-[#087E80] transition-colors">
                        {doc.name}
                      </div>
                      <div className="text-[11px] text-slate-500 font-medium truncate">
                        {doc.specialization || 'General OPD'}
                      </div>

                      {/* Room & Fee */}
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                        {doc.room && (
                          <span className="flex items-center gap-0.5 font-mono">
                            <MapPin className="w-2.5 h-2.5 text-slate-400" />
                            {doc.room}
                          </span>
                        )}
                        {(doc.consultationFee || doc.consultation_fee) && (
                          <>
                            <span>•</span>
                            <span className="font-semibold text-emerald-700">
                              {doc.consultationFee || doc.consultation_fee}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 group-hover:bg-[#087E80] group-hover:text-white px-2 py-0.5 rounded transition-colors shrink-0">
                    OPD
                  </span>
                </div>

                {/* Timings & Slots */}
                {(slot1Time || slot2Time) && (
                  <div className="mt-2 pt-1.5 border-t border-slate-100 flex flex-wrap gap-1 text-[10px] text-slate-500">
                    {slot1Time && (
                      <span className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200/60 px-1.5 py-0.5 rounded">
                        <Clock className="w-2.5 h-2.5 text-[#087E80]" />
                        <span>M: {slot1Time}</span>
                      </span>
                    )}
                    {slot2Time && (
                      <span className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200/60 px-1.5 py-0.5 rounded">
                        <Clock className="w-2.5 h-2.5 text-amber-600" />
                        <span>E: {slot2Time}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="py-6 text-center text-xs text-slate-400">
            <p>No consulting doctors available on {currentDayName}.</p>
          </div>
        )}
      </div>

      {/* Footer Link */}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
        <Link
          href="/staff"
          className="text-[#087E80] hover:text-[#066567] font-semibold hover:underline flex items-center gap-1"
        >
          <span>View All Doctor Rosters</span>
          <ChevronRight className="w-3 h-3" />
        </Link>
        {onManageAvailability && availableDoctors.length > 0 && (
          <button
            type="button"
            onClick={() => onManageAvailability(availableDoctors[0])}
            className="text-slate-400 hover:text-slate-700 text-[10px]"
          >
            Edit Hours
          </button>
        )}
      </div>
    </div>
  );
}
