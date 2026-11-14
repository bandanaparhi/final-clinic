'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Search,
  Pill,
  Plus,
  Check,
  AlertCircle,
  Package,
  Layers,
  Sparkles,
  Percent,
  Tag,
} from 'lucide-react';
import { getMedicines } from '@/services/api';

const getMedicinePriceINR = (med) => {
  if (med.priceINR) return med.priceINR;
  if (med.unitPrice) return med.unitPrice;
  if (med.sellingPrice) return med.sellingPrice;
  return 50;
};

export default function SelectMedicineModal({
  isOpen,
  onClose,
  onAddMedicine,
}) {
  const [medicines, setMedicines] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedMed, setSelectedMed] = useState(null);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [customDosage, setCustomDosage] = useState('1 tab after meals');

  // Load medicines dynamically from PostgreSQL database
  useEffect(() => {
    if (isOpen) {
      getMedicines()
        .then((data) => {
          if (Array.isArray(data)) {
            setMedicines(data);
          }
        })
        .catch((err) => {
          console.error('Error loading medicines into billing modal:', err);
        });
    }
  }, [isOpen]);

  // Categories
  const categories = useMemo(() => {
    const cats = medicines.map((m) => m.category).filter(Boolean);
    return ['ALL', ...Array.from(new Set(cats))];
  }, [medicines]);

  // Filtered medicines
  const filteredMedicines = useMemo(() => {
    return medicines.filter((m) => {
      if (selectedCategory !== 'ALL' && m.category !== selectedCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = m.name?.toLowerCase().includes(q);
        const matchBrand = m.brandName?.toLowerCase().includes(q);
        const matchGeneric = m.genericName?.toLowerCase().includes(q);
        const matchCat = m.category?.toLowerCase().includes(q);
        if (!matchName && !matchBrand && !matchGeneric && !matchCat) return false;
      }
      return true;
    });
  }, [medicines, searchQuery, selectedCategory]);

  if (!isOpen) return null;

  const handleSelectMedicineRow = (med) => {
    setSelectedMed(med);
    const firstBatch = (med?.batches && med.batches.length > 0) ? med.batches[0] : null;
    setSelectedBatch(firstBatch);
  };

  const handleConfirmAdd = (medToUse) => {
    const med = medToUse || selectedMed;
    if (!med) return;

    const unitPrice = getMedicinePriceINR(med);
    const qty = Number(quantity) > 0 ? Number(quantity) : 1;
    const pct = Math.max(0, Math.min(100, Number(discountPercent) || 0));
    const discountAmt = Math.round((qty * unitPrice * pct) / 100);

    const activeBatch = selectedBatch || (med.batches && med.batches.length > 0 ? med.batches[0] : null);
    const batchNum = activeBatch?.batch_number || activeBatch?.batchNumber || med.batch_no || med.batchNumber || '';
    const batchId = activeBatch?.id || null;

    const lineItem = {
      id: Date.now(),
      description: `${med.brandName || med.name} (${med.strength || ''} ${med.dosageForm || 'Tablet'}) · ${med.unit || 'Strip'}`,
      category: 'Medicines',
      quantity: qty,
      unitPrice: unitPrice,
      discountPercent: pct,
      discount: discountAmt,
      total: Math.max(0, qty * unitPrice - discountAmt),
      medicineId: med.id,
      medicine_id: med.id,
      batch_number: batchNum,
      batch_no: batchNum,
      batch_id: batchId,
      sku: med.sku,
      dosageInstructions: customDosage || 'As directed by physician',
      genericName: med.genericName,
    };

    onAddMedicine(lineItem);
    setSelectedMed(null);
    setSelectedBatch(null);
    setQuantity(1);
    setDiscountPercent(0);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-teal-50/50 via-white to-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200/80 flex items-center justify-center text-[#087E80]">
              <Pill className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Add Medicine to Invoice &amp; Bill
              </h3>
              <p className="text-[11px] text-slate-500">
                Select pharmaceutical item from clinic formulary
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Category Filter Bar */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/60 space-y-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by brand name (Crocin, Azithral), generic, or category..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              autoFocus
            />
          </div>

          {/* Category Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {categories.slice(0, 7).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-all ${
                  selectedCategory === cat
                    ? 'bg-[#087E80] text-white shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {cat === 'ALL' ? 'All Medicines' : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Medicines List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2 min-h-[220px] max-h-[340px]">
          {filteredMedicines.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              <Pill className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              No medicines found matching &quot;{searchQuery}&quot;
            </div>
          ) : (
            filteredMedicines.map((med) => {
              const isSelected = selectedMed?.id === med.id;
              const price = getMedicinePriceINR(med);
              const isOutOfStock = med.stockQuantity === 0;

              return (
                <div
                  key={med.id}
                  onClick={() => !isOutOfStock && handleSelectMedicineRow(med)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isOutOfStock
                      ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                      : isSelected
                      ? 'bg-teal-50/50 border-[#087E80] shadow-2xs ring-1 ring-[#087E80]'
                      : 'bg-white border-slate-200/80 hover:border-teal-300 hover:bg-slate-50/60'
                  }`}
                >
                  {/* Left: Med Details */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-xs ${
                        isSelected
                          ? 'bg-[#087E80] text-white'
                          : 'bg-teal-50 text-[#087E80] border border-teal-100'
                      }`}
                    >
                      <Pill className="w-4 h-4" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900 truncate">
                          {med.brandName || med.name}
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200">
                          {med.dosageForm}
                        </span>
                        {med.strength && (
                          <span className="text-[10px] text-slate-400 font-mono">
                            {med.strength}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {med.genericName} • <span className="text-slate-400">{med.unit}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Price & Stock */}
                  <div className="text-right shrink-0 flex items-center gap-3">
                    <div>
                      <div className="font-bold text-xs text-slate-900 font-mono">
                        ₹{price}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {isOutOfStock ? (
                          <span className="text-rose-500 font-semibold">Out of Stock</span>
                        ) : (
                          <span>{med.stockQuantity} in stock</span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isOutOfStock) handleConfirmAdd(med);
                      }}
                      disabled={isOutOfStock}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-teal-50 hover:bg-[#087E80] text-[#087E80] hover:text-white border border-teal-200 transition-colors flex items-center gap-1 shadow-2xs disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Medicine Details & Quantity Controls */}
        {selectedMed && (
          <div className="p-3.5 bg-slate-50 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-700">Selected:</span>
              <strong className="text-slate-900">{selectedMed.brandName || selectedMed.name}</strong>
              <span className="font-mono text-[#087E80] font-bold">
                (₹{getMedicinePriceINR(selectedMed)} / {selectedMed.unit})
              </span>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {/* Batch Selector if multiple batches exist */}
              {selectedMed.batches && selectedMed.batches.length > 1 ? (
                <div className="flex items-center gap-1 text-xs">
                  <span className="text-slate-500 text-[11px] font-medium">Batch:</span>
                  <select
                    value={selectedBatch?.id || selectedBatch?.batch_number || ''}
                    onChange={(e) => {
                      const found = selectedMed.batches.find((b) => (b.id || b.batch_number) === e.target.value);
                      if (found) setSelectedBatch(found);
                    }}
                    className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-white font-mono font-medium focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  >
                    {selectedMed.batches.map((b) => (
                      <option key={b.id || b.batch_number} value={b.id || b.batch_number}>
                        {b.batch_number} ({b.batch_quantity ?? b.quantity ?? 0} in stock)
                      </option>
                    ))}
                  </select>
                </div>
              ) : (selectedMed.batch_no || selectedMed.batches?.[0]?.batch_number) ? (
                <span className="text-[11px] text-slate-500 font-mono">
                  Batch: <strong>{selectedMed.batches?.[0]?.batch_number || selectedMed.batch_no}</strong>
                </span>
              ) : null}

              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500 text-[11px]">Qty:</span>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                  className="w-14 px-2 py-1 text-xs border border-slate-200 rounded-md bg-white text-center font-bold font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              {/* % Discount on medicine */}
              <div className="flex items-center gap-1 text-xs">
                <span className="text-slate-500 text-[11px] font-semibold flex items-center gap-0.5">
                  <Tag className="w-3 h-3 text-emerald-600" /> % Disc:
                </span>
                <div className="flex items-center gap-0.5">
                  {[0, 5, 10, 15, 20].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setDiscountPercent(pct)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                        discountPercent === pct
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700'
                      }`}
                    >
                      {pct === 0 ? '0%' : `${pct}%`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-xs font-mono font-bold text-slate-900 flex items-center gap-1">
                <span>Total: ₹{Math.max(0, Math.round(getMedicinePriceINR(selectedMed) * quantity * (1 - discountPercent / 100)))}</span>
                {discountPercent > 0 && (
                  <span className="text-[10px] text-emerald-600 font-semibold">
                    ({discountPercent}% off)
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleConfirmAdd(selectedMed)}
                className="px-3.5 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white font-semibold text-xs shadow-xs transition-colors flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Confirm &amp; Add</span>
              </button>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between bg-white text-xs text-slate-500">
          <span>
            {filteredMedicines.length} medicines available in pharmacy stock
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
