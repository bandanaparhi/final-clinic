'use client';

import React, { useState } from 'react';
import {
  X,
  FileText,
  FileSpreadsheet,
  Download,
  Printer,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import { exportReportCsv } from '@/services/api';

export default function ReportExportModal({
  isOpen,
  onClose,
  activeTab = 'overview',
  activeFilters = {},
  overviewData = {},
}) {
  const [exporting, setExporting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const handleExportCSV = async () => {
    try {
      setExporting(true);
      await exportReportCsv(activeTab, activeFilters);
      setSuccessMsg('CSV export completed successfully!');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      alert('Failed to export CSV: ' + err.message);
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[92vh] overflow-y-auto my-auto shadow-2xl border border-slate-300 flex flex-col animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-teal-50 border border-teal-200 text-[#087E80]">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">Export Clinic Report</h3>
              <p className="text-[11px] font-semibold text-slate-600">
                Category: <span className="font-bold text-[#087E80] uppercase">{activeTab.replace('_', ' ')}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
            <div className="font-bold text-slate-800 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#087E80]" />
              Selected Period:
            </div>
            <div className="text-slate-600 font-semibold pl-5">
              {activeFilters.preset ? `Preset: ${activeFilters.preset.toUpperCase()}` : 'Custom Range'}
              {activeFilters.start_date && activeFilters.end_date ? ` (${activeFilters.start_date} to ${activeFilters.end_date})` : ''}
            </div>
          </div>

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Export Options Grid */}
          <div className="grid grid-cols-1 gap-3">
            {/* CSV Export */}
            <button
              onClick={handleExportCSV}
              disabled={exporting}
              className="w-full flex items-center justify-between p-3.5 rounded-xl border border-slate-300 hover:border-[#087E80] hover:bg-teal-50/30 transition-all text-left group"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-black text-slate-900 group-hover:text-[#087E80]">
                    Export as CSV (.csv)
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    Standard tabular format with active filters and metadata
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 text-slate-400 group-hover:text-[#087E80]" />
            </button>

            {/* Print / PDF Option */}
            <button
              onClick={handlePrint}
              className="w-full flex items-center justify-between p-3.5 rounded-xl border border-slate-300 hover:border-[#087E80] hover:bg-teal-50/30 transition-all text-left group"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-teal-50 text-[#087E80] border border-teal-200">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-black text-slate-900 group-hover:text-[#087E80]">
                    Print / Save to PDF
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    Clinic branded layout with summary headers and signature
                  </div>
                </div>
              </div>
              <Printer className="w-4 h-4 text-slate-400 group-hover:text-[#087E80]" />
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

