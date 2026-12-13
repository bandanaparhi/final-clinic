'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import {
  X,
  Calendar,
  Clock,
  User,
  Phone,
  Stethoscope,
  CalendarClock,
  Pen,
  Trash2,
  CheckCircle2,
  FileText,
  HeartPulse,
} from 'lucide-react';
import { getLocalTodayDate } from '@/services/api';

export default function AppointmentDetailsDrawer({
  appointment,
  onClose,
  onEdit,
  onReschedule,
  onCancel,
  onMarkCompleted,
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && appointment) onClose();
    };
    if (appointment) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [appointment, onClose]);

  if (!appointment) return null;

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Completed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'In Consultation':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Cancelled':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'No Show':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'Scheduled':
      default:
        return 'bg-blue-50 text-blue-700 border-blue-200';
    }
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
            <h3 className="font-bold text-slate-900 text-sm">
              Appointment Details — {appointment.token ? `${appointment.token} · ` : ''}{appointment.id}
            </h3>
            <button
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-800">
            {/* Patient Header Card */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-teal-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
                  {appointment.patientName
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .substring(0, 2)}
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">
                    {appointment.patientName}
                  </h4>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                    {appointment.patientId} · {appointment.patientPhone}
                  </div>
                </div>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getStatusBadge(
                  appointment.status
                )}`}
              >
                {appointment.status}
              </span>
            </div>

            {/* Appointment Consultation Info */}
            <div className="border border-slate-200/80 rounded-lg p-3.5 space-y-2.5">
              <h5 className="font-bold text-[11px] text-slate-400 uppercase tracking-wider">
                Consultation Info
              </h5>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 text-[11px] block">Doctor</span>
                  <span className="font-bold text-slate-800">
                    {appointment.doctorName}
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    {appointment.specialization}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 text-[11px] block">Type</span>
                  <span className="font-semibold text-slate-800 inline-block mt-0.5">
                    {appointment.appointmentType || 'Consultation'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100">
                <div>
                  <span className="text-slate-400 text-[11px] block">Appointment Date</span>
                  <div className="font-bold text-[#087E80] flex items-center gap-1.5 mt-0.5 flex-wrap">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{appointment.date}</span>
                    {appointment.date === getLocalTodayDate() ? (
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Today
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600">
                        {appointment.date < getLocalTodayDate() ? 'Past' : 'Upcoming'}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 text-[11px] block">Preferred Time Slot (Booking Time)</span>
                  <span className="font-bold text-slate-900 flex items-center gap-1 mt-0.5 font-mono">
                    <Clock className="w-3.5 h-3.5 text-[#087E80]" />
                    <span>
                      {appointment.preferredTimeSlot || appointment.preferred_time_slot || appointment.startTime}
                    </span>
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    OPD: {appointment.slotName || (appointment.startTime?.toLowerCase().includes('pm') && !appointment.startTime?.includes('12:') ? 'Evening Session' : 'Morning Session')}
                  </span>
                </div>
              </div>

              {/* Booking Created Timestamp tracking */}
              {(appointment.bookedAt || appointment.booked_at || appointment.createdAt) && (
                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 flex items-center gap-1.5 font-medium">
                    <CalendarClock className="w-3.5 h-3.5 text-[#087E80]" />
                    <span>Booked On:</span>
                  </span>
                  <span className="font-bold text-slate-800 font-mono bg-slate-50 border border-slate-200/80 px-2 py-0.5 rounded">
                    {appointment.bookedAt ||
                      appointment.booked_at ||
                      (appointment.createdAt
                        ? new Date(appointment.createdAt).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—')}
                  </span>
                </div>
              )}
            </div>

            {/* Triage Vitals & Examination Findings */}
            {(appointment.vitals && Object.keys(appointment.vitals).length > 0) && (
              <div className="border border-rose-200/80 bg-rose-50/30 rounded-lg p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <h5 className="font-bold text-[11px] text-rose-800 uppercase tracking-wider flex items-center gap-1.5">
                    <HeartPulse className="w-3.5 h-3.5 text-rose-600" />
                    <span>2. Examination, Vitals &amp; Clinical Findings</span>
                  </h5>
                  {appointment.recorded_by && (
                    <span className="text-[10px] font-bold text-slate-600">
                      by {appointment.recorded_by}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-1.5 text-center text-xs pt-1">
                  {appointment.vitals.bp && (
                    <div className="bg-white p-1.5 rounded border border-rose-100">
                      <span className="text-[9px] uppercase font-bold text-slate-500 block">BP</span>
                      <span className="font-black text-slate-900">{appointment.vitals.bp}</span>
                    </div>
                  )}
                  {appointment.vitals.pulse && (
                    <div className="bg-white p-1.5 rounded border border-rose-100">
                      <span className="text-[9px] uppercase font-bold text-slate-500 block">Pulse</span>
                      <span className="font-black text-slate-900">{appointment.vitals.pulse}</span>
                    </div>
                  )}
                  {appointment.vitals.temp && (
                    <div className="bg-white p-1.5 rounded border border-rose-100">
                      <span className="text-[9px] uppercase font-bold text-slate-500 block">Temp</span>
                      <span className="font-black text-slate-900">{appointment.vitals.temp}°F</span>
                    </div>
                  )}
                  {appointment.vitals.weight && (
                    <div className="bg-white p-1.5 rounded border border-rose-100">
                      <span className="text-[9px] uppercase font-bold text-slate-500 block">Weight</span>
                      <span className="font-black text-slate-900">{appointment.vitals.weight}kg</span>
                    </div>
                  )}
                  {appointment.vitals.spo2 && (
                    <div className="bg-white p-1.5 rounded border border-rose-100">
                      <span className="text-[9px] uppercase font-bold text-slate-500 block">SpO2</span>
                      <span className="font-black text-slate-900">{appointment.vitals.spo2}%</span>
                    </div>
                  )}
                  {appointment.vitals.height && (
                    <div className="bg-white p-1.5 rounded border border-rose-100">
                      <span className="text-[9px] uppercase font-bold text-slate-500 block">Height</span>
                      <span className="font-black text-slate-900">{appointment.vitals.height}cm</span>
                    </div>
                  )}
                  {appointment.vitals.bmi && (
                    <div className="bg-white p-1.5 rounded border border-rose-100">
                      <span className="text-[9px] uppercase font-bold text-slate-500 block">BMI</span>
                      <span className="font-black text-teal-800">{appointment.vitals.bmi}</span>
                    </div>
                  )}
                </div>

                {(appointment.examination?.general || appointment.examination?.systemic) && (
                  <div className="pt-1.5 border-t border-rose-100 text-[11px] space-y-1">
                    {appointment.examination?.general && (
                      <p className="text-slate-700">
                        <strong className="text-slate-900">General:</strong> {appointment.examination.general}
                      </p>
                    )}
                    {appointment.examination?.systemic && (
                      <p className="text-slate-700">
                        <strong className="text-slate-900">Systemic:</strong> {appointment.examination.systemic}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Doctor's Notes */}
            {appointment.notes && (
              <div className="border border-slate-200/80 rounded-lg p-3.5 space-y-1">
                <h5 className="font-bold text-[11px] text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Clinical Notes</span>
                </h5>
                <p className="text-slate-700 leading-relaxed text-xs">
                  {appointment.notes}
                </p>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="border-t border-slate-100 bg-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition-colors"
            >
              Close
            </button>

            <div className="flex items-center gap-2">
              <Link
                href={`/consultation?appointment_id=${encodeURIComponent(appointment.id)}&patient_id=${encodeURIComponent(appointment.patientId || appointment.patient_id || '')}`}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white font-bold text-xs shadow-xs transition-colors"
              >
                <Stethoscope className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{appointment.status === 'Completed' ? 'View Consultation' : 'Start Consultation'}</span>
              </Link>

              {appointment.status !== 'Completed' && appointment.status !== 'Cancelled' && (
                <button
                  onClick={() => {
                    onMarkCompleted(appointment.id);
                    onClose();
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 font-semibold text-xs transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Complete</span>
                </button>
              )}

              {appointment.status !== 'Completed' && appointment.status !== 'Cancelled' && (
                <button
                  onClick={() => {
                    onReschedule(appointment);
                    onClose();
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-xs transition-colors"
                >
                  <CalendarClock className="w-3.5 h-3.5 text-blue-600" />
                  <span>Reschedule</span>
                </button>
              )}

              {onEdit && (
                <button
                  onClick={() => {
                    onEdit(appointment);
                    onClose();
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white font-semibold text-xs shadow-xs transition-colors"
                >
                  <Pen className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              )}

              <button
                onClick={() => {
                  onCancel(appointment);
                  onClose();
                }}
                className="p-1.5 rounded-lg border border-slate-200 text-rose-500 hover:bg-rose-50 hover:border-rose-300 transition-colors"
                title="Cancel Appointment"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
