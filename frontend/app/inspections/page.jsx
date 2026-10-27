'use client';

import React from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { initialUpcomingActivities } from '@/data/mockData';
import { ShieldCheck, Clock, CheckCircle2, Award, Plus } from 'lucide-react';

export default function InspectionsPage() {
  return (
    <DashboardLayout title="Clinical Quality & NABH Audits">
      <div className="space-y-4 max-w-[1536px] mx-auto">
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 shadow-card">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Clinical Quality &amp; Infection Control Audits</h2>
              <p className="text-[11px] text-slate-500">NABH compliance verification, clinical rounds, and sterilization autoclave culture signoffs</p>
            </div>
            <button className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0">
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Schedule Audit</span>
            </button>
          </div>

          <div className="space-y-3">
            {initialUpcomingActivities.map((act) => (
              <div key={act.id} className="p-3.5 rounded-lg border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80] shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">{act.title}</h3>
                    <p className="text-[11px] text-slate-500">{act.subtitle}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                  <span className="text-xs font-mono text-slate-600">{act.time}</span>
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-teal-50 text-[#087E80] border border-teal-200/70">
                    {act.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
