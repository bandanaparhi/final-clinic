'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Pill,
  Save,
  Loader2,
  DollarSign,
  TrendingUp,
  Tag,
  Boxes,
  Calendar,
  AlertCircle,
  CheckCircle2,
  FileText,
  ShieldAlert,
} from 'lucide-react';
import DosageFormSelect from '@/components/pharmacy/DosageFormSelect';

const CATEGORIES = [
  'General Medicine',
  'Tablets',
  'Capsules',
  'Syrups',
  'Injections',
  'Antibiotics',
  'Pain Relief / NSAID',
  'Cardiology',
  'Diabetic Care',
  'Surgical Consumables',
  'Vitamins & Supplements',
  'Topical / Ointments',
  'Infusions / IV Fluids',
  'Pediatric Care',
  'Respiratory',
  'Gastrointestinal',
  'Other',
];

export default function EditMedicineModal({
  isOpen,
  onClose,
  medicine,
  onSave,
}) {
  const [formData, setFormData] = useState({
    name: '',
    hsnCode: '',
    category: 'General Medicine',
    dosageForm: 'Tablet',
    strength: '',
    packSize: 10,
    packagingBreakdown: '',
    batchNumber: '',
    batchId: '',
    stockQuantity: 0,
    freeQuantity: 0,
    costPrice: 0,
    unitPrice: 0,
    gstRate: 12,
    manufacturingDate: '',
    expiryDate: '',
    minimumStock: 20,
    status: 'In Stock',
    reason: '',
  });

  const [selectedBatchIndex, setSelectedBatchIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Populate form when medicine opens
  useEffect(() => {
    if (medicine && isOpen) {
      const batches = medicine.batches || [];
      const primaryBatch = batches[0] || {};

      setFormData({
        name: medicine.name || '',
        hsnCode: medicine.hsnCode || medicine.hsn_code || primaryBatch.hsn_code || '',
        category: medicine.category || 'General Medicine',
        dosageForm: medicine.dosageForm || medicine.dosage_form || 'Tablet',
        strength: medicine.strength || '',
        packSize: medicine.packSize ?? medicine.pack_size ?? primaryBatch.pack_size ?? 10,
        packagingBreakdown: medicine.packagingBreakdown || medicine.packaging_breakdown || primaryBatch.packaging_breakdown || '',
        batchNumber: primaryBatch.batch_number || medicine.batchNumber || medicine.batch_no || '',
        batchId: primaryBatch.id || '',
        stockQuantity: primaryBatch.batch_quantity ?? medicine.stockQuantity ?? medicine.stock_qty ?? 0,
        freeQuantity: primaryBatch.free_quantity ?? medicine.freeQuantity ?? medicine.free_qty ?? 0,
        costPrice: Number(primaryBatch.purchase_price ?? medicine.costPrice ?? medicine.cost_price ?? 0),
        unitPrice: Number(primaryBatch.mrp ?? medicine.unitPrice ?? medicine.unit_price ?? medicine.sellingPrice ?? 0),
        gstRate: Number(primaryBatch.gst_rate ?? medicine.gstRate ?? medicine.gst_rate ?? medicine.gstPercent ?? 12),
        manufacturingDate: primaryBatch.manufacturing_date || medicine.manufacturingDate || medicine.manufacturing_date || '',
        expiryDate: primaryBatch.expiry_date || medicine.expiryDate || medicine.expiry_date || '',
        minimumStock: medicine.minimumStock ?? medicine.min_stock_level ?? 20,
        status: medicine.status || 'In Stock',
        reason: '',
      });
      setSelectedBatchIndex(0);
      setError(null);
    }
  }, [medicine, isOpen]);

  // Handle batch selection for multi-batch medicines
  const handleSelectBatch = (idx) => {
    const batches = medicine?.batches || [];
    const b = batches[idx];
    if (!b) return;

    setSelectedBatchIndex(idx);
    setFormData((prev) => ({
      ...prev,
      batchNumber: b.batch_number || '',
      batchId: b.id || '',
      hsnCode: b.hsn_code || prev.hsnCode,
      stockQuantity: b.batch_quantity ?? 0,
      freeQuantity: b.free_quantity ?? 0,
      costPrice: Number(b.purchase_price ?? prev.costPrice),
      unitPrice: Number(b.mrp ?? prev.unitPrice),
      gstRate: Number(b.gst_rate ?? prev.gstRate),
      packagingBreakdown: b.packaging_breakdown || prev.packagingBreakdown,
      manufacturingDate: b.manufacturing_date || prev.manufacturingDate,
      expiryDate: b.expiry_date || prev.expiryDate,
    }));
  };

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? (value === '' ? '' : Number(value)) : value,
    }));
  };

  // Real-time commercial profit & investment calculation
  const calculations = useMemo(() => {
    const paidUnits = Number(formData.stockQuantity) || 0;
    const freeUnits = Number(formData.freeQuantity) || 0;
    const totalPhysical = paidUnits + freeUnits;
    const buy = Number(formData.costPrice) || 0;
    const sell = Number(formData.unitPrice) || 0;

    const unitProfit = Math.round((sell - buy) * 100) / 100;
    const totalCost = Math.round(paidUnits * buy * 100) / 100;
    const totalMrp = Math.round(paidUnits * sell * 100) / 100;
    const totalProfit = Math.max(0, Math.round((totalMrp - totalCost) * 100) / 100);
    const marginPct = totalMrp > 0 ? Math.round(((totalMrp - totalCost) / totalMrp) * 1000) / 10 : 0;

    return {
      paidUnits,
      freeUnits,
      totalPhysical,
      unitProfit,
      totalCost,
      totalMrp,
      totalProfit,
      marginPct,
    };
  }, [formData.stockQuantity, formData.freeQuantity, formData.costPrice, formData.unitPrice]);

  if (!isOpen || !medicine) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!formData.name.trim()) {
      setError('Medicine name is required.');
      return;
    }
    if (Number(formData.stockQuantity) < 0) {
      setError('Stock quantity cannot be negative.');
      return;
    }
    if (Number(formData.freeQuantity) < 0) {
      setError('Free quantity cannot be negative.');
      return;
    }
    if (Number(formData.costPrice) < 0 || Number(formData.unitPrice) < 0) {
      setError('Prices cannot be negative.');
      return;
    }
    if (formData.manufacturingDate && formData.expiryDate) {
      if (new Date(formData.expiryDate) <= new Date(formData.manufacturingDate)) {
        setError('Expiry date must be after manufacturing date.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const record = {
        id: medicine.id,
        ...formData,
        stockQuantity: Number(formData.stockQuantity),
        freeQuantity: Number(formData.freeQuantity),
        costPrice: Number(formData.costPrice),
        unitPrice: Number(formData.unitPrice),
        sellingPrice: Number(formData.unitPrice),
        purchasePrice: Number(formData.costPrice),
        mrp: Number(formData.unitPrice),
        gstRate: Number(formData.gstRate),
        minimumStock: Number(formData.minimumStock),
        totalCost: calculations.totalCost,
        totalMrp: calculations.totalMrp,
        marginPercent: calculations.marginPct,
      };
      // The price box holds the MRP. Left unchanged, it must not overwrite a lower selling price.
      const loaded = (medicine.batches || [])[selectedBatchIndex];
      if (loaded && Number(formData.unitPrice) === Number(loaded.mrp)) {
        delete record.unitPrice;
        delete record.sellingPrice;
        delete record.mrp;
      }
      await onSave(record);
      onClose();
    } catch (err) {
      console.error('Save error:', err);
      setError(err.message || 'Failed to update medicine record in PostgreSQL.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const batches = medicine.batches || [];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className="w-screen max-w-full sm:max-w-2xl bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-14 px-4 sm:px-6 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0">
                <Pill className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 text-sm truncate">
                  Edit Medicine &amp; Inventory Details
                </h3>
                <p className="text-[11px] text-slate-500 font-mono truncate">
                  Super Admin Management • ID: {medicine.id}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors shrink-0"
              title="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Multi-Batch Switcher if multiple batches exist */}
            {batches.length > 1 && (
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700">Select Batch to Modify:</span>
                  <span className="text-[11px] text-slate-500">{batches.length} batches on record</span>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {batches.map((b, idx) => (
                    <button
                      key={b.id || idx}
                      type="button"
                      onClick={() => handleSelectBatch(idx)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all shrink-0 ${
                        selectedBatchIndex === idx
                          ? 'bg-[#087E80] text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {b.batch_number || `Batch ${idx + 1}`} ({b.batch_quantity}u)
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Section 1: Basic Medicine Information */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 border-b border-slate-100 pb-2">
                <Tag className="w-3.5 h-3.5 text-[#087E80]" />
                <span>1. Master Drug Information</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2">
                  <label className="block text-slate-600 font-semibold mb-1">Medicine Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">HSN Code</label>
                  <input
                    type="text"
                    name="hsnCode"
                    value={formData.hsnCode}
                    onChange={handleChange}
                    placeholder="e.g. 30049099"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Category</label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Medicine Type</label>
                  <DosageFormSelect
                    value={formData.dosageForm}
                    onChange={(dosageForm) => setFormData((prev) => ({ ...prev, dosageForm }))}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Pack Size (units/pack)</label>
                  <input
                    type="number"
                    name="packSize"
                    value={formData.packSize}
                    onChange={handleChange}
                    min="1"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Packaging Breakdown</label>
                  <input
                    type="text"
                    name="packagingBreakdown"
                    value={formData.packagingBreakdown}
                    onChange={handleChange}
                    placeholder="e.g. 9 strips + 0"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Batch & Physical Stock */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 border-b border-slate-100 pb-2">
                <Boxes className="w-3.5 h-3.5 text-blue-600" />
                <span>2. Batch &amp; Stock Levels</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Batch Number *</label>
                  <input
                    type="text"
                    name="batchNumber"
                    value={formData.batchNumber}
                    onChange={handleChange}
                    required
                    placeholder="e.g. AOT6824"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Available Paid Stock</label>
                  <input
                    type="number"
                    name="stockQuantity"
                    value={formData.stockQuantity}
                    onChange={handleChange}
                    min="0"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono font-bold focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
                <div>
                  <label className="block text-teal-700 font-semibold mb-1">Free Bonus Stock</label>
                  <input
                    type="number"
                    name="freeQuantity"
                    value={formData.freeQuantity}
                    onChange={handleChange}
                    min="0"
                    className="w-full px-3 py-1.5 border border-teal-200 bg-teal-50/30 rounded-lg text-xs font-mono font-bold text-teal-800 focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Reorder Alert Level</label>
                  <input
                    type="number"
                    name="minimumStock"
                    value={formData.minimumStock}
                    onChange={handleChange}
                    min="0"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-slate-600 font-semibold mb-1">Inventory Status</label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  >
                    <option value="In Stock">In Stock (Adequate)</option>
                    <option value="Low Stock">Low Stock (Needs Reorder)</option>
                    <option value="Out of Stock">Out of Stock (Zero Units)</option>
                    <option value="Archived">Archived / Inactive</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section 3: Pricing & Commercial Margins */}
            <div className="bg-emerald-50/50 rounded-xl border border-emerald-200 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-emerald-200/80 pb-2">
                <h4 className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                  <span>3. Pricing, GST &amp; Commercial Margins</span>
                </h4>
                <span className="text-[11px] font-bold font-mono text-emerald-800 bg-white px-2 py-0.5 rounded border border-emerald-200">
                  +{calculations.marginPct}% Margin
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Unit Cost Price (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    name="costPrice"
                    value={formData.costPrice}
                    onChange={handleChange}
                    min="0"
                    required
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-mono font-bold bg-white focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
                <div>
                  <label className="block text-[#087E80] font-semibold mb-1">Unit Retail MRP (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    name="unitPrice"
                    value={formData.unitPrice}
                    onChange={handleChange}
                    min="0"
                    required
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-mono font-bold bg-white focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Applicable GST Rate (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    name="gstRate"
                    value={formData.gstRate}
                    onChange={handleChange}
                    min="0"
                    max="100"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-mono bg-white focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
              </div>

              {/* Dynamic Financial Overview Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-center text-xs">
                <div className="p-2 bg-white rounded-lg border border-emerald-100">
                  <span className="text-[10px] text-slate-400 block">Unit Profit</span>
                  <span className="font-mono font-bold text-emerald-700">₹{calculations.unitProfit.toFixed(2)}</span>
                </div>
                <div className="p-2 bg-white rounded-lg border border-emerald-100">
                  <span className="text-[10px] text-slate-400 block">Total Investment</span>
                  <span className="font-mono font-bold text-slate-900">₹{Math.round(calculations.totalCost).toLocaleString('en-IN')}</span>
                </div>
                <div className="p-2 bg-white rounded-lg border border-emerald-100">
                  <span className="text-[10px] text-slate-400 block">Total Retail (MRP)</span>
                  <span className="font-mono font-bold text-slate-900">₹{Math.round(calculations.totalMrp).toLocaleString('en-IN')}</span>
                </div>
                <div className="p-2 bg-white rounded-lg border border-emerald-100">
                  <span className="text-[10px] text-emerald-700 block font-semibold">Total Projected Profit</span>
                  <span className="font-mono font-bold text-emerald-700">+₹{Math.round(calculations.totalProfit).toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            {/* Section 4: Manufacturing & Expiry Timeline */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 border-b border-slate-100 pb-2">
                <Calendar className="w-3.5 h-3.5 text-amber-600" />
                <span>4. Manufacturing &amp; Expiry Dates</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Manufacturing Date</label>
                  <input
                    type="date"
                    name="manufacturingDate"
                    value={formData.manufacturingDate}
                    onChange={handleChange}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Expiry Date</label>
                  <input
                    type="date"
                    name="expiryDate"
                    value={formData.expiryDate}
                    onChange={handleChange}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
              </div>
            </div>

            {/* Section 5: Audit Reason / Correction Note */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2 shadow-2xs">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-slate-600" />
                <span>5. Reason for Edit / Audit Note (Optional)</span>
              </h4>
              <input
                type="text"
                name="reason"
                value={formData.reason}
                onChange={handleChange}
                placeholder="e.g. Corrected purchase cost against distributor invoice, or stock count reconciliation"
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
              <p className="text-[10.5px] text-slate-400 italic">
                This modification will be timestamped and permanently logged in the inventory change audit trail.
              </p>
            </div>
          </form>

          {/* Footer Controls */}
          <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="px-5 py-2 rounded-lg bg-[#087E80] hover:bg-[#06696B] disabled:opacity-50 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving Changes...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
