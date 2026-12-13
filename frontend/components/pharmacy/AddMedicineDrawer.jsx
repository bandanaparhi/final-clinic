'use client';

import React, { useState, useEffect } from 'react';
import { X, Pill, AlertCircle, Save, CheckCircle } from 'lucide-react';
import PackUnitQuantityInput from '@/components/pharmacy/PackUnitQuantityInput';
import StockValueSummary from '@/components/pharmacy/StockValueSummary';
import { newTxnId, batchProblem } from '@/services/stockEntry';

// What a new medicine starts with: only real defaults, never sample values.
const BATCH_FIELDS = [
  'batchNumber', 'purchasePrice', 'mrp', 'sellingPrice', 'cgstPercent', 'sgstPercent', 'igstPercent',
  'manufacturingDate', 'expiryDate',
];

const EMPTY_FORM = {
  name: '', genericName: '', brandName: '', sku: '', hsnCode: '', manufacturer: '',
  category: 'Tablets', dosageForm: 'Tablet', strength: '', unit: 'Strip', packSize: '10',
  batchNumber: '', stockQuantity: '', freeQuantity: '', minimumStock: '20',
  purchasePrice: '', mrp: '', sellingPrice: '', gstPercent: '',
  cgstPercent: '0', sgstPercent: '0', igstPercent: '0',
  manufacturingDate: '', expiryDate: '', supplierName: '', invoiceNumber: '',
  rackLocation: '', storageInstructions: '', notes: '',
};

