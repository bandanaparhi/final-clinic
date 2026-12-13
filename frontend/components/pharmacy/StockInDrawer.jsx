'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, PackagePlus, AlertCircle } from 'lucide-react';
import PackUnitQuantityInput from '@/components/pharmacy/PackUnitQuantityInput';
import StockValueSummary from '@/components/pharmacy/StockValueSummary';
import { gstRatePercent, packUnitsText } from '@/services/pharmacyPricing';
import { newTxnId, optionalNumber, findBatch, batchProblem } from '@/services/stockEntry';

const EMPTY_FORM = {
  medicineId: '', batchNumber: '', freeQuantity: '', expiryDate: '', manufacturingDate: '',
  purchasePrice: '', mrp: '', sellingPrice: '', gstRate: '', supplierName: '', invoiceNumber: '', notes: '',
};

const INPUT =
  'w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]';

/** The GST rate of a medicine's latest batch, or '' when it has none recorded. */
const usualGst = (med) => {
  const last = (med?.batches || [])[(med?.batches?.length || 0) - 1];
  return last ? String(gstRatePercent(last)) : '';
};

function Field({ label, required, className = '', children }) {
  return (
    <label className={`block text-xs font-medium text-slate-700 ${className}`}>
      <span className="block mb-1">
        {label} {required && <span className="text-rose-500">*</span>}
      </span>
      {children}
    </label>
  );
}

