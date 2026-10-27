'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';

export default function ClientStats() {
  const { clients } = useApp();

  // Baseline 49 clients as sample data requested
  const totalCount = 49 + (clients.length > 8 ? clients.length - 8 : 0);
  const newThisMonth = 12 + (clients.length > 8 ? clients.length - 8 : 0);
  const activeClients = 36;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
      {/* Card 1: Total Patients */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-card flex flex-col justify-between h-24 hover:border-slate-300 transition-all">
        <span className="text-xs font-medium text-slate-500">Total Registered Patients</span>
        <div className="text-2xl font-bold text-slate-900 tracking-tight">
          {totalCount}
        </div>
      </div>

      {/* Card 2: New This Month */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-card flex flex-col justify-between h-24 hover:border-slate-300 transition-all">
        <span className="text-xs font-medium text-slate-500">New Patients (This Month)</span>
        <div className="text-2xl font-bold text-emerald-600 tracking-tight">
          +{newThisMonth}
        </div>
      </div>

      {/* Card 3: Active OPD Patients */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-card flex flex-col justify-between h-24 hover:border-slate-300 transition-all">
        <span className="text-xs font-medium text-slate-500">Active OPD Patients</span>
        <div className="text-2xl font-bold text-slate-900 tracking-tight">
          {activeClients}
        </div>
      </div>
    </div>
  );
}
