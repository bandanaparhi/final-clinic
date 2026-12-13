'use client';

import React, { useState, useRef } from 'react';
import { X, Layers, Save, Loader2, AlertCircle } from 'lucide-react';
import { addMedicineBatch } from '@/services/api';
import PackUnitQuantityInput from '@/components/pharmacy/PackUnitQuantityInput';
import StockValueSummary from '@/components/pharmacy/StockValueSummary';
import { gstRatePercent, packUnitNouns } from '@/services/pharmacyPricing';
import { newTxnId, batchProblem } from '@/services/stockEntry';

const EMPTY_FORM = {
  batchNumber: '', hsnCode: '', batchQuantity: null, freeQuantity: 0, purchasePrice: '', mrp: '', sellingPrice: '',
  gstRate: '', manufacturingDate: '', expiryDate: '', supplierName: '', invoiceNumber: '', remarks: '',
};

const INPUT =
  'w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]';

function Field({ label, children }) {
  return (
    <label className="block text-slate-600 font-semibold">
      <span className="block mb-1">{label}</span>
      {children}
    </label>
  );
}

export default function AddBatchModal({
  isOpen,
  onClose,
  medicine,
  onBatchAdded,
}) {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [txnId, setTxnId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const medicineRef = useRef(medicine);
  medicineRef.current = medicine;

  // Start empty each time it is opened (a live data refresh keeps what was typed);
  // only the HSN code and GST rate carry over from the medicine.
  React.useEffect(() => {
    const med = medicineRef.current;
    if (!med || !isOpen) return;
    const last = (med.batches || [])[(med.batches?.length || 0) - 1];
    setFormData({
      ...EMPTY_FORM,
      hsnCode: med.hsnCode || med.hsn_code || '',
      gstRate: last ? String(gstRatePercent(last)) : '',
    });
    setTxnId(newTxnId());
    setError(null);
  }, [medicine?.id, isOpen]);

  if (!isOpen || !medicine) return null;

  const batchPack = Math.max(1, Math.floor(Number(medicine.packSize ?? medicine.pack_size) || 1));
  const dosageForm = medicine.dosageForm || medicine.dosage_form || '';
  const [packNoun, unitNoun] = packUnitNouns(dosageForm);
  const priceBasis = batchPack > 1 ? packNoun : unitNoun;

  const set = (name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError(null);
  };
  const handleChange = (e) => set(e.target.name, e.target.value);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);

    if (!formData.batchNumber.trim()) return setError('Batch number is required.');
    if (formData.freeQuantity === null) return setError('Enter the free quantity as whole numbers.');
    const units = formData.batchQuantity || 0;
    if (!(units + formData.freeQuantity > 0)) return setError('Enter the quantity received.');
    const problem = batchProblem(formData);
    if (problem) return setError(problem);

    setIsSubmitting(true);
    try {
      // Only what was entered is sent: a missing cost stays unknown.
      const entered = {
        batch_number: formData.batchNumber.trim(),
        hsn_code: formData.hsnCode,
        batch_quantity: units,
        free_quantity: formData.freeQuantity,
        purchase_price: formData.purchasePrice === '' ? undefined : Number(formData.purchasePrice),
        mrp: Number(formData.mrp),
        selling_price: Number(formData.sellingPrice || formData.mrp),
        gst_rate: formData.gstRate === '' ? undefined : Number(formData.gstRate),
        manufacturing_date: formData.manufacturingDate,
        expiry_date: formData.expiryDate,
        supplier_name: formData.supplierName.trim(),
        invoice_no: formData.invoiceNumber.trim(),
        remarks: formData.remarks.trim(),
        client_txn_id: txnId,
      };
      await addMedicineBatch(
        medicine.id,
        Object.fromEntries(Object.entries(entered).filter(([, v]) => v !== undefined && v !== ''))
      );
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
            <PackUnitQuantityInput
              label="Paid Quantity to Receive *"
              allowZero
              packSize={batchPack}
              dosageForm={dosageForm}
              units={formData.batchQuantity}
              onChange={(units) => set('batchQuantity', units)}
            />
            <PackUnitQuantityInput
              label="Free Bonus Quantity"
              allowZero
              packSize={batchPack}
              dosageForm={dosageForm}
              units={formData.freeQuantity}
              onChange={(units) => set('freeQuantity', units)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label={`Cost / ${priceBasis} (₹)`}>
              <input type="number" step="0.01" min="0" name="purchasePrice" value={formData.purchasePrice} onChange={handleChange} placeholder="Leave empty if unknown" className={`${INPUT} font-mono`} />
            </Field>
            <Field label={`MRP / ${priceBasis} (₹) *`}>
              <input type="number" step="0.01" min="0" name="mrp" value={formData.mrp} onChange={handleChange} className={`${INPUT} font-mono`} />
            </Field>
            <Field label={`Selling Price / ${priceBasis} (₹)`}>
              <input type="number" step="0.01" min="0" name="sellingPrice" value={formData.sellingPrice} onChange={handleChange} placeholder="Same as MRP" className={`${INPUT} font-mono`} />
            </Field>
            <Field label="GST Rate (%)">
              <input type="number" step="0.01" min="0" max="100" name="gstRate" value={formData.gstRate} onChange={handleChange} className={`${INPUT} font-mono`} />
            </Field>
            <Field label="Manufacturing Date">
              <input type="date" name="manufacturingDate" value={formData.manufacturingDate} onChange={handleChange} className={`${INPUT} font-mono`} />
            </Field>
            <Field label="Expiry Date *">
              <input type="date" name="expiryDate" value={formData.expiryDate} onChange={handleChange} className={`${INPUT} font-mono`} />
            </Field>
            <Field label="Supplier (optional)">
              <input type="text" name="supplierName" value={formData.supplierName} onChange={handleChange} className={INPUT} />
            </Field>
            <Field label="Purchase Bill Number">
              <input type="text" name="invoiceNumber" value={formData.invoiceNumber} onChange={handleChange} placeholder="Empty = Manual Entry" className={INPUT} />
            </Field>
          </div>

          <Field label="Remarks (optional)">
            <input type="text" name="remarks" value={formData.remarks} onChange={handleChange} className={INPUT} />
          </Field>

          <StockValueSummary
            units={formData.batchQuantity || 0}
            freeUnits={formData.freeQuantity || 0}
            packSize={batchPack}
            purchasePrice={formData.purchasePrice}
            mrp={formData.mrp}
            gstPercent={formData.gstRate}
          />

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
