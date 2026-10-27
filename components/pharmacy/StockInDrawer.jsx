'use client';

import React, { useState, useEffect } from 'react';
import { X, PackagePlus, AlertCircle, ArrowDownRight, Layers } from 'lucide-react';
import { initialSuppliers } from '@/data/mockSuppliers';

export default function StockInDrawer({
  isOpen,
  onClose,
  medicines = [],
  selectedMedicineId = null,
  onSubmitStockIn,
}) {
  const [formData, setFormData] = useState({
    medicineId: '',
    batchNumber: '',
    quantity: '50',
    purchasePrice: '',
    supplierId: 'SUP-001',
    invoiceNumber: '',
    stockInDate: '2026-10-26',
    notes: 'Regular batch procurement',
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen) {
      const activeMed = medicines.find((m) => m.id === selectedMedicineId) || medicines[0];
      setFormData({
        medicineId: activeMed ? activeMed.id : '',
        batchNumber: activeMed ? `BT-2026-${Math.floor(1000 + Math.random() * 9000)}` : '',
        quantity: '50',
        purchasePrice: activeMed ? (activeMed.purchasePrice || activeMed.sellingPrice * 0.7).toFixed(2) : '5.00',
        supplierId: activeMed ? activeMed.supplierId || 'SUP-001' : 'SUP-001',
        invoiceNumber: `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        stockInDate: '2026-10-26',
        notes: 'Replenishment order received in good condition',
      });
      setErrors({});
    }
  }, [isOpen, selectedMedicineId, medicines]);

  if (!isOpen) return null;

  const currentMedicine = medicines.find((m) => m.id === formData.medicineId);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const updated = { ...prev, [name]: value };
      if (name === 'medicineId') {
        const med = medicines.find((m) => m.id === value);
        if (med) {
          updated.purchasePrice = (med.purchasePrice || med.sellingPrice * 0.7).toFixed(2);
          updated.supplierId = med.supplierId || 'SUP-001';
        }
      }
      return updated;
    });
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.medicineId) newErrors.medicineId = 'Please select a medicine';
    if (!formData.batchNumber.trim()) newErrors.batchNumber = 'Batch number is required';

    const qty = Number(formData.quantity);
    if (!formData.quantity || isNaN(qty) || qty <= 0) {
      newErrors.quantity = 'Quantity received must be greater than 0';
    }

    const price = Number(formData.purchasePrice);
    if (formData.purchasePrice && (isNaN(price) || price < 0)) {
      newErrors.purchasePrice = 'Enter a valid purchase price';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    onSubmitStockIn({
      medicineId: formData.medicineId,
      medicineName: currentMedicine?.name || 'Medicine',
      batchNumber: formData.batchNumber,
      quantity: Number(formData.quantity),
      purchasePrice: Number(formData.purchasePrice) || 0,
      supplierId: formData.supplierId,
      supplierName: initialSuppliers.find((s) => s.id === formData.supplierId)?.name || 'Supplier',
      invoiceNumber: formData.invoiceNumber || `INV-${Date.now().toString().slice(-5)}`,
      date: formData.stockInDate,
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
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Medicine <span className="text-rose-500">*</span>
              </label>
              <select
                name="medicineId"
                value={formData.medicineId}
                onChange={handleChange}
                className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] bg-white font-medium"
              >
                {medicines.map((med) => (
                  <option key={med.id} value={med.id}>
                    {med.name} ({med.category}) — Curr: {med.stockQuantity} {med.unit}s
                  </option>
                ))}
              </select>
            </div>

            {/* Current Stock Banner */}
            {currentMedicine && (
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg flex items-center justify-between text-xs">
                <div>
                  <span className="text-slate-500">Current Stock:</span>{' '}
                  <span className={`font-bold ${currentMedicine.stockQuantity <= 15 ? 'text-amber-600' : 'text-slate-900'}`}>
                    {currentMedicine.stockQuantity} {currentMedicine.unit}s
                  </span>
                  <span className="text-slate-400 ml-2">(Min: {currentMedicine.minimumStock})</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500">Unit Cost:</span>{' '}
                  <span className="font-semibold text-slate-800">
                    ₹{(currentMedicine.purchasePrice || currentMedicine.sellingPrice * 0.7).toFixed(2)}
                  </span>
                </div>
              </div>
            )}

            {/* Batch & Quantity */}
            <div className="grid grid-cols-2 gap-3.5 pt-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Batch Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="batchNumber"
                  value={formData.batchNumber}
                  onChange={handleChange}
                  placeholder="BT-2026-XXXX"
                  className={`w-full text-xs px-3 py-2 border rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] font-mono ${
                    errors.batchNumber ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                  }`}
                />
                {errors.batchNumber && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.batchNumber}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Quantity Received <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  name="quantity"
                  value={formData.quantity}
                  onChange={handleChange}
                  className={`w-full text-xs px-3 py-2 border rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] font-semibold ${
                    errors.quantity ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                  }`}
                />
                {errors.quantity && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.quantity}</p>
                )}
              </div>
            </div>

            {/* Pricing & Supplier */}
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Purchase Price / Unit (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs text-slate-400">₹</span>
                  <input
                    type="number"
                    step="0.01"
                    name="purchasePrice"
                    value={formData.purchasePrice}
                    onChange={handleChange}
                    className="w-full text-xs pl-7 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Supplier</label>
                <select
                  name="supplierId"
                  value={formData.supplierId}
                  onChange={handleChange}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] bg-white"
                >
                  {initialSuppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Invoice & Date */}
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Invoice Number</label>
                <input
                  type="text"
                  name="invoiceNumber"
                  value={formData.invoiceNumber}
                  onChange={handleChange}
                  placeholder="e.g. INV-2026-891"
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Stock-In Date</label>
                <input
                  type="date"
                  name="stockInDate"
                  value={formData.stockInDate}
                  onChange={handleChange}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Notes / Remarks</label>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                rows="2"
                placeholder="Shipment inspection notes or remarks"
                className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
              ></textarea>
            </div>

            {/* Projected Summary Box */}
            {currentMedicine && (
              <div className="p-3 bg-emerald-50/60 border border-emerald-200/70 rounded-lg">
                <div className="text-xs font-semibold text-emerald-900 mb-1 flex items-center gap-1.5">
                  <ArrowDownRight className="w-3.5 h-3.5 text-emerald-600" />
                  Inventory Update Preview
                </div>
                <div className="text-[11px] text-emerald-800 space-y-0.5">
                  <p>
                    New Stock Total:{' '}
                    <strong>
                      {currentMedicine.stockQuantity + (Number(formData.quantity) || 0)} {currentMedicine.unit}s
                    </strong>{' '}
                    (Status:{' '}
                    {currentMedicine.stockQuantity + (Number(formData.quantity) || 0) > currentMedicine.minimumStock
                      ? 'In Stock'
                      : 'Low Stock'}
                    )
                  </p>
                  <p>
                    Total Batch Cost:{' '}
                    <strong>
                      ₹
                      {((Number(formData.quantity) || 0) * (Number(formData.purchasePrice) || 0)).toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                      })}
                    </strong>
                  </p>
                </div>
              </div>
            )}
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
              form="stock-in-form"
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              Confirm Stock In
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
