'use client';

import React, { useState } from 'react';
import {
  Clock,
  User,
  Phone,
  CheckCircle2,
  Calendar,
  Plus,
  AlertCircle,
  Eye,
  CalendarClock,
  Sun,
  Moon,
  Check,
  Stethoscope,
  Filter,
  Sparkles,
  ChevronRight,
  MoreVertical,
  Activity,
  Users,
} from 'lucide-react';
import { getDoctorSlotsForDay, getDayKeyFromDate, isSlotExpiredForDate } from '@/data/doctorSlots';
import { getLocalTodayDate } from '@/services/api';

export default function DoctorSlotScheduleView({
  doctors = [],
  appointments = [],
  selectedDate,
  onSelectAppointment,
  onBookSlot,
  onManageAvailability,
  onReschedule,
  onEdit,
  onMarkCompleted,
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Check if selectedDate is today's local date or in the past
  const todayIso = React.useMemo(() => getLocalTodayDate(), []);
  const isToday = selectedDate === todayIso;
  const isPastDate = selectedDate < todayIso;

  // Format date display
  const formatHeaderDate = (isoDate) => {
    if (!isoDate) return '';
    const parts = isoDate.split('-');
    if (parts.length === 3) {
      const [y, m, d] = parts.map(Number);
      const dt = new Date(y, m - 1, d);
      if (!isNaN(dt.getTime())) {
        return dt.toLocaleDateString('en-IN', {
          weekday: 'long',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }
    }
    return isoDate;
  };

  // Doctors to display
  const activeDoctors = doctors;

  // Appointments on selected date
  const dateAppointments = appointments.filter((a) => (a.date || '').slice(0, 10) === selectedDate);

  // Helper to determine if an appointment falls in Slot 1 (Morning) or Slot 2 (Evening)
  const isMorningAppointment = (startTime) => {
    if (!startTime) return true;
    const lower = startTime.toLowerCase();
    if (lower.includes('am')) return true;
    // 12 PM is also morning/afternoon session before lunch
    if (lower.includes('12:')) return true;
    return false;
  };

  // Status badge styling
  const getStatusBadge = (status) => {
    switch (status) {
      case 'Completed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'In Consultation':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Cancelled':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'No Show':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Scheduled':
      default:
        return 'bg-blue-50 text-blue-700 border-blue-200';
    }
  };

  // Totals for metrics
  const totalBooked = dateAppointments.length;
  const inConsultCount = dateAppointments.filter((a) => a.status === 'In Consultation').length;
  const completedCount = dateAppointments.filter((a) => a.status === 'Completed').length;

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-card overflow-hidden">
      {/* 1. Top Header Banner */}
      <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-gradient-to-r from-slate-50 via-white to-teal-50/20">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200/80 flex items-center justify-center text-[#087E80]">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-slate-900">
                  {formatHeaderDate(selectedDate)}
                </h2>
                {isToday ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-[#087E80] border border-teal-200 inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#087E80] animate-pulse" />
                    Today
                  </span>
                ) : isPastDate ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                    Past Date (Booking Closed)
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    Upcoming Date
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Doctor OPD Consultation Sessions {isToday ? "(Live Today's Sessions)" : isPastDate ? '(Archived Past Sessions)' : '(Scheduled Sessions)'}
              </p>
            </div>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold shadow-2xs">
            <strong className="text-slate-900">{totalBooked}</strong> Total Bookings
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-200 text-purple-700 font-semibold">
            <strong>{inConsultCount}</strong> In Consultation
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold">
            <strong>{completedCount}</strong> Completed
          </span>
        </div>
      </div>

      {/* 2. Doctor Consultation Sessions List (2 Slots per Doctor) */}
      <div className="p-4 sm:p-5 space-y-6">
        {activeDoctors.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3 border border-slate-200">
              <User className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">No doctors on the appointment calendar</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">
              All doctors have been removed. Add or register a doctor to start scheduling consultations.
            </p>
          </div>
        ) : (
          activeDoctors.map((doctor) => {
          // Get all appointments for this doctor on the selected date
          const docAppointments = dateAppointments.filter((a) => a.doctorId === doctor.id);

          // Get slots configured for this specific day
          const daySlots = getDoctorSlotsForDay(doctor, selectedDate);
          const isDoctorAvailable = daySlots.length > 0;
          const dayKey = getDayKeyFromDate(selectedDate);

          return (
            <div
              key={doctor.id}
              className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden"
            >
              {/* Doctor Header Banner */}
              <div className="p-4 bg-gradient-to-r from-slate-50 via-white to-slate-50/50 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-full ${
                      doctor.avatarBg || 'bg-teal-600'
                    } text-white font-bold text-sm flex items-center justify-center shadow-xs shrink-0`}
                  >
                    {doctor.avatar}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900 text-sm">{doctor.name}</h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-[#087E80] border border-teal-200">
                        {doctor.specialization}
                      </span>
                      {!isDoctorAvailable && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          Off on {dayKey}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {doctor.room || 'OPD Cabin 101'} • Total {docAppointments.length} Bookings Today
                      {isDoctorAvailable ? ` • ${daySlots.length} Slot${daySlots.length > 1 ? 's' : ''} on ${dayKey}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onManageAvailability && onManageAvailability(doctor)}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors flex items-center gap-1.5 shadow-2xs"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>Manage Daily Slots</span>
                  </button>
                  {isDoctorAvailable && (
                    <button
                      onClick={() => onBookSlot(doctor, daySlots[0]?.startTime, daySlots[0]?.id)}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#087E80] hover:bg-[#06696B] rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Book Appointment</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Slots Section */}
              <div className="p-4 sm:p-5 bg-slate-50/20">
                {!isDoctorAvailable ? (
                  <div className="p-6 text-center bg-white rounded-xl border border-dashed border-slate-200">
                    <CalendarClock className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <h4 className="text-xs font-bold text-slate-700">
                      Doctor is Off on {dayKey}
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      No OPD consultation slots scheduled for {dayKey}. You can add slots for {dayKey} in &quot;Manage Daily Slots&quot; or select another date.
                    </p>
                  </div>
                ) : (
                  <div className={`grid grid-cols-1 ${daySlots.length > 1 ? 'lg:grid-cols-2' : ''} gap-5`}>
                    {daySlots.map((slotConfig, slotIdx) => {
                      // Filter appointments for this slot
                      const slotAppointments = docAppointments.filter((a) => {
                        if (a.slotId && (a.slotId === slotConfig.id || a.slotId === `SLOT_${slotIdx + 1}`)) return true;
                        if (daySlots.length === 1) return true;
                        if (slotIdx === 0) return isMorningAppointment(a.startTime);
                        return !isMorningAppointment(a.startTime);
                      });

                      const isMorning = isMorningAppointment(slotConfig.startTime);
                      const isEvening = !isMorning;
                      const maxCap = slotConfig.maxCapacity || 10;
                      const remaining = Math.max(0, maxCap - slotAppointments.length);

                      const theme = isMorning
                        ? {
                            headerBg: 'bg-gradient-to-r from-amber-50/50 via-white to-amber-50/20 border-b border-amber-100',
                            iconBg: 'bg-amber-100 text-amber-700',
                            badge: 'text-[#087E80] bg-teal-50 border-teal-200/80',
                            bar: 'bg-amber-500',
                            dashedBtn: 'border-amber-300 hover:border-[#087E80] hover:bg-teal-50/40 text-amber-900 hover:text-[#087E80]',
                            icon: <Sun className="w-3.5 h-3.5" />,
                          }
                        : {
                            headerBg: 'bg-gradient-to-r from-indigo-50/50 via-white to-indigo-50/20 border-b border-indigo-100',
                            iconBg: 'bg-indigo-100 text-indigo-700',
                            badge: 'text-indigo-700 bg-indigo-50 border-indigo-200/80',
                            bar: 'bg-indigo-500',
                            dashedBtn: 'border-indigo-300 hover:border-indigo-600 hover:bg-indigo-50/40 text-indigo-900 hover:text-indigo-600',
                            icon: <Moon className="w-3.5 h-3.5" />,
                          };

                      const isSlotEnded = isPastDate || (isToday && isSlotExpiredForDate(slotConfig, selectedDate));

                      return (
                        <div
                          key={slotConfig.id || slotIdx}
                          className={`rounded-xl border shadow-2xs flex flex-col justify-between overflow-hidden transition-all ${
                            isSlotEnded
                              ? 'bg-slate-50/80 border-slate-200 opacity-80'
                              : 'bg-white border-slate-200/90'
                          }`}
                        >
                          {/* Slot Header */}
                          <div className={`p-3.5 ${isSlotEnded ? 'bg-slate-100/70 border-b border-slate-200/80' : theme.headerBg}`}>
                            <div className="flex items-center justify-between mb-1.5">
                              <div className="flex items-center gap-2">
                                <div className={`w-6 h-6 rounded-md ${isSlotEnded ? 'bg-slate-200 text-slate-500' : theme.iconBg} flex items-center justify-center`}>
                                  {theme.icon}
                                </div>
                                <span className={`font-bold text-xs uppercase tracking-wide ${isSlotEnded ? 'text-slate-600' : 'text-slate-900'}`}>
                                  {slotConfig.name || `Slot ${slotIdx + 1}`}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className={`font-mono font-bold text-xs px-2.5 py-0.5 rounded-full border ${isSlotEnded ? 'bg-slate-200 text-slate-600 border-slate-300' : theme.badge}`}>
                                  {slotConfig.startTime} – {slotConfig.endTime}
                                </span>
                                {isSlotEnded && !isPastDate && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                                    Ended
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Slot Capacity / Progress */}
                            <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2">
                              <span>
                                <strong className="text-slate-800">{slotAppointments.length}</strong> of{' '}
                                {maxCap} tokens booked
                              </span>
                              <span className="font-semibold text-emerald-600">
                                {remaining} slots available
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 h-1.5 rounded-full mt-1.5 overflow-hidden">
                              <div
                                className={`${theme.bar} h-full rounded-full transition-all`}
                                style={{
                                  width: `${Math.min((slotAppointments.length / maxCap) * 100, 100)}%`,
                                }}
                              />
                            </div>
                          </div>

                          {/* Slot Appointments Queue */}
                          <div className="p-3.5 space-y-2.5 flex-1 min-h-[140px] max-h-[360px] overflow-y-auto">
                            {slotAppointments.length === 0 ? (
                              <div className="py-8 text-center text-slate-400 text-xs">
                                <Users className="w-6 h-6 mx-auto mb-1.5 text-slate-300" />
                                No patients booked in {slotConfig.name || `Slot ${slotIdx + 1}`} yet.
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                  Slot timing: {slotConfig.startTime} to {slotConfig.endTime}
                                </div>
                              </div>
                            ) : (
                              slotAppointments.map((apt, idx) => (
                                <div
                                  key={apt.id}
                                  onClick={() => onSelectAppointment(apt)}
                                  className="p-3 rounded-lg border border-slate-200/80 hover:border-[#087E80] hover:shadow-2xs transition-all bg-white cursor-pointer flex flex-col justify-between group"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span className="w-6 h-6 rounded-full bg-slate-100 font-mono text-[11px] font-bold text-slate-600 flex items-center justify-center shrink-0">
                                        {apt.token || (apt.serialNo ? `#${apt.serialNo}` : `#${idx + 1}`)}
                                      </span>
                                      <div className="min-w-0">
                                        <h4 className="font-bold text-xs text-slate-900 group-hover:text-[#087E80] transition-colors truncate">
                                          {apt.patientName}
                                        </h4>
                                        <p className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                                          <span className="font-mono font-bold text-[#087E80]">
                                            {apt.startTime}
                                          </span>
                                          <span>•</span>
                                          <span className="truncate">{apt.appointmentType || 'Consultation'}</span>
                                        </p>
                                      </div>
                                    </div>

                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${getStatusBadge(
                                        apt.status
                                      )}`}
                                    >
                                      {apt.status}
                                    </span>
                                  </div>

                                  <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                                    <span className="text-slate-400 font-mono text-[10px]">
                                      {apt.patientPhone || apt.patientId || 'UHID-201'}
                                    </span>
                                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                      <button
                                        type="button"
                                        onClick={() => onSelectAppointment(apt)}
                                        className="text-[#087E80] font-semibold hover:underline"
                                      >
                                        Details
                                      </button>
                                      <span className="text-slate-300">•</span>
                                      <button
                                        type="button"
                                        onClick={() => onReschedule(apt)}
                                        className="text-slate-500 hover:text-slate-800"
                                      >
                                        Reschedule
                                      </button>
                                      {onEdit && (
                                        <>
                                          <span className="text-slate-300">•</span>
                                          <button
                                            type="button"
                                            onClick={() => onEdit(apt)}
                                            className="text-slate-500 hover:text-slate-800"
                                          >
                                            Edit
                                          </button>
                                        </>
                                      )}
                                      {apt.status !== 'Completed' && onMarkCompleted && (
                                        <>
                                          <span className="text-slate-300">•</span>
                                          <button
                                            type="button"
                                            onClick={() => onMarkCompleted(apt.id)}
                                            className="text-emerald-700 font-semibold hover:underline"
                                          >
                                            Done
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>

                          {/* Slot Bottom CTA */}
                          <div className="p-3 border-t border-slate-100 bg-slate-50/50">
                            {isPastDate ? (
                              <div className="w-full py-1.5 px-3 rounded-lg bg-slate-100 border border-slate-200/80 text-center text-slate-400 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed select-none">
                                <span>Past Date — Booking Closed</span>
                              </div>
                            ) : isSlotEnded ? (
                              <div className="w-full py-1.5 px-3 rounded-lg bg-slate-100 border border-slate-200/80 text-center text-slate-400 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed select-none">
                                <span>Slot Ended ({slotConfig.endTime}) — Booking Closed</span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onBookSlot(doctor, slotConfig.startTime, slotConfig.id)}
                                className={`w-full py-1.5 rounded-lg border border-dashed ${theme.dashedBtn} text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors`}
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>
                                  Book in {slotConfig.name || `Slot ${slotIdx + 1}`} ({slotConfig.startTime} – {slotConfig.endTime})
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}
      </div>
    </div>
  );
}
