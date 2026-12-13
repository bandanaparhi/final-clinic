'use client';

import React from 'react';
import Link from 'next/link';
import { Clock, ArrowRight, Calendar, UserCheck } from 'lucide-react';
import { useClinicData } from '@/context/AppContext';

export default function UpcomingActivities() {
  const { upcomingActivities, jobs } = useClinicData();

  // Combine or format upcoming activities from backend appointments/activities
  const rawList =
    Array.isArray(upcomingActivities) && upcomingActivities.length > 0
      ? upcomingActivities
      : (jobs || []).filter((j) => j.status === 'Scheduled' || j.status === 'In Progress');

  const formattedActivities = rawList.map((item, idx) => {
    const patientName =
      item.patient_name ||
      (item.title && item.title.includes(' - ') ? item.title.split(' - ')[1] : null) ||
      item.client ||
      `Patient #${101 + idx}`;

    const doctorName =
      item.doctor_name ||
      (item.subtitle && item.subtitle.includes(' · ') ? item.subtitle.split(' · ')[0] : null) ||
      item.team ||
      'Consultant';

    const specialty =
      item.specialty ||
      (item.subtitle && item.subtitle.includes(' · ') ? item.subtitle.split(' · ')[1] : null) ||
      item.service ||
      'OPD Consultation';

    const dateTime =
      item.appointment_date && item.appointment_time
        ? `${item.appointment_date} · ${item.appointment_time}`
        : item.time || item.formattedDateTime || 'Today · 11:00 AM';

    const status = item.status || 'Scheduled';

    return {
      id: item.id || `act-${idx}`,
      patientName,
      doctorName,
      specialty,
      dateTime,
      status,
      href: `/appointments?view=list&selected=${item.id}`,
    };
  });

  return (
    <div className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm flex flex-col justify-between h-full group/card hover:border-[#087E80] transition-all min-h-[340px]">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-slate-200 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-blue-100 border border-blue-300 flex items-center justify-center text-blue-800 shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-black text-black leading-tight truncate">
                Upcoming Activities
              </h2>
              <p className="text-xs font-bold text-slate-800 mt-0.5 leading-tight truncate">
                Upcoming appointments &amp; follow-ups
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-black text-black bg-slate-200 border border-slate-300 px-2 py-0.5 rounded leading-none">
              {formattedActivities.length} total
            </span>
            <Link
              href="/appointments"
              className="text-xs font-bold text-[#087E80] hover:text-[#066567] flex items-center gap-1 hover:underline"
              title="View all upcoming appointments"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* List of Upcoming Activities with internal scroll */}
        <div className="overflow-y-auto max-h-[260px] space-y-2 pt-0.5 scrollbar-thin">
          {formattedActivities.length === 0 ? (
            <div className="py-6 text-center text-xs font-bold text-slate-700">
              No upcoming appointments or follow-ups scheduled.
            </div>
          ) : (
            formattedActivities.map((act) => (
              <Link
                key={act.id}
                href={act.href}
                className="flex items-start justify-between gap-2 p-2 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 transition-all group/item block"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs sm:text-sm font-black text-black group-hover/item:text-[#087E80] transition-colors truncate">
                      {act.patientName}
                    </span>
                    <span className="text-xs font-bold text-slate-700 shrink-0">
                      with
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      {act.doctorName}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mt-1 text-xs text-slate-800 flex-wrap">
                    <span className="text-[#087E80] font-extrabold truncate">
                      {act.specialty}
                    </span>
                    <span className="text-slate-400 font-bold">·</span>
                    <span className="flex items-center gap-1 font-mono font-bold text-black">
                      <Clock className="w-3 h-3 text-slate-700" />
                      <span>{act.dateTime}</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-1">
                  <span
                    className={`text-xs font-black px-2 py-0.5 rounded leading-none border ${
                      act.status === 'In Progress'
                        ? 'bg-amber-100 text-amber-950 border-amber-300'
                        : act.status === 'Completed'
                        ? 'bg-emerald-100 text-emerald-950 border-emerald-300'
                        : 'bg-blue-100 text-blue-950 border-blue-300'
                    }`}
                  >
                    {act.status}
                  </span>
                  <ArrowRight className="w-3 h-3 text-slate-500 group-hover/item:text-[#087E80] group-hover/item:translate-x-0.5 transition-all" />
                </div>
              </Link>
            ))
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-800 font-bold leading-none mt-2">
        <Link
          href="/follow-ups"
          className="text-[#087E80] hover:underline flex items-center gap-1 font-extrabold"
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>Patient Follow-up Roster</span>
        </Link>
        <Link
          href="/appointments?view=calendar"
          className="text-black font-extrabold hover:text-[#087E80] hover:underline"
        >
          Calendar View →
        </Link>
      </div>
    </div>
  );
}
