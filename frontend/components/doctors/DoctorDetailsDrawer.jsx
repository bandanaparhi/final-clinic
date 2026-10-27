'use client';

import React, { useEffect } from 'react';
import {
  X,
  Stethoscope,
  Phone,
  Mail,
  MapPin,
  Clock,
  Sun,
  Moon,
  Calendar,
  Award,
  DollarSign,
  Edit,
  Trash2,
  CalendarClock,
  CheckCircle2,
  Users,
} from 'lucide-react';
import Link from 'next/link';

export default function DoctorDetailsDrawer({
  doctor,
  isOpen,
  onClose,
  onEditDoctor,
  onDeleteDoctor,
}) {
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

  const slot1 = doctor.slot1 || {
    name: 'Morning OPD',
    startTime: '09:00 AM',
    endTime: '01:00 PM',
    maxCapacity: 10,
  };

  const slot2 = doctor.slot2 || {
    name: 'Evening OPD',
    startTime: '04:00 PM',
    endTime: '08:00 PM',
    maxCapacity: 10,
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
                <Stethoscope className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Doctor Profile</h3>
                <p className="text-[11px] text-slate-500">{doctor.id}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-800">
            {/* Doctor Profile Banner */}
            <div className="bg-gradient-to-r from-teal-50/40 via-white to-slate-50 border border-teal-100/80 rounded-xl p-4 flex items-start gap-3.5">
              <div
                className={`w-12 h-12 rounded-xl ${
                  doctor.avatarBg || 'bg-teal-600'
                } text-white font-bold text-base flex items-center justify-center shadow-xs shrink-0`}
              >
                {doctor.avatar}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <h4 className="font-bold text-slate-900 text-base truncate">
                    {doctor.name}
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                      doctor.status === 'Active'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {doctor.status || 'Active'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-500 font-medium text-xs mt-0.5">
                  <span className="text-[#087E80] font-semibold">
                    {doctor.specialization}
                  </span>
                  <span>•</span>
                  <span>{doctor.qualifications || 'MBBS, MD'}</span>
                </div>
                <div className="text-[11px] text-slate-400 font-mono mt-1">
                  Cabin: <strong className="text-slate-700">{doctor.room || 'OPD-101'}</strong> • Fee: <strong className="text-emerald-700">{doctor.consultationFee || '₹700'}</strong>
                </div>
              </div>
            </div>

            {/* Contact & Cabin Details */}
            <div className="border border-slate-200/80 rounded-xl p-3.5 space-y-2.5">
              <h5 className="font-bold text-[11px] text-slate-400 uppercase tracking-wider">
                Contact &amp; Clinic Allocation
              </h5>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 text-[10px] block">Mobile Phone</span>
                  <a
                    href={`tel:${doctor.phone}`}
                    className="font-medium text-slate-800 hover:text-[#087E80] flex items-center gap-1 mt-0.5"
                  >
                    <Phone className="w-3 h-3 text-emerald-600" />
                    <span>{doctor.phone || '+91 98765 43210'}</span>
                  </a>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">Email Address</span>
                  <a
                    href={`mailto:${doctor.email}`}
                    className="font-medium text-slate-800 hover:text-[#087E80] flex items-center gap-1 mt-0.5 truncate"
                  >
                    <Mail className="w-3 h-3 text-blue-600" />
                    <span className="truncate">{doctor.email || 'doctor@clinic.com'}</span>
                  </a>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">OPD Room / Cabin</span>
                  <span className="font-semibold text-slate-800 flex items-center gap-1 mt-0.5 font-mono">
                    <MapPin className="w-3 h-3 text-rose-500" />
                    <span>{doctor.room || 'OPD Cabin 101'}</span>
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">Experience</span>
                  <span className="font-semibold text-slate-800 flex items-center gap-1 mt-0.5">
                    <Award className="w-3 h-3 text-amber-500" />
                    <span>{doctor.experience || '8 Years'}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* OPD Consultation Sessions (The 2 Slots) */}
            <div className="border border-slate-200/80 rounded-xl p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <h5 className="font-bold text-[11px] text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#087E80]" />
                  <span>OPD Consultation Schedule (2 Slots by Doctor)</span>
                </h5>
              </div>

              {/* Slot 1 */}
              <div className="bg-amber-50/50 border border-amber-200/80 rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-xs text-amber-900">
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                    <span>Slot 1: Morning Session</span>
                  </div>
                  <span className="font-mono font-bold text-xs text-[#087E80] bg-white px-2 py-0.5 rounded border border-teal-200">
                    {slot1.startTime} – {slot1.endTime}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
                  <span>Capacity: <strong className="text-slate-800">{slot1.maxCapacity} tokens / day</strong></span>
                  <span className="text-emerald-700 font-semibold">Morning OPD</span>
                </div>
              </div>

              {/* Slot 2 */}
              <div className="bg-indigo-50/50 border border-indigo-200/80 rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-xs text-indigo-900">
                    <Moon className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Slot 2: Evening Session</span>
                  </div>
                  <span className="font-mono font-bold text-xs text-indigo-700 bg-white px-2 py-0.5 rounded border border-indigo-200">
                    {slot2.startTime} – {slot2.endTime}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
                  <span>Capacity: <strong className="text-slate-800">{slot2.maxCapacity} tokens / day</strong></span>
                  <span className="text-indigo-700 font-semibold">Evening OPD</span>
                </div>
              </div>
            </div>

            {/* Working Days */}
            <div className="border border-slate-200/80 rounded-xl p-3.5 space-y-2">
              <h5 className="font-bold text-[11px] text-slate-400 uppercase tracking-wider">
                Working Days
              </h5>
              <div className="flex flex-wrap gap-1.5">
                {(doctor.workingDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']).map(
                  (day) => (
                    <span
                      key={day}
                      className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-teal-50 text-[#087E80] border border-teal-200"
                    >
                      {day}
                    </span>
                  )
                )}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="border-t border-slate-100 bg-white px-5 py-3.5 flex items-center justify-between gap-2 shrink-0">
            <button
              onClick={() => {
                onDeleteDoctor(doctor);
                onClose();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Doctor</span>
            </button>

            <div className="flex items-center gap-2">
              <Link
                href="/appointments"
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
              >
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>Appointments</span>
              </Link>
              <button
                onClick={() => {
                  onEditDoctor(doctor);
                  onClose();
                }}
                className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>Edit Doctor</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
