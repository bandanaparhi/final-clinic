'use client';

import React, { useState } from 'react';
import { RotateCcw, AlertTriangle } from 'lucide-react';

export default function RefundDialog({
  isOpen,
  onClose,
  invoice,
  onConfirmRefund,
}) {
  const [refundAmount, setRefundAmount] = useState(
    invoice ? (invoice.amountPaid || invoice.total).toString() : '0'
  );
  const [refundReason, setRefundReason] = useState('Service rescheduled / Duplicate charge reversal');
  const [refundMode, setRefundMode] = useState('Original Method (UPI/Card)');
  const [error, setError] = useState('');

  if (!isOpen || !invoice) return null;

  const maxRefund = invoice.amountPaid || invoice.total;

  const handleSubmit = (e) => {
    e.preventDefault();
    const amt = Number(refundAmount);
    if (!refundAmount || isNaN(amt) || amt <= 0) {
      setError('Enter a valid refund amount');
      return;
    }
    if (amt > maxRefund) {
      setError(`Refund cannot exceed paid amount of ₹${maxRefund}`);
      return;
    }

    onConfirmRefund({
      invoiceId: invoice.id,
      refundAmount: amt,
      refundReason,
      refundMode,
    });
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
                <div className="w-10 h-10 rounded-full bg-pink-50 border border-pink-200 flex items-center justify-center text-pink-600 shrink-0">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-bold text-slate-900">
                    Process Patient Refund
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Issue reversal for invoice{' '}
                    <span className="font-mono font-bold text-slate-800">
                      {invoice.invoiceNumber}
                    </span>{' '}
                    ({invoice.patientName}).
                  </p>

                  <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-100 text-xs space-y-1">
                    <div className="flex justify-between text-slate-600">
                      <span>Original Paid Amount:</span>
                      <span className="font-bold text-slate-900">₹{maxRefund.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Payment Method:</span>
                      <span className="font-semibold text-slate-800">{invoice.paymentMethod || 'UPI'}</span>
                    </div>
                  </div>

                  <div className="mt-3 space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Refund Amount (₹) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        max={maxRefund}
                        min="1"
                        value={refundAmount}
                        onChange={(e) => {
                          setRefundAmount(e.target.value);
                          setError('');
                        }}
                        className="w-full text-xs px-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] font-bold text-slate-900"
                      />
                      {error && <p className="text-[11px] text-rose-500 mt-1">{error}</p>}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Refund Destination / Mode
                      </label>
                      <select
                        value={refundMode}
                        onChange={(e) => setRefundMode(e.target.value)}
                        className="w-full text-xs px-3 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                      >
                        <option value="Original Payment Method">Original Payment Source ({invoice.paymentMethod})</option>
                        <option value="Cash Refund">Cash at Reception</option>
                        <option value="Clinic Credit / Wallet">Clinic Treatment Credit</option>
                        <option value="Direct Bank Transfer">Direct Bank Account Transfer</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Refund Justification / Reason
                      </label>
                      <textarea
                        rows="2"
                        value={refundReason}
                        onChange={(e) => setRefundReason(e.target.value)}
                        className="w-full text-xs px-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                      ></textarea>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition-colors border border-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-pink-600 hover:bg-pink-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Confirm Refund
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
