'use client';

import React from 'react';

export default function ClientTabs({ activeTab, onTabChange }) {
  return (
    <div className="w-full bg-white border border-slate-200/90 rounded-xl px-5 shadow-2xs mb-4">
      <div className="flex items-center gap-6">
        <button
          onClick={() => onTabChange?.('all')}
          className="py-3 text-xs font-bold transition-all relative text-[#087E80]"
        >
          <span>All Patients</span>
          <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#087E80] rounded-t-full" />
        </button>
      </div>
    </div>
  );
}
