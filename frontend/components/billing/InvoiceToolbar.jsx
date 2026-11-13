'use client';

import React, { useRef, useMemo } from 'react';
import { Search, Calendar, Download, X, RotateCcw, CalendarDays, Check } from 'lucide-react';
import { useApp } from '@/context/AppContext';

const getNormalizedDateStr = (d) => {
  if (!d) return '';
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
  try {
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return '';
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  } catch {
    return '';
  }
};

export default function InvoiceToolbar({
  searchQuery = '',
  onSearchChange,
  fromDate = '',
  onFromDateChange,
  toDate = '',
  onToDateChange,
  typeFilter = 'ALL',
  onTypeChange,
  paymentMethodFilter = 'ALL',
  onPaymentMethodChange,
  serviceFilter = 'ALL',
  onServiceChange,
  services = [],
  onClearFilters,
  onExport,
  resultCount = 0,
}) {
  const { user } = useApp() || {};
  const isReceptionist = (user?.role || '').toLowerCase() === 'receptionist';
  const isPharmacist = (user?.role || '').toLowerCase() === 'pharmacist';
  const specificDateInputRef = useRef(null);

  // Period ranges calculation
  const { todayStr, weekFrom, weekTo, monthFrom, monthTo } = useMemo(() => {
    const now = new Date();
    const today = getNormalizedDateStr(now);

    // Week calculation (Monday to Sunday)
    const dayOfWeek = now.getDay();
    const diffToMonday = (dayOfWeek === 0 ? -6 : 1) - dayOfWeek;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    // Month calculation (1st to last day)
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    return {
      todayStr: today,
      weekFrom: getNormalizedDateStr(monday),
      weekTo: getNormalizedDateStr(sunday),
      monthFrom: getNormalizedDateStr(firstDay),
      monthTo: getNormalizedDateStr(lastDay),
    };
  }, []);

  // Determine active period
  const activePeriod = useMemo(() => {
    if (!fromDate && !toDate) return 'all';
    if (fromDate === todayStr && toDate === todayStr) return 'day';
    if (fromDate === weekFrom && toDate === weekTo) return 'week';
    if (fromDate === monthFrom && toDate === monthTo) return 'month';
    if (fromDate === toDate && fromDate) return 'specific';
    return 'custom';
  }, [fromDate, toDate, todayStr, weekFrom, weekTo, monthFrom, monthTo]);

  const handleSetPerDay = () => {
    onFromDateChange(todayStr);
    onToDateChange(todayStr);
  };

  const handleSetPerWeek = () => {
    onFromDateChange(weekFrom);
    onToDateChange(weekTo);
  };

  const handleSetPerMonth = () => {
    onFromDateChange(monthFrom);
    onToDateChange(monthTo);
  };

  const handleSetSpecificDate = (val) => {
    if (!val) return;
    onFromDateChange(val);
    onToDateChange(val);
  };

  const handleSetAllTime = () => {
    onFromDateChange('');
    onToDateChange('');
  };

  const hasActiveFilters =
    Boolean(searchQuery) ||
    Boolean(fromDate) ||
    Boolean(toDate) ||
    typeFilter !== 'ALL' ||
    paymentMethodFilter !== 'ALL' ||
    serviceFilter !== 'ALL';

  return (
    <div className="bg-white p-3 rounded-xl border border-slate-300 shadow-2xs space-y-3">
      {/* 1. Quick Period Pills: Per Day, Per Week, Per Month, Specific Date, All Time */}
      <div className="flex items-center gap-1.5 flex-wrap pb-2 border-b border-slate-200 text-xs">
        <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 mr-1 flex items-center gap-1.5">
          <CalendarDays className="w-4 h-4 text-[#087E80] stroke-[2.5]" />
          <span>Period:</span>
        </span>

        {/* Per Day (Today) */}
        <button
          type="button"
          onClick={handleSetPerDay}
          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-[0.98] ${
            activePeriod === 'day'
              ? 'bg-[#087E80] text-white shadow-xs'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200'
          }`}
          title={`Show billings for today (${todayStr})`}
        >
          {activePeriod === 'day' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
          <span>Per Day (Today)</span>
        </button>

        {/* Per Week (This Week) */}
        <button
          type="button"
          onClick={handleSetPerWeek}
          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-[0.98] ${
            activePeriod === 'week'
              ? 'bg-[#087E80] text-white shadow-xs'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200'
          }`}
          title={`Show billings for this week (${weekFrom} to ${weekTo})`}
        >
          {activePeriod === 'week' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
          <span>Per Week</span>
        </button>

        {/* Per Month (This Month) */}
        <button
          type="button"
          onClick={handleSetPerMonth}
          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-[0.98] ${
            activePeriod === 'month'
              ? 'bg-[#087E80] text-white shadow-xs'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200'
          }`}
          title={`Show billings for this month (${monthFrom} to ${monthTo})`}
        >
          {activePeriod === 'month' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
          <span>Per Month</span>
        </button>

        {/* Specific Date Picker Button */}
        <div className="relative inline-flex items-center">
          <button
            type="button"
            onClick={() => {
              if (specificDateInputRef.current?.showPicker) {
                specificDateInputRef.current.showPicker();
              } else {
                specificDateInputRef.current?.focus();
              }
            }}
            className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-[0.98] ${
              activePeriod === 'specific'
                ? 'bg-[#087E80] text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200'
            }`}
            title="Choose any specific date to view its billings"
          >
            {activePeriod === 'specific' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
            <Calendar className="w-3.5 h-3.5" />
            <span>
              {activePeriod === 'specific' && fromDate
                ? `Specific Date: ${fromDate}`
                : 'Specific Date'}
            </span>
          </button>
          <input
            ref={specificDateInputRef}
            type="date"
            value={activePeriod === 'specific' ? fromDate : ''}
            onChange={(e) => handleSetSpecificDate(e.target.value)}
            className="absolute opacity-0 pointer-events-none w-0 h-0"
            aria-label="Pick a specific date"
          />
        </div>

        {/* All Dates / All Time */}
        <button
          type="button"
          onClick={handleSetAllTime}
          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-[0.98] ${
            activePeriod === 'all'
              ? 'bg-[#087E80] text-white shadow-xs'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200'
          }`}
          title="Show all invoices across all dates"
        >
          {activePeriod === 'all' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
          <span>All Dates</span>
        </button>
      </div>

      {/* 2. Filter Inputs & Search Row */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by invoice no, patient name or phone number..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full text-xs pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] text-slate-900 placeholder:text-slate-400 font-medium"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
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
            className="text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] text-slate-900 font-bold w-32"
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
            className="text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] text-slate-900 font-bold w-32"
          />
          {!toDate && (
            <Calendar className="absolute right-2.5 top-2.5 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
          )}
        </div>

        {/* Invoice Type Dropdown */}
        <div>
          <select
            value={typeFilter}
            onChange={(e) => onTypeChange(e.target.value)}
            className="text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] text-slate-900 font-bold cursor-pointer"
          >
            {isPharmacist ? (
              <>
                <option value="ALL">All Pharmacy Invoices</option>
                <option value="Medicines">Medicine Dispensing</option>
                <option value="Pharmacy">Pharmacy Counter</option>
              </>
            ) : isReceptionist ? (
              <>
                <option value="ALL">All Consultation Bills</option>
                <option value="Consultation">Doctor Consultation</option>
                <option value="Procedure">Procedure & Clinical Services</option>
              </>
            ) : (
              <>
                <option value="ALL">All Invoice Types</option>
                <option value="Consultation">Doctor Consultation (Receptionist)</option>
                <option value="Medicines">Medicine Dispensing (Pharmacist)</option>
                <option value="Pharmacy">Pharmacy Counter</option>
              </>
            )}
          </select>
        </div>

        {/* Payment Method Dropdown */}
        <div>
          <select
            value={paymentMethodFilter}
            onChange={(e) => onPaymentMethodChange && onPaymentMethodChange(e.target.value)}
            className="text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] text-slate-900 font-bold cursor-pointer"
          >
            <option value="ALL">All Payment Methods</option>
            <option value="Cash">Cash Received</option>
            <option value="UPI">UPI Received</option>
          </select>
        </div>

        {/* Services Filter Dropdown */}
        <div>
          <select
            value={serviceFilter}
            onChange={(e) => onServiceChange(e.target.value)}
            className="text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] text-slate-900 font-bold max-w-[210px] truncate cursor-pointer"
            title="Filter by service or procedure paid by patient"
          >
            <option value="ALL">All Services</option>
            {services.map((srv) => (
              <option key={srv} value={srv}>
                {srv}
              </option>
            ))}
          </select>
        </div>

        {/* Clear Button */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-lg transition-colors border border-slate-300 flex items-center gap-1 shrink-0 font-bold cursor-pointer"
            title="Clear all filters"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Clear</span>
          </button>
        )}

        {/* Export Button */}
        <button
          type="button"
          onClick={onExport}
          className="ml-auto w-full sm:w-auto justify-center px-3.5 py-1.5 text-xs font-black text-white bg-[#087E80] hover:bg-[#066567] rounded-lg transition-colors shadow-2xs flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Export CSV</span>
        </button>
      </div>
    </div>
  );
}
