'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Search,
  Package,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Building2,
  FileText,
  DollarSign,
  TrendingUp,
  Tag,
  ShieldCheck,
  X,
  Loader2,
  Clock,
  Sparkles,
  Layers,
  HelpCircle,
} from 'lucide-react';
import PackUnitQuantityInput from '@/components/pharmacy/PackUnitQuantityInput';
import { packUnitsText, packUnitNouns, quantityLabel } from '@/services/pharmacyPricing';
import DashboardLayout from '@/components/DashboardLayout';
import { getMedicines, receiveStockIn } from '@/services/api';
import StockValueSummary from '@/components/pharmacy/StockValueSummary';
import { newTxnId, optionalNumber, findBatch, batchProblem } from '@/services/stockEntry';
import { gstRatePercent } from '@/services/pharmacyPricing';
import { useAuth } from '@/context/AppContext';

function RestockOrderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMedicineId = searchParams?.get('medicineId') || '';

  const { hasPermission } = useAuth();
  const canAddStock = hasPermission('pharmacy:create');
  // One id per order, so a double click or a retry can't add the stock twice.
  const txnIdRef = useRef('');
  if (!txnIdRef.current) txnIdRef.current = newTxnId();

  // Data states
  const [medicines, setMedicines] = useState([]);
  const [isLoadingMeds, setIsLoadingMeds] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [toast, setToast] = useState(null);

  // Medicine Search State
  const [searchKeyword, setSearchKeyword] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedMedicine, setSelectedMedicine] = useState(null);
  const searchInputRef = useRef(null);
  const searchContainerRef = useRef(null);

  // Form State
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  // Nothing is pre-filled: every value comes from the delivery in hand.
  const [formData, setFormData] = useState({
    quantity: '',
    freeQuantity: '0',
    batchNumber: '',
    expiryDate: '',
    manufacturingDate: '',
    purchasePrice: '',
    mrp: '',
    sellingPrice: '',
    gstRate: '',
    supplierName: '',
    invoiceNumber: '',
    stockInDate: todayStr,
    notes: '',
  });

  const [errors, setErrors] = useState({});

  // Show Toast
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // 1. Fetch medicines from Database
  const fetchMedicinesList = useCallback(async () => {
    setIsLoadingMeds(true);
    try {
      const data = await getMedicines();
      const list = data || [];
      setMedicines(list);

      // Pre-select medicine if passed in URL query
      if (initialMedicineId) {
        const matched = list.find((m) => String(m.id) === String(initialMedicineId));
        if (matched) {
          handleSelectMedicine(matched);
        }
      }
    } catch (err) {
      console.error('Failed to load medicines for restock:', err);
    } finally {
      setIsLoadingMeds(false);
    }
  }, [initialMedicineId]);

  useEffect(() => {
    fetchMedicinesList();
  }, [fetchMedicinesList]);

  // Click outside listener to dismiss search dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 2. Multi-token Similar-type Keyword Search Filter
  const filteredMedicines = useMemo(() => {
    const query = searchKeyword.toLowerCase().trim();
    if (!query) {
      // Default: Show low stock / popular medicines first
      return medicines
        .slice()
        .sort((a, b) => {
          const aStock = Number(a.stockQuantity || a.stock_qty || 0);
          const bStock = Number(b.stockQuantity || b.stock_qty || 0);
          return aStock - bStock;
        })
        .slice(0, 8);
    }

    const queryTokens = query.split(/\s+/).filter(Boolean);

    return medicines
      .map((med) => {
        const name = (med.name || '').toLowerCase();
        const generic = (med.genericName || med.generic_name || '').toLowerCase();
        const category = (med.category || '').toLowerCase();
        const form = (med.dosageForm || med.form || '').toLowerCase();
        const strength = (med.strength || '').toLowerCase();
        const batch = (med.batchNumber || med.batch_no || '').toLowerCase();
        const manufacturer = (med.manufacturer || med.brand || '').toLowerCase();
        const combined = `${name} ${generic} ${category} ${form} ${strength} ${batch} ${manufacturer}`;

        let score = 0;
        if (name === query) score += 100;
        if (name.startsWith(query)) score += 60;
        if (name.includes(query)) score += 40;
        if (generic.includes(query)) score += 30;
        if (strength.includes(query)) score += 25;
        if (category.includes(query)) score += 20;

        // Check all tokens
        const allTokensMatch = queryTokens.every((token) => combined.includes(token));
        if (allTokensMatch) score += 30;

        // Check partial word / substring matches (e.g. 'amol' in 'paracetamol')
        const someTokensMatch = queryTokens.some((token) => combined.includes(token));
        if (someTokensMatch) score += 15;

        return { med, score, allTokensMatch, someTokensMatch };
      })
      .filter((item) => item.score > 0 || item.allTokensMatch || item.someTokensMatch)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.med)
      .slice(0, 12);
  }, [searchKeyword, medicines]);

  // Handle Selecting a Medicine
  const handleSelectMedicine = (med) => {
    setSelectedMedicine(med);
    setIsSearchOpen(false);
    setSearchKeyword('');

    // The usual GST rate carries over; batch, expiry and prices are entered per delivery.
    const last = (med.batches || [])[(med.batches?.length || 0) - 1];
    setFormData((prev) => ({
      ...prev,
      quantity: '',
      freeQuantity: '0',
      batchNumber: '',
      expiryDate: '',
      manufacturingDate: '',
      purchasePrice: '',
      mrp: '',
      sellingPrice: '',
      gstRate: last ? String(gstRatePercent(last)) : '',
    }));

    if (errors.medicine) {
      setErrors((prev) => ({ ...prev, medicine: null }));
    }
  };

  // Clear Selected Medicine to search again
  const handleClearSelectedMedicine = () => {
    setSelectedMedicine(null);
    setSearchKeyword('');
    setTimeout(() => {
      searchInputRef.current?.focus();
      setIsSearchOpen(true);
    }, 50);
  };

  // Quick Preset Helper for Expiry Date
  const handleSetExpiryYears = (years) => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + years);
    setFormData((prev) => ({ ...prev, expiryDate: d.toISOString().slice(0, 10) }));
  };

  // Financial Calculations
  const qtyNum = Number(formData.quantity) || 0;
  const freeQtyNum = Number(formData.freeQuantity) || 0;
  const totalReceivedQty = qtyNum + freeQtyNum;

  // Quantities are in units; cost and MRP are per pack (strip) of `pack` units.
  const pack = Math.max(1, Number(selectedMedicine?.packSize ?? selectedMedicine?.pack_size) || 1);
  const dosageForm = selectedMedicine?.dosageForm || selectedMedicine?.dosage_form || '';
  const [packNoun, unitNoun] = packUnitNouns(dosageForm);
  const priceBasis = pack > 1 ? packNoun : unitNoun;

  // An existing batch keeps its own expiry and prices; only a missing cost is filled in.
  const batch = findBatch(selectedMedicine, formData.batchNumber);
  const batchCost = Number(batch?.purchase_price) || 0;
  const costNum = batchCost || Number(formData.purchasePrice) || 0;
  const mrpNum = Number(batch ? batch.mrp : formData.mrp) || 0;

  const currentStock = selectedMedicine ? Number(selectedMedicine.stockQuantity || selectedMedicine.stock_qty || 0) : 0;
  const newStockAfterRestock = currentStock + totalReceivedQty;
  const minStock = selectedMedicine ? Number(selectedMedicine.minimumStock || selectedMedicine.min_stock_level || 20) : 20;
  const isCurrentlyLowStock = currentStock <= minStock;

  // Validation
  const validateForm = () => {
    const errs = {};
    if (!selectedMedicine) {
      errs.medicine = 'Please search and select a medicine to restock.';
    }
    if (!(totalReceivedQty > 0)) {
      errs.quantity = 'Enter the quantity received.';
    }
    if (!formData.batchNumber.trim()) {
      errs.batchNumber = 'Batch / Lot number is required for drug safety.';
    }
    if (!batch) {
      const problem = batchProblem(formData);
      if (problem) errs.batch = problem;
    } else if (!batch.expiry_date && !formData.expiryDate) {
      errs.batch = 'This batch has no expiry date recorded. Enter it.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Handle Form Submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || !canAddStock) return;
    if (!validateForm()) {
      showToast('Please correct the highlighted fields before submitting.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        medicineId: selectedMedicine.id,
        medicineName: selectedMedicine.name,
        quantity: qtyNum,
        freeQuantity: freeQtyNum,
        batchNumber: formData.batchNumber.trim(),
        expiryDate: batch?.expiry_date ? undefined : formData.expiryDate,
        manufacturingDate: batch ? undefined : formData.manufacturingDate || undefined,
        purchasePrice: batchCost ? undefined : optionalNumber(formData.purchasePrice),
        mrp: batch ? undefined : optionalNumber(formData.mrp),
        sellingPrice: batch ? undefined : optionalNumber(formData.sellingPrice),
        gstRate: batch ? undefined : optionalNumber(formData.gstRate),
        supplierName: formData.supplierName.trim(),
        invoiceNumber: formData.invoiceNumber.trim(),
        notes: formData.notes.trim(),
        clientTxnId: txnIdRef.current,
      };

      await receiveStockIn(payload);

      showToast(
        `Restock Order successfully recorded! +${totalReceivedQty} ${selectedMedicine.unit || 'units'} added to ${selectedMedicine.name}.`,
        'success'
      );

      // Delay redirect to allow user to see success
      setIsSaved(true);
      setTimeout(() => {
        router.push('/inventory');
      }, 1600);
    } catch (err) {
      console.error('Restock order submission error:', err);
      showToast(err.message || 'Failed to submit restock order. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="New Restock Order (GRN)"
      subtitle="Procure and record new medicine batches with realtime inventory replenishment"
      backUrl="/inventory"
    >
      <div className="max-w-6xl mx-auto space-y-5 pb-16">
        {/* Toast Alert */}
        {toast && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between shadow-md animate-in fade-in slide-in-from-top-2 duration-200 ${
              toast.type === 'error'
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-emerald-50 border-emerald-300 text-emerald-950'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 stroke-[2.5]" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 stroke-[2.5]" />
              )}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-1 text-slate-500 hover:text-black"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Top Header & Breadcrumb */}
        <div className="bg-white rounded-2xl border border-slate-300 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/inventory"
              className="p-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs"
              title="Return to Inventory"
            >
              <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
              <span className="hidden xs:inline">Back to Inventory</span>
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-black text-black">
                  Inward Goods Receipt Note (GRN)
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-teal-100 text-[#087E80] border border-teal-200">
                  Batch Entry
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-600 mt-0.5">
                Increases inventory counts in PostgreSQL database and records an immutable batch movement ledger.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto text-xs font-mono text-slate-700 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200">
            <span>Date:</span>
            <strong className="text-black font-bold">{formData.stockInDate}</strong>
          </div>
        </div>

        {/* Main Form Form Grid */}
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {/* LEFT 2 COLUMNS: FORM INPUTS */}
          <div className="lg:col-span-2 space-y-4">
            {/* STEP 1: MEDICINE SEARCH (NO DROPDOWN - SEARCH FIELD WITH KEYWORD AUTOCOMPLETE) */}
            <div className="bg-white rounded-2xl border border-slate-300 p-4 sm:p-5 shadow-sm space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-teal-100 border border-teal-300 flex items-center justify-center text-[#087E80] font-black text-xs">
                    1
                  </div>
                  <h2 className="text-sm font-black text-black">
                    Select Medicine to Restock *
                  </h2>
                </div>
                <span className="text-[11px] font-bold text-slate-500">
                  Smart keyword &amp; similar-word search
                </span>
              </div>

              {/* Medicine Search Input Container */}
              <div ref={searchContainerRef} className="relative">
                {!selectedMedicine ? (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-800">
                      Search Medicine by Name, Generic Formula, Brand, or Strength:
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 stroke-[2.5]" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={searchKeyword}
                        onChange={(e) => {
                          setSearchKeyword(e.target.value);
                          setIsSearchOpen(true);
                        }}
                        onFocus={() => setIsSearchOpen(true)}
                        placeholder="Type any keyword (e.g. Paracetamol, Dolo, 650, Cipro, Amol, Tablet, Syrup)..."
                        className={`w-full pl-10 pr-9 py-2.5 text-xs font-bold text-black border rounded-xl focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] transition-all bg-white placeholder-slate-400 ${
                          errors.medicine ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300'
                        }`}
                        autoFocus
                      />
                      {searchKeyword && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearchKeyword('');
                            searchInputRef.current?.focus();
                          }}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-black font-black text-xs"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    {errors.medicine && (
                      <p className="text-xs font-bold text-rose-600 flex items-center gap-1 mt-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>{errors.medicine}</span>
                      </p>
                    )}

                    {/* Autocomplete Similar-Word Suggestion Dropdown */}
                    {isSearchOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-2xl border border-slate-300 shadow-2xl z-40 max-h-80 overflow-y-auto divide-y divide-slate-100 scrollbar-thin animate-in fade-in zoom-in-95 duration-150">
                        <div className="px-3.5 py-2 bg-slate-50/80 text-[11px] font-bold text-slate-600 flex items-center justify-between">
                          <span>
                            {searchKeyword
                              ? `Matching Medicines for "${searchKeyword}" (${filteredMedicines.length})`
                              : `Quick Selection (${filteredMedicines.length} items)`}
                          </span>
                          <span className="text-[10px] text-teal-800 font-extrabold uppercase">
                            Click item to select
                          </span>
                        </div>

                        {filteredMedicines.length === 0 ? (
                          <div className="py-8 text-center text-xs font-bold text-slate-500">
                            No medicines found matching &quot;{searchKeyword}&quot;. Try typing brand name, generic formula or strength.
                          </div>
                        ) : (
                          filteredMedicines.map((med) => {
                            const stock = Number(med.stockQuantity || med.stock_qty || 0);
                            const min = Number(med.minimumStock || med.min_stock_level || 20);
                            const isLow = stock <= min;

                            return (
                              <button
                                key={med.id}
                                type="button"
                                onClick={() => handleSelectMedicine(med)}
                                className="w-full text-left p-3 hover:bg-teal-50/70 transition-colors flex items-center justify-between gap-3 group cursor-pointer"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-black text-xs sm:text-sm text-black group-hover:text-[#087E80] transition-colors truncate">
                                      {med.name}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                                      {med.dosageForm || med.form || 'Medicine'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-600 font-semibold truncate mt-0.5">
                                    Generic: <span className="italic">{med.genericName || med.generic_name || 'Standard Chemical Formula'}</span> • Category: {med.category || 'Pharmacy'}
                                  </p>
                                </div>

                                <div className="text-right shrink-0">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <span
                                      className={`px-2 py-0.5 rounded text-[10px] font-black ${
                                        isLow
                                          ? 'bg-rose-100 text-rose-900 border border-rose-300'
                                          : 'bg-emerald-100 text-emerald-950 border border-emerald-300'
                                      }`}
                                    >
                                      {stock} {med.unit || 'units'}
                                      {isLow ? ' (Low)' : ''}
                                    </span>
                                  </div>
                                  <p className="text-[11px] font-mono text-slate-700 font-bold mt-0.5">
                                    Cost: {Number(med.purchasePrice || med.costPrice) > 0 ? `₹${Number(med.purchasePrice || med.costPrice).toFixed(2)}` : 'not recorded'}
                                  </p>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  /* Selected Medicine Preview Card with Change Button */
                  <div className="p-4 rounded-xl bg-teal-50/60 border border-teal-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#087E80] text-white flex items-center justify-center font-black text-sm shrink-0 shadow-xs">
                        <Package className="w-5 h-5 stroke-[2.5]" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-black text-black">
                            {selectedMedicine.name}
                          </h3>
                          <span className="px-2 py-0.5 rounded text-[10px] font-black bg-teal-200 text-teal-950 border border-teal-300">
                            {selectedMedicine.category || 'General'}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white text-slate-800 border border-slate-300">
                            {selectedMedicine.dosageForm || selectedMedicine.form || 'Unit'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 font-bold mt-1">
                          Generic: <span className="italic">{selectedMedicine.genericName || selectedMedicine.generic_name || 'Standard formulation'}</span> • Strength: {selectedMedicine.strength || 'Standard'}
                        </p>
                        <div className="mt-1.5 flex items-center gap-3 text-xs font-bold text-slate-800">
                          <span>
                            Current Stock: <strong className={isCurrentlyLowStock ? 'text-rose-700 font-black' : 'text-emerald-800 font-black'}>{currentStock} {selectedMedicine.unit || 'units'}</strong>
                          </span>
                          <span>•</span>
                          <span>
                            Min Threshold: <strong className="text-slate-900">{minStock}</strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleClearSelectedMedicine}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 self-start sm:self-center shrink-0 shadow-2xs"
                      title="Search another medicine"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>Change Medicine</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* STEP 2: RESTOCK BATCH & QUANTITIES */}
            <div className="bg-white rounded-2xl border border-slate-300 p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-teal-100 border border-teal-300 flex items-center justify-center text-[#087E80] font-black text-xs">
                    2
                  </div>
                  <h2 className="text-sm font-black text-black">
                    Batch Details &amp; Quantity Received
                  </h2>
                </div>
                <span className="text-[11px] font-bold text-slate-500">
                  FEFO tracking parameters
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Quantity Received */}
                <div>
                  <PackUnitQuantityInput
                    key={`paid-${selectedMedicine?.id || ''}`}
                    label="Billed Quantity Received *"
                    packSize={pack}
                    dosageForm={dosageForm}
                    units={formData.quantity === '' ? null : Number(formData.quantity)}
                    onChange={(units) => setFormData((prev) => ({ ...prev, quantity: units === null ? '' : String(units) }))}
                  />
                  {errors.quantity && <p className="text-xs text-rose-600 font-bold mt-1">{errors.quantity}</p>}
                </div>

                {/* Free / Bonus Quantity */}
                <div>
                  <PackUnitQuantityInput
                    key={`free-${selectedMedicine?.id || ''}`}
                    label="Free / Sample Quantity (Scheme)"
                    allowZero
                    packSize={pack}
                    dosageForm={dosageForm}
                    units={formData.freeQuantity === '' ? null : Number(formData.freeQuantity)}
                    onChange={(units) => setFormData((prev) => ({ ...prev, freeQuantity: units === null ? '' : String(units) }))}
                  />
                  <p className="text-[10px] text-slate-500 mt-1 font-semibold">
                    Free promotional stock from supplier (zero purchase cost).
                  </p>
                </div>

                {/* Batch Number */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1">
                    Batch / Lot Number *
                  </label>
                  <input
                    type="text"
                    required
                    list="restock-batches"
                    value={formData.batchNumber}
                    onChange={(e) => setFormData({ ...formData, batchNumber: e.target.value })}
                    placeholder="e.g. BT-2026-9810"
                    className={`w-full px-3.5 py-2.5 text-xs font-mono font-bold text-black border rounded-xl focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] bg-white ${
                      errors.batchNumber ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300'
                    }`}
                  />
                  <datalist id="restock-batches">
                    {(selectedMedicine?.batches || []).map((b) => (
                      <option key={b.id} value={b.batch_number} />
                    ))}
                  </datalist>
                  {batch && (
                    <p className="text-[10px] text-amber-800 mt-1 font-semibold">
                      Existing batch: its expiry and prices are kept. Use a new batch number if they differ.
                    </p>
                  )}
                  {errors.batchNumber && <p className="text-xs text-rose-600 font-bold mt-1">{errors.batchNumber}</p>}
                </div>

                {/* Expiry Date with Quick Preset Buttons */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-900">
                      Expiry Date *
                    </label>
                    <div className={`flex items-center gap-1 ${batch ? 'hidden' : ''}`}>
                      <button
                        type="button"
                        onClick={() => handleSetExpiryYears(1)}
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200"
                        title="Set expiry 1 year from now"
                      >
                        +1 Yr
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetExpiryYears(2)}
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-50 hover:bg-teal-100 text-[#087E80] border border-teal-200"
                        title="Set standard 2-year expiry"
                      >
                        +2 Yrs
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetExpiryYears(3)}
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200"
                        title="Set expiry 3 years from now"
                      >
                        +3 Yrs
                      </button>
                    </div>
                  </div>
                  <input
                    type="date"
                    value={batch?.expiry_date || formData.expiryDate}
                    disabled={Boolean(batch?.expiry_date)}
                    onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                    className={`w-full px-3.5 py-2.5 text-xs font-bold text-black border rounded-xl focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] bg-white ${
                      errors.expiryDate ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300'
                    }`}
                  />
                  {errors.expiryDate && <p className="text-xs text-rose-600 font-bold mt-1">{errors.expiryDate}</p>}
                </div>

                {/* Purchase cost, MRP, selling price (per pack) and GST */}
                {[
                  {
                    name: 'purchasePrice',
                    label: `Purchase Price per ${priceBasis} (₹)`,
                    shown: batchCost ? batchCost : formData.purchasePrice,
                    locked: batchCost > 0,
                    placeholder: 'Leave empty if unknown',
                  },
                  { name: 'mrp', label: `MRP per ${priceBasis} (₹) *`, shown: batch ? batch.mrp : formData.mrp, locked: Boolean(batch) },
                  {
                    name: 'sellingPrice',
                    label: `Selling Price per ${priceBasis} (₹)`,
                    shown: batch ? batch.selling_price : formData.sellingPrice,
                    locked: Boolean(batch),
                    placeholder: 'Same as MRP',
                  },
                  { name: 'gstRate', label: 'GST (%)', shown: batch ? gstRatePercent(batch) : formData.gstRate, locked: Boolean(batch) },
                  {
                    name: 'manufacturingDate',
                    label: 'Manufacturing Date',
                    type: 'date',
                    shown: batch ? batch.manufacturing_date : formData.manufacturingDate,
                    locked: Boolean(batch),
                  },
                ].map((field) => (
                  <label key={field.name} className="block text-xs font-bold text-slate-900">
                    <span className="block mb-1">{field.label}</span>
                    <input
                      type={field.type || 'number'}
                      step="0.01"
                      min="0"
                      value={field.shown ?? ''}
                      disabled={field.locked}
                      placeholder={field.placeholder}
                      onChange={(e) => {
                        setFormData((prev) => ({ ...prev, [field.name]: e.target.value }));
                        setErrors((prev) => ({ ...prev, batch: null }));
                      }}
                      className="w-full px-3.5 py-2.5 text-xs font-mono font-bold text-black border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] bg-white disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* STEP 3: SUPPLIER & INVOICE DETAILS */}
            <div className="bg-white rounded-2xl border border-slate-300 p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-teal-100 border border-teal-300 flex items-center justify-center text-[#087E80] font-black text-xs">
                    3
                  </div>
                  <h2 className="text-sm font-black text-black">
                    Supplier &amp; Procurement Inward Record
                  </h2>
                </div>
                <span className="text-[11px] font-bold text-slate-500">
                  Vendor invoice documentation
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Supplier Name */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1">
                    Supplier / Distributor (optional)
                  </label>
                  <input
                    type="text"
                    value={formData.supplierName}
                    onChange={(e) => setFormData({ ...formData, supplierName: e.target.value })}
                    placeholder="e.g. Cipla Direct Distributors"
                    className={`w-full px-3.5 py-2.5 text-xs font-bold text-black border rounded-xl focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] bg-white ${
                      errors.supplierName ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300'
                    }`}
                  />
                </div>

                {/* Supplier Invoice / PO Number */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1">
                    Purchase Bill / Challan Number (optional)
                  </label>
                  <input
                    type="text"
                    value={formData.invoiceNumber}
                    onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
                    placeholder="Empty = Manual Entry"
                    className="w-full px-3.5 py-2.5 text-xs font-mono font-bold text-black border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] bg-white"
                  />
                </div>

                {/* Receiving Remarks */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1">
                    Remarks (optional)
                  </label>
                  <input
                    type="text"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Packaging intact, cold chain verified..."
                    className="w-full px-3.5 py-2.5 text-xs font-bold text-black border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] bg-white"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT 1 COLUMN: LIVE FINANCIAL SUMMARY & ACTION CARD */}
          <div className="space-y-4 lg:sticky lg:top-20">
            <div className="bg-white rounded-2xl border border-slate-300 p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <div className="w-8 h-8 rounded-xl bg-teal-100 border border-teal-300 flex items-center justify-center text-[#087E80]">
                  <TrendingUp className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-black">
                    Procurement Summary
                  </h3>
                  <p className="text-[11px] font-bold text-slate-600">
                    Calculated financial valuation
                  </p>
                </div>
              </div>

              {/* Medicine Mini Preview */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">
                  Target Drug Item
                </span>
                <p className="font-black text-black text-xs sm:text-sm truncate">
                  {selectedMedicine ? selectedMedicine.name : '— No Medicine Selected —'}
                </p>
                {selectedMedicine && (
                  <p className="text-[11px] font-bold text-teal-800">
                    Category: {selectedMedicine.category}
                  </p>
                )}
              </div>

              {/* Stock Transformation Counter */}
              <div className="grid grid-cols-2 gap-2 text-center text-xs">
                <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-600 block uppercase">
                    Current Stock
                  </span>
                  <span className="text-base font-black text-black">
                    {packUnitsText(currentStock, pack, dosageForm)}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950">
                  <span className="text-[10px] font-bold text-emerald-900 block uppercase">
                    After Restock
                  </span>
                  <span className="text-base font-black text-emerald-800">
                    {packUnitsText(newStockAfterRestock, pack, dosageForm)}
                  </span>
                </div>
              </div>

              {/* Cost & Margins Ledger */}
              <div className="space-y-2 pt-2 border-t border-slate-200 text-xs">
                <div className="flex items-center justify-between font-bold text-slate-700">
                  <span>Quantity Billed:</span>
                  <span className="text-black font-black font-mono">
                    {quantityLabel(qtyNum, pack, dosageForm)}
                  </span>
                </div>

                {freeQtyNum > 0 && (
                  <div className="flex items-center justify-between font-bold text-emerald-700">
                    <span>Free Scheme Quantity:</span>
                    <span className="font-black font-mono">+{quantityLabel(freeQtyNum, pack, dosageForm)}</span>
                  </div>
                )}

              </div>

              <StockValueSummary
                units={qtyNum}
                freeUnits={freeQtyNum}
                packSize={pack}
                purchasePrice={costNum || ''}
                mrp={mrpNum || ''}
                gstPercent={batch ? gstRatePercent(batch) : formData.gstRate}
              />

              {/* Submission Button */}
              <div className="pt-3 space-y-2">
                {(errors.batch || !canAddStock) && (
                  <p className="text-xs font-bold text-rose-600">
                    {errors.batch || "You don't have permission to add stock."}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={isSubmitting || isSaved || !selectedMedicine || !canAddStock}
                  className="w-full py-3 px-4 rounded-xl bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] disabled:opacity-50 text-white text-xs sm:text-sm font-black shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Updating Database...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                      <span>Confirm &amp; Record Restock (GRN)</span>
                    </>
                  )}
                </button>

                <Link
                  href="/inventory"
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:bg-slate-100 text-black text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                >
                  <span>Cancel</span>
                </Link>
              </div>
            </div>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}

export default function RestockOrderPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 flex items-center justify-center"><div className="w-8 h-8 border-3 border-[#087E80] border-t-transparent rounded-full animate-spin" /></div>}>
      <RestockOrderContent />
    </Suspense>
  );
}
