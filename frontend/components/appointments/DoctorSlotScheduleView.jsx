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

export default function DoctorSlotScheduleView({
  doctors = [],
  appointments = [],
  selectedDate,
  onSelectAppointment,
  onBookSlot,
  onManageAvailability,
  onReschedule,
  onMarkCompleted,
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Format date display
  const formatHeaderDate = (isoDate) => {
    if (!isoDate) return 'Monday, 26 Oct 2026';
    const d = new Date(isoDate);
    if (isNaN(d.getTime())) return 'Monday, 26 Oct 2026';
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    return `${dayNames[d.getDay()]}, ${d.getDate()} ${monthNames[d.getMonth()]} ${d.getFullYear()}`;
  };

  // Doctors to display
  const activeDoctors = doctors;

  // Appointments on selected date
  const dateAppointments = appointments.filter((a) => a.date === selectedDate);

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
              <h2 className="text-sm font-bold text-slate-900">
                {formatHeaderDate(selectedDate)}
              </h2>
              <p className="text-[11px] text-slate-500">
                Doctor OPD Consultation Sessions (Morning &amp; Evening Slots)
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
        {activeDoctors.map((doctor) => {
          // Get all appointments for this doctor on the selected date
          const docAppointments = dateAppointments.filter((a) => a.doctorId === doctor.id);

          // Split appointments into Slot 1 (Morning) and Slot 2 (Evening)
          const slot1Appointments = docAppointments.filter((a) => isMorningAppointment(a.startTime));
          const slot2Appointments = docAppointments.filter((a) => !isMorningAppointment(a.startTime));

          // Doctor slot timing configs with safe fallbacks
          const slot1Config = doctor.slot1 || {
            name: 'Morning OPD',
            startTime: '09:00 AM',
            endTime: '01:00 PM',
            maxCapacity: 10,
          };

          const slot2Config = doctor.slot2 || {
            name: 'Evening OPD',
            startTime: '04:00 PM',
            endTime: '08:00 PM',
            maxCapacity: 10,
          };

          const showSlot1 = true;
          const showSlot2 = true;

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
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {doctor.room || 'OPD Cabin 101'} • Total {docAppointments.length} Bookings Today
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onManageAvailability && onManageAvailability(doctor)}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors flex items-center gap-1.5 shadow-2xs"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>Slot Timings</span>
                  </button>
                  <button
                    onClick={() => onBookSlot(doctor, slot1Config.startTime)}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#087E80] hover:bg-[#06696B] rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Book Appointment</span>
                  </button>
                </div>
              </div>

              {/* The 2 Slots Section (Side-by-side or stacked on mobile) */}
              <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-5 bg-slate-50/20">
                {/* ===================== SLOT 1: MORNING OPD ===================== */}
                {showSlot1 && (
                  <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between overflow-hidden">
                    {/* Slot 1 Header */}
                    <div className="p-3.5 bg-gradient-to-r from-amber-50/50 via-white to-amber-50/20 border-b border-amber-100">
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-md bg-amber-100 text-amber-700 flex items-center justify-center">
                            <Sun className="w-3.5 h-3.5" />
                          </div>
                          <span className="font-bold text-xs text-slate-900 uppercase tracking-wide">
                            Slot 1: Morning Session
                          </span>
                        </div>
                        <span className="font-mono font-bold text-xs text-[#087E80] bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200/80">
                          {slot1Config.startTime} – {slot1Config.endTime}
                        </span>
                      </div>

                      {/* Slot 1 Capacity / Progress */}
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2">
                        <span>
                          <strong className="text-slate-800">{slot1Appointments.length}</strong> of{' '}
                          {slot1Config.maxCapacity} tokens booked
                        </span>
                        <span className="font-semibold text-emerald-600">
                          {slot1Config.maxCapacity - slot1Appointments.length} slots available
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full mt-1.5 overflow-hidden">
                        <div
                          className="bg-amber-500 h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(
                              (slot1Appointments.length / slot1Config.maxCapacity) * 100,
                              100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Slot 1 Appointments Queue */}
                    <div className="p-3.5 space-y-2.5 flex-1 min-h-[140px] max-h-[360px] overflow-y-auto">
                      {slot1Appointments.length === 0 ? (
                        <div className="py-8 text-center text-slate-400 text-xs">
                          <Users className="w-6 h-6 mx-auto mb-1.5 text-slate-300" />
                          No patients booked in morning slot yet.
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            Slot timing: {slot1Config.startTime} to {slot1Config.endTime}
                          </div>
                        </div>
                      ) : (
                        slot1Appointments.map((apt, idx) => (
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

                    {/* Slot 1 Bottom CTA */}
                    <div className="p-3 border-t border-slate-100 bg-slate-50/50">
                      <button
                        type="button"
                        onClick={() => onBookSlot(doctor, slot1Config.startTime)}
                        className="w-full py-1.5 rounded-lg border border-dashed border-amber-300 hover:border-[#087E80] hover:bg-teal-50/40 text-amber-900 hover:text-[#087E80] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Book in Morning Slot ({slot1Config.startTime} – {slot1Config.endTime})</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* ===================== SLOT 2: EVENING OPD ===================== */}
                {showSlot2 && (
                  <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between overflow-hidden">
                    {/* Slot 2 Header */}
                    <div className="p-3.5 bg-gradient-to-r from-indigo-50/50 via-white to-indigo-50/20 border-b border-indigo-100">
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 flex items-center justify-center">
                            <Moon className="w-3.5 h-3.5" />
                          </div>
                          <span className="font-bold text-xs text-slate-900 uppercase tracking-wide">
                            Slot 2: Evening Session
                          </span>
                        </div>
                        <span className="font-mono font-bold text-xs text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200/80">
                          {slot2Config.startTime} – {slot2Config.endTime}
                        </span>
                      </div>

                      {/* Slot 2 Capacity / Progress */}
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2">
                        <span>
                          <strong className="text-slate-800">{slot2Appointments.length}</strong> of{' '}
                          {slot2Config.maxCapacity} tokens booked
                        </span>
                        <span className="font-semibold text-emerald-600">
                          {slot2Config.maxCapacity - slot2Appointments.length} slots available
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full mt-1.5 overflow-hidden">
                        <div
                          className="bg-indigo-500 h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(
                              (slot2Appointments.length / slot2Config.maxCapacity) * 100,
                              100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Slot 2 Appointments Queue */}
                    <div className="p-3.5 space-y-2.5 flex-1 min-h-[140px] max-h-[360px] overflow-y-auto">
                      {slot2Appointments.length === 0 ? (
                        <div className="py-8 text-center text-slate-400 text-xs">
                          <Users className="w-6 h-6 mx-auto mb-1.5 text-slate-300" />
                          No patients booked in evening slot yet.
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            Slot timing: {slot2Config.startTime} to {slot2Config.endTime}
                          </div>
                        </div>
                      ) : (
                        slot2Appointments.map((apt, idx) => (
                          <div
                            key={apt.id}
                            onClick={() => onSelectAppointment(apt)}
                            className="p-3 rounded-lg border border-slate-200/80 hover:border-indigo-500 hover:shadow-2xs transition-all bg-white cursor-pointer flex flex-col justify-between group"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-6 h-6 rounded-full bg-slate-100 font-mono text-[11px] font-bold text-slate-600 flex items-center justify-center shrink-0">
                                  {apt.token || (apt.serialNo ? `#${apt.serialNo}` : `#${idx + 1}`)}
                                </span>
                                <div className="min-w-0">
                                  <h4 className="font-bold text-xs text-slate-900 group-hover:text-indigo-600 transition-colors truncate">
                                    {apt.patientName}
                                  </h4>
                                  <p className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                                    <span className="font-mono font-bold text-indigo-600">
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

                    {/* Slot 2 Bottom CTA */}
                    <div className="p-3 border-t border-slate-100 bg-slate-50/50">
                      <button
                        type="button"
                        onClick={() => onBookSlot(doctor, slot2Config.startTime)}
                        className="w-full py-1.5 rounded-lg border border-dashed border-indigo-300 hover:border-indigo-600 hover:bg-indigo-50/40 text-indigo-900 hover:text-indigo-600 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Book in Evening Slot ({slot2Config.startTime} – {slot2Config.endTime})</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
