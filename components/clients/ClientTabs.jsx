'use client';

import React from 'react';

export default function ClientTabs({ activeTab, onTabChange }) {
  return (
    <div className="w-full bg-white border border-slate-200/90 rounded-xl px-5 shadow-2xs mb-4">
      <div className="flex items-center gap-6">
        <button
          onClick={() => onTabChange('all')}
          className={`py-3 text-xs font-bold transition-all relative ${
            activeTab === 'all'
              ? 'text-[#087E80]'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>All Patients</span>
          {activeTab === 'all' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#087E80] rounded-t-full" />
          )}
        </button>

        <button
          onClick={() => onTabChange('add')}
          className={`py-3 text-xs font-bold transition-all relative ${
            activeTab === 'add'
              ? 'text-[#087E80]'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>+ Register Patient</span>
          {activeTab === 'add' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#087E80] rounded-t-full" />
          )}
        </button>
      </div>
    </div>
  );
}