export default function StockInDrawer({
  isOpen,
  onClose,
  medicines = [],
  selectedMedicineId = null,
  onSubmitStockIn,
}) {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [units, setUnits] = useState(null);
  const [search, setSearch] = useState('');
  const [txnId, setTxnId] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const medicinesRef = useRef(medicines);
  medicinesRef.current = medicines;

  // Reset only when the drawer is opened, so a live data refresh keeps what was typed
  // (and the same submission id).
  useEffect(() => {
    if (!isOpen) return;
    const med = medicinesRef.current.find((m) => m.id === selectedMedicineId);
    setFormData({ ...EMPTY_FORM, medicineId: selectedMedicineId || '', gstRate: usualGst(med) });
    setUnits(null);
    setSearch('');
    setTxnId(newTxnId());
    setError('');
  }, [isOpen, selectedMedicineId]);

  if (!isOpen) return null;

  const medicine = medicines.find((m) => m.id === formData.medicineId);
  const packSize = Math.max(1, Math.floor(Number(medicine?.packSize) || 1));
  const batch = findBatch(medicine, formData.batchNumber);
  const needsCost = !batch || !(Number(batch.purchase_price) > 0);
  const needsExpiry = !batch || !batch.expiry_date;
  const freeUnits = Number(formData.freeQuantity) || 0;
  const query = search.trim().toLowerCase();
  const options = medicines.filter(
    (m) => m.id === formData.medicineId || `${m.name} ${m.genericName || ''} ${m.id}`.toLowerCase().includes(query)
  );

  const handleChange = (e) => {
    const { name, value } = e.target;
    setError('');
    setFormData((prev) =>
      name === 'medicineId'
        ? { ...prev, medicineId: value, batchNumber: '', gstRate: usualGst(medicines.find((m) => m.id === value)) }
        : { ...prev, [name]: value }
    );
    if (name === 'medicineId') setUnits(null);
  };

  const problem = () => {
    if (!medicine) return 'Please select a medicine.';
    if (!formData.batchNumber.trim()) return 'Batch number is required.';
    if (!((units || 0) + freeUnits > 0)) return 'Enter the quantity received.';
    if (!batch) return batchProblem(formData);
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    const invalid = problem();
    if (invalid) return setError(invalid);

    setIsSaving(true);
    try {
      await onSubmitStockIn({
        medicineId: medicine.id,
        medicineName: medicine.name,
        batchNumber: formData.batchNumber.trim(),
        quantity: units || 0,
        freeQuantity: freeUnits,
        // An existing batch keeps its own expiry and prices: only fill what it lacks.
        expiryDate: needsExpiry ? formData.expiryDate : undefined,
        manufacturingDate: batch ? undefined : formData.manufacturingDate,
        purchasePrice: needsCost ? optionalNumber(formData.purchasePrice) : undefined,
        mrp: batch ? undefined : optionalNumber(formData.mrp),
        sellingPrice: batch ? undefined : optionalNumber(formData.sellingPrice),
        gstRate: batch ? undefined : optionalNumber(formData.gstRate),
        supplierName: formData.supplierName.trim(),
        invoiceNumber: formData.invoiceNumber.trim(),
        notes: formData.notes.trim(),
        clientTxnId: txnId,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not record the stock.');
    } finally {
      setIsSaving(false);
    }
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
          className="w-screen max-w-full sm:max-w-lg bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-14 px-4 sm:px-6 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                <PackagePlus className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Record Stock In</h3>
                <p className="text-[11px] text-slate-500">
                  Receive new medicine shipment and update inventory counts
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form Content */}
          <form id="stock-in-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {/* Medicine Selection */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700">
                Select Medicine <span className="text-rose-500">*</span>
              </span>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, generic name or ID"
                aria-label="Search medicines"
                className={INPUT}
              />
              <select name="medicineId" value={formData.medicineId} onChange={handleChange} className={`${INPUT} font-medium`}>
                <option value="">Choose a medicine ({options.length})</option>
                {options.map((med) => (
                  <option key={med.id} value={med.id}>
                    {med.name} {med.strength} ({med.category}) — {packUnitsText(med.stockQuantity, med.packSize, med.dosageForm)}
                  </option>
                ))}
              </select>
            </div>

            {medicine && (
              <>
                <div className="grid grid-cols-2 gap-3.5">
                  <Field label="Batch Number" required>
                    <input
                      type="text"
                      name="batchNumber"
                      list="stock-in-batches"
                      value={formData.batchNumber}
                      onChange={handleChange}
                      className={`${INPUT} font-mono`}
                    />
                    <datalist id="stock-in-batches">
                      {(medicine.batches || []).map((b) => (
                        <option key={b.id} value={b.batch_number} />
                      ))}
                    </datalist>
                  </Field>
                  <Field label="Free Quantity (units)">
                    <input type="number" min="0" step="1" name="freeQuantity" value={formData.freeQuantity} onChange={handleChange} className={INPUT} />
                  </Field>
                </div>

                <PackUnitQuantityInput
                  packSize={packSize}
                  dosageForm={medicine.dosageForm}
                  units={units}
                  onChange={(v) => {
                    setUnits(v);
                    setError('');
                  }}
                  label="Quantity Received"
                />

                {batch && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-700">
                    Adding to existing batch <strong>{batch.batch_number}</strong>: expiry {batch.expiry_date || 'not recorded'},
                    cost {Number(batch.purchase_price) > 0 ? `₹${Number(batch.purchase_price).toFixed(2)}` : 'not recorded'}, MRP ₹
                    {Number(batch.mrp || 0).toFixed(2)} per pack. Use a new batch number if any of these differ.
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3.5">
                  {needsExpiry && (
                    <Field label="Expiry Date" required={!batch}>
                      <input type="date" name="expiryDate" value={formData.expiryDate} onChange={handleChange} className={INPUT} />
                    </Field>
                  )}
                  {!batch && (
                    <Field label="Manufacturing Date">
                      <input type="date" name="manufacturingDate" value={formData.manufacturingDate} onChange={handleChange} className={INPUT} />
                    </Field>
                  )}
                  {needsCost && (
                    <Field label="Purchase Price per Pack (₹)">
                      <input type="number" min="0" step="0.01" name="purchasePrice" value={formData.purchasePrice} onChange={handleChange} placeholder="Leave empty if unknown" className={INPUT} />
                    </Field>
                  )}
                  {!batch && (
                    <>
                      <Field label="MRP per Pack (₹)" required>
                        <input type="number" min="0" step="0.01" name="mrp" value={formData.mrp} onChange={handleChange} className={INPUT} />
                      </Field>
                      <Field label="Selling Price per Pack (₹)">
                        <input type="number" min="0" step="0.01" name="sellingPrice" value={formData.sellingPrice} onChange={handleChange} placeholder="Same as MRP" className={INPUT} />
                      </Field>
                      <Field label="GST (%)">
                        <input type="number" min="0" max="100" step="0.01" name="gstRate" value={formData.gstRate} onChange={handleChange} className={INPUT} />
                      </Field>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <Field label="Supplier (optional)">
                    <input type="text" name="supplierName" value={formData.supplierName} onChange={handleChange} className={INPUT} />
                  </Field>
                  <Field label="Purchase Bill Number">
                    <input type="text" name="invoiceNumber" value={formData.invoiceNumber} onChange={handleChange} placeholder="Empty = Manual Entry" className={INPUT} />
                  </Field>
                  <Field label="Remarks (optional)" className="col-span-2">
                    <textarea name="notes" value={formData.notes} onChange={handleChange} rows="2" className={INPUT} />
                  </Field>
                </div>

                <StockValueSummary
                  units={units}
                  freeUnits={freeUnits}
                  packSize={packSize}
                  purchasePrice={needsCost ? formData.purchasePrice : batch.purchase_price}
                  mrp={batch ? batch.mrp : formData.mrp}
                  gstPercent={batch ? gstRatePercent(batch) : formData.gstRate}
                />
              </>
            )}
          </form>

          {error && (
            <p className="px-6 py-2 border-t border-rose-200 bg-rose-50 text-[11px] font-semibold text-rose-700 flex items-center gap-1">
              <AlertCircle className="w-3 h-3 shrink-0" /> {error}
            </p>
          )}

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
              form="stock-in-form"
              disabled={isSaving}
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5 disabled:opacity-60"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              {isSaving ? 'Saving...' : 'Confirm Stock In'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
