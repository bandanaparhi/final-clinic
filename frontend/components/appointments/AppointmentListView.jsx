'use client';

import React, { useState, useMemo, useDeferredValue } from 'react';
import Link from 'next/link';
import {
  Pencil,
  Search,
  Eye,
  CalendarClock,
  Trash2,
  Phone,
  MessageCircle,
  Plus,
  Clock,
  CheckCircle2,
  Calendar,
  CalendarPlus,
  Sparkles,
  ArrowRight,
  X,
  Stethoscope,
} from 'lucide-react';
import { useUI } from '@/context/AppContext';

export default function AppointmentListView({
  appointments = [],
  selectedDate,
  doctors = [],
  doctorFilter = 'All Doctors',
  setDoctorFilter,
  onSelectAppointment,
  onReschedule,
  onEdit,
  onCancel,
  onOpenNewAppointment,
  onMarkCompleted,
}) {
  const { searchQuery: globalSearchQuery } = useUI();
  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateScope, setDateScope] = useState('selected'); // 'selected' | 'all'

  const todayIso = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }, []);

  const isToday = selectedDate === todayIso;
  const isPast = selectedDate < todayIso;

  const searchQuery = localSearch || globalSearchQuery || '';
  // Filtering may lag typing by a frame, so the input never stutters on long lists.
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const isMorningAppointment = (startTime) => {
    if (!startTime) return true;
    const lower = startTime.toLowerCase();
    if (lower.includes('am')) return true;
    if (lower.includes('12:')) return true;
    return false;
  };

  // Format date display (e.g. "27 Oct 2026")
  const formatDisplayDate = (isoDate) => {
    if (!isoDate) return '';
    const parts = isoDate.split('-');
    if (parts.length === 3) {
      const [y, m, d] = parts.map(Number);
      const dt = new Date(y, m - 1, d);
      return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    return isoDate;
  };

  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      // 1. Date filter: match appointment date to selectedDate unless dateScope is 'all' or search query active
      if (dateScope === 'selected' && selectedDate && apt.date && apt.date !== selectedDate && !deferredSearchQuery.trim()) {
        return false;
      }

      // 2. Search filter: search by patient, doctor, phone, specialty, or token
      if (deferredSearchQuery.trim()) {
        const q = deferredSearchQuery.trim().toLowerCase();
        const docName = (apt.doctorName || apt.doctor_name || apt.doctor || '').toLowerCase();
        const docSpec = (apt.specialization || apt.specialty || '').toLowerCase();
        const patName = (apt.patientName || apt.patient_name || '').toLowerCase();
        const patPhone = (apt.patientPhone || apt.patient_phone || apt.phone || '').toLowerCase();
        const token = (apt.token || apt.id || '').toLowerCase();
        const type = (apt.appointmentType || apt.appointment_type || '').toLowerCase();

        if (
          !docName.includes(q) &&
          !docSpec.includes(q) &&
          !patName.includes(q) &&
          !patPhone.includes(q) &&
          !token.includes(q) &&
          !type.includes(q)
        ) {
          return false;
        }
      }

      // 3. Status filter
      if (statusFilter !== 'ALL' && apt.status !== statusFilter) {
        return false;
      }

      return true;
    });
  }, [appointments, selectedDate, deferredSearchQuery, statusFilter, dateScope]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Completed':
      case 'Done':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Done
          </span>
        );
      case 'In Consultation':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" />
            In Consultation
          </span>
        );
      case 'Arrived':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Arrived
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Cancelled
          </span>
        );
      case 'Scheduled':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            Booked
          </span>
        );
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-card overflow-hidden">
      {/* Search & Filter Bar */}
      <div className="p-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/40">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0 sm:min-w-[260px] max-w-md">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search by patient, doctor, phone, or token..."
              title="Search by patient name, doctor, mobile, or appointment token"
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setLocalSearch('')}
                className="absolute right-2 top-2 p-0.5 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Doctor Filter */}
          {doctors && doctors.length > 0 && setDoctorFilter && (
            <select
              value={doctorFilter || 'All Doctors'}
              onChange={(e) => setDoctorFilter(e.target.value)}
              title="Filter by doctor"
              className="text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#087E80] cursor-pointer"
            >
              <option value="All Doctors">All Doctors</option>
              {doctors.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            title="Filter by appointment status"
            className="text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#087E80] cursor-pointer"
          >
            <option value="ALL">All statuses</option>
            <option value="Scheduled">Booked</option>
            <option value="In Consultation">In Consultation</option>
            <option value="Completed">Done</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          {/* Date Scope Filter: Selected Date vs All Dates */}
          <select
            value={dateScope}
            onChange={(e) => setDateScope(e.target.value)}
            title="Filter by appointment date"
            className="text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#087E80] cursor-pointer"
          >
            <option value="selected">
              {formatDisplayDate(selectedDate)} {isToday ? '(Today)' : ''}
            </option>
            <option value="all">All Dates ({appointments.length})</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Calendar className="w-3.5 h-3.5 text-[#087E80]" />
            <span>
              {dateScope === 'all' ? (
                <strong className="text-slate-800">All Scheduled Dates</strong>
              ) : (
                <>Date: <strong className="text-slate-800">{formatDisplayDate(selectedDate)}</strong></>
              )}
            </span>
            <span>•</span>
            <span className="text-slate-600">
              <strong className="text-slate-900">{filteredAppointments.length}</strong> patient{filteredAppointments.length === 1 ? '' : 's'}
            </span>
          </div>
          <button
            onClick={onOpenNewAppointment}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-[#087E80] hover:bg-[#06696B] rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
            title="Book a new patient appointment"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Appointment</span>
          </button>
        </div>
      </div>

      {/* Notice Banner when viewing a non-today date in list view */}
      {selectedDate && !isToday && (
        <div className="px-4 py-2 bg-amber-50/70 border-b border-amber-200/60 flex items-center justify-between text-xs text-amber-900">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Showing schedule for <strong>{formatDisplayDate(selectedDate)}</strong> ({isPast ? 'Past Date' : 'Future Date'} — Not Today)
          </span>
          <span className="text-[11px] text-amber-700 font-mono">
            {filteredAppointments.length} appointments listed
          </span>
        </div>
      )}

      {/* Appointments Table */}
      <div className="overflow-x-auto min-h-[360px]">
        {filteredAppointments.length === 0 ? (
          /* Enhanced Empty State */
          <div className="py-16 px-6 flex flex-col items-center justify-center text-center">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 border border-teal-200/60 flex items-center justify-center mb-4">
              <CalendarPlus className="w-7 h-7 text-[#087E80]" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 mb-1.5 flex items-center justify-center gap-1.5 flex-wrap">
              <span>No appointments for {formatDisplayDate(selectedDate)}</span>
              {isToday ? (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-[#087E80] border border-teal-200">
                  Today
                </span>
              ) : (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  Not Today
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm leading-relaxed mb-5">
              {searchQuery.trim()
                ? `No results found for "${searchQuery}". Try a different search term or clear the search.`
                : appointments.length > 0 && dateScope === 'selected'
                ? `There are no appointments booked for this specific date. You have ${appointments.length} appointment${appointments.length === 1 ? '' : 's'} scheduled on other dates.`
                : 'There are no appointments booked for this date yet. Click below to book your first patient appointment.'}
            </p>
            <div className="flex items-center gap-3 flex-wrap justify-center">
              <button
                onClick={onOpenNewAppointment}
                className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-4 py-2 rounded-xl text-xs font-bold shadow-md shadow-teal-200/30 transition-all hover:shadow-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Book Appointment</span>
              </button>
              {appointments.length > 0 && dateScope === 'selected' && (
                <button
                  type="button"
                  onClick={() => setDateScope('all')}
                  className="flex items-center gap-1.5 bg-teal-50 hover:bg-teal-100 text-[#087E80] border border-teal-200/90 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>View All Dates ({appointments.length})</span>
                </button>
              )}
              {searchQuery.trim() && (
                <button
                  onClick={() => setLocalSearch('')}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  Clear search
                </button>
              )}
            </div>

            {/* Mini instruction */}
            <div className="mt-6 flex items-center gap-2 text-[11px] text-slate-400">
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>
                <strong className="text-slate-500">Tip:</strong> You can also book from the Calendar view by clicking on a doctor&apos;s slot.
              </span>
            </div>
          </div>
        ) : (
          <table className="w-full min-w-[850px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-white text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                <th className="py-3 px-4 w-14" title="Auto-assigned serial number">Token</th>
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Doctor</th>
                <th className="py-3 px-4">Appointment Date</th>
                <th className="py-3 px-4" title="Consultation time window">Slot Time</th>
                <th className="py-3 px-4">Source / Payment</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAppointments.map((apt, index) => {
                const tokenNumber = apt.token || (apt.serialNo ? `#${apt.serialNo}` : `#${index + 1}`);
                const aptDate = apt.date || apt.appointmentDate || selectedDate;
                const isAptToday = aptDate === todayIso;
                const isInConsultation = apt.status === 'In Consultation' || apt.status === 'In Progress';
                const isCompleted = apt.status === 'Completed' || apt.status === 'Done';

                return (
                  <tr
                    key={apt.id}
                    onClick={() => onSelectAppointment(apt)}
                    className={`transition-colors cursor-pointer group ${
                      isInConsultation
                        ? 'bg-purple-50/70 hover:bg-purple-100/70 border-l-4 border-l-purple-600'
                        : 'hover:bg-slate-50/80'
                    }`}
                    title="Click to view appointment details"
                  >
                    {/* Token / Serial No */}
                    <td className="py-3.5 px-4 font-mono whitespace-nowrap">
                      {isInConsultation ? (
                        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-purple-100 text-purple-900 border border-purple-300 font-black shadow-2xs">
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-500 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-purple-600"></span>
                          </span>
                          <span className="text-xs">{tokenNumber}</span>
                          <span className="text-[9px] bg-purple-200/90 text-purple-950 font-black px-1 rounded uppercase tracking-wider">
                            Now
                          </span>
                        </div>
                      ) : isCompleted ? (
                        <span className="text-xs font-bold text-slate-400 line-through">
                          {tokenNumber}
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          {tokenNumber}
                        </span>
                      )}
                    </td>

                    {/* Patient */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-teal-50 border border-teal-200 text-[#087E80] font-bold text-xs flex items-center justify-center shrink-0">
                          {apt.patientName?.charAt(0) || 'P'}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 group-hover:text-[#087E80] transition-colors">
                            {apt.patientName} <span className="text-[11px] font-normal text-slate-400">28y M</span>
                          </div>
                          <div className="flex items-center gap-1 text-[11px] text-slate-400 font-mono mt-0.5">
                            <span>{apt.patientPhone || '+91 98111 22334'}</span>
                            <Phone className="w-2.5 h-2.5 text-emerald-600" />
                            <MessageCircle className="w-2.5 h-2.5 text-emerald-600" />
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Doctor */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">{apt.doctorName}</div>
                      <div className="text-[11px] text-slate-400">{apt.specialization || 'Dermatology'}</div>
                    </td>

                    {/* Fetched Appointment Date */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                        <Calendar className="w-3.5 h-3.5 text-[#087E80] shrink-0" />
                        <span>{formatDisplayDate(aptDate)}</span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1">
                        {isAptToday ? (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.2 rounded-full inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Today
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-mono">
                            {aptDate}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Slot Time: Start Time to End Time */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-mono font-bold text-slate-900">
                        <Clock className="w-3.5 h-3.5 text-[#087E80]" />
                        <span>{apt.startTime} – {apt.endTime}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-sans mt-0.5 flex items-center gap-1">
                        <span className="font-semibold text-[#087E80]">
                          {apt.slotName || (isMorningAppointment(apt.startTime) ? 'Slot 1: Morning' : 'Slot 2: Evening')}
                        </span>
                      </div>
                    </td>

                    {/* Source / Payment & Booked Timestamp */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="px-2 py-0.2 rounded bg-amber-50 text-amber-700 font-semibold border border-amber-200">
                          Walk-in
                        </span>
                        <span className="text-slate-400">/</span>
                        <span className="font-semibold text-emerald-700">Paid</span>
                      </div>
                      {(apt.bookedAt || apt.booked_at) && (
                        <div className="text-[10px] text-slate-400 font-mono mt-1 flex items-center gap-1" title="When patient booked this appointment">
                          <CalendarClock className="w-2.5 h-2.5 text-[#087E80]" />
                          <span>Booked: {apt.bookedAt || apt.booked_at}</span>
                        </div>
                      )}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {getStatusBadge(apt.status)}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div
                        className="flex items-center justify-end gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link
                          href={`/consultation?appointment_id=${encodeURIComponent(apt.id)}&patient_id=${encodeURIComponent(apt.patientId || apt.patient_id || '')}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-[#087E80] hover:bg-[#06696B] text-white shadow-2xs transition-colors"
                          title="Start digital consultation & e-prescription"
                        >
                          <Stethoscope className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>Consult</span>
                        </Link>
                        <button
                          onClick={() => onSelectAppointment(apt)}
                          className="p-1.5 text-slate-400 hover:text-[#087E80] hover:bg-slate-100 rounded-md transition-colors"
                          title="View appointment details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onReschedule(apt)}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded-md transition-colors"
                          title="Reschedule this appointment"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                        </button>
                        {onEdit && (
                          <button
                            onClick={() => onEdit(apt)}
                            className="p-1.5 text-slate-400 hover:text-[#087E80] hover:bg-slate-100 rounded-md transition-colors"
                            title="Edit appointment details"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {apt.status !== 'Completed' && onMarkCompleted && (
                          <button
                            onClick={() => onMarkCompleted(apt.id)}
                            className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors"
                            title="Mark as completed"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => onCancel(apt)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-md transition-colors"
                          title="Cancel appointment"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
