'use client';

import React, { useState } from 'react';
import {
  X,
  Percent,
  Tag,
  Check,
  AlertCircle,
  Pill,
  Sparkles,
} from 'lucide-react';
import { percentLine, invoiceTotals, discountError } from '@/services/billingMath';

export default function MedicineDiscountModal({
  isOpen,
  onClose,
  medicineItems = [],
  onApplyDiscount,
}) {
  const [selectedPercent, setSelectedPercent] = useState(10);
  const [customPercent, setCustomPercent] = useState('');
  const [targetScope, setTargetScope] = useState('ALL'); // 'ALL' or specific item id

  if (!isOpen) return null;

  const presetPercentages = [5, 10, 12, 15, 20, 25];

  const activePercent = customPercent !== '' ? Number(customPercent) : selectedPercent;

  // Calculate live preview
  const targetItems = targetScope === 'ALL'
    ? medicineItems
    : medicineItems.filter((it) => it.id === targetScope);

  const percentProblem = discountError(activePercent, 'percent', 0);
  const preview = invoiceTotals(targetItems.map((it) => percentLine(it, percentProblem ? 0 : activePercent)), 0);
  const medicineSubtotal = preview.subtotal;
  const calculatedSavings = preview.discount;
  const discountedTotal = preview.total;

  const handleApply = () => {
    if (percentProblem) return;
    onApplyDiscount(Number(activePercent) || 0, targetScope);
    onClose();
  };

  const handleClearDiscount = () => {
    onApplyDiscount(0, targetScope);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md max-h-[92vh] overflow-hidden flex flex-col my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-teal-50/70 via-white to-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-100/70 border border-teal-200 flex items-center justify-center text-[#087E80]">
              <Percent className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Add % Discount on Medicine
              </h3>
              <p className="text-[11px] text-slate-500">
                Apply standard clinic concession or custom discount
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4">
          {/* Dynamic User Discount Input (Not Predefined) */}
          <div className="p-3.5 bg-teal-50/50 border border-teal-200/80 rounded-xl space-y-2.5">
            <label className="block text-xs font-bold text-slate-800">
              Dynamic Discount Percentage (%):
            </label>
            <div className="relative">
              <input
                type="number"
                min="0"
                max="100"
                step="any"
                placeholder="Type dynamic % discount (e.g. 10, 15, 20)..."
                value={customPercent !== '' ? customPercent : (selectedPercent || '')}
                onChange={(e) => {
                  setCustomPercent(e.target.value);
                  setSelectedPercent(Number(e.target.value) || 0);
                }}
                className="w-full text-sm px-3.5 py-2.5 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#087E80] font-bold font-mono text-slate-900"
                autoFocus
              />
              <span className="absolute right-3.5 top-2.5 text-sm font-bold text-[#087E80]">
                % OFF
              </span>
            </div>
            {percentProblem && <p className="text-[11px] font-semibold text-rose-600">{percentProblem}</p>}
            <p className="text-[11px] text-slate-500">
              Enter any dynamic percentage as per patient need or pharmacy concession.
            </p>
          </div>

          {/* Quick Tap Concession Helper Chips */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
              Quick Selection Concessions (Optional):
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {[5, 10, 15, 20].map((pct) => {
                const isSelected = Number(activePercent) === pct;
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      setSelectedPercent(pct);
                      setCustomPercent(String(pct));
                    }}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all border flex items-center justify-center gap-1 cursor-pointer ${
                      isSelected
                        ? 'bg-[#087E80] text-white border-[#087E80] shadow-xs'
                        : 'bg-slate-50 hover:bg-teal-50 text-slate-700 border-slate-200 hover:border-teal-300'
                    }`}
                  >
                    <Tag className="w-3 h-3" />
                    <span>{pct}%</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Scope Selection */}
          {medicineItems.length > 1 && (
            <div className="pt-2 border-t border-slate-100">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Apply Discount To:
              </label>
              <select
                value={targetScope}
                onChange={(e) => setTargetScope(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
              >
                <option value="ALL">
                  All Prescribed Medicines ({medicineItems.length} items)
                </option>
                {medicineItems.map((med) => (
                  <option key={med.id} value={med.id}>
                    Only {med.description.split('(')[0].trim()} (Qty: {med.quantity})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Live Discount Calculation Summary */}
          <div className="p-3.5 bg-gradient-to-br from-teal-50/70 to-emerald-50/50 rounded-xl border border-teal-200/80 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-slate-600">
              <span>Selected Discount Rate:</span>
              <span className="font-bold text-[#087E80]">
                {activePercent}% OFF
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>Medicine Total (before disc):</span>
              <span className="font-mono">₹{medicineSubtotal.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex items-center justify-between text-emerald-700 font-semibold">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Patient Savings:
              </span>
              <span>- ₹{calculatedSavings.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex items-center justify-between text-slate-900 font-bold pt-1.5 border-t border-teal-200/60">
              <span>Net Medicine Payable:</span>
              <span className="text-[#087E80] text-sm">
                ₹{discountedTotal.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {medicineItems.length === 0 && (
            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-800 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Note: No medicines currently on this bill. Add medicines first to apply discounts.</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between bg-slate-50">
          <button
            type="button"
            onClick={handleClearDiscount}
            className="text-xs font-semibold text-rose-600 hover:text-rose-800 transition-colors"
          >
            Remove Discount
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-lg transition-colors border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={medicineItems.length === 0}
              className="px-4 py-1.5 text-xs font-bold text-white bg-[#087E80] hover:bg-[#066567] rounded-lg shadow-xs transition-colors flex items-center gap-1.5 disabled:opacity-40"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply {activePercent}% Discount</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
