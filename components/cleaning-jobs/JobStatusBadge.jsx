'use client';

import React from 'react';

export default function JobStatusBadge({ status }) {
  const getBadgeStyle = () => {
    switch (status) {
      case 'In Progress':
        return {
          container: 'bg-amber-50 text-amber-700 border-amber-200/70',
          dot: 'bg-amber-500 animate-pulse',
        };
      case 'Completed':
        return {
          container: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
          dot: 'bg-emerald-500',
        };
      case 'Scheduled':
        return {
          container: 'bg-blue-50 text-blue-700 border-blue-200/70',
          dot: 'bg-blue-500',
        };
      case 'Confirmed':
        return {
          container: 'bg-sky-50 text-sky-700 border-sky-200/70',
          dot: 'bg-sky-500',
        };
      case 'Awaiting Inspection':
        return {
          container: 'bg-purple-50 text-purple-700 border-purple-200/70',
          dot: 'bg-purple-500',
        };
      case 'Cancelled':
        return {
          container: 'bg-rose-50 text-rose-700 border-rose-200/70',
          dot: 'bg-rose-500',
        };
      default:
        return {
          container: 'bg-slate-50 text-slate-700 border-slate-200',
          dot: 'bg-slate-400',
        };
    }
  };

  const style = getBadgeStyle();

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-semibold border ${style.container}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      <span>{status}</span>
    </span>
  );
}
