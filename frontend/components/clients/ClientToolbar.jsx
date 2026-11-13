'use client';

import React from 'react';
import Link from 'next/link';
import { Search, Download, X, UserPlus, CalendarPlus } from 'lucide-react';

export default function ClientToolbar({
  searchTerm,
  setSearchTerm,
  onExport,
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
      {/* Search Field */}
      <div className="relative flex-1 max-w-md">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search patients by name, mobile, or UHID..."
          className="w-full pl-8 pr-8 py-1.5 bg-white border border-slate-200/90 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] shadow-2xs transition-all"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            title="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Action Buttons: Export, Book Appointment, + New Patient */}
      <div className="flex items-center flex-wrap gap-2 shrink-0">
        {/* Export Button */}
        <button
          type="button"
          onClick={onExport}
          className="flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 active:bg-slate-100 border border-slate-200/90 text-slate-700 hover:text-[#087E80] px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-2xs transition-colors shrink-0 cursor-pointer"
          title="Export patients directory to CSV"
        >
          <Download className="w-3.5 h-3.5 text-slate-500" />
          <span>Export CSV</span>
        </button>

        {/* Book Appointment Button */}
        <Link
          href="/appointments/new"
          className="flex items-center justify-center gap-1.5 bg-teal-50 hover:bg-teal-100 active:bg-teal-200 border border-teal-300 text-[#087E80] px-3.5 py-1.5 rounded-lg text-xs font-black shadow-2xs transition-colors shrink-0 cursor-pointer"
          title="Book a new clinic appointment"
        >
          <CalendarPlus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Book Appointment</span>
        </Link>

        {/* New Patient Button */}
        <Link
          href="/clients/create"
          className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-3.5 py-1.5 rounded-lg text-xs font-black shadow-2xs transition-colors shrink-0 cursor-pointer"
          title="Register a new patient"
        >
          <UserPlus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>+ New Patient</span>
        </Link>
      </div>
    </div>
  );
}
