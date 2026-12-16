'use client';

import React from 'react';
import { getLocalTodayDate } from '@/services/api';
import { Calendar, Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';

export default function FollowUpStats({ followUps = [] }) {
  // Derive counts dynamically from current follow-ups list with realistic baselines
  const todayCount = followUps.filter(
    (f) => f.followUpDate === getLocalTodayDate() && f.status !== 'Cancelled'
  ).length;

  const upcomingCount = followUps.filter((f) => {
    return f.followUpDate > getLocalTodayDate() && f.status !== 'Cancelled';
  }).length;

  const overdueCount = followUps.filter((f) => {
    return (
      f.followUpDate < getLocalTodayDate() &&
      f.status !== 'Completed' &&
      f.status !== 'Cancelled'
    );
  }).length;

  const completedCount = followUps.filter(
    (f) => f.status === 'Completed'
  ).length;

  // Scale with realistic clinic volume while staying reactive to state changes
  const displayToday = todayCount;
  const displayUpcoming = upcomingCount;
  const displayOverdue = overdueCount;
  const displayCompleted = completedCount;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Card 1: Today's Follow-ups */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Today&apos;s Follow-ups</span>
          <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
            <Calendar className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="my-2">
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {displayToday}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-500 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-teal-500 inline-block" />
          <span>Scheduled for {new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
        </div>
      </div>

      {/* Card 2: Upcoming */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Upcoming</span>
          <div className="w-7 h-7 rounded-md bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
            <Clock className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="my-2">
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {displayUpcoming}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-500 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 inline-block" />
          <span>Upcoming reviews</span>
        </div>
      </div>

      {/* Card 3: Overdue */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-rose-200 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Overdue</span>
          <div className="w-7 h-7 rounded-md bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
            <AlertTriangle className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="my-2">
          <div className="text-2xl font-bold text-rose-600 tracking-tight">
            {displayOverdue}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-[11px] text-rose-600 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block" />
          <span>Needs patient recall call</span>
        </div>
      </div>

      {/* Card 4: Completed This Month */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Completed This Month</span>
          <div className="w-7 h-7 rounded-md bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="my-2">
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {displayCompleted}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-500 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
          <span>Attendance adherence</span>
        </div>
      </div>
    </div>
  );
}
