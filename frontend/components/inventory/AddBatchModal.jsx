'use client';

import React, { useState } from 'react';
import {
  X,
  Layers,
  Save,
  Loader2,
  DollarSign,
  AlertCircle,
  Calendar,
  Boxes,
} from 'lucide-react';
import { addMedicineBatch } from '@/services/api';

export default function AddBatchModal({
  isOpen,
  onClose,
  medicine,
  onBatchAdded,
}) {
  const [formData, setFormData] = useState({
    batchNumber: '',
    hsnCode: '',
    batchQuantity: 100,
    freeQuantity: 0,
    packSize: 10,
    purchasePrice: 0,
    mrp: 0,
    sellingPrice: 0,
    gstRate: 12,
    packagingBreakdown: '',
    manufacturingDate: '',
    expiryDate: '',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Initialize defaults from medicine when opened
  React.useEffect(() => {
    if (medicine && isOpen) {
      setFormData({
        batchNumber: `BAT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        hsnCode: medicine.hsnCode || medicine.hsn_code || '',
        batchQuantity: 50,
        freeQuantity: 0,
        packSize: medicine.packSize ?? medicine.pack_size ?? 10,
        purchasePrice: Number(medicine.costPrice ?? medicine.cost_price ?? 0),
        mrp: Number(medicine.unitPrice ?? medicine.unit_price ?? 0),
        sellingPrice: Number(medicine.unitPrice ?? medicine.unit_price ?? 0),
        gstRate: Number(medicine.gstRate ?? medicine.gst_rate ?? 12),
        packagingBreakdown: medicine.packagingBreakdown || medicine.packaging_breakdown || '',
        manufacturingDate: new Date().toISOString().slice(0, 10),
        expiryDate: new Date(Date.now() + 730 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      });
      setError(null);
    }
  }, [medicine, isOpen]);

  if (!isOpen || !medicine) return null;

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? (value === '' ? '' : Number(value)) : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!formData.batchNumber.trim()) {
      setError('Batch number is required.');
      return;
    }
    if (Number(formData.batchQuantity) < 0) {
      setError('Batch quantity cannot be negative.');
      return;
    }
    if (Number(formData.purchasePrice) < 0 || Number(formData.mrp) < 0) {
      setError('Prices cannot be negative.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        batch_number: formData.batchNumber.trim(),
        hsn_code: formData.hsnCode || medicine.hsnCode || medicine.hsn_code,
        batch_quantity: Number(formData.batchQuantity) || 0,
        free_quantity: Number(formData.freeQuantity) || 0,
        pack_size: Number(formData.packSize) || 10,
        purchase_price: Number(formData.purchasePrice) || 0,
        mrp: Number(formData.mrp) || 0,
        selling_price: Number(formData.mrp) || 0,
        cgst_percent: 0,
        sgst_percent: 0,
        igst_percent: 0,
        gst_rate: Number(formData.gstRate) || 0,
        packaging_breakdown: formData.packagingBreakdown,
        manufacturing_date: formData.manufacturingDate || null,
        expiry_date: formData.expiryDate || null,
        stock_status: 'Active',
      };

      await addMedicineBatch(medicine.id, payload);
      if (onBatchAdded) {
        onBatchAdded();
      }
      onClose();
    } catch (err) {
      console.error('Add batch error:', err);
      setError(err.message || 'Failed to add new batch.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const paidStock = Number(formData.batchQuantity) || 0;
  const cost = Number(formData.purchasePrice) || 0;
  const mrp = Number(formData.mrp) || 0;
  const totalCost = Math.round(paidStock * cost * 100) / 100;
  const totalMrp = Math.round(paidStock * mrp * 100) / 100;
  const totalProfit = Math.max(0, Math.round((totalMrp - totalCost) * 100) / 100);
  const marginPct = totalMrp > 0 ? Math.round(((totalMrp - totalCost) / totalMrp) * 1000) / 10 : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden my-auto animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                Add New Batch to {medicine.name}
              </h3>
              <p className="text-[11px] text-slate-500 font-mono truncate">
                ID: {medicine.id} • SKU: {medicine.sku || medicine.id}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">New Batch Number *</label>
              <input
                type="text"
                name="batchNumber"
                value={formData.batchNumber}
                onChange={handleChange}
                required
                placeholder="e.g. BD261582"
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono font-bold text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">HSN Code</label>
              <input
                type="text"
                name="hsnCode"
                value={formData.hsnCode}
                onChange={handleChange}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Paid Units to Receive *</label>
              <input
                type="number"
                name="batchQuantity"
                value={formData.batchQuantity}
                onChange={handleChange}
                min="0"
                required
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono font-bold text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
            <div>
              <label className="block text-teal-700 font-semibold mb-1">Free Bonus Units</label>
              <input
                type="number"
                name="freeQuantity"
                value={formData.freeQuantity}
                onChange={handleChange}
                min="0"
                className="w-full px-3 py-1.5 border border-teal-200 bg-teal-50/30 rounded-lg font-mono font-bold text-xs text-teal-800 focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Unit Cost (₹) *</label>
              <input
                type="number"
                step="0.01"
                name="purchasePrice"
                value={formData.purchasePrice}
                onChange={handleChange}
                min="0"
                required
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono font-bold text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
            <div>
              <label className="block text-[#087E80] font-semibold mb-1">Unit MRP (₹) *</label>
              <input
                type="number"
                step="0.01"
                name="mrp"
                value={formData.mrp}
                onChange={handleChange}
                min="0"
                required
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono font-bold text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">GST Rate (%)</label>
              <input
                type="number"
                step="0.1"
                name="gstRate"
                value={formData.gstRate}
                onChange={handleChange}
                min="0"
                max="100"
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Manufacturing Date</label>
              <input
                type="date"
                name="manufacturingDate"
                value={formData.manufacturingDate}
                onChange={handleChange}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Expiry Date *</label>
              <input
                type="date"
                name="expiryDate"
                value={formData.expiryDate}
                onChange={handleChange}
                required
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-600 font-semibold mb-1">Packaging Breakdown</label>
            <input
              type="text"
              name="packagingBreakdown"
              value={formData.packagingBreakdown}
              onChange={handleChange}
              placeholder="e.g. 10 strips + 0"
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
            />
          </div>

          {/* Quick Valuation Summary */}
          <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-100 flex items-center justify-between text-xs">
            <div>
              <span className="text-[10px] text-slate-400 block">Batch Investment</span>
              <span className="font-mono font-bold text-slate-900">₹{Math.round(totalCost).toLocaleString('en-IN')}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Batch Retail MRP</span>
              <span className="font-mono font-bold text-slate-900">₹{Math.round(totalMrp).toLocaleString('en-IN')}</span>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-emerald-700 block font-semibold">Expected Profit</span>
              <span className="font-mono font-bold text-emerald-700">+₹{Math.round(totalProfit).toLocaleString('en-IN')} (+{marginPct}%)</span>
            </div>
          </div>

          {/* Footer Controls */}
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] disabled:opacity-50 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Adding Batch...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Batch</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
