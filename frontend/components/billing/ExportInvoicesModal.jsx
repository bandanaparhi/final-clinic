'use client';

import React, { useState, useMemo } from 'react';
import { X, Calendar, Download, FileSpreadsheet, CheckCircle2 } from 'lucide-react';

export default function ExportInvoicesModal({
  isOpen,
  onClose,
  invoices = [],
}) {
  const [fromDate, setFromDate] = useState(() => {
    // Default to 1st of current month
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}-01`;
  });

  const [toDate, setToDate] = useState(() => {
    // Default to today
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });

  // Quick preset helper
  const setPreset = (type) => {
    const today = new Date();
    const formatDate = (date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };

    const todayStr = formatDate(today);

    if (type === 'today') {
      setFromDate(todayStr);
      setToDate(todayStr);
    } else if (type === 'this_week') {
      const day = today.getDay(); // 0 is Sunday
      const diff = today.getDate() - day + (day === 0 ? -6 : 1); // Monday
      const monday = new Date(today);
      monday.setDate(diff);
      setFromDate(formatDate(monday));
      setToDate(todayStr);
    } else if (type === 'this_month') {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      setFromDate(formatDate(firstDay));
      setToDate(todayStr);
    } else if (type === 'last_30') {
      const past = new Date(today);
      past.setDate(today.getDate() - 30);
      setFromDate(formatDate(past));
      setToDate(todayStr);
    } else if (type === 'all') {
      setFromDate('');
      setToDate('');
    }
  };

  // Calculate matching invoices for preview
  const matchingInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (!inv.date) return !fromDate && !toDate;
      const invDate = inv.date;
      if (fromDate && invDate < fromDate) return false;
      if (toDate && invDate > toDate) return false;
      return true;
    });
  }, [invoices, fromDate, toDate]);

  const handleDownload = () => {
    const targetInvoices = matchingInvoices;
    const headers = [
      'Invoice No',
      'Date',
      'Time',
      'Patient Name',
      'Patient Phone',
      'Invoice Type',
      'Doctor Name',
      'Subtotal',
      'Discount',
      'Tax',
      'Total Amount',
      'Amount Paid',
      'Balance Due',
      'Payment Status',
      'Payment Method',
    ];

    const escapeCsv = (val) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = targetInvoices.map((inv) => [
      escapeCsv(inv.invoiceNumber || inv.id),
      escapeCsv(inv.date || ''),
      escapeCsv(inv.time || ''),
      escapeCsv(inv.patientName || ''),
      escapeCsv(inv.patientPhone || ''),
      escapeCsv(inv.invoiceType || ''),
      escapeCsv(inv.doctorName || ''),
      escapeCsv(inv.subtotal ?? 0),
      escapeCsv(inv.discount ?? 0),
      escapeCsv(inv.tax ?? 0),
      escapeCsv(inv.total ?? 0),
      escapeCsv(inv.amountPaid ?? inv.amount_paid ?? 0),
      escapeCsv(inv.balanceDue ?? inv.balance_due ?? 0),
      escapeCsv(inv.status || 'Paid'),
      escapeCsv(inv.paymentMethod || inv.paymentMode || ''),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const rangeLabel = fromDate && toDate ? `${fromDate}_to_${toDate}` : fromDate ? `from_${fromDate}` : 'all';
    link.setAttribute('download', `clinic_invoices_${rangeLabel}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200 z-10 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-start justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">Download Invoices</h3>
              <p className="text-xs text-slate-500 mt-0.5">Select what date range you want to export</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Quick Presets */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wider mb-2">
              Quick Date Presets
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPreset('today')}
                className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium transition-colors"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setPreset('this_week')}
                className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium transition-colors"
              >
                This Week
              </button>
              <button
                type="button"
                onClick={() => setPreset('this_month')}
                className="px-2.5 py-1 text-xs rounded-lg border border-[#087E80]/30 bg-teal-50 text-[#087E80] font-semibold transition-colors"
              >
                This Month
              </button>
              <button
                type="button"
                onClick={() => setPreset('last_30')}
                className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium transition-colors"
              >
                Last 30 Days
              </button>
              <button
                type="button"
                onClick={() => setPreset('all')}
                className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium transition-colors"
              >
                All Time
              </button>
            </div>
          </div>

          {/* Date Pickers */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                From Date <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                To Date <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] text-slate-800"
                />
              </div>
            </div>
          </div>

          {/* Range Preview Box */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#087E80]" />
              <span className="text-xs text-slate-700 font-medium">
                Matching Invoices to Download:
              </span>
            </div>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-teal-100 text-[#087E80]">
              {matchingInvoices.length} {matchingInvoices.length === 1 ? 'Invoice' : 'Invoices'}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={matchingInvoices.length === 0}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-lg shadow-2xs transition-colors ${
              matchingInvoices.length === 0
                ? 'bg-slate-300 cursor-not-allowed text-slate-500'
                : 'bg-[#087E80] hover:bg-[#066567]'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </button>
        </div>
      </div>
    </div>
  );
}
