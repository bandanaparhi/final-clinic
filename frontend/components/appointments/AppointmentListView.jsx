'use client';

import React, { useState, useMemo } from 'react';
import {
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
} from 'lucide-react';

export default function AppointmentListView({
  appointments = [],
  selectedDate,
  onSelectAppointment,
  onReschedule,
  onCancel,
  onOpenNewAppointment,
  onMarkCompleted,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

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
      // 1. Date filter: match appointment date to selectedDate
      // (If user types a search query, allow matching across all dates or within date)
      if (selectedDate && apt.date && apt.date !== selectedDate && !searchQuery.trim()) {
        return false;
      }

      // 2. Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchPatient = apt.patientName?.toLowerCase().includes(q);
        const matchDoctor = apt.doctorName?.toLowerCase().includes(q);
        const matchPhone = apt.patientPhone?.includes(q);
        const matchId = apt.id?.toLowerCase().includes(q);
        if (!matchPatient && !matchDoctor && !matchPhone && !matchId) return false;
      }

      // 3. Status filter
      if (statusFilter !== 'ALL' && apt.status !== statusFilter) {
        return false;
      }

      return true;
    });
  }, [appointments, selectedDate, searchQuery, statusFilter]);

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
      {/* Search & Filter Bar matching Goclinicbox screenshot */}
      <div className="p-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/40">
        <div className="flex items-center gap-2 flex-1 min-w-[260px] max-w-md">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search client name, mobile or UHID..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#087E80]"
          >
            <option value="ALL">All statuses</option>
            <option value="Scheduled">Booked</option>
            <option value="In Consultation">In Consultation</option>
            <option value="Completed">Done</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Calendar className="w-3.5 h-3.5 text-[#087E80]" />
            <span>
              Date: <strong className="text-slate-800">{formatDisplayDate(selectedDate)}</strong>
            </span>
            <span>•</span>
            <span className="text-slate-600">
              <strong className="text-slate-900">{filteredAppointments.length}</strong> patient{filteredAppointments.length === 1 ? '' : 's'}
            </span>
          </div>
          <button
            onClick={onOpenNewAppointment}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-[#087E80] hover:bg-[#06696B] rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Appointment</span>
          </button>
        </div>
      </div>

      {/* Appointments Table */}
      <div className="overflow-x-auto min-h-[360px]">
        <table className="w-full min-w-[850px] text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-100 bg-white text-[10px] uppercase font-bold text-slate-400 tracking-wider">
              <th className="py-3 px-4 w-14">Token</th>
              <th className="py-3 px-4">Patient</th>
              <th className="py-3 px-4">Doctor</th>
              <th className="py-3 px-4">Slot Time (Start – End)</th>
              <th className="py-3 px-4">Source / Payment</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredAppointments.length === 0 ? (
              <tr>
                <td colSpan="7" className="py-14 text-center text-slate-400">
                  <Calendar className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p className="font-semibold text-slate-600">No appointments scheduled for {formatDisplayDate(selectedDate)}</p>
                  <p className="text-[11px] text-slate-400 mt-1">Click &quot;New Appointment&quot; to book a patient for this date.</p>
                </td>
              </tr>
            ) : (
              filteredAppointments.map((apt, index) => {
                const tokenNumber = apt.token || (apt.serialNo ? `#${apt.serialNo}` : `#${index + 1}`);
                return (
                  <tr
                    key={apt.id}
                    onClick={() => onSelectAppointment(apt)}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                  >
                    {/* Token / Serial No */}
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-700">
                      {tokenNumber}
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

                    {/* Slot Time: Start Time to End Time */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-mono font-bold text-slate-900">
                        <Clock className="w-3.5 h-3.5 text-[#087E80]" />
                        <span>{apt.startTime} – {apt.endTime}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-sans mt-0.5 flex items-center gap-1">
                        <span>{formatDisplayDate(apt.date || selectedDate)}</span>
                        <span>•</span>
                        <span className="font-semibold text-[#087E80]">
                          {apt.slotName || (isMorningAppointment(apt.startTime) ? 'Slot 1: Morning' : 'Slot 2: Evening')}
                        </span>
                      </div>
                    </td>

                    {/* Source / Payment */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="px-2 py-0.2 rounded bg-amber-50 text-amber-700 font-semibold border border-amber-200">
                          Walk-in
                        </span>
                        <span className="text-slate-400">/</span>
                        <span className="font-semibold text-emerald-700">Paid</span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {getStatusBadge(apt.status)}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div
                        className="flex items-center justify-end gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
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
                          title="Reschedule slot"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                        </button>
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
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
