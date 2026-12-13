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
  Activity,
  Users,
  UserCheck,
} from 'lucide-react';
import { getDoctorSlotsForDay } from '@/data/doctorSlots';

export default function TodayAvailableDoctors({
  doctors = [],
  appointments = [],
  selectedDate,
  selectedDoctorId = 'All Doctors',
  onSelectDoctor,
  onBookDoctor,
  onFilterDoctor,
  onManageAvailability,
  isQueueView = false,
}) {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const todayIso = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }, []);

  const activeDate = selectedDate || todayIso;
  const isToday = activeDate === todayIso;

  // Parse current day name and formatted date
  const { currentDayName, formattedDate } = useMemo(() => {
    if (!activeDate) {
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
    const parts = activeDate.split('-');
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
    return { currentDayName: fallbackDay, formattedDate: activeDate };
  }, [activeDate]);

  // Compute live queue statistics and currently going token for every doctor
  const doctorStats = useMemo(() => {
    const stats = {};
    const dateToMatch = activeDate;

    doctors.forEach((doc) => {
      const docNameNorm = (doc.name || '').toLowerCase().trim();
      const docApts = (appointments || []).filter((apt) => {
        // Date match
        const aptDate = apt.date || apt.appointmentDate;
        if (dateToMatch && aptDate && aptDate !== dateToMatch) {
          return false;
        }
        // Doctor match by ID or normalized name
        const aDocId = apt.doctorId || apt.doctor_id;
        const aDocName = (apt.doctorName || apt.doctor_name || apt.doctor || '').toLowerCase().trim();
        return aDocId === doc.id || (docNameNorm && aDocName === docNameNorm);
      });

      // Sort by serial_no, token number, or start_minutes
      const sorted = [...docApts].sort((a, b) => {
        const getNum = (item) => {
          if (item.serialNo !== undefined && item.serialNo !== null) return Number(item.serialNo);
          if (item.serial_no !== undefined && item.serial_no !== null) return Number(item.serial_no);
          const m = (item.token || '').match(/\d+/);
          return m ? parseInt(m[0], 10) : 9999;
        };
        return getNum(a) - getNum(b);
      });

      const total = sorted.length;
      const inConsultationList = sorted.filter(
        (a) => a.status === 'In Consultation' || a.status === 'In Progress'
      );
      const waitingList = sorted.filter(
        (a) => a.status === 'Scheduled' || a.status === 'Waiting' || a.status === 'Arrived'
      );
      const completedList = sorted.filter(
        (a) => a.status === 'Completed' || a.status === 'Done'
      );
      const cancelledList = sorted.filter((a) => a.status === 'Cancelled');

      // Determine currently going token or next in line
      let currentTokenInfo = null;
      if (inConsultationList.length > 0) {
        const active = inConsultationList[0];
        const tok = active.token || (active.serialNo ? `#${active.serialNo}` : '#1');
        currentTokenInfo = {
          state: 'IN_CONSULTATION',
          token: tok,
          patientName: active.patientName || active.patient_name || 'Patient',
          timeSlot: active.startTime || active.start_time || '',
          id: active.id,
        };
      } else if (waitingList.length > 0) {
        const next = waitingList[0];
        const tok = next.token || (next.serialNo ? `#${next.serialNo}` : '#1');
        currentTokenInfo = {
          state: 'WAITING',
          token: tok,
          patientName: next.patientName || next.patient_name || 'Patient',
          timeSlot: next.startTime || next.start_time || '',
          id: next.id,
        };
      } else if (total > 0 && completedList.length === total) {
        currentTokenInfo = {
          state: 'ALL_COMPLETED',
          count: total,
        };
      } else {
        currentTokenInfo = {
          state: 'NO_QUEUE',
        };
      }

      stats[doc.id] = {
        total,
        inConsultationCount: inConsultationList.length,
        waitingCount: waitingList.length,
        completedCount: completedList.length,
        cancelledCount: cancelledList.length,
        currentTokenInfo,
        appointments: sorted,
      };
    });

    return stats;
  }, [doctors, appointments, activeDate]);

  // Filter available doctors for today / selected date:
  // Include doctors on duty OR any doctor who has appointments booked on this date!
  const availableDoctors = useMemo(() => {
    return doctors.filter((doc) => {
      const stats = doctorStats[doc.id];
      if (stats && stats.total > 0) return true; // always show doctors with appointments
      if (doc.available === false) return false;
      const slots = getDoctorSlotsForDay(doc, currentDayName);
      if (slots && slots.length > 0) return true;
      const workingDays = doc.workingDays || doc.working_days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      return Array.isArray(workingDays) && workingDays.includes(currentDayName);
    });
  }, [doctors, doctorStats, currentDayName]);

  // Overall aggregate queue statistics for top bar
  const overallQueueStats = useMemo(() => {
    let totalAppointments = 0;
    let totalInConsultation = 0;
    let totalWaiting = 0;
    let totalCompleted = 0;

    availableDoctors.forEach((doc) => {
      const st = doctorStats[doc.id];
      if (st) {
        totalAppointments += st.total;
        totalInConsultation += st.inConsultationCount;
        totalWaiting += st.waitingCount;
        totalCompleted += st.completedCount;
      }
    });

    return {
      totalAppointments,
      totalInConsultation,
      totalWaiting,
      totalCompleted,
    };
  }, [availableDoctors, doctorStats]);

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
          <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shadow-2xs shrink-0">
            <Activity className="w-4 h-4 animate-pulse" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-bold text-sm text-slate-900 leading-tight">
                {isQueueView
                  ? (isToday ? "OPD Doctor Queues & Active Token Monitor" : `OPD Queues on ${formattedDate}`)
                  : (isToday ? "Today's Available Doctors & OPD Queue" : `Available Doctors on ${currentDayName}`)}
              </h2>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                isToday
                  ? 'text-emerald-700 bg-emerald-50 border border-emerald-200/80'
                  : 'text-amber-800 bg-amber-50 border border-amber-200/80'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isToday ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                <span>
                  {availableDoctors.length} {isToday ? 'On Duty' : 'Scheduled'}
                </span>
              </span>

              {overallQueueStats.totalAppointments > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-[#087E80] border border-teal-200 inline-flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  <span>{overallQueueStats.totalAppointments} Total in Queue</span>
                </span>
              )}

              {overallQueueStats.totalInConsultation > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 inline-flex items-center gap-1 animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
                  <span>{overallQueueStats.totalInConsultation} In Consultation Now</span>
                </span>
              )}
            </div>

            <p className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5 truncate">
              <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
              <span>{formattedDate}</span>
              <span className="hidden sm:inline text-slate-300">•</span>
              <span className="hidden sm:inline font-medium text-slate-600">
                Live Doctor Consultation Tokens &amp; Queue Breakdown
              </span>
            </p>
          </div>
        </div>

        {/* Right side controls: Filter Status & Rosters link */}
        <div className="flex items-center gap-2 text-xs shrink-0">
          {activeDoctor && (
            <button
              type="button"
              onClick={() => {
                if (onFilterDoctor) onFilterDoctor('All Doctors');
                else if (onSelectDoctor) onSelectDoctor('All Doctors');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 text-[#087E80] border border-teal-200 text-[11px] font-bold hover:bg-teal-100 transition-colors shadow-2xs cursor-pointer"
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
            const stats = doctorStats[doc.id] || {
              total: 0,
              inConsultationCount: 0,
              waitingCount: 0,
              completedCount: 0,
              cancelledCount: 0,
              currentTokenInfo: { state: 'NO_QUEUE' },
            };
            const { total, inConsultationCount, waitingCount, completedCount, currentTokenInfo } = stats;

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
                  if (onFilterDoctor) {
                    onFilterDoctor(doc.id);
                  } else if (onSelectDoctor) {
                    onSelectDoctor(doc.id);
                  }
                }}
                className={`group relative rounded-xl border p-3.5 transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-teal-50/80 border-[#087E80] ring-2 ring-[#087E80]/30 shadow-md'
                    : 'bg-white hover:bg-slate-50/80 border-slate-200/90 hover:border-[#087E80] hover:shadow-md'
                }`}
              >
                <div>
                  {/* Top Section: Avatar & Info */}
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <div
                        className={`w-10 h-10 rounded-xl font-black text-sm flex items-center justify-center transition-colors ${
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
                            isSelected ? 'text-[#087E80]' : 'text-slate-900 group-hover:text-[#087E80]'
                          }`}
                        >
                          {doc.name}
                        </h3>
                        {isSelected ? (
                          <span className="shrink-0 text-[10px] font-black text-teal-900 bg-teal-100 px-1.5 py-0.5 rounded flex items-center gap-0.5 border border-teal-300">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            Filtered
                          </span>
                        ) : (
                          <span className="shrink-0 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                            On Duty
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] text-[#087E80] font-bold truncate mt-0.5">
                        {doc.specialization || 'General OPD'}
                      </div>

                      {/* Room & Fee */}
                      <div className="flex items-center gap-2 mt-1 text-[11px]">
                        {doc.room && (
                          <span className="flex items-center gap-0.5 font-mono font-bold text-slate-700 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200 text-[10px]">
                            <MapPin className="w-2.5 h-2.5 text-slate-500" />
                            {doc.room}
                          </span>
                        )}
                        {(doc.consultationFee || doc.consultation_fee) && (
                          <span className="font-extrabold text-emerald-800 text-[10px]">
                            {doc.consultationFee || doc.consultation_fee}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* HERO TOKEN DISPLAY: Currently which token number is going on */}
                  <div className="mt-3">
                    {currentTokenInfo.state === 'IN_CONSULTATION' && (
                      <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-300 shadow-2xs">
                        <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold text-emerald-800 uppercase tracking-wide">
                          <span className="flex items-center gap-1.5">
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
                            </span>
                            Now Serving
                          </span>
                          <span className="text-[9px] font-black text-emerald-800 bg-emerald-200/80 px-1.5 py-0.2 rounded">
                            IN CONSULTATION
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-2 mt-1">
                          <span className="text-base font-black font-mono text-emerald-950">
                            Token {currentTokenInfo.token}
                          </span>
                          <span className="text-xs font-bold text-slate-900 truncate max-w-[130px]" title={currentTokenInfo.patientName}>
                            {currentTokenInfo.patientName}
                          </span>
                        </div>
                        {currentTokenInfo.timeSlot && (
                          <div className="text-[10px] text-emerald-700 font-mono mt-0.5 flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" />
                            <span>Slot: {currentTokenInfo.timeSlot}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {currentTokenInfo.state === 'WAITING' && (
                      <div className="p-2.5 rounded-lg bg-amber-50/90 border border-amber-200/90 shadow-2xs">
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-amber-800 uppercase tracking-wide">
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-3 h-3 text-amber-600" />
                            Next in Line
                          </span>
                          <span className="text-[9px] font-bold text-amber-800 bg-amber-200/80 px-1.5 py-0.2 rounded">
                            WAITING
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-2 mt-1">
                          <span className="text-base font-black font-mono text-amber-950">
                            Token {currentTokenInfo.token}
                          </span>
                          <span className="text-xs font-bold text-slate-900 truncate max-w-[130px]" title={currentTokenInfo.patientName}>
                            {currentTokenInfo.patientName}
                          </span>
                        </div>
                        <div className="text-[10px] text-amber-700 font-medium mt-0.5">
                          Doctor ready for consultation
                        </div>
                      </div>
                    )}

                    {currentTokenInfo.state === 'ALL_COMPLETED' && (
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Queue Completed</span>
                        </div>
                        <div className="text-xs font-bold text-slate-800 mt-0.5">
                          All {currentTokenInfo.count} appointments attended ✓
                        </div>
                      </div>
                    )}

                    {currentTokenInfo.state === 'NO_QUEUE' && (
                      <div className="p-2 rounded-lg bg-slate-50 border border-dashed border-slate-200 text-center">
                        <span className="text-[11px] font-medium text-slate-500">
                          No Queue Today · 0 Appointments
                        </span>
                      </div>
                    )}
                  </div>

                  {/* APPOINTMENTS COUNT & QUEUE BREAKDOWN */}
                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1 font-bold text-slate-900">
                      <Users className="w-3.5 h-3.5 text-[#087E80]" />
                      <span>{total} Appointments</span>
                    </div>

                    <div className="flex items-center gap-1 text-[10px]">
                      {inConsultationCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold" title="Currently inside doctor room">
                          {inConsultationCount} Active
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold" title="Waiting in waiting area">
                        {waitingCount} Waiting
                      </span>
                      {completedCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold" title="Completed">
                          {completedCount} Done
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Timings row */}
                  <div className="mt-2 pt-1.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1 text-[10px]">
                    <div className="flex flex-wrap items-center gap-1 text-slate-600 font-mono">
                      {slot1Time && (
                        <span className="inline-flex items-center gap-1 bg-slate-50 px-1.5 py-0.2 rounded border border-slate-200">
                          <Clock className="w-2.5 h-2.5 text-[#087E80]" />
                          <span>{slot1Time}</span>
                        </span>
                      )}
                      {slot2Time && (
                        <span className="inline-flex items-center gap-1 bg-slate-50 px-1.5 py-0.2 rounded border border-slate-200">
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
                        className="text-[10px] text-slate-400 hover:text-black hover:underline flex items-center gap-0.5 ml-auto font-medium cursor-pointer"
                        title="Edit Doctor Availability"
                      >
                        <Settings className="w-2.5 h-2.5" />
                        <span>Edit</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Direct Action Bar: Filter Queue Button & Book Button */}
                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onFilterDoctor) {
                        onFilterDoctor(doc.id);
                      } else if (onSelectDoctor) {
                        onSelectDoctor(doc.id);
                      }
                    }}
                    className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-teal-700 hover:bg-teal-800 text-white'
                        : 'bg-teal-50 hover:bg-teal-100 text-[#087E80] border border-teal-200/90'
                    }`}
                    title={isSelected ? "Click to clear doctor filter" : `Filter OPD Queue for ${doc.name}`}
                  >
                    <Filter className="w-3.5 h-3.5" />
                    <span>{isSelected ? 'Filtered (Reset)' : `View Queue (${total})`}</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onBookDoctor) {
                        onBookDoctor(doc);
                      }
                    }}
                    className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 hover:text-[#087E80] transition-colors cursor-pointer"
                    title={`Book New Appointment for ${doc.name}`}
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                  </button>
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
