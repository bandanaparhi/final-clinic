'use client';

import React from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { CheckSquare, Plus, ShieldCheck, ClipboardCheck } from 'lucide-react';

export default function ChecklistsPage() {
  const checklists = [
    { title: 'OPD Pre-Consultation Patient Triage Protocol', items: 12, category: 'Clinical OPD' },
    { title: 'Minor OT Surgical Sterilization & Pre-Op Safety Checklist', items: 24, category: 'Surgery & Procedures' },
    { title: 'Cold-Chain Vaccine & Biologicals Daily Temperature Log', items: 10, category: 'Pharmacy & Depot' },
    { title: 'NABH Bio-Medical Waste Segregation Audit (Color-Coded)', items: 16, category: 'Infection Control' },
    { title: 'Emergency Crash Cart & Defibrillator Readiness Check', items: 18, category: 'Critical Care' },
    { title: 'Post-Procedure Patient Discharge & Wound Care SOP', items: 14, category: 'Patient Safety' },
  ];

  return (
    <DashboardLayout title="Clinical SOPs & Checklists">
      <div className="space-y-4 max-w-[1536px] mx-auto">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Clinical Quality SOPs &amp; NABH Checklists</h2>
            <p className="text-[11px] text-slate-500">Standard operating procedures and clinical safety compliance templates</p>
          </div>
          <button className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0">
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Create SOP</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {checklists.map((c) => (
            <div key={c.title} className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex items-start gap-3 hover:border-slate-300 transition-all">
              <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80] shrink-0 mt-0.5">
                <ClipboardCheck className="w-4 h-4" />
              </div>
              <div className="flex-1">
                <h3 className="text-xs font-bold text-slate-900 leading-snug">{c.title}</h3>
                <p className="text-[11px] text-slate-500 mt-1">{c.items} compliance points · {c.category}</p>
                <div className="mt-2.5 flex items-center gap-2">
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-medium border border-slate-200/60">NABH Standard</span>
                  <button className="text-[11px] text-[#087E80] font-semibold hover:underline">View Template →</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
