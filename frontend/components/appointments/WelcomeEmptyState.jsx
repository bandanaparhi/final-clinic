'use client';

import React from 'react';
import {
  CalendarPlus,
  UserPlus,
  Stethoscope,
  ArrowRight,
  Sparkles,
  Clock,
  CalendarCheck,
  ListChecks,
  ChevronRight,
  Plus,
} from 'lucide-react';

export default function WelcomeEmptyState({
  hasDoctors = false,
  hasAppointments = false,
  onOpenNewAppointment,
  onSwitchToList,
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
      {/* Hero Banner */}
      <div className="relative bg-gradient-to-br from-teal-50 via-white to-emerald-50/50 px-6 py-10 sm:px-10 sm:py-14 text-center overflow-hidden">
        {/* Decorative background circles */}
        <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-teal-100/30 blur-2xl" />
        <div className="absolute -bottom-10 -left-10 w-32 h-32 rounded-full bg-emerald-100/30 blur-2xl" />

        <div className="relative z-10">
          {/* Animated calendar icon */}
          <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-gradient-to-br from-[#087E80] to-[#06696B] text-white flex items-center justify-center shadow-lg shadow-teal-200/50 animate-bounce-slow">
            <CalendarPlus className="w-8 h-8" />
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mb-2">
            Welcome to Appointments
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
            Manage your clinic&apos;s OPD schedule effortlessly. Book patient
            appointments, track consultations, and view daily/weekly schedules —
            all in one place.
          </p>

          {/* Primary CTA */}
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={onOpenNewAppointment}
              className="flex items-center gap-2 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-md shadow-teal-200/40 transition-all hover:shadow-lg hover:-translate-y-0.5"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Book Your First Appointment</span>
            </button>
            {onSwitchToList && (
              <button
                onClick={onSwitchToList}
                className="flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-[#087E80] transition-colors"
              >
                <ListChecks className="w-4 h-4" />
                <span>View List Mode</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Quick Start Steps */}
      <div className="px-6 py-6 sm:px-10 sm:py-8 border-t border-slate-100">
        <div className="flex items-center gap-2 mb-5">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Quick Start Guide
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Step 1 */}
          <div
            className={`relative p-4 rounded-xl border-2 transition-all ${
              !hasDoctors
                ? 'border-[#087E80] bg-teal-50/30 shadow-xs'
                : 'border-emerald-200 bg-emerald-50/20'
            }`}
          >
            <div className="flex items-center gap-2 mb-2.5">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  hasDoctors
                    ? 'bg-emerald-500 text-white'
                    : 'bg-[#087E80] text-white animate-pulse'
                }`}
              >
                {hasDoctors ? '✓' : '1'}
              </div>
              <span className="text-xs font-bold text-slate-900">
                Add a Doctor
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {hasDoctors
                ? 'Great! You have doctors registered. Their OPD slots will appear on the calendar.'
                : "Don't worry — when you book your first appointment, a default doctor will be created automatically."}
            </p>
            {!hasDoctors && (
              <div className="mt-2.5 flex items-center gap-1 text-[11px] font-semibold text-[#087E80]">
                <span>Current step</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            )}
          </div>

          {/* Step 2 */}
          <div
            className={`relative p-4 rounded-xl border-2 transition-all ${
              hasDoctors && !hasAppointments
                ? 'border-[#087E80] bg-teal-50/30 shadow-xs'
                : hasAppointments
                ? 'border-emerald-200 bg-emerald-50/20'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center gap-2 mb-2.5">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  hasAppointments
                    ? 'bg-emerald-500 text-white'
                    : hasDoctors
                    ? 'bg-[#087E80] text-white animate-pulse'
                    : 'bg-slate-200 text-slate-500'
                }`}
              >
                {hasAppointments ? '✓' : '2'}
              </div>
              <span className="text-xs font-bold text-slate-900">
                Book an Appointment
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {hasAppointments
                ? 'Appointments are booked! Check the calendar or list view to see them.'
                : 'Click "New Appointment" to book a patient for an OPD morning or evening slot.'}
            </p>
            {hasDoctors && !hasAppointments && (
              <button
                onClick={onOpenNewAppointment}
                className="mt-2.5 flex items-center gap-1 text-[11px] font-semibold text-[#087E80] hover:underline"
              >
                <Plus className="w-3 h-3" />
                <span>Book now</span>
              </button>
            )}
          </div>

          {/* Step 3 */}
          <div className="relative p-4 rounded-xl border-2 border-slate-200 bg-white transition-all">
            <div className="flex items-center gap-2 mb-2.5">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold bg-slate-200 text-slate-500">
                3
              </div>
              <span className="text-xs font-bold text-slate-900">
                Manage & Track
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Use the calendar view to see daily slots, reschedule, mark
              consultations as done, or switch to list view for a table overview.
            </p>
          </div>
        </div>
      </div>

      {/* Feature Highlights */}
      <div className="px-6 pb-6 sm:px-10 sm:pb-8">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            {
              icon: CalendarCheck,
              label: 'Day / Week / Month',
              desc: 'Multiple calendar views',
              color: 'text-blue-600 bg-blue-50',
            },
            {
              icon: Clock,
              label: 'Morning & Evening',
              desc: '2 OPD slots per doctor',
              color: 'text-amber-600 bg-amber-50',
            },
            {
              icon: Stethoscope,
              label: 'Doctor Filter',
              desc: 'Filter by doctor',
              color: 'text-purple-600 bg-purple-50',
            },
            {
              icon: ListChecks,
              label: 'List View',
              desc: 'Searchable table view',
              color: 'text-emerald-600 bg-emerald-50',
            },
          ].map((feat) => (
            <div
              key={feat.label}
              className="p-3 rounded-xl border border-slate-100 bg-slate-50/40 text-center hover:border-slate-200 hover:bg-white transition-all"
            >
              <div
                className={`w-8 h-8 mx-auto rounded-lg ${feat.color} flex items-center justify-center mb-2`}
              >
                <feat.icon className="w-4 h-4" />
              </div>
              <div className="text-[11px] font-bold text-slate-800">
                {feat.label}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {feat.desc}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
