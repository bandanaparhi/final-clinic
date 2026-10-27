'use client';

import React from 'react';

export default function FollowUpStatusBadge({ status }) {
  const getBadgeStyle = () => {
    switch (status) {
      case 'Scheduled':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Confirmed':
        return 'bg-teal-50 text-[#087E80] border-teal-200';
      case 'Completed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Missed':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'Rescheduled':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Cancelled':
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  const getDotStyle = () => {
    switch (status) {
      case 'Scheduled':
        return 'bg-blue-500';
      case 'Confirmed':
        return 'bg-[#087E80]';
      case 'Completed':
        return 'bg-emerald-500';
      case 'Missed':
        return 'bg-rose-500';
      case 'Rescheduled':
        return 'bg-amber-500';
      case 'Cancelled':
      default:
        return 'bg-slate-400';
    }
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getBadgeStyle()}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${getDotStyle()}`} />
      <span>{status}</span>
    </span>
  );
}
