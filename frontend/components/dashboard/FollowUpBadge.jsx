'use client';

import React from 'react';
import Link from 'next/link';
import { CalendarClock } from 'lucide-react';
import { useUI } from '@/context/AppContext';

/** The one upcoming follow-up, shown beside the dashboard title. */
export default function FollowUpBadge() {
  const { latestFollowUp } = useUI();
  if (!latestFollowUp) return null;

  return (
    <Link
      href="/follow-ups"
      className="flex items-center gap-1.5 min-w-0 px-2 py-1 rounded-xl bg-teal-50 hover:bg-teal-100/90 border border-teal-300 text-teal-950 text-xs font-black shadow-2xs transition-colors"
      title={`Follow-up Scheduled: ${latestFollowUp.patientName} on ${latestFollowUp.followUpDate} (${latestFollowUp.daysLeftText})`}
    >
      <CalendarClock className="w-3.5 h-3.5 text-[#087E80] shrink-0 stroke-[2.5]" />
      <span className="hidden lg:block max-w-[150px] truncate text-black">{latestFollowUp.patientName}</span>
      <span className="hidden xl:inline font-mono text-slate-900 shrink-0">{latestFollowUp.followUpDate}</span>
      <span
        className={`text-[10px] px-1.5 py-0.5 rounded-md border shrink-0 ${
          latestFollowUp.badgeColor || 'bg-[#087E80] text-white border-[#06696B]'
        }`}
      >
        {latestFollowUp.daysLeftText}
      </span>
    </Link>
  );
}
