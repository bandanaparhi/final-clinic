'use client';

import React from 'react';
import { Search, Plus, FileText, ShieldCheck } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function ClientToolbar({
  searchTerm,
  setSearchTerm,
  onOpenNewClient,
  onOpenBlankForm,
  onOpenBlankAgreement,
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
      {/* Left: Action Buttons & Search */}
      <div className="flex items-center gap-2 flex-wrap flex-1 max-w-3xl">
        {/* Blank Patient Intake Form Button */}
        <button
          type="button"
          onClick={onOpenBlankForm}
          className="bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1.5"
        >
          <FileText className="w-3.5 h-3.5 text-slate-400" />
          <span>Patient intake form</span>
        </button>

        {/* Clinical Consent Template Button */}
        <button
          type="button"
          onClick={onOpenBlankAgreement}
          className="bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1.5"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
          <span>Consent & Rx template</span>
        </button>

        {/* Search Field */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search patients by name, mobile, or UHID..."
            className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200/90 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] shadow-2xs transition-all"
          />
        </div>
      </div>

      {/* Right: + Register Patient Teal Button */}
      <button
        type="button"
        onClick={onOpenNewClient}
        className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors w-full sm:w-auto shrink-0"
      >
        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
        <span>Register Patient</span>
      </button>
    </div>
  );
}
