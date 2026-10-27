'use client';

import React, { useState } from 'react';
import { Ban, AlertTriangle, X } from 'lucide-react';

export default function CancelInvoiceDialog({
  isOpen,
  onClose,
  invoice,
  onConfirmCancel,
}) {
  const [reason, setReason] = useState('Patient requested appointment cancellation');

  if (!isOpen || !invoice) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirmCancel(invoice.id, reason);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-full items-center justify-center p-4">
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />

        <div className="relative transform overflow-hidden rounded-xl bg-white text-left shadow-xl sm:w-full sm:max-w-md border border-slate-200">
          <form onSubmit={handleSubmit}>
            <div className="p-6">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                  <Ban className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-bold text-slate-900">
                    Cancel Invoice Confirmation
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Are you sure you want to cancel invoice{' '}
                    <span className="font-mono font-bold text-slate-800">
                      {invoice.invoiceNumber}
                    </span>{' '}
                    for <span className="font-semibold text-slate-800">{invoice.patientName}</span>?
                  </p>

                  <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-100 text-xs space-y-1">
                    <div className="flex justify-between text-slate-600">
                      <span>Total Invoice Amount:</span>
                      <span className="font-bold text-slate-900">₹{invoice.total.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Current Status:</span>
                      <span className="font-semibold text-slate-800">{invoice.status}</span>
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Cancellation Reason
                    </label>
                    <textarea
                      rows="2"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g. Inadvertent duplicate entry, patient no-show..."
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-500"
                    ></textarea>
                  </div>

                  <p className="mt-2 text-[11px] text-rose-600 font-medium">
                    This invoice will be marked as Cancelled and removed from receivable billing.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition-colors border border-slate-300"
              >
                Keep Invoice
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
              >
                <Ban className="w-3.5 h-3.5" />
                Cancel Invoice
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
