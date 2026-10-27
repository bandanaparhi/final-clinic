'use client';

import React from 'react';
import { Search } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cleaningServices, jobStatuses } from '@/data/mockJobs';

export default function JobFilters({ filteredCount = 0 }) {
  const {
    searchKeyword,
    setSearchKeyword,
    statusFilter,
    setStatusFilter,
    serviceFilter,
    setServiceFilter,
  } = useApp();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
      {/* Search Input, Status Dropdown, Service Dropdown, Search Button */}
      <div className="flex items-center gap-2 flex-wrap flex-1 max-w-3xl">
        {/* Search by client name / mobile / job ID */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            placeholder="Search client name / mobile..."
            className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200/90 rounded-md text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] shadow-2xs transition-all"
          />
        </div>

        {/* Status Dropdown */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-white border border-slate-200/90 rounded-md px-2.5 py-1.5 text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] shadow-2xs"
        >
          {jobStatuses.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        {/* Service Type Dropdown */}
        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          className="bg-white border border-slate-200/90 rounded-md px-2.5 py-1.5 text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] shadow-2xs"
        >
          {cleaningServices.map((srv) => (
            <option key={srv} value={srv}>
              {srv}
            </option>
          ))}
        </select>

        {/* Search Button matching reference */}
        <button
          type="button"
          className="bg-white hover:bg-slate-50 border border-slate-200/90 rounded-md px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors shadow-2xs"
        >
          Search
        </button>
      </div>

      {/* Right Total Matching Count */}
      <div className="text-right text-xs text-slate-500 font-medium whitespace-nowrap">
        <span className="font-bold text-slate-800">{filteredCount}</span>{' '}
        appointments
      </div>
    </div>
  );
}
