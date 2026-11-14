'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, Tag, DollarSign, TrendingUp, Sparkles, Check, AlertCircle, Loader2, Percent, Package } from 'lucide-react';

export default function ManageMedicinePriceModal({
  isOpen,
  onClose,
  medicine,
  onSavePrice,
}) {
  const [costPrice, setCostPrice] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [gstPercent, setGstPercent] = useState('12');
  const [minimumStock, setMinimumStock] = useState('20');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (medicine && isOpen) {
      const buy = medicine.costPrice ?? medicine.cost_price ?? medicine.purchasePrice ?? 0;
      const sell = medicine.unitPrice ?? medicine.unit_price ?? medicine.sellingPrice ?? 0;
      const gst = medicine.gstPercent ?? medicine.gst_percent ?? 12;
      const min = medicine.minimumStock ?? medicine.reorderLevel ?? medicine.reorder_level ?? 20;

      setCostPrice(buy ? String(buy) : '');
      setUnitPrice(sell ? String(sell) : '');
      setGstPercent(String(gst));
      setMinimumStock(String(min));
      setError(null);
    }
  }, [medicine, isOpen]);

  // Live profit calculation
  const calculations = useMemo(() => {
    const buy = parseFloat(costPrice) || 0;
    const sell = parseFloat(unitPrice) || 0;
    const stock = Number(medicine?.stockQuantity ?? medicine?.stock_qty ?? 0);

    const totalInvestment = Math.round(buy * stock);
    const totalRetail = Math.round(sell * stock);
    const profitPerUnit = Math.max(0, sell - buy);
    const markupPercent = buy > 0 ? Math.round(((sell - buy) / buy) * 100) : 0;
    const marginPercent = sell > 0 ? Math.round(((sell - buy) / sell) * 100) : 0;
    const totalBatchProfit = Math.max(0, totalRetail - totalInvestment);

    return {
      buy,
      sell,
      stock,
      totalInvestment,
      totalRetail,
      profitPerUnit,
      markupPercent,
      marginPercent,
      totalBatchProfit,
    };
  }, [costPrice, unitPrice, medicine]);

  if (!isOpen || !medicine) return null;

  // Quick preset markup applicator
  const applyMarkup = (percent) => {
    const buy = parseFloat(costPrice) || 0;
    if (buy <= 0) return;
    const calculatedSell = Math.round(buy * (1 + percent / 100));
    setUnitPrice(String(calculatedSell));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError(null);

    const buyNum = parseFloat(costPrice) || 0;
    const sellNum = parseFloat(unitPrice) || 0;
    const gstNum = parseFloat(gstPercent) || 0;
    const minNum = parseInt(minimumStock, 10) || 0;

    if (sellNum <= 0) {
      setError('Sell price (MRP) must be greater than 0.');
      return;
    }
    if (buyNum < 0) {
      setError('Buy price cannot be negative.');
      return;
    }

    setIsSaving(true);
    try {
      await onSavePrice({
        id: medicine.id,
        costPrice: buyNum,
        unitPrice: sellNum,
        gstPercent: gstNum,
        minimumStock: minNum,
        name: medicine.name,
      });
      onClose();
    } catch (err) {
      console.error('Failed to update medicine price:', err);
      setError(err.message || 'Failed to update medicine price.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 my-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0">
              <Tag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">
                Manage Medicine Price &amp; Commercials
              </h2>
              <div className="text-[11px] text-slate-500 font-mono truncate">
                {medicine.id} • {medicine.name}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Form */}
        <form onSubmit={handleSave} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Medicine Snapshot Card */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between text-xs">
            <div>
              <div className="font-bold text-slate-900">{medicine.name}</div>
              <div className="text-[11px] text-slate-500">
                {medicine.genericName || medicine.category} • {medicine.strength || medicine.dosageForm || 'Unit'}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">Current Stock</div>
              <div className="font-bold font-mono text-slate-800 text-xs">
                {calculations.stock} {medicine.unit || 'units'}
              </div>
            </div>
          </div>

          {/* Pricing Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* 1. Buy Price (Purchase / Cost) */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Buy Price / Cost (₹)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-semibold">₹</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-7 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] font-mono text-slate-900 font-semibold"
                />
              </div>
              <span className="text-[10px] text-slate-400 block">
                Acquisition cost from distributor / supplier
              </span>
            </div>

            {/* 2. Sell Price (MRP / Retail) */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 flex items-center justify-between">
                <span>Sell Price / MRP (₹)</span>
                <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-semibold">₹</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  placeholder="0.00"
                  required
                  className="w-full pl-7 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] font-mono text-slate-900 font-semibold"
                />
              </div>
              <span className="text-[10px] text-slate-400 block">
                Billed price on prescriptions &amp; patient invoices
              </span>
            </div>
          </div>

          {/* Quick Markup Presets */}
          <div className="flex items-center gap-1.5 pt-1">
            <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" />
              Quick Markup:
            </span>
            {[20, 30, 50, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => applyMarkup(pct)}
                className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-teal-50 hover:text-[#087E80] hover:border-teal-200 border border-slate-200 text-[10px] font-semibold text-slate-600 transition-colors"
                title={`Set sell price to +${pct}% above buy price`}
              >
                +{pct}%
              </button>
            ))}
          </div>

          {/* Live Commercial Margin Calculation Card */}
          <div className="p-3.5 bg-gradient-to-r from-teal-50/70 via-emerald-50/50 to-white rounded-xl border border-teal-200/80 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
              <span className="flex items-center gap-1 text-[#087E80]">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Commercial Profit Analysis</span>
              </span>
              <span className="text-emerald-700 font-bold font-mono">
                +{calculations.markupPercent}% Markup
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 pt-1 text-center">
              <div className="p-2 rounded-lg bg-white border border-teal-100">
                <div className="text-[10px] text-slate-400">Total Investment</div>
                <div className="text-xs font-bold text-slate-800 font-mono mt-0.5">
                  ₹{calculations.totalInvestment.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-teal-100">
                <div className="text-[10px] text-slate-400">Total Profit</div>
                <div className="text-xs font-bold text-emerald-700 font-mono mt-0.5">
                  +₹{calculations.totalBatchProfit.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-teal-100">
                <div className="text-[10px] text-slate-400">Profit / Unit</div>
                <div className="text-xs font-bold text-emerald-700 font-mono mt-0.5">
                  ₹{calculations.profitPerUnit.toFixed(2)}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-teal-100">
                <div className="text-[10px] text-slate-400">Gross Margin</div>
                <div className="text-xs font-bold text-teal-800 font-mono mt-0.5">
                  {calculations.marginPercent}%
                </div>
              </div>
            </div>
          </div>

          {/* Secondary fields: GST & Reorder Threshold */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                GST Rate (%)
              </label>
              <select
                value={gstPercent}
                onChange={(e) => setGstPercent(e.target.value)}
                className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80]"
              >
                <option value="0">0% (Exempt)</option>
                <option value="5">5% (Life Saving / Essential)</option>
                <option value="12">12% (Standard Pharma)</option>
                <option value="18">18% (Cosmetic / Dermatology)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Min Safe Stock Level
              </label>
              <input
                type="number"
                min="0"
                value={minimumStock}
                onChange={(e) => setMinimumStock(e.target.value)}
                placeholder="20"
                className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] font-mono text-slate-800"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#087E80] hover:bg-[#066567] shadow-xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Price Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
