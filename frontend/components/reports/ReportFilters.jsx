'use client';

import React, { useState } from 'react';
import {
  Calendar,
  Filter,
  RotateCcw,
  Download,
  ChevronDown,
  User,
  Stethoscope,
  CreditCard,
  Tag,
  Pill,
} from 'lucide-react';

export default function ReportFilters({
  filterOptions = {},
  activeFilters = {},
  onChangeFilter,
  onApplyFilters,
  onResetFilters,
  onOpenExport,
  isLoading = false,
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const presets = [
    { id: 'today', label: 'Today' },
    { id: 'yesterday', label: 'Yesterday' },
    { id: 'this_week', label: 'This Week' },
    { id: 'this_month', label: 'This Month' },
    { id: 'last_month', label: 'Last Month' },
    { id: 'this_quarter', label: 'This Quarter' },
    { id: 'this_year', label: 'This Year' },
    { id: 'custom', label: 'Custom' },
  ];

  const handlePresetClick = (presetId) => {
    onChangeFilter('preset', presetId);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4 print:hidden">
      {/* Top Row: Presets & Primary Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Presets Horizontal Scroll */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider mr-1 shrink-0 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-[#087E80]" />
            Period:
          </span>
          {presets.map((p) => {
            const isActive = activeFilters.preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePresetClick(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 ${
                  isActive
                    ? 'bg-[#087E80] text-white shadow-sm ring-1 ring-[#087E80]'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 self-end lg:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
              showAdvanced
                ? 'bg-teal-50 border-teal-300 text-teal-800'
                : 'bg-slate-50 border-slate-300 hover:bg-slate-100 text-slate-800'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Filters</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onResetFilters}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#087E80] hover:bg-[#06696B] text-white shadow-sm transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* Custom Date Range Picker (shown when preset === 'custom') */}
      {activeFilters.preset === 'custom' && (
        <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50/70 p-3 rounded-lg">
          <div>
            <label className="block text-[11px] font-bold text-slate-900 uppercase tracking-wide mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={activeFilters.start_date || ''}
              onChange={(e) => onChangeFilter('start_date', e.target.value)}
              className="w-full text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#087E80]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-900 uppercase tracking-wide mb-1">
              End Date
            </label>
            <input
              type="date"
              value={activeFilters.end_date || ''}
              onChange={(e) => onChangeFilter('end_date', e.target.value)}
              className="w-full text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#087E80]"
            />
          </div>
          <div className="sm:col-span-2 flex items-end">
            <button
              type="button"
              onClick={onApplyFilters}
              disabled={isLoading}
              className="w-full sm:w-auto px-4 py-1.5 bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-bold rounded-lg transition-colors"
            >
              Apply Date Range
            </button>
          </div>
        </div>
      )}

      {/* Advanced Filter Dropdowns Collapsible Panel */}
      {showAdvanced && (
        <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 bg-slate-50 p-3 rounded-lg animate-in fade-in duration-200">
          {/* Doctor Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-900 uppercase tracking-wide mb-1 flex items-center gap-1">
              <Stethoscope className="w-3 h-3 text-[#087E80]" />
              Doctor
            </label>
            <select
              value={activeFilters.doctor_id || 'All'}
              onChange={(e) => onChangeFilter('doctor_id', e.target.value)}
              className="w-full text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#087E80]"
            >
              <option value="All">All Doctors</option>
              {(filterOptions.doctors || []).map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name}
                </option>
              ))}
            </select>
          </div>

          {/* Specialty Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-900 uppercase tracking-wide mb-1 flex items-center gap-1">
              <Tag className="w-3 h-3 text-[#087E80]" />
              Specialty
            </label>
            <select
              value={activeFilters.specialty || 'All'}
              onChange={(e) => onChangeFilter('specialty', e.target.value)}
              className="w-full text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#087E80]"
            >
              <option value="All">All Specialties</option>
              {(filterOptions.specialties || []).map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          </div>

          {/* Payment Method */}
          <div>
            <label className="block text-[11px] font-bold text-slate-900 uppercase tracking-wide mb-1 flex items-center gap-1">
              <CreditCard className="w-3 h-3 text-[#087E80]" />
              Payment Mode
            </label>
            <select
              value={activeFilters.payment_method || 'All'}
              onChange={(e) => onChangeFilter('payment_method', e.target.value)}
              className="w-full text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#087E80]"
            >
              {(filterOptions.payment_methods || ['All', 'Cash', 'UPI', 'Card', 'Bank Transfer', 'Cheque']).map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>

          {/* Invoice Status */}
          <div>
            <label className="block text-[11px] font-bold text-slate-900 uppercase tracking-wide mb-1 flex items-center gap-1">
              <Tag className="w-3 h-3 text-[#087E80]" />
              Invoice Status
            </label>
            <select
              value={activeFilters.invoice_status || 'All'}
              onChange={(e) => onChangeFilter('invoice_status', e.target.value)}
              className="w-full text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#087E80]"
            >
              {(filterOptions.invoice_statuses || ['All', 'Paid', 'Partially Paid', 'Pending', 'Cancelled', 'Refunded']).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* Appointment Status */}
          <div>
            <label className="block text-[11px] font-bold text-slate-900 uppercase tracking-wide mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-[#087E80]" />
              Appointment Status
            </label>
            <select
              value={activeFilters.appointment_status || 'All'}
              onChange={(e) => onChangeFilter('appointment_status', e.target.value)}
              className="w-full text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#087E80]"
            >
              {(filterOptions.appointment_statuses || ['All', 'Scheduled', 'In Consultation', 'Completed', 'Cancelled']).map((ast) => (
                <option key={ast} value={ast}>
                  {ast}
                </option>
              ))}
            </select>
          </div>

          {/* Pharmacy Category */}
          <div>
            <label className="block text-[11px] font-bold text-slate-900 uppercase tracking-wide mb-1 flex items-center gap-1">
              <Pill className="w-3 h-3 text-[#087E80]" />
              Drug Category
            </label>
            <select
              value={activeFilters.category || 'All'}
              onChange={(e) => onChangeFilter('category', e.target.value)}
              className="w-full text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#087E80]"
            >
              {(filterOptions.pharmacy_categories || ['All']).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
}

