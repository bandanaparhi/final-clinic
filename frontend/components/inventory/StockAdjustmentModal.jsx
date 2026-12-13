'use client';

import React, { useState } from 'react';
import {
  X,
  Sliders,
  Save,
  Loader2,
  AlertCircle,
  Plus,
  Minus,
  CheckCircle2,
} from 'lucide-react';
import PackUnitQuantityInput from '@/components/pharmacy/PackUnitQuantityInput';
import { packUnitsText, quantityLabel } from '@/services/pharmacyPricing';
import { recordStockAdjustment } from '@/services/api';

const REASONS = [
  'Physical stock count reconciliation',
  'Damaged / Broken packaging write-off',
  'Expired stock discard',
  'Supplier bonus / Free units addition',
  'Dispensing discrepancy correction',
  'Internal clinical usage',
  'Other administrative correction',
];

export default function StockAdjustmentModal({
  isOpen,
  onClose,
  medicine,
  onAdjustmentSuccess,
}) {
  const [adjustmentType, setAdjustmentType] = useState('add'); // 'add' or 'subtract'
  const [quantity, setQuantity] = useState(10);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [reason, setReason] = useState(REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  React.useEffect(() => {
    if (medicine && isOpen) {
      const batches = medicine.batches || [];
      setSelectedBatchId(batches[0]?.id || '');
      setAdjustmentType('add');
      setQuantity(10);
      setReason(REASONS[0]);
      setCustomReason('');
      setReferenceNo(`ADJ-${Date.now().toString().slice(-6)}`);
      setError(null);
    }
  }, [medicine, isOpen]);

  if (!isOpen || !medicine) return null;

  const pack = Math.max(1, Number(medicine.packSize ?? medicine.pack_size) || 1);
  const dosageForm = medicine.dosageForm || medicine.dosage_form || '';
  const currentStock = Number(medicine.stockQuantity ?? medicine.stock_qty ?? 0);
  const qtyDelta = adjustmentType === 'add' ? Number(quantity) : -Number(quantity);
  const newStock = Math.max(0, currentStock + qtyDelta);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!quantity || Number(quantity) <= 0) {
      setError('Please enter a positive quantity to adjust.');
      return;
    }

    if (adjustmentType === 'subtract' && Number(quantity) > currentStock) {
      setError(`Cannot deduct ${quantityLabel(Number(quantity), pack, dosageForm)}. Only ${quantityLabel(currentStock, pack, dosageForm)} available.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const effectiveReason = reason === 'Other administrative correction' && customReason.trim()
        ? customReason.trim()
        : reason;

      const payload = {
        medicine_id: medicine.id,
        batch_id: selectedBatchId || undefined,
        quantity_change: qtyDelta,
        reason: effectiveReason,
        reference_no: referenceNo || `AUDIT-${Date.now().toString().slice(-6)}`,
        notes: `Stock adjusted by ${qtyDelta > 0 ? '+' : ''}${qtyDelta} units (${effectiveReason})`,
      };

      await recordStockAdjustment(payload);
      if (onAdjustmentSuccess) {
        onAdjustmentSuccess();
      }
      onClose();
    } catch (err) {
      console.error('Adjustment error:', err);
      setError(err.message || 'Failed to record stock adjustment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const batches = medicine.batches || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden my-auto animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0">
              <Sliders className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                Adjust Inventory Stock
              </h3>
              <p className="text-[11px] text-slate-500 font-mono truncate">
                {medicine.name}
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
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Current vs New Stock Visualization */}
          <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
            <div>
              <span className="text-[10px] text-slate-400 block">Current Stock</span>
              <span className="font-mono font-bold text-slate-800 text-xs">{packUnitsText(currentStock, pack, dosageForm)}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Adjustment</span>
              <span className={`font-mono font-bold text-sm ${qtyDelta >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                {qtyDelta >= 0 ? `+${qtyDelta}` : qtyDelta}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">New Level</span>
              <span className="font-mono font-bold text-[#087E80] text-xs">{packUnitsText(newStock, pack, dosageForm)}</span>
            </div>
          </div>

          {/* Add or Subtract Mode Toggle */}
          <div>
            <label className="block text-slate-600 font-semibold mb-1.5">Action Type</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAdjustmentType('add')}
                className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 border transition-all ${
                  adjustmentType === 'add'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-2xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Plus className="w-3.5 h-3.5 text-emerald-600" />
                <span>Increase Stock</span>
              </button>
              <button
                type="button"
                onClick={() => setAdjustmentType('subtract')}
                className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 border transition-all ${
                  adjustmentType === 'subtract'
                    ? 'bg-rose-50 text-rose-800 border-rose-300 shadow-2xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Minus className="w-3.5 h-3.5 text-rose-600" />
                <span>Decrease / Discard</span>
              </button>
            </div>
          </div>

          {/* Quantity */}
          <PackUnitQuantityInput
            label={`Quantity to ${adjustmentType === 'add' ? 'Add' : 'Deduct'} *`}
            packSize={pack}
            dosageForm={dosageForm}
            units={quantity === '' ? null : Number(quantity)}
            onChange={(units) => setQuantity(units === null ? '' : units)}
            max={adjustmentType === 'subtract' ? currentStock : undefined}
          />

          {/* Batch Selector if multiple */}
          {batches.length > 1 && (
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Target Batch</label>
              <select
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              >
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batch_number} (Current: {b.batch_quantity} paid + {b.free_quantity} free)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Reason */}
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Adjustment Reason *</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
            >
              {REASONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          {reason === 'Other administrative correction' && (
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Specify Reason</label>
              <input
                type="text"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Detailed reason for audit log"
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
          )}

          {/* Reference No */}
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Audit Reference ID</label>
            <input
              type="text"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
            />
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
                  <span>Adjusting...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Confirm Adjustment</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
