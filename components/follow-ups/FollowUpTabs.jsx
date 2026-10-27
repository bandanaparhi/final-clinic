'use client';

import React from 'react';

export default function FollowUpTabs({ activeTab, onTabChange, counts = {} }) {
  const tabs = [
    { id: 'all', label: 'All Follow-ups', count: counts.all ?? 0 },
    { id: 'today', label: 'Today', count: counts.today ?? 0 },
    { id: 'upcoming', label: 'Upcoming', count: counts.upcoming ?? 0 },
    { id: 'overdue', label: 'Overdue', count: counts.overdue ?? 0 },
    { id: 'completed', label: 'Completed', count: counts.completed ?? 0 },
  ];

  return (
    <div className="border-b border-slate-200">
      <nav className="flex items-center space-x-6 -mb-px overflow-x-auto scrollbar-none">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`py-3 text-xs font-semibold border-b-2 flex items-center gap-2 transition-all whitespace-nowrap ${
                isActive
                  ? 'border-[#087E80] text-[#087E80]'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  isActive
                    ? 'bg-teal-50 text-[#087E80] border border-teal-200/80'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
