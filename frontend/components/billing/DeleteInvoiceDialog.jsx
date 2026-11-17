'use client';

import React from 'react';
import { Trash2, AlertTriangle, Pill } from 'lucide-react';

export default function DeleteInvoiceDialog({
  isOpen,
  onClose,
  invoice,
  onConfirmDelete,
}) {
  if (!isOpen || !invoice) return null;

  const items = invoice.items || [];
  const hasMeds = items.some(
    (it) => it.category === 'Medicines' || it.category === 'Pharmacy' || it.medicine_id || it.medicineId
  ) || Boolean(invoice.medicines && invoice.medicines.length > 0) || Boolean(invoice.stock_deducted);

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirmDelete(invoice.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-full items-center justify-center p-4">
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />

        <div className="relative transform overflow-hidden rounded-2xl bg-white text-left shadow-2xl sm:w-full sm:max-w-md border border-slate-300">
          <form onSubmit={handleSubmit}>
            <div className="p-6">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-full bg-rose-100 border border-rose-300 flex items-center justify-center text-rose-700 shrink-0">
                  <Trash2 className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-black text-slate-900">
                    Delete Invoice Confirmation
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Are you sure you want to permanently delete invoice{' '}
                    <span className="font-mono font-bold text-slate-900">
                      {invoice.invoiceNumber || invoice.id}
                    </span>{' '}
                    for <span className="font-bold text-slate-900">{invoice.patientName || 'Patient'}</span>?
                  </p>

                  <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1.5">
                    <div className="flex justify-between text-slate-600">
                      <span>Total Amount:</span>
                      <span className="font-bold font-mono text-slate-900">
                        ₹{Number(invoice.total || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Status:</span>
                      <span className="font-semibold text-slate-800">{invoice.status}</span>
                    </div>
                    {invoice.summaryItems && (
                      <div className="flex justify-between text-slate-600">
                        <span>Items:</span>
                        <span className="font-medium text-slate-700 truncate max-w-[180px]">
                          {invoice.summaryItems}
                        </span>
                      </div>
                    )}
                  </div>

                  {hasMeds ? (
                    <div className="mt-3 p-2.5 bg-emerald-50 border border-emerald-300 rounded-xl flex items-start gap-2">
                      <Pill className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <div className="text-[11px] text-emerald-950 font-semibold leading-snug">
                        <strong>Automatic Stock Restoration:</strong> All medicines deducted for this invoice will be automatically restored back to pharmacy inventory batches.
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2.5 text-[11px] text-rose-600 font-semibold">
                      This action will remove the invoice and any associated payment records.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 rounded-lg transition-colors border border-slate-300 cursor-pointer"
              >
                Keep Invoice
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-black text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete &amp; Restore Stock</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
