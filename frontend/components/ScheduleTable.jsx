'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { ArrowRight, Plus, Calendar, Clock, UserCheck, Stethoscope, Pencil } from 'lucide-react';
import { useAuth, useUI, useClinicData } from '@/context/AppContext';
import { getLocalTodayDate } from '@/services/api';

const EditAppointmentById = dynamic(() => import('@/components/appointments/EditAppointmentById'), { ssr: false, loading: () => null });

export default function ScheduleTable() {
  const { hasPermission } = useAuth();
  const [editingId, setEditingId] = useState(null);
  const canEdit = hasPermission('appointments:edit');
  const router = useRouter();
  const { searchQuery } = useUI();
  const { jobs } = useClinicData();

  // Today's appointments only, then the search query
  const today = getLocalTodayDate();
  const filteredJobs = (jobs || []).filter((job) => {
    if (!job || job.date !== today) return false;
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    const client = (job.client || job.patientName || '').toLowerCase();
    const location = (job.location || '').toLowerCase();
    const service = (job.service || job.appointmentType || '').toLowerCase();
    const team = (job.team || job.doctorName || '').toLowerCase();
    const status = (job.status || '').toLowerCase();
    return (
      client.includes(query) ||
      location.includes(query) ||
      service.includes(query) ||
      team.includes(query) ||
      status.includes(query)
    );
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Completed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 leading-none">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            Completed
          </span>
        );
      case 'In Progress':
      case 'In Consultation':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 leading-none">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse" />
            In Progress
          </span>
        );
      case 'Scheduled':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-blue-100 text-blue-900 border border-blue-300 leading-none">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
            Scheduled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-slate-200 text-slate-900 border border-slate-300 leading-none">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm flex flex-col justify-between h-full group/card hover:border-[#087E80] transition-all min-h-[340px]">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-slate-200 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-extrabold text-black leading-none truncate">
                Today&apos;s Consultation Schedule
              </h2>
              <p className="text-xs font-semibold text-slate-800 mt-0.5 leading-none truncate">
                Live OPD queue &amp; assigned doctors
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/appointments/new"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#087E80] hover:text-[#066567] bg-teal-50 border border-teal-300 hover:bg-teal-100 px-2.5 py-1 rounded-md transition-colors shadow-2xs cursor-pointer"
              title="Book new appointment"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Book</span>
            </Link>

            <Link
              href="/appointments"
              className="text-xs font-bold text-[#087E80] hover:text-[#06696B] flex items-center gap-1 transition-colors px-2 py-1 rounded-md hover:bg-teal-50"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Table Area with internal scroll */}
        <div className="overflow-x-auto overflow-y-auto max-h-[260px] scrollbar-thin">
          {filteredJobs.length === 0 ? (
            <div className="py-8 text-center flex flex-col items-center justify-center">
              <p className="text-xs sm:text-sm font-bold text-slate-800">
                No consultations scheduled for today.{' '}
                <Link
                  href="/appointments/new"
                  className="text-[#087E80] font-black hover:underline inline-flex items-center gap-1 ml-1 cursor-pointer"
                >
                  Book one →
                </Link>
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[620px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-300">
                  <th className="pb-2 pr-3 text-xs font-black text-black uppercase tracking-wider">
                    Time
                  </th>
                  <th className="pb-2 pr-3 text-xs font-black text-black uppercase tracking-wider">
                    Patient
                  </th>
                  <th className="pb-2 pr-3 text-xs font-black text-black uppercase tracking-wider">
                    OPD Cabin
                  </th>
                  <th className="pb-2 pr-3 text-xs font-black text-black uppercase tracking-wider">
                    Doctor / Consultant
                  </th>
                  <th className="pb-2 pr-3 text-xs font-black text-black uppercase tracking-wider">
                    Specialty
                  </th>
                  <th className="pb-2 pr-3 text-xs font-black text-black uppercase tracking-wider text-center">
                    Status
                  </th>
                  <th className="pb-2 text-xs font-black text-black uppercase tracking-wider text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredJobs.map((job) => (
                  <tr
                    key={job.id}
                    onClick={() => router.push(`/appointments?view=list&selected=${job.id}`)}
                    className="hover:bg-teal-50/60 transition-colors group cursor-pointer"
                  >
                    {/* TIME */}
                    <td className="py-2.5 pr-3 text-black font-bold whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-mono text-xs">
                        <Clock className="w-3.5 h-3.5 text-slate-700" />
                        <span>{job.time}</span>
                      </div>
                    </td>

                    {/* PATIENT */}
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <Link
                        href="/clients"
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-2 hover:opacity-80 transition-opacity"
                      >
                        <div className="w-6 h-6 rounded-full bg-slate-200 text-black flex items-center justify-center font-bold text-xs shrink-0 border border-slate-300">
                          {job.clientAvatar || 'PT'}
                        </div>
                        <span className="font-extrabold text-black hover:text-[#087E80] transition-colors truncate max-w-[150px] sm:max-w-none">
                          {job.client}
                        </span>
                      </Link>
                    </td>

                    {/* OPD CABIN */}
                    <td className="py-2.5 pr-3 text-slate-900 font-bold whitespace-nowrap text-xs">
                      {job.location}
                    </td>

                    {/* DOCTOR / CONSULTANT */}
                    <td className="py-2.5 pr-3 text-black whitespace-nowrap">
                      <Link
                        href="/staff"
                        onClick={(e) => e.stopPropagation()}
                        className="text-xs font-bold bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded border border-slate-300 hover:border-slate-400 transition-colors inline-block text-black max-w-[160px] sm:max-w-none truncate"
                      >
                        {job.team}
                      </Link>
                    </td>

                    {/* SPECIALTY */}
                    <td className="py-2.5 pr-3 text-slate-900 font-bold whitespace-nowrap text-xs">
                      {job.service}
                    </td>

                    {/* STATUS */}
                    <td className="py-2.5 pr-3 text-center whitespace-nowrap">
                      {getStatusBadge(job.status)}
                    </td>

                    {/* ACTION BUTTON */}
                    <td className="py-2.5 text-right whitespace-nowrap">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingId(job.id);
                          }}
                          className="inline-flex items-center gap-1 mr-1.5 px-2.5 py-1.5 rounded-lg text-xs font-black text-slate-800 hover:bg-slate-100 border border-slate-300 transition-all shadow-2xs cursor-pointer"
                          title="Edit appointment or change slot"
                        >
                          <Pencil className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>Edit</span>
                        </button>
                      )}
                      <Link
                        href={`/consultation?appointment_id=${job.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black text-[#087E80] hover:text-white hover:bg-[#087E80] bg-teal-50 border border-teal-300 transition-all shadow-2xs group/btn"
                      >
                        <Stethoscope className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Consult</span>
                        <ArrowRight className="w-3 h-3 group-hover/btn:translate-x-0.5 transition-transform stroke-[2.5]" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-bold leading-none mt-2">
        <span className="flex items-center gap-1.5 text-[#087E80]">
          <UserCheck className="w-4 h-4" />
          <span>{filteredJobs.length} appointments in OPD queue</span>
        </span>
        <Link
          href="/schedule"
          className="text-black font-extrabold hover:text-[#087E80] hover:underline"
        >
          Day Schedule →
        </Link>
      </div>

      {editingId && <EditAppointmentById appointmentId={editingId} onClose={() => setEditingId(null)} />}
    </div>
  );
}