export default function AddMedicineDrawer({
  isOpen,
  onClose,
  onSave,
  initialData = null, // null for add, object for edit
  medicines = [], // existing records, to add stock to one instead of creating it again
  onUseExisting,
}) {
  const isEdit = Boolean(initialData);

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [units, setUnits] = useState(null); // quantity of the first batch, in units
  const [txnId, setTxnId] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [allowDuplicate, setAllowDuplicate] = useState(false);

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || '',
        genericName: initialData.genericName || initialData.generic_name || '',
        brandName: initialData.brandName || '',
        sku: initialData.sku || initialData.id || '',
        hsnCode: initialData.hsnCode || initialData.hsn_code || '',
        category: initialData.category || 'Tablets',
        dosageForm: initialData.dosageForm || initialData.dosage_form || 'Tablet',
        strength: initialData.strength || '',
        unit: initialData.unit || 'Strip',
        packSize: initialData.packSize !== undefined ? initialData.packSize.toString() : (initialData.pack_size !== undefined ? initialData.pack_size.toString() : '10'),
        batchNumber: initialData.batchNumber || initialData.batch_no || '',
        ...{ supplierName: '', invoiceNumber: '', gstPercent: '', rackLocation: '' },
        stockQuantity: initialData.stockQuantity !== undefined ? initialData.stockQuantity.toString() : (initialData.stock_qty !== undefined ? initialData.stock_qty.toString() : '0'),
        freeQuantity: initialData.freeQuantity !== undefined ? initialData.freeQuantity.toString() : (initialData.free_qty !== undefined ? initialData.free_qty.toString() : '0'),
        minimumStock: initialData.minimumStock !== undefined ? initialData.minimumStock.toString() : (initialData.min_stock_level !== undefined ? initialData.min_stock_level.toString() : '20'),
        purchasePrice: initialData.purchasePrice !== undefined ? initialData.purchasePrice.toString() : (initialData.cost_price !== undefined ? initialData.cost_price.toString() : ''),
        mrp: initialData.mrp !== undefined ? initialData.mrp.toString() : '',
        sellingPrice: initialData.sellingPrice !== undefined ? initialData.sellingPrice.toString() : (initialData.unit_price !== undefined ? initialData.unit_price.toString() : ''),
        cgstPercent: initialData.cgstPercent !== undefined ? initialData.cgstPercent.toString() : (initialData.cgst_percent !== undefined ? initialData.cgst_percent.toString() : '0'),
        sgstPercent: initialData.sgstPercent !== undefined ? initialData.sgstPercent.toString() : (initialData.sgst_percent !== undefined ? initialData.sgst_percent.toString() : '0'),
        igstPercent: initialData.igstPercent !== undefined ? initialData.igstPercent.toString() : (initialData.igst_percent !== undefined ? initialData.igst_percent.toString() : '0'),
        manufacturingDate: initialData.manufacturingDate || initialData.manufacturing_date || '',
        expiryDate: initialData.expiryDate || initialData.expiry_date || '',
        manufacturer: initialData.manufacturer || '',
        storageInstructions: initialData.storageInstructions || '',
        notes: initialData.notes || '',
      });
    } else {
      setFormData(EMPTY_FORM);
      setUnits(null);
      setTxnId(newTxnId());
      setAllowDuplicate(false);
    }
    setSubmitError('');
    setErrors({});
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const packSize = Math.max(1, Math.floor(Number(formData.packSize) || 1));
  const freeUnits = Number(formData.freeQuantity) || 0;
  const hasStock = (units || 0) + freeUnits > 0 || Boolean(formData.batchNumber.trim());
  // A medicine with several batches is edited batch by batch (Inventory > Edit / Adjust).
  const multiBatch = isEdit && (initialData.batches?.length || 0) > 1;
  const query = formData.name.trim().toLowerCase();
  const matches = !isEdit && query.length >= 2
    ? medicines.filter((m) => `${m.name} ${m.genericName || ''}`.toLowerCase().includes(query)).slice(0, 5)
    : [];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setSubmitError('');
    if (errors[name] || errors.batch) {
      setErrors((prev) => ({ ...prev, [name]: null, batch: null }));
    }
  };

  const validate = () => {
    const newErrors = {};

    if (!formData.name.trim()) newErrors.name = 'Medicine name is required';
    if (!formData.category) newErrors.category = 'Category is required';

    const minStock = Number(formData.minimumStock);
    if (formData.minimumStock === '' || isNaN(minStock) || minStock < 0) {
      newErrors.minimumStock = 'Enter a valid minimum threshold';
    }

    if (isEdit) {
      if (!formData.batchNumber.trim()) newErrors.batchNumber = 'Batch number is required';
      const stock = Number(formData.stockQuantity);
      if (formData.stockQuantity === '' || isNaN(stock) || stock < 0) {
        newErrors.stockQuantity = 'Enter a valid stock quantity (0 or greater)';
      }
      const sellPrice = Number(formData.sellingPrice);
      if (formData.sellingPrice === '' || isNaN(sellPrice) || sellPrice <= 0) {
        newErrors.sellingPrice = 'Enter a valid selling price greater than 0';
      } else if (Number(formData.mrp) > 0 && sellPrice > Number(formData.mrp)) {
        newErrors.sellingPrice = "Selling price can't be above the MRP";
      }
    } else if (hasStock) {
      if (!formData.batchNumber.trim()) newErrors.batchNumber = 'Batch number is required';
      if (!((units || 0) + freeUnits > 0)) newErrors.quantity = 'Enter the quantity received';
      const problem = batchProblem(formData);
      if (problem) newErrors.batch = problem;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving || !validate()) return;

    let record;
    if (isEdit) {
      const number = (v) => (v === '' ? undefined : Number(v));
      const changed = (field, original) => String(formData[field]) !== String(original ?? 0);
      record = {
        ...formData,
        id: initialData.id,
        packSize,
        // Only send quantities that were changed: they overwrite a batch, not add to it.
        stockQuantity: !multiBatch && changed('stockQuantity', initialData.stockQuantity ?? initialData.stock_qty)
          ? Number(formData.stockQuantity) : undefined,
        freeQuantity: !multiBatch && changed('freeQuantity', initialData.freeQuantity ?? initialData.free_qty)
          ? Number(formData.freeQuantity) || 0 : undefined,
        batchNumber: multiBatch ? undefined : formData.batchNumber,
        minimumStock: Number(formData.minimumStock),
        purchasePrice: number(formData.purchasePrice),
        mrp: number(formData.mrp),
        sellingPrice: number(formData.sellingPrice),
        cgstPercent: Number(formData.cgstPercent) || 0,
        sgstPercent: Number(formData.sgstPercent) || 0,
        igstPercent: Number(formData.igstPercent) || 0,
      };
      delete record.gstPercent;
      if (multiBatch) {
        // The server writes these onto one batch, so they are changed per batch from Inventory.
        BATCH_FIELDS.forEach((field) => delete record[field]);
      }
    } else {
      record = {
        ...formData,
        packSize,
        sellingPrice: formData.sellingPrice || formData.mrp,
        stockQuantity: units || 0,
        freeQuantity: freeUnits,
        minimumStock: Number(formData.minimumStock),
        gstRate: formData.gstPercent,
        gstPercent: undefined,
        clientTxnId: txnId,
        allowDuplicate,
      };
    }

    setIsSaving(true);
    setSubmitError('');
    try {
      await onSave(record);
      onClose();
    } catch (err) {
      setSubmitError(err.message || 'Could not save the medicine.');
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
          className="w-screen max-w-full sm:max-w-xl bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-14 px-4 sm:px-6 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200/60 flex items-center justify-center text-[#087E80]">
                <Pill className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {isEdit ? 'Edit Medicine' : 'Add Medicine'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {isEdit ? 'Update clinical and inventory specifications' : 'Register a new pharmaceutical item to inventory'}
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

          {/* Form Body */}
          <form id="medicine-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 sm:space-y-6">
            {/* Section 1: Medicine Information */}
            <div>
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                <span className="w-1.5 h-1.5 rounded-full bg-[#087E80]"></span>
                Medicine Information
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Medicine Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="e.g. Paracetamol 500mg, Amoxicillin 500mg"
                    className={`w-full text-xs px-3 py-2 border rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] ${
                      errors.name ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {errors.name && (
                    <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.name}
                    </p>
                  )}
                  {matches.length > 0 && (
                    <div className="mt-1.5 border border-amber-200 bg-amber-50/50 rounded-lg p-2 space-y-1">
                      <p className="text-[11px] font-semibold text-amber-800">
                        Already in inventory. Add stock to it instead of creating it again:
                      </p>
                      {matches.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onUseExisting?.(m)}
                          disabled={!onUseExisting}
                          className="w-full text-left text-[11px] px-2 py-1 rounded-md bg-white border border-slate-200 hover:border-[#087E80] flex justify-between gap-2"
                        >
                          <span className="font-semibold text-slate-800 truncate">
                            {m.name} {m.strength} · {m.dosageForm}
                          </span>
                          <span className="text-[#087E80] font-semibold shrink-0">Add stock →</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Manufacturer</label>
                  <input
                    type="text"
                    name="manufacturer"
                    value={formData.manufacturer}
                    onChange={handleChange}
                    disabled={isEdit}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] disabled:bg-slate-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Generic Name</label>
                  <input
                    type="text"
                    name="genericName"
                    value={formData.genericName}
                    onChange={handleChange}
                    placeholder="e.g. Acetaminophen"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Brand / Trade Name</label>
                  <input
                    type="text"
                    name="brandName"
                    value={formData.brandName}
                    onChange={handleChange}
                    placeholder="e.g. Crocin 500, Calpol"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Medicine ID / SKU</label>
                  <input
                    type="text"
                    name="sku"
                    value={formData.sku}
                    onChange={handleChange}
                    placeholder="Optional"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-slate-50/60 font-mono text-slate-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] bg-white"
                  >
                    <option value="Tablets">Tablets</option>
                    <option value="Capsules">Capsules</option>
                    <option value="Syrups">Syrups</option>
                    <option value="Injections">Injections</option>
                    <option value="Topical Medicines">Topical Medicines</option>
                    <option value="Medical Supplies">Medical Supplies</option>
                    <option value="Analgesic">Analgesic</option>
                    <option value="Antibiotic">Antibiotic</option>
                    <option value="Antihistamine">Antihistamine</option>
                    <option value="Gastrointestinal">Gastrointestinal</option>
                    <option value="Respiratory">Respiratory</option>
                    <option value="Cardiovascular">Cardiovascular</option>
                    <option value="Anti-diabetic">Anti-diabetic</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Dosage Form</label>
                  <select
                    name="dosageForm"
                    value={formData.dosageForm}
                    onChange={handleChange}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] bg-white"
                  >
                    <option value="Tablet">Tablet</option>
                    <option value="Capsule">Capsule</option>
                    <option value="Syrup / Liquid">Syrup / Liquid</option>
                    <option value="Injection / Vial">Injection / Vial</option>
                    <option value="Ointment / Gel">Ointment / Gel</option>
                    <option value="Inhaler / Resp">Inhaler / Resp</option>
                    <option value="Drops">Drops</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Strength / Potency</label>
                  <input
                    type="text"
                    name="strength"
                    value={formData.strength}
                    onChange={handleChange}
                    placeholder="e.g. 500mg, 10mg, 250mg/5ml"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Unit of Measurement</label>
                  <select
                    name="unit"
                    value={formData.unit}
                    onChange={handleChange}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] bg-white"
                  >
                    <option value="Strip">Strip (10 Tablets)</option>
                    <option value="Bottle">Bottle</option>
                    <option value="Box">Box</option>
                    <option value="Vial">Vial</option>
                    <option value="Tube">Tube</option>
                    <option value="Piece">Piece</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">HSN Code</label>
                  <input
                    type="text"
                    name="hsnCode"
                    value={formData.hsnCode}
                    onChange={handleChange}
                    placeholder="e.g. 30049099"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Pack Size (Units)</label>
                  <input
                    type="number"
                    name="packSize"
                    value={formData.packSize}
                    onChange={handleChange}
                    min="1"
                    placeholder="10"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Inventory & Pricing */}
            <div>
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                <span className="w-1.5 h-1.5 rounded-full bg-[#087E80]"></span>
                Inventory & Pricing
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Batch Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    disabled={multiBatch}
                    name="batchNumber"
                    value={formData.batchNumber}
                    onChange={handleChange}
                    placeholder="e.g. BT-2026-401"
                    className={`w-full text-xs px-3 py-2 border rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] font-mono ${
                      errors.batchNumber ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {errors.batchNumber && (
                    <p className="text-[11px] text-rose-500 mt-1">{errors.batchNumber}</p>
                  )}
                </div>

                {isEdit ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Initial Stock Quantity <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    name="stockQuantity"
                    disabled={multiBatch}
                    value={formData.stockQuantity}
                    onChange={handleChange}
                    min="0"
                    placeholder="0"
                    className={`w-full text-xs px-3 py-2 border rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] ${
                      errors.stockQuantity ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {errors.stockQuantity && (
                    <p className="text-[11px] text-rose-500 mt-1">{errors.stockQuantity}</p>
                  )}
                </div>
                ) : (
                  <div className="sm:col-span-2">
                    <PackUnitQuantityInput
                      packSize={packSize}
                      dosageForm={formData.dosageForm}
                      units={units}
                      onChange={setUnits}
                      label="Quantity Received"
                    />
                    {errors.quantity && <p className="text-[11px] text-rose-500 mt-1">{errors.quantity}</p>}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Free Quantity (units)</label>
                  <input
                    type="number"
                    name="freeQuantity"
                    disabled={multiBatch}
                    value={formData.freeQuantity}
                    onChange={handleChange}
                    min="0"
                    placeholder="0"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Minimum Stock Level <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    name="minimumStock"
                    value={formData.minimumStock}
                    onChange={handleChange}
                    min="0"
                    placeholder="20"
                    className={`w-full text-xs px-3 py-2 border rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] ${
                      errors.minimumStock ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {errors.minimumStock && (
                    <p className="text-[11px] text-rose-500 mt-1">{errors.minimumStock}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Selling Price per Pack (₹) {isEdit && <span className="text-rose-500">*</span>}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs text-slate-400">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      name="sellingPrice"
                      disabled={multiBatch}
                      value={formData.sellingPrice}
                      onChange={handleChange}
                      placeholder={isEdit ? '0.00' : 'Same as MRP'}
                      className={`w-full text-xs pl-7 pr-3 py-2 border rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] ${
                        errors.sellingPrice ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                      }`}
                    />
                  </div>
                  {errors.sellingPrice && (
                    <p className="text-[11px] text-rose-500 mt-1">{errors.sellingPrice}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">MRP per Pack (₹) {!isEdit && <span className="text-rose-500">*</span>}</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs text-slate-400">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      name="mrp"
                      disabled={multiBatch}
                      value={formData.mrp}
                      onChange={handleChange}
                      placeholder="0.00"
                      className="w-full text-xs pl-7 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Purchase Price per Pack (₹)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs text-slate-400">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      name="purchasePrice"
                      disabled={multiBatch}
                      value={formData.purchasePrice}
                      onChange={handleChange}
                      placeholder="Leave empty if unknown"
                      className="w-full text-xs pl-7 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                </div>

                {isEdit ? (
                  <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">CGST (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    name="cgstPercent"
                    disabled={multiBatch}
                    value={formData.cgstPercent}
                    onChange={handleChange}
                    placeholder="0.00"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">SGST (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    name="sgstPercent"
                    disabled={multiBatch}
                    value={formData.sgstPercent}
                    onChange={handleChange}
                    placeholder="0.00"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">IGST (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    name="igstPercent"
                    disabled={multiBatch}
                    value={formData.igstPercent}
                    onChange={handleChange}
                    placeholder="0.00"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>
                  </>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">GST (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      name="gstPercent"
                      value={formData.gstPercent}
                      onChange={handleChange}
                      placeholder="0"
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Manufacturing Date</label>
                  <input
                    type="date"
                    name="manufacturingDate"
                    disabled={multiBatch}
                    value={formData.manufacturingDate}
                    onChange={handleChange}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Expiry Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="expiryDate"
                    disabled={multiBatch}
                    value={formData.expiryDate}
                    onChange={handleChange}
                    className={`w-full text-xs px-3 py-2 border rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] ${
                      errors.expiryDate ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {errors.expiryDate && (
                    <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.expiryDate}
                    </p>
                  )}
                </div>

                {!isEdit && (
                  <div className="sm:col-span-2">
                    <StockValueSummary
                      units={units}
                      freeUnits={freeUnits}
                      packSize={packSize}
                      purchasePrice={formData.purchasePrice}
                      mrp={formData.mrp}
                      gstPercent={formData.gstPercent}
                    />
                  </div>
                )}
                {multiBatch && (
                  <p className="sm:col-span-2 text-[11px] text-slate-500">
                    This medicine has {initialData.batches.length} batches. Change stock, prices and expiry from
                    Inventory, per batch.
                  </p>
                )}
              </div>
            </div>

            {/* Section 3: Supplier Information */}
            {!isEdit && (
              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#087E80]"></span>
                  Supplier & Purchase Bill (optional)
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Supplier</label>
                    <input
                      type="text"
                      name="supplierName"
                      value={formData.supplierName}
                      onChange={handleChange}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Purchase Bill Number</label>
                    <input
                      type="text"
                      name="invoiceNumber"
                      value={formData.invoiceNumber}
                      onChange={handleChange}
                      placeholder="Empty = Manual Entry"
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Section 4: Storage & Notes */}
            <div>
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                <span className="w-1.5 h-1.5 rounded-full bg-[#087E80]"></span>
                Additional Details
              </h4>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{isEdit ? 'Storage Instructions' : 'Rack / Shelf Location'}</label>
                  <input
                    type="text"
                    name={isEdit ? 'storageInstructions' : 'rackLocation'}
                    value={isEdit ? formData.storageInstructions : formData.rackLocation}
                    onChange={handleChange}
                    placeholder={isEdit ? 'e.g. Store below 25°C in a dry place' : 'e.g. Shelf A-1'}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{isEdit ? 'Clinical / Handling Notes' : 'Remarks'}</label>
                  <textarea
                    name="notes"
                    value={formData.notes}
                    onChange={handleChange}
                    rows="2"
                    placeholder="e.g. Schedule H prescription drug, handle with care"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  ></textarea>
                </div>
              </div>
            </div>
          </form>

          {(submitError || errors.batch) && (
            <div className="px-6 py-2 border-t border-rose-200 bg-rose-50 text-[11px] text-rose-700 space-y-1">
              <p className="flex items-center gap-1 font-semibold">
                <AlertCircle className="w-3 h-3 shrink-0" /> {submitError || errors.batch}
              </p>
              {submitError.includes('already exists') && (
                <label className="flex items-center gap-1.5 text-slate-700">
                  <input type="checkbox" checked={allowDuplicate} onChange={(e) => setAllowDuplicate(e.target.checked)} />
                  Create a separate record anyway
                </label>
              )}
            </div>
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
              form="medicine-form"
              disabled={isSaving}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#087E80] hover:bg-[#066567] rounded-lg shadow-xs transition-colors flex items-center gap-1.5 disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {isSaving ? 'Saving...' : isEdit ? 'Update Medicine' : 'Save Medicine'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
