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
import {
  toPaise,
  toRupees,
  percentOfPaise,
  lineAmountPaise,
  unitPricePaise,
  splitUnits,
  quantityLabel,
  sellableBatches,
  batchPackPrice,
} from '@/services/pharmacyPricing';
import PackUnitQuantityInput from '@/components/pharmacy/PackUnitQuantityInput';
import { batchStockInfo } from '@/components/billing/MedicineSearchResult';
import { getMedicines, getLocalTodayDate } from '@/services/api';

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
  // Quantity in stock units (entered as packs + loose units).
  const [billUnits, setBillUnits] = useState(1);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [customDosage, setCustomDosage] = useState('1 tab after meals');

  const isStripMed = (med) => {
    if (!med) return false;
    const pkg = String(med.packagingBreakdown || med.packaging_breakdown || med.packDetail || med.pack_detail || '').toLowerCase();
    const ps = Number(med.pack_size || med.packSize || 1);
    return pkg.includes('strip') || ps > 1;
  };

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
        const matchBatch = (m.batches || []).some((b) => String(b.batch_number || '').toLowerCase().includes(q));
        if (!matchName && !matchBrand && !matchGeneric && !matchCat && !matchBatch) return false;
      }
      return true;
    });
  }, [medicines, searchQuery, selectedCategory]);

  if (!isOpen) return null;

  // Prices come from the batch being sold (selling price, never above MRP).
  const today = getLocalTodayDate();
  const batchesOf = (med) => sellableBatches(med, today);
  const batchFor = (med) =>
    (selectedMed?.id === med.id && batchesOf(med).find((b) => b.id === selectedBatch?.id)) || batchesOf(med)[0] || null;
  const packPriceOf = (med) => batchPackPrice(batchFor(med));

  // `batch`: the batch whose row was clicked; otherwise the one that sells first.
  const handleSelectMedicineRow = (med, batch = null) => {
    setSelectedMed(med);
    setBillUnits(Math.max(1, Number(med.pack_size || med.packSize || 1))); // one pack
    setDiscountPercent(0);
    setSelectedBatch(batch || batchesOf(med)[0] || null);
  };

  const packSizeFor = (med) => Math.max(1, Math.floor(Number(med?.pack_size || med?.packSize || 1) || 1));

  /**
   * The bill's lines for `units` of a medicine: whole packs on one line (billed per strip)
   * and the remainder on another (billed per loose unit). Each line is priced as
   * round(units x pack price / pack size), so together they equal the price of all units.
   * Used for both the preview and the lines added to the bill.
   */
  const priceParts = (med, units, discountPct, batch = null) => {
    const stripPrice = batch ? batchPackPrice(batch) : packPriceOf(med);
    const ps = packSizeFor(med);
    const [packs, loose] = splitUnits(units, ps);
    const parts = [];
    if (packs > 0) parts.push({ strip: true, qty: packs, units: packs * ps });
    if (loose > 0) parts.push({ strip: false, qty: loose, units: loose });
    return parts.map((part) => {
      const grossPaise = lineAmountPaise(part.units, ps, toPaise(stripPrice));
      const discountPaise = percentOfPaise(grossPaise, discountPct);
      return {
        ...part,
        unitPrice: part.strip || ps === 1 ? stripPrice : toRupees(unitPricePaise(toPaise(stripPrice), ps)),
        gross: toRupees(grossPaise),
        discount: toRupees(discountPaise),
        total: toRupees(grossPaise - discountPaise),
      };
    });
  };

  const handleConfirmAdd = (medToUse, batchToUse = null) => {
    const med = medToUse || selectedMed;
    if (!med) return;

    const activeBatch = batchToUse || batchFor(med);
    const stripPrice = batchPackPrice(activeBatch);
    if (!activeBatch || !(stripPrice > 0)) return;
    const ps = packSizeFor(med);
    // The row's quick "Add" button adds one pack; the details panel uses the entered quantity.
    const isSelected = selectedMed && selectedMed.id === med.id && (!batchToUse || selectedBatch?.id === batchToUse.id);
    const units = isSelected ? billUnits : ps;
    if (!units) return;
    const pct = Math.max(0, Math.min(100, Number(discountPercent) || 0));

    const batchNum = activeBatch.batch_number;
    const batchId = activeBatch.id;

    const stamp = Date.now();
    const lines = priceParts(med, units, pct, activeBatch).map((part, index) => ({
      id: stamp + index,
      description: `${med.brandName || med.name} (${med.strength || ''} ${med.dosageForm || 'Tablet'})${batchNum ? ` [Batch: ${batchNum}]` : ''} · ${
        ps === 1
          ? `${part.qty} ${med.unit || 'units'}`
          : part.strip
          ? `${part.qty} Strip(s) [${ps} per strip]`
          : `${part.qty} loose [1 Strip = ${ps}]`
      }`,
      category: 'Medicines',
      quantity: part.qty,
      billedQty: part.qty,
      billedUnit: ps === 1 ? med.unit || 'Unit' : part.strip ? 'Strip' : 'Unit',
      unit_type: part.strip ? 'strip' : 'unit',
      unitPrice: part.unitPrice,
      stripPrice: stripPrice,
      pack_size: ps,
      units_to_deduct: part.units,
      discountPercent: pct,
      discount: part.discount,
      total: part.total,
      medicineId: med.id,
      medicine_id: med.id,
      batch_number: batchNum,
      batch_no: batchNum,
      batch_id: batchId,
      sku: med.sku,
      dosageInstructions: customDosage || 'As directed by physician',
      genericName: med.genericName,
    }));

    onAddMedicine(lines.length === 1 ? lines[0] : lines);
    setSelectedMed(null);
    setSelectedBatch(null);
    setBillUnits(1);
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
            // One row per batch: a medicine with two batches is listed twice, each with its own
            // batch number, so the sale (and the sales analysis) is recorded against that batch.
            filteredMedicines.flatMap((med) => {
              const ps = packSizeFor(med);
              const batches = [...(med.batches || [])]
                .map((batch) => ({ batch, info: batchStockInfo(batch, ps, med.dosageForm, today) }))
                .sort((x, y) => Number(x.info.blocked !== null) - Number(y.info.blocked !== null)
                  || String(x.batch.expiry_date || '9999').localeCompare(String(y.batch.expiry_date || '9999')));
              const rows = batches.length ? batches : [{ batch: null, info: { blocked: 'No batches recorded', text: 'No batches recorded' } }];

              return rows.map(({ batch, info }) => {
                const price = batch ? batchPackPrice(batch) : 0;
                const blocked = info.blocked !== null || !(price > 0);
                const isSelected = selectedMed?.id === med.id && batch && selectedBatch?.id === batch.id;

                return (
                  <div
                    key={`${med.id}-${batch?.id || 'none'}`}
                    onClick={() => !blocked && handleSelectMedicineRow(med, batch)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      blocked
                        ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                        : isSelected
                        ? 'bg-teal-50/50 border-[#087E80] shadow-2xs ring-1 ring-[#087E80]'
                        : 'bg-white border-slate-200/80 hover:border-teal-300 hover:bg-slate-50/60'
                    }`}
                  >
                    {/* Left: medicine and its batch */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-xs ${
                          isSelected ? 'bg-[#087E80] text-white' : 'bg-teal-50 text-[#087E80] border border-teal-100'
                        }`}
                      >
                        <Pill className="w-4 h-4" />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900 truncate">{med.brandName || med.name}</span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200">
                            {med.dosageForm}
                          </span>
                          {med.strength && <span className="text-[10px] text-slate-400 font-mono">{med.strength}</span>}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {[med.genericName, med.unit].filter(Boolean).join(' • ')}
                        </div>
                        <div className="text-[10.5px] flex items-center gap-2 flex-wrap mt-0.5">
                          {batch && <span className="font-mono font-bold text-slate-800">Batch: {batch.batch_number || '—'}</span>}
                          {batch && <span className="text-slate-500">Exp: {batch.expiry_date ? String(batch.expiry_date).slice(0, 10) : '—'}</span>}
                          <span className={info.blocked ? 'font-semibold text-rose-500' : 'font-medium text-emerald-700'}>{info.text}</span>
                        </div>
                      </div>
                    </div>

                    {/* Right: this batch's price, then Add */}
                    <div className="text-right shrink-0 flex items-center gap-3">
                      <div className="font-bold text-xs text-slate-900 font-mono">
                        {batch && price > 0 ? `₹${price}` : '—'}
                        {batch && price > 0 && <div className="text-[10px] text-slate-400 font-normal">{ps > 1 ? 'per strip' : 'per unit'}</div>}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!blocked) handleConfirmAdd(med, batch);
                        }}
                        disabled={blocked}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-teal-50 hover:bg-[#087E80] text-[#087E80] hover:text-white border border-teal-200 transition-colors flex items-center gap-1 shadow-2xs disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                );
              });
            })
          )}
        </div>

        {/* Selected Medicine Details & Quantity Controls */}
        {selectedMed && (() => {
          const ps = packSizeFor(selectedMed);
          const medIsStrip = ps > 1;
          const stripPrice = packPriceOf(selectedMed);
          const discPct = Math.max(0, Math.min(100, Number(discountPercent) || 0));
          const parts = priceParts(selectedMed, billUnits || 0, discPct);
          const sumRupees = (key) => toRupees(parts.reduce((sum, p) => sum + toPaise(p[key]), 0));
          const rawTotal = sumRupees('gross');
          const discAmt = sumRupees('discount');
          const finalTotal = sumRupees('total');

          return (
            <div className="p-3.5 bg-slate-50 border-t border-slate-200/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-700">Selected:</span>
                  <strong className="text-slate-900">{selectedMed.brandName || selectedMed.name}</strong>
                  {medIsStrip ? (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-teal-50 text-[#087E80] font-bold border border-teal-200">
                      Pack of {ps} (₹{stripPrice} / Strip)
                    </span>
                  ) : (
                    <span className="font-mono text-[#087E80] font-bold">
                      (₹{stripPrice} / {selectedMed.unit || 'unit'})
                    </span>
                  )}
                </div>

                {medIsStrip && billUnits > 0 && (
                  <span className="text-[11px] text-slate-600 font-semibold">
                    {quantityLabel(billUnits, ps, selectedMed.dosage_form || selectedMed.dosageForm)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 flex-wrap justify-between pt-1 border-t border-slate-200/60">
                <div className="flex items-center gap-3 flex-wrap">
                  {/* Batch Selector if multiple batches exist */}
                  {batchesOf(selectedMed).length > 1 ? (
                    <div className="flex items-center gap-1 text-xs">
                      <span className="text-slate-500 text-[11px] font-medium">Batch:</span>
                      <select
                        value={batchFor(selectedMed)?.id || ''}
                        onChange={(e) => {
                          const found = batchesOf(selectedMed).find((b) => b.id === e.target.value);
                          if (found) setSelectedBatch(found);
                        }}
                        className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-white font-mono font-medium focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                      >
                        {batchesOf(selectedMed).map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.batch_number} ({b.batch_quantity ?? b.quantity ?? 0} in stock)
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : batchFor(selectedMed) ? (
                    <span className="text-[11px] text-slate-500 font-mono">
                      Batch: <strong>{batchFor(selectedMed).batch_number}</strong>
                    </span>
                  ) : null}

                  {/* Quantity: packs + loose units */}
                  <div className="w-56">
                    <PackUnitQuantityInput
                      key={selectedMed.id}
                      label={null}
                      packSize={ps}
                      dosageForm={selectedMed.dosage_form || selectedMed.dosageForm}
                      units={billUnits}
                      onChange={setBillUnits}
                    />
                  </div>

                  {/* Dynamic Discount Input */}
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-slate-600 text-[11px] font-semibold flex items-center gap-1">
                      <Tag className="w-3 h-3 text-emerald-600" /> % Disc:
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={discountPercent}
                      onChange={(e) => {
                        // Keep the typed text so decimals can be entered; clamp the range only.
                        const n = Number(e.target.value);
                        setDiscountPercent(n > 100 ? 100 : n < 0 ? 0 : e.target.value);
                      }}
                      placeholder="0"
                      className="w-14 px-1.5 py-1 text-xs border border-slate-200 rounded-md bg-white text-center font-bold font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                    <div className="flex items-center gap-0.5">
                      {[0, 5, 10, 15, 20].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setDiscountPercent(pct)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                            Number(discountPercent) === pct
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700'
                          }`}
                        >
                          {pct === 0 ? '0%' : `${pct}%`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-xs font-mono font-bold text-slate-900 flex items-center gap-1.5">
                    <span className="text-slate-500 font-normal">Line Total:</span>
                    <span className="text-[#087E80] text-sm">₹{finalTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    {discAmt > 0 && (
                      <span className="text-[10px] text-emerald-600 font-semibold">
                        (-₹{discAmt})
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleConfirmAdd(selectedMed)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white font-semibold text-xs shadow-xs transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Confirm &amp; Add</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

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
