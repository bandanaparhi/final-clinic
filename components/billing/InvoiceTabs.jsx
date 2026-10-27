'use client';

import React from 'react';

export default function InvoiceTabs({
  activeTab = 'all',
  onTabChange,
  counts = {},
}) {
  const tabs = [
    { id: 'all', label: 'All Invoices', count: counts.all },
    { id: 'pending', label: 'Pending', count: counts.pending },
    { id: 'paid', label: 'Paid', count: counts.paid },
    { id: 'cancelled', label: 'Cancelled', count: counts.cancelled },
    { id: 'refunded', label: 'Refunded', count: counts.refunded },
  ];

  return (
    <div className="border-b border-slate-200">
      <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`pb-3 text-xs font-semibold whitespace-nowrap transition-colors relative flex items-center gap-1.5 ${
                isActive
                  ? 'text-[#087E80]'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isActive
                      ? 'bg-teal-50 text-[#087E80]'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {tab.count}
                </span>
              )}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#087E80] rounded-full" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
