'use client';

import React, { useState } from 'react';
import { Calendar, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function UpcomingActivities() {
  const { upcomingActivities } = useApp();
  const [showDemoEmpty, setShowDemoEmpty] = useState(false);

  const activities = showDemoEmpty ? [] : upcomingActivities;

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card mt-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-2">
        <h2 className="text-xs font-semibold text-slate-800">
          Upcoming Activities
        </h2>
        <button
          onClick={() => setShowDemoEmpty(!showDemoEmpty)}
          className="text-[10px] text-slate-400 hover:text-slate-600 transition-colors"
          title="Toggle view"
        >
          {showDemoEmpty ? 'Show items' : 'Empty view'}
        </button>
      </div>

      {activities.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-400">
          No activities scheduled in the next 7 days.
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          {activities.map((act) => (
            <div
              key={act.id}
              className="flex items-start justify-between gap-2 text-xs"
            >
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-slate-800 truncate">
                  {act.title}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                  {act.subtitle}
                </div>
                <div className="text-[10px] text-[#087E80] font-medium mt-1 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{act.time}</span>
                </div>
              </div>
              <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200/60">
                {act.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
