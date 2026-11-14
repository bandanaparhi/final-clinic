'use client';

import React, { useState, useEffect } from 'react';
import { X, ShoppingBag, AlertCircle, CheckCircle, Calculator, User, AlertTriangle } from 'lucide-react';
import { initialClients } from '@/data/mockClients';
import { getPatients } from '@/services/api';

export default function DispenseMedicineDrawer({
  isOpen,
  onClose,
  medicines = [],
  selectedMedicineId = null,
  prescriptionData = null,
  onSubmitDispense,
}) {
  const [patientsList, setPatientsList] = useState([]);
  const [formData, setFormData] = useState({
    patientId: '',
    patientName: '',
    medicineId: '',
    quantity: '1',
    unitPrice: '0',
    discount: '0',
    dispensingDate: new Date().toISOString().slice(0, 10),
    notes: 'Take 1 tablet twice daily after meals',
    prescriptionId: '',
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen) {
      getPatients().then((pts) => {
        if (Array.isArray(pts) && pts.length > 0) {
          setPatientsList(pts);
          setFormData((prev) => {
            if (!prev.patientId && !prev.patientName) {
              return {
                ...prev,
                patientId: pts[0].id,
                patientName: pts[0].name || pts[0].full_name || '',
              };
            }
            return prev;
          });
        }
      }).catch(console.error);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      if (prescriptionData) {
        // Prefill from prescription
        const firstMed = prescriptionData.medicines?.[0];
        const matchedMed = medicines.find(
          (m) =>
            m.name.toLowerCase().includes(firstMed?.name?.toLowerCase().split(' ')[0] || '') ||
            m.id === firstMed?.id
        ) || medicines[0];

        setFormData({
          patientId: prescriptionData.patientId || '',
          patientName: prescriptionData.patientName || '',
          medicineId: matchedMed?.id || medicines[0]?.id || '',
          quantity: firstMed?.quantity?.toString() || '10',
          unitPrice: matchedMed ? matchedMed.sellingPrice.toFixed(2) : '5.00',
          discount: '0',
          dispensingDate: new Date().toISOString().slice(0, 10),
          notes: firstMed?.dosage || 'As prescribed by physician',
          prescriptionId: prescriptionData.id || '',
        });
      } else {
        const activeMed = medicines.find((m) => m.id === selectedMedicineId) || medicines[0];
        setFormData({
          patientId: '',
          patientName: '',
          medicineId: activeMed ? activeMed.id : '',
          quantity: '1',
          unitPrice: activeMed ? activeMed.sellingPrice.toFixed(2) : '5.00',
          discount: '0',
          dispensingDate: new Date().toISOString().slice(0, 10),
          notes: 'Standard therapeutic dosage',
          prescriptionId: '',
        });
      }
      setErrors({});
    }
  }, [isOpen, selectedMedicineId, prescriptionData, medicines]);

  if (!isOpen) return null;

  const currentMedicine = medicines.find((m) => String(m.id) === String(formData.medicineId));

  // Check if current medicine is expired
  const isMedicineExpired = () => {
    if (!currentMedicine) return false;
    const expStr = currentMedicine.expiryDate || currentMedicine.expiry_date;
    if (!expStr) return false;
    const expDate = new Date(expStr);
    const today = new Date();
    return expDate < today || currentMedicine.status === 'Expired';
  };

  const isExpired = isMedicineExpired();
  const availableStock = currentMedicine ? Number(currentMedicine.stockQuantity ?? currentMedicine.stock_qty ?? 0) : 0;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const updated = { ...prev, [name]: value };
      if (name === 'medicineId') {
        const med = medicines.find((m) => String(m.id) === String(value));
        if (med) {
          const price = Number(med.sellingPrice ?? med.selling_price ?? med.unitPrice ?? med.unit_price ?? 5);
          updated.unitPrice = price.toFixed(2);
        }
      }
      return updated;
    });
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handlePatientSelect = (e) => {
    const patId = e.target.value;
    if (patId === 'WALK-IN') {
      setFormData((prev) => ({
        ...prev,
        patientId: 'WALK-IN',
        patientName: 'Walk-in Patient',
      }));
      return;
    }
    const pat =
      patientsList?.find((p) => String(p.id) === String(patId)) ||
      initialClients?.find((p) => String(p.id) === String(patId));

    if (pat) {
      setFormData((prev) => ({
        ...prev,
        patientId: pat.id,
        patientName: pat.name || pat.full_name || '',
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        patientId: patId,
      }));
    }
  };

  // Calculations
  const qty = Number(formData.quantity) || 0;
  const unitPrice = Number(formData.unitPrice) || 0;
  const discount = Number(formData.discount) || 0;
  const subtotal = Math.round(qty * unitPrice * 100) / 100;
  const finalTotal = Math.max(0, Math.round((subtotal - discount) * 100) / 100);

  const validate = () => {
    const newErrors = {};

    if (!formData.patientName.trim()) newErrors.patientName = 'Patient name is required';
    if (!formData.medicineId) newErrors.medicineId = 'Select a medicine to dispense';

    if (isExpired) {
      newErrors.medicineId = 'Expired medicines cannot be dispensed for safety.';
    }

    if (!formData.quantity || isNaN(qty) || qty <= 0) {
      newErrors.quantity = 'Dispense quantity must be at least 1';
    } else if (qty > availableStock) {
      newErrors.quantity = `Cannot dispense ${qty}. Only ${availableStock} ${currentMedicine?.unit || 'units'} available in stock.`;
    }

    if (discount < 0 || discount > subtotal) {
      newErrors.discount = 'Discount cannot exceed subtotal';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const chosenBatchNo = formData.batchNumber || currentMedicine?.batchNumber || 'BT-2026-001';
    const chosenBatch = (currentMedicine?.batches || []).find((b) => (b.batch_number || b.batchNumber) === chosenBatchNo);

    onSubmitDispense({
      patientId: formData.patientId || 'WALK-IN',
      patientName: formData.patientName?.trim() || 'Walk-in Patient',
      medicineId: formData.medicineId,
      medicineName: currentMedicine?.name || 'Medicine',
      batchNumber: chosenBatchNo,
      batchId: chosenBatch?.id || null,
      quantity: qty,
      unitPrice: unitPrice,
      discount: discount,
      total: finalTotal,
      date: formData.dispensingDate,
      notes: formData.notes,
      prescriptionId: formData.prescriptionId || null,
      dispensedBy: 'Dr. Vivek Sharma / Clinic Pharmacist',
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
              <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Dispense Medicine</h3>
                <p className="text-[11px] text-slate-500">
                  {prescriptionData
                    ? `Dispense for Prescription ${prescriptionData.id}`
                    : 'Issue pharmaceuticals to outpatient with instant billing'}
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
          <form id="dispense-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {/* Patient Information */}
            <div className="p-3.5 bg-slate-50 border border-slate-200/70 rounded-lg space-y-3">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#087E80]" />
                Patient Details
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Select Patient
                  </label>
                  <select
                    value={formData.patientId}
                    onChange={handlePatientSelect}
                    className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  >
                    {patientsList?.map((pat) => (
                      <option key={pat.id} value={pat.id}>
                        {pat.name} ({pat.id})
                      </option>
                    ))}
                    <option value="WALK-IN">Walk-in Outpatient</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Patient Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="patientName"
                    value={formData.patientName}
                    onChange={handleChange}
                    className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>
              </div>
            </div>

            {/* Medicine Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Medicine <span className="text-rose-500">*</span>
              </label>
              <select
                name="medicineId"
                value={formData.medicineId}
                onChange={handleChange}
                className={`w-full text-xs px-3 py-2 border rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] bg-white font-medium ${
                  errors.medicineId ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200'
                }`}
              >
                {medicines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — Stock: {m.stockQuantity} {m.unit}s | Exp: {m.expiryDate} {m.status === 'Expired' ? '(EXPIRED)' : ''}
                  </option>
                ))}
              </select>
              {errors.medicineId && (
                <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {errors.medicineId}
                </p>
              )}
            </div>

            {/* Expiry / Stock Warning */}
            {isExpired ? (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-xs text-rose-800">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <div>
                  <span className="font-bold">CRITICAL WARNING:</span> This medicine expired on {currentMedicine?.expiryDate}. Clinical safety policy forbids dispensing expired medication.
                </div>
              </div>
            ) : availableStock === 0 ? (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <div>This medicine is completely out of stock. Please stock in before dispensing.</div>
              </div>
            ) : availableStock <= 20 ? (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between text-xs text-amber-800">
                <span>Low Stock Alert: Only <strong>{availableStock} {currentMedicine?.unit}s</strong> remaining.</span>
                <span className="font-mono text-[11px]">Batch: {currentMedicine?.batchNumber}</span>
              </div>
            ) : (
              <div className="p-2.5 bg-emerald-50/60 border border-emerald-200/60 rounded-lg flex items-center justify-between text-xs text-emerald-800">
                <span>Available in stock: <strong>{availableStock} {currentMedicine?.unit}s</strong></span>
                <span className="font-mono text-[11px]">Batch: {currentMedicine?.batchNumber}</span>
              </div>
            )}

            {/* Batch Selector if multiple batches exist */}
            {currentMedicine?.batches && currentMedicine.batches.length > 1 && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Select Batch <span className="text-slate-400 font-normal">({currentMedicine.batches.length} batches available)</span>
                </label>
                <select
                  name="batchNumber"
                  value={formData.batchNumber || currentMedicine.batchNumber}
                  onChange={handleChange}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] bg-white"
                >
                  {currentMedicine.batches.map((b) => (
                    <option key={b.id || b.batch_number} value={b.batch_number}>
                      Batch {b.batch_number} · Exp: {b.expiry_date || 'N/A'} · Avail: {b.batch_quantity ?? b.quantity ?? 0}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Quantity & Price */}
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Quantity to Dispense <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  max={availableStock}
                  name="quantity"
                  value={formData.quantity}
                  onChange={handleChange}
                  disabled={isExpired || availableStock === 0}
                  className={`w-full text-xs px-3 py-2 border rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] font-semibold ${
                    errors.quantity ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                  }`}
                />
                {errors.quantity && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.quantity}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Selling Price / Unit (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs text-slate-400">₹</span>
                  <input
                    type="number"
                    step="0.01"
                    name="unitPrice"
                    value={formData.unitPrice}
                    onChange={handleChange}
                    className="w-full text-xs pl-7 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>
              </div>
            </div>

            {/* Discount & Date */}
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Discount (₹)</label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs text-slate-400">₹</span>
                  <input
                    type="number"
                    step="0.01"
                    name="discount"
                    value={formData.discount}
                    onChange={handleChange}
                    min="0"
                    placeholder="0.00"
                    className={`w-full text-xs pl-7 pr-3 py-2 border rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] ${
                      errors.discount ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                </div>
                {errors.discount && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.discount}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Dispensing Date</label>
                <input
                  type="date"
                  name="dispensingDate"
                  value={formData.dispensingDate}
                  onChange={handleChange}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>
            </div>

            {/* Dosage instructions */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Dosage & Dispensing Instructions
              </label>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                rows="2"
                placeholder="e.g. 1 tablet twice daily after meals for 5 days"
                className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
              ></textarea>
            </div>

            {/* Billing Summary Box */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <div className="text-xs font-bold text-slate-800 flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5 text-[#087E80]" />
                  Bill Breakdown
                </span>
                <span className="text-[11px] font-normal text-slate-500">Outpatient Invoice</span>
              </div>

              <div className="flex justify-between text-xs text-slate-600">
                <span>Subtotal ({qty} × ₹{unitPrice.toFixed(2)})</span>
                <span className="font-semibold text-slate-800">₹{subtotal.toFixed(2)}</span>
              </div>

              {discount > 0 && (
                <div className="flex justify-between text-xs text-emerald-600">
                  <span>Discount</span>
                  <span>- ₹{discount.toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total Payable Amount</span>
                <span className="text-[#087E80] text-base">₹{finalTotal.toFixed(2)}</span>
              </div>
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
              form="dispense-form"
              disabled={isExpired || availableStock === 0}
              className={`px-5 py-2 text-xs font-semibold text-white rounded-lg shadow-xs transition-colors flex items-center gap-1.5 ${
                isExpired || availableStock === 0
                  ? 'bg-slate-300 cursor-not-allowed text-slate-500'
                  : 'bg-[#087E80] hover:bg-[#066567]'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Confirm & Dispense
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
