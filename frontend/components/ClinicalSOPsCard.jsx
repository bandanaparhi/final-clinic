'use client';

import React from 'react';
import Link from 'next/link';
import { ClipboardCheck, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';

export const CLINICAL_SOPS = [
  {
    id: 'sop-1',
    title: 'OPD Pre-Consultation Patient Triage Protocol',
    category: 'Clinical OPD',
    points: 12,
    status: 'NABH Standard',
    auditType: 'Protocol',
    href: '/checklists',
  },
  {
    id: 'sop-2',
    title: 'Minor OT Surgical Sterilization & Pre-Op Safety',
    category: 'Surgery & Procedures',
    points: 24,
    status: 'Daily Audit',
    auditType: 'Audit',
    href: '/inspections',
  },
  {
    id: 'sop-3',
    title: 'Cold-Chain Vaccine & Biologicals Temperature Log',
    category: 'Pharmacy & Depot',
    points: 10,
    status: 'Active Log',
    auditType: 'Protocol',
    href: '/checklists',
  },
  {
    id: 'sop-4',
    title: 'NABH Bio-Medical Waste Segregation Audit',
    category: 'Infection Control',
    points: 16,
    status: 'Verified',
    auditType: 'Audit',
    href: '/inspections',
  },
  {
    id: 'sop-5',
    title: 'Emergency Crash Cart & Defibrillator Readiness',
    category: 'Critical Care',
    points: 18,
    status: 'Certified',
    auditType: 'Protocol',
    href: '/checklists',
  },
  {
    id: 'sop-6',
    title: 'Post-Procedure Patient Discharge & Wound Care SOP',
    category: 'Patient Safety',
    points: 14,
    status: 'NABH Standard',
    auditType: 'Protocol',
    href: '/checklists',
  },
];

export default function ClinicalSOPsCard() {
  const totalCount = CLINICAL_SOPS.length;

  return (
    <div className="bg-white rounded-xl border border-slate-300 p-3 sm:p-3.5 shadow-sm flex flex-col justify-between h-full group/card hover:border-[#087E80]/60 transition-all">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-slate-200 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-lg bg-teal-100 border border-teal-300 flex items-center justify-center text-teal-900 shrink-0">
              <ClipboardCheck className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-black text-black leading-tight truncate">
                Clinical SOPs
              </h2>
              <p className="text-xs font-bold text-slate-800 mt-0.5 leading-tight truncate">
                Clinical protocols &amp; audits
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-black text-black bg-slate-200 border border-slate-300 px-2 py-0.5 rounded leading-none">
              {totalCount} total
            </span>
            <Link
              href="/checklists"
              className="text-xs font-bold text-[#087E80] hover:text-[#066567] flex items-center gap-1 hover:underline"
              title="View all clinical SOPs & compliance checklists"
            >
              <span>View SOPs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* List of Protocols & Audits with internal scroll */}
        <div className="overflow-y-auto max-h-[250px] space-y-2 pt-0.5 scrollbar-thin">
          {CLINICAL_SOPS.map((sop) => (
            <Link
              key={sop.id}
              href={sop.href}
              className="flex items-start justify-between gap-2 p-2 rounded-lg border border-slate-200 hover:border-teal-400 hover:bg-teal-50/50 transition-all group/item block"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#087E80] shrink-0" />
                  <h3 className="text-xs sm:text-sm font-bold text-black group-hover/item:text-[#087E80] transition-colors truncate">
                    {sop.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2 mt-1 text-xs font-bold text-slate-800 pl-4">
                  <span className="truncate">{sop.category}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-black font-extrabold">{sop.points} checkpoints</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 ml-1">
                <span className="text-xs font-black px-2 py-0.5 rounded bg-slate-100 text-slate-900 border border-slate-300 leading-none">
                  {sop.status}
                </span>
                <ArrowRight className="w-3 h-3 text-slate-500 group-hover/item:text-[#087E80] group-hover/item:translate-x-0.5 transition-all" />
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-800 font-bold leading-none mt-2">
        <span className="flex items-center gap-1 text-emerald-900 font-extrabold">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
          <span>NABH Compliant</span>
        </span>
        <Link
          href="/inspections"
          className="text-black font-extrabold hover:text-[#087E80] hover:underline"
        >
          Audit Logs →
        </Link>
      </div>
    </div>
  );
}

