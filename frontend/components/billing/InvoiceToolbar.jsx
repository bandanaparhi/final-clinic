'use client';

import React from 'react';
import { Search, Calendar, Download, X, RotateCcw } from 'lucide-react';

export default function InvoiceToolbar({
  searchQuery = '',
  onSearchChange,
  fromDate = '',
  onFromDateChange,
  toDate = '',
  onToDateChange,
  statusFilter = 'ALL',
  onStatusChange,
  typeFilter = 'ALL',
  onTypeChange,
  onClearFilters,
  onExport,
  resultCount = 0,
}) {
  const hasActiveFilters =
    Boolean(searchQuery) ||
    Boolean(fromDate) ||
    Boolean(toDate) ||
    statusFilter !== 'ALL' ||
    typeFilter !== 'ALL';

  return (
    <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs space-y-2.5">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by invoice no, patient name or phone number..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full text-xs pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] text-slate-800 placeholder:text-slate-400"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* From Date */}
        <div className="relative">
          <input
            type="text"
            placeholder="From Date"
            onFocus={(e) => (e.target.type = 'date')}
            onBlur={(e) => {
              if (!e.target.value) e.target.type = 'text';
            }}
            value={fromDate}
            onChange={(e) => onFromDateChange(e.target.value)}
            className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] text-slate-700 w-32"
          />
          {!fromDate && (
            <Calendar className="absolute right-2.5 top-2.5 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
          )}
        </div>

        {/* To Date */}
        <div className="relative">
          <input
            type="text"
            placeholder="To Date"
            onFocus={(e) => (e.target.type = 'date')}
            onBlur={(e) => {
              if (!e.target.value) e.target.type = 'text';
            }}
            value={toDate}
            onChange={(e) => onToDateChange(e.target.value)}
            className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] text-slate-700 w-32"
          />
          {!toDate && (
            <Calendar className="absolute right-2.5 top-2.5 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
          )}
        </div>

        {/* Payment Status Dropdown */}
        <div>
          <select
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value)}
            className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] text-slate-700"
          >
            <option value="ALL">All Payment Status</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Pending</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Cancelled">Cancelled</option>
            <option value="Refunded">Refunded</option>
          </select>
        </div>

        {/* Invoice Type Dropdown */}
        <div>
          <select
            value={typeFilter}
            onChange={(e) => onTypeChange(e.target.value)}
            className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] text-slate-700"
          >
            <option value="ALL">All Invoice Types</option>
            <option value="Consultation">Consultation</option>
            <option value="Procedure">Procedure</option>
            <option value="Medicines">Medicines</option>
            <option value="Laboratory Tests">Laboratory Tests</option>
            <option value="Follow-up">Follow-up</option>
            <option value="Other">Other</option>
          </select>
        </div>

        {/* Clear Button */}
        {hasActiveFilters && (
          <button
            onClick={onClearFilters}
            className="px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200 flex items-center gap-1 shrink-0"
            title="Clear all filters"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Clear</span>
          </button>
        )}

        {/* Export Button */}
        <button
          onClick={onExport}
          className="ml-auto w-full sm:w-auto justify-center px-3.5 py-1.5 text-xs font-semibold text-white bg-[#087E80] hover:bg-[#066567] rounded-lg transition-colors shadow-2xs flex items-center gap-1.5 shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export</span>
        </button>
      </div>
    </div>
  );
}
