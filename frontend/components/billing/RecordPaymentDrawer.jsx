'use client';

import React, { useState, useEffect } from 'react';
import { getLocalTodayDate } from '@/services/api';
import { X, CreditCard, AlertCircle, CheckCircle, ArrowDownRight } from 'lucide-react';

export default function RecordPaymentDrawer({
  isOpen,
  onClose,
  invoice,
  onSavePayment,
}) {
  const [formData, setFormData] = useState({
    amount: '',
    paymentMethod: 'UPI',
    date: getLocalTodayDate(),
    transactionReference: '',
    notes: 'Payment collected at clinic reception',
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (invoice && isOpen) {
      const balance = invoice.balanceDue !== undefined ? invoice.balanceDue : (invoice.total - (invoice.amountPaid || 0));
      setFormData({
        amount: balance > 0 ? balance.toString() : invoice.total.toString(),
        paymentMethod: 'UPI',
        date: getLocalTodayDate(),
        transactionReference: '',
        notes: 'Outpatient payment verified',
      });
      setErrors({});
    }
  }, [invoice, isOpen]);

  if (!isOpen || !invoice) return null;

  const currentBalance = invoice.balanceDue !== undefined
    ? invoice.balanceDue
    : (invoice.total - (invoice.amountPaid || 0));

  const validate = () => {
    const newErrors = {};
    const amt = Number(formData.amount);
    if (!formData.amount || isNaN(amt) || amt <= 0) {
      newErrors.amount = 'Payment amount must be greater than 0';
    } else if (amt > currentBalance) {
      newErrors.amount = `Payment cannot exceed outstanding balance of ₹${currentBalance}`;
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const paymentAmount = Math.round(Number(formData.amount) * 100) / 100;
    const currentPaid = Number(invoice.amountPaid || invoice.amount_paid || 0);
    const invoiceTotal = Number(invoice.total || 0);
    const newAmountPaid = Math.round((currentPaid + paymentAmount) * 100) / 100;
    const newBalance = Math.max(0, Math.round((invoiceTotal - newAmountPaid) * 100) / 100);
    const newStatus = newBalance <= 0.01 ? 'Paid' : 'Partially Paid';

    onSavePayment({
      invoiceId: invoice.id,
      paymentAmount,
      newAmountPaid,
      newBalance,
      newStatus,
      paymentMethod: formData.paymentMethod,
      transactionReference: formData.transactionReference,
      date: formData.date,
      patientName: invoice.patientName,
      patientAvatar: invoice.patientAvatar,
      notes: formData.notes,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className="w-screen max-w-full sm:max-w-md bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-14 px-4 sm:px-6 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Record Payment</h3>
                <p className="text-[11px] text-slate-500 font-mono">{invoice.invoiceNumber}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form Body */}
          <form id="payment-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {/* Invoice Quick Summary Box */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Patient:</span>
                <span className="font-bold text-slate-900">{invoice.patientName}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Invoice Total:</span>
                <span className="font-semibold text-slate-800">₹{invoice.total.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Already Paid:</span>
                <span className="font-semibold text-emerald-700">₹{(invoice.amountPaid || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-xs pt-2 border-t border-slate-200">
                <span className="font-bold text-slate-900">Outstanding Balance:</span>
                <span className="font-bold text-amber-600 text-sm">₹{currentBalance.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Payment Amount */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Amount (₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-xs text-slate-400">₹</span>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  max={currentBalance}
                  value={formData.amount}
                  onChange={(e) => {
                    setFormData({ ...formData, amount: e.target.value });
                    if (errors.amount) setErrors({});
                  }}
                  className={`w-full text-xs pl-7 pr-3 py-2 border rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] font-bold text-slate-900 ${
                    errors.amount ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200'
                  }`}
                />
              </div>
              {errors.amount && (
                <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {errors.amount}
                </p>
              )}
            </div>

            {/* Payment Method */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Payment Method <span className="text-rose-500">*</span>
              </label>
              <select
                value={formData.paymentMethod}
                onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
              >
                <option value="UPI">UPI (Google Pay / PhonePe / PayTM)</option>
                <option value="Cash">Cash at Counter</option>
                <option value="Card">Debit / Credit Card</option>
                <option value="Bank Transfer">Bank Transfer / IMPS</option>
                <option value="Other">Other Mode</option>
              </select>
            </div>

            {/* Payment Date */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Payment Date
              </label>
              <input
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
              />
            </div>

            {/* Transaction Reference */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Transaction Reference / Authorization Code
              </label>
              <input
                type="text"
                value={formData.transactionReference}
                onChange={(e) => setFormData({ ...formData, transactionReference: e.target.value })}
                placeholder="e.g. UPI-91028391 or Slip #"
                className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] font-mono"
              />
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Remarks / Settlement Note
              </label>
              <textarea
                rows="2"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
              ></textarea>
            </div>
          </form>

          {/* Footer Actions */}
          <div className="p-4 px-6 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition-colors border border-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="payment-form"
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              Confirm Payment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
