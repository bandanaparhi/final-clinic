'use client';

import React from 'react';
import { Search, RotateCcw, Filter, Calendar } from 'lucide-react';
import { followUpTypesList, followUpStatusesList } from '@/data/options';
import { useClinicData } from '@/context/AppContext';

export default function FollowUpToolbar({
  searchQuery,
  setSearchQuery,
  doctorFilter,
  setDoctorFilter,
  typeFilter,
  setTypeFilter,
  dateFilter,
  setDateFilter,
  statusFilter,
  setStatusFilter,
  onClearFilters,
  onSearchSubmit,
  filteredCount,
}) {
  // Real doctors from the clinic database (no sample doctors).
  const { doctors: doctorOptions = [] } = useClinicData();
  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    doctorFilter !== 'All Doctors' ||
    typeFilter !== 'All Types' ||
    dateFilter !== 'All Dates' ||
    statusFilter !== 'All Statuses';

  return (
    <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-card flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5">
      {/* Search Input */}
      <div className="relative flex-1 min-w-[220px]">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && onSearchSubmit) onSearchSubmit();
          }}
          placeholder="Search by patient name, phone number, or patient ID..."
          className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] transition-all"
        />
      </div>

      {/* Filter Dropdowns Row */}
      <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
        {/* Doctor Dropdown */}
        <select
          value={doctorFilter}
          onChange={(e) => setDoctorFilter(e.target.value)}
          className="h-8 px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] cursor-pointer"
        >
          <option value="All Doctors">All Doctors</option>
          {doctorOptions.map((doc) => (
            <option key={doc.id} value={doc.name}>
              {doc.name}
            </option>
          ))}
        </select>

        {/* Follow-up Type Dropdown */}
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-8 px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] cursor-pointer"
        >
          <option value="All Types">All Types</option>
          {followUpTypesList.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>

        {/* Date Filter Dropdown */}
        <select
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="h-8 px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] cursor-pointer"
        >
          <option value="All Dates">All Dates</option>
          <option value="Today">Today (26 Oct)</option>
          <option value="Tomorrow">Tomorrow (27 Oct)</option>
          <option value="This Week">This Week</option>
          <option value="Overdue">Overdue</option>
          <option value="This Month">This Month</option>
        </select>

        {/* Status Dropdown */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-8 px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] cursor-pointer"
        >
          <option value="All Statuses">All Statuses</option>
          {followUpStatusesList.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        {/* Search Action Button matching screenshot */}
        <button
          onClick={onSearchSubmit}
          className="h-8 px-3.5 flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Search</span>
        </button>

        {/* Clear Filters Button */}
        {hasActiveFilters && (
          <button
            onClick={onClearFilters}
            className="h-8 px-3 flex items-center gap-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 rounded-lg text-xs font-medium transition-colors shrink-0"
            title="Clear all filters"
          >
            <RotateCcw className="w-3 h-3 text-slate-400" />
            <span>Clear</span>
          </button>
        )}
      </div>
    </div>
  );
}
