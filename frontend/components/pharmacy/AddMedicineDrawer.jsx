'use client';

import React, { useState, useEffect } from 'react';
import { X, Pill, AlertCircle, Save, CheckCircle } from 'lucide-react';
import { initialSuppliers } from '@/data/mockSuppliers';
import { medicineCategories } from '@/data/mockMedicines';

export default function AddMedicineDrawer({
  isOpen,
  onClose,
  onSave,
  initialData = null, // null for add, object for edit
}) {
  const isEdit = Boolean(initialData);

  const [formData, setFormData] = useState({
    name: '',
    genericName: '',
    brandName: '',
    sku: '',
    hsnCode: '',
    category: 'Tablets',
    dosageForm: 'Tablet',
    strength: '500mg',
    unit: 'Strip',
    packSize: '10',
    batchNumber: '',
    stockQuantity: '',
    freeQuantity: '0',
    minimumStock: '20',
    purchasePrice: '',
    mrp: '',
    sellingPrice: '',
    cgstPercent: '0',
    sgstPercent: '0',
    igstPercent: '0',
    manufacturingDate: '2026-01-15',
    expiryDate: '2028-01-15',
    supplierId: 'SUP-001',
    invoiceNumber: '',
    storageInstructions: 'Store in a cool and dry place away from direct sunlight',
    notes: '',
  });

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
        stockQuantity: initialData.stockQuantity !== undefined ? initialData.stockQuantity.toString() : (initialData.stock_qty !== undefined ? initialData.stock_qty.toString() : '0'),
        freeQuantity: initialData.freeQuantity !== undefined ? initialData.freeQuantity.toString() : (initialData.free_qty !== undefined ? initialData.free_qty.toString() : '0'),
        minimumStock: initialData.minimumStock !== undefined ? initialData.minimumStock.toString() : (initialData.min_stock_level !== undefined ? initialData.min_stock_level.toString() : '20'),
        purchasePrice: initialData.purchasePrice !== undefined ? initialData.purchasePrice.toString() : (initialData.cost_price !== undefined ? initialData.cost_price.toString() : ''),
        mrp: initialData.mrp !== undefined ? initialData.mrp.toString() : '',
        sellingPrice: initialData.sellingPrice !== undefined ? initialData.sellingPrice.toString() : (initialData.unit_price !== undefined ? initialData.unit_price.toString() : ''),
        cgstPercent: initialData.cgstPercent !== undefined ? initialData.cgstPercent.toString() : (initialData.cgst_percent !== undefined ? initialData.cgst_percent.toString() : '0'),
        sgstPercent: initialData.sgstPercent !== undefined ? initialData.sgstPercent.toString() : (initialData.sgst_percent !== undefined ? initialData.sgst_percent.toString() : '0'),
        igstPercent: initialData.igstPercent !== undefined ? initialData.igstPercent.toString() : (initialData.igst_percent !== undefined ? initialData.igst_percent.toString() : '0'),
        manufacturingDate: initialData.manufacturingDate || initialData.manufacturing_date || '2026-01-15',
        expiryDate: initialData.expiryDate || initialData.expiry_date || '2028-01-15',
        supplierId: initialData.supplierId || 'SUP-001',
        invoiceNumber: initialData.invoiceNumber || '',
        storageInstructions: initialData.storageInstructions || 'Store in a cool and dry place',
        notes: initialData.notes || '',
      });
    } else {
      // Generate unique mock ID
      const randomSuffix = Math.floor(100 + Math.random() * 900);
      setFormData({
        name: '',
        genericName: '',
        brandName: '',
        sku: `MED-${randomSuffix}`,
        hsnCode: '',
        category: 'Tablets',
        dosageForm: 'Tablet',
        strength: '500mg',
        unit: 'Strip',
        packSize: '10',
        batchNumber: `BT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        stockQuantity: '100',
        freeQuantity: '0',
        minimumStock: '20',
        purchasePrice: '4.50',
        mrp: '6.00',
        sellingPrice: '6.00',
        cgstPercent: '0',
        sgstPercent: '0',
        igstPercent: '5',
        manufacturingDate: '2026-01-15',
        expiryDate: '2028-06-30',
        supplierId: 'SUP-001',
        invoiceNumber: `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        storageInstructions: 'Store below 25°C in a dry place protected from light',
        notes: '',
      });
    }
    setErrors({});
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const newErrors = {};

    if (!formData.name.trim()) newErrors.name = 'Medicine name is required';
    if (!formData.category) newErrors.category = 'Category is required';
    if (!formData.batchNumber.trim()) newErrors.batchNumber = 'Batch number is required';

    const stock = Number(formData.stockQuantity);
    if (formData.stockQuantity === '' || isNaN(stock) || stock < 0) {
      newErrors.stockQuantity = 'Enter a valid stock quantity (0 or greater)';
    }

    const minStock = Number(formData.minimumStock);
    if (formData.minimumStock === '' || isNaN(minStock) || minStock < 0) {
      newErrors.minimumStock = 'Enter a valid minimum threshold';
    }

    const sellPrice = Number(formData.sellingPrice);
    if (formData.sellingPrice === '' || isNaN(sellPrice) || sellPrice <= 0) {
      newErrors.sellingPrice = 'Enter a valid selling price greater than 0';
    }

    if (formData.manufacturingDate && formData.expiryDate) {
      const mfg = new Date(formData.manufacturingDate);
      const exp = new Date(formData.expiryDate);
      if (exp <= mfg) {
        newErrors.expiryDate = 'Expiry date must be later than manufacturing date';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const stock = Number(formData.stockQuantity);
    const freeStock = Number(formData.freeQuantity) || 0;
    const minStock = Number(formData.minimumStock);
    const sellPrice = Number(formData.sellingPrice);
    const purchPrice = Number(formData.purchasePrice) || (sellPrice * 0.7);
    const mrpPrice = Number(formData.mrp) || sellPrice;
    const pack = Number(formData.packSize) || 10;
    const cgst = Number(formData.cgstPercent) || 0;
    const sgst = Number(formData.sgstPercent) || 0;
    const igst = Number(formData.igstPercent) || 0;

    // Calculate status
    let status = 'In Stock';
    const expDate = new Date(formData.expiryDate);
    const today = new Date();
    if (expDate < today) {
      status = 'Expired';
    } else if (stock + freeStock === 0) {
      status = 'Out of Stock';
    } else if (stock + freeStock <= minStock) {
      status = 'Low Stock';
    }

    const medicineRecord = {
      id: isEdit ? initialData.id : (formData.sku || `MED-${Date.now().toString().slice(-4)}`),
      name: formData.name,
      genericName: formData.genericName || formData.name,
      brandName: formData.brandName || formData.name,
      sku: formData.sku || (isEdit ? initialData.sku : `MED-${Date.now().toString().slice(-4)}`),
      hsnCode: formData.hsnCode || '',
      category: formData.category,
      dosageForm: formData.dosageForm,
      strength: formData.strength,
      unit: formData.unit,
      packSize: pack,
      batchNumber: formData.batchNumber,
      stockQuantity: stock,
      freeQuantity: freeStock,
      minimumStock: minStock,
      purchasePrice: purchPrice,
      mrp: mrpPrice,
      sellingPrice: sellPrice,
      cgstPercent: cgst,
      sgstPercent: sgst,
      igstPercent: igst,
      manufacturingDate: formData.manufacturingDate,
      expiryDate: formData.expiryDate,
      supplierId: formData.supplierId,
      supplier: initialSuppliers.find((s) => s.id === formData.supplierId)?.name || 'Direct Supplier',
      invoiceNumber: formData.invoiceNumber,
      storageInstructions: formData.storageInstructions,
      notes: formData.notes,
      status: status,
      image: isEdit && initialData.image ? initialData.image : null,
    };

    onSave(medicineRecord);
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
                    placeholder="e.g. MED-012"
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

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Initial Stock Quantity <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    name="stockQuantity"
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

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Free Quantity</label>
                  <input
                    type="number"
                    name="freeQuantity"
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
                    Selling Price (₹) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs text-slate-400">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      name="sellingPrice"
                      value={formData.sellingPrice}
                      onChange={handleChange}
                      placeholder="0.00"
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">MRP (₹)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs text-slate-400">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      name="mrp"
                      value={formData.mrp}
                      onChange={handleChange}
                      placeholder="0.00"
                      className="w-full text-xs pl-7 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Purchase Price (₹)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs text-slate-400">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      name="purchasePrice"
                      value={formData.purchasePrice}
                      onChange={handleChange}
                      placeholder="Cost price"
                      className="w-full text-xs pl-7 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">CGST (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    name="cgstPercent"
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
                    value={formData.igstPercent}
                    onChange={handleChange}
                    placeholder="0.00"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Manufacturing Date</label>
                  <input
                    type="date"
                    name="manufacturingDate"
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
              </div>
            </div>

            {/* Section 3: Supplier Information */}
            <div>
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                <span className="w-1.5 h-1.5 rounded-full bg-[#087E80]"></span>
                Supplier Information
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Supplier</label>
                  <select
                    name="supplierId"
                    value={formData.supplierId}
                    onChange={handleChange}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] bg-white"
                  >
                    {initialSuppliers.map((sup) => (
                      <option key={sup.id} value={sup.id}>
                        {sup.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Invoice / Ref Number</label>
                  <input
                    type="text"
                    name="invoiceNumber"
                    value={formData.invoiceNumber}
                    onChange={handleChange}
                    placeholder="e.g. INV-2026-904"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>
              </div>
            </div>

            {/* Section 4: Storage & Notes */}
            <div>
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                <span className="w-1.5 h-1.5 rounded-full bg-[#087E80]"></span>
                Additional Details
              </h4>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Storage Instructions</label>
                  <input
                    type="text"
                    name="storageInstructions"
                    value={formData.storageInstructions}
                    onChange={handleChange}
                    placeholder="e.g. Store below 25°C in a dry place"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Clinical / Handling Notes</label>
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
              className="px-5 py-2 text-xs font-semibold text-white bg-[#087E80] hover:bg-[#066567] rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              {isEdit ? 'Update Medicine' : 'Save Medicine'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
