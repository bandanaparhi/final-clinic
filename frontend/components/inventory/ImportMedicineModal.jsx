'use client';

import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Loader2,
  ArrowRight,
  Database,
  FileText,
  Boxes,
} from 'lucide-react';
import { importMedicines } from '@/services/api';

export default function ImportMedicineModal({
  isOpen,
  onClose,
  onImportSuccess,
}) {
  const [file, setFile] = useState(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleReset = () => {
    setFile(null);
    setPreviewData(null);
    setImportResult(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = async (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    const ext = selected.name.split('.').pop().toLowerCase();
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      setError('Please select a valid Excel (.xlsx, .xls) or CSV (.csv) file.');
      return;
    }

    setFile(selected);
    setError(null);
    setPreviewData(null);
    setImportResult(null);

    // Run preview automatically
    setIsPreviewing(true);
    try {
      const preview = await importMedicines(selected, true);
      setPreviewData(preview);
    } catch (err) {
      console.error('Preview error:', err);
      setError(err.message || 'Failed to read spreadsheet preview.');
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!file) return;

    setIsImporting(true);
    setError(null);
    try {
      const result = await importMedicines(file, false);
      setImportResult(result);
      if (onImportSuccess) {
        onImportSuccess(result);
      }
    } catch (err) {
      console.error('Import execution error:', err);
      setError(err.message || 'Failed to import medicine records into PostgreSQL.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 my-auto">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">
                Import Medicine Inventory (.xlsx / .csv)
              </h2>
              <div className="text-[11px] text-slate-500 font-mono truncate">
                Safe batch upsert into PostgreSQL database
              </div>
            </div>
          </div>
          <button
            onClick={() => {
              handleReset();
              onClose();
            }}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Import Result Screen */}
          {importResult ? (
            <div className="space-y-4 py-2">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <h3 className="font-bold text-slate-900 text-sm">Inventory Import Completed Successfully!</h3>
                <p className="text-[11px] text-slate-600 max-w-md mx-auto">
                  {importResult.message || 'All valid records were safely processed and stored in PostgreSQL.'}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-500 block">Total Records</span>
                  <span className="font-bold font-mono text-slate-900 text-sm">{importResult.total_records}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-teal-50 border border-teal-200">
                  <span className="text-[10px] text-teal-700 block">New Medicines</span>
                  <span className="font-bold font-mono text-teal-800 text-sm">{importResult.new_medicines_created || 0}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] text-emerald-700 block">New Batches</span>
                  <span className="font-bold font-mono text-emerald-800 text-sm">{importResult.new_batches_created || 0}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200">
                  <span className="text-[10px] text-blue-700 block">Batches Updated</span>
                  <span className="font-bold font-mono text-blue-800 text-sm">{importResult.existing_batches_updated || 0}</span>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* File Selection Dropzone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-200 hover:border-[#087E80] rounded-xl p-6 text-center cursor-pointer bg-slate-50/50 hover:bg-teal-50/20 transition-all"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="w-10 h-10 rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] mx-auto mb-2">
                  <Upload className="w-5 h-5" />
                </div>
                <p className="font-bold text-slate-800 text-xs">
                  {file ? file.name : 'Click to select Excel (.xlsx) or CSV (.csv) file'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Supports master templates like &quot;Medicine Database.xlsx&quot; with all 17 fields
                </p>
              </div>

              {/* Loader while parsing preview */}
              {isPreviewing && (
                <div className="py-6 flex flex-col items-center justify-center gap-2 text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-[#087E80]" />
                  <span className="text-xs font-medium">Validating file headers &amp; previewing records...</span>
                </div>
              )}

              {/* Preview Summary */}
              {previewData && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 border-b border-slate-100 pb-2">
                    <span className="flex items-center gap-1.5 text-slate-900">
                      <FileText className="w-4 h-4 text-[#087E80]" />
                      <span>File Analysis Preview</span>
                    </span>
                    <span className="text-[11px] text-slate-500 font-normal">
                      {previewData.filename}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">Total Rows</span>
                      <span className="font-bold font-mono text-slate-900">{previewData.total_rows_found}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200">
                      <span className="text-[10px] text-emerald-700 block">Valid Records</span>
                      <span className="font-bold font-mono text-emerald-800">{previewData.valid_records_count}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-amber-50 border border-amber-200">
                      <span className="text-[10px] text-amber-700 block">Duplicate Batches</span>
                      <span className="font-bold font-mono text-amber-800">{previewData.duplicates_count}</span>
                    </div>
                  </div>

                  {/* Sample rows preview table */}
                  {previewData.sample_rows && previewData.sample_rows.length > 0 && (
                    <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-48">
                      <table className="w-full text-[11px] text-left border-collapse">
                        <thead className="bg-slate-100 text-slate-600 font-bold sticky top-0">
                          <tr>
                            <th className="p-2">Medicine</th>
                            <th className="p-2">Batch</th>
                            <th className="p-2 text-center">Stock</th>
                            <th className="p-2 text-right">Cost (₹)</th>
                            <th className="p-2 text-right">MRP (₹)</th>
                            <th className="p-2">Match Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {previewData.sample_rows.slice(0, 6).map((r, i) => (
                            <tr key={i} className="hover:bg-slate-50">
                              <td className="p-2 font-semibold text-slate-800 truncate max-w-[150px]">{r.name}</td>
                              <td className="p-2 font-mono text-slate-600">{r.batch || '—'}</td>
                              <td className="p-2 text-center font-mono">{r.stock}</td>
                              <td className="p-2 text-right font-mono">₹{r.cost.toFixed(2)}</td>
                              <td className="p-2 text-right font-mono font-bold text-[#087E80]">₹{r.mrp.toFixed(2)}</td>
                              <td className="p-2">
                                {r.is_duplicate_batch ? (
                                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                                    Existing Batch
                                  </span>
                                ) : r.is_existing_medicine ? (
                                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold">
                                    New Batch
                                  </span>
                                ) : (
                                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                                    New Medicine
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <p className="text-[10.5px] text-slate-400 italic">
                    Note: Existing medicines will receive additional batches without duplicating catalog SKUs. No historical data will be lost.
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
          <button
            onClick={() => {
              handleReset();
              onClose();
            }}
            className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            {importResult ? 'Done' : 'Cancel'}
          </button>

          {!importResult && previewData && (
            <button
              onClick={handleConfirmImport}
              disabled={isImporting || previewData.valid_records_count === 0}
              className="px-4 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] disabled:opacity-50 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
            >
              {isImporting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Importing into Database...</span>
                </>
              ) : (
                <>
                  <Database className="w-3.5 h-3.5" />
                  <span>Confirm &amp; Import ({previewData.valid_records_count} Records)</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

