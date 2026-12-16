'use client';

import React from 'react';
import { Pill, Plus } from 'lucide-react';
import { getLocalTodayDate } from '@/services/api';
import { sellableBatches, batchPackPrice, packUnitsText } from '@/services/pharmacyPricing';

/**
 * What to say about one batch's stock. `blocked` is why it can't be sold (null when it can):
 * expired, no paid stock, or only free (bonus) units, which dispensing doesn't sell.
 */
export function batchStockInfo(batch, packSize, dosageForm, todayIso) {
  const paid = Math.max(0, Number(batch.batch_quantity) || 0);
  const free = Math.max(0, Number(batch.free_quantity) || 0);
  const freeText = free > 0 ? ` + ${packUnitsText(free, packSize, dosageForm)} free` : '';
  if (batch.expiry_date && String(batch.expiry_date).slice(0, 10) < todayIso) {
    return { blocked: 'Expired', text: `Expired · ${packUnitsText(paid, packSize, dosageForm)}${freeText}` };
  }
  if (paid <= 0) {
    return {
      blocked: free > 0 ? 'Free stock only' : 'Out of stock',
      text: free > 0 ? `${packUnitsText(free, packSize, dosageForm)} free only (free units aren't sold)` : 'Out of stock',
    };
  }
  return { blocked: null, text: `${packUnitsText(paid, packSize, dosageForm)} in stock${freeText}` };
}

/**
 * One medicine in the invoice search results, with every one of its batches listed
 * (batch number, expiry, stock, price). Clicking a batch adds that batch; clicking the
 * medicine adds the batch that sells first (earliest expiry). Expired and empty batches
 * are shown greyed and can't be added.
 */
export default function MedicineSearchResult({ med, query = '', onAdd }) {
  const today = getLocalTodayDate();
  const isStrip = (med.pack_size && Number(med.pack_size) > 1) || String(med.packaging_breakdown || '').toLowerCase().includes('strip');
  const ps = Number(med.pack_size || 10);
  const form = med.dosage_form || med.dosageForm;
  const q = query.trim().toLowerCase();

  // One row per batch, sellable ones first (earliest expiry), so each batch is added and
  // sold on its own and the sale is recorded against it.
  const rows = [...(med.batches || [])]
    .map((batch) => ({ batch, info: batchStockInfo(batch, ps, form, today) }))
    .sort((x, y) => Number(x.info.blocked !== null) - Number(y.info.blocked !== null)
      || String(x.batch.expiry_date || '9999').localeCompare(String(y.batch.expiry_date || '9999')));

  const heading = (
    <div className="min-w-0 flex items-center gap-2 flex-wrap">
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-100 text-teal-800 border border-teal-200">
        <Pill className="w-2.5 h-2.5" />
        Medicine
      </span>
      <span className="text-xs font-bold text-slate-900 group-hover:text-[#087E80] transition-colors">{med.name}</span>
      {med.strength && <span className="text-[11px] text-slate-500 font-mono">({med.strength})</span>}
      {isStrip && (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
          💊 {ps} Tab/Strip
        </span>
      )}
      {med.category && <span className="text-[11px] text-slate-500">• {med.category}</span>}
    </div>
  );

  if (rows.length === 0) {
    return (
      <div className="px-3.5 py-2.5">
        {heading}
        <div className="mt-1 text-[11px] font-bold text-rose-600">No batches recorded for this medicine</div>
      </div>
    );
  }

  return rows.map(({ batch, info }) => {
    const price = batchPackPrice(batch);
    const blocked = info.blocked !== null || !(price > 0);
    const matches = q && String(batch.batch_number || '').toLowerCase().includes(q);
    return (
      <div
        key={`${med.id}-${batch.id}`}
        onClick={() => !blocked && onAdd(med, batch)}
        className={`px-3.5 py-2.5 flex items-center justify-between gap-3 group ${
          blocked ? 'bg-slate-50/60 opacity-60 cursor-not-allowed' : `cursor-pointer hover:bg-teal-50/70 ${matches ? 'bg-amber-50/60' : ''}`
        }`}
      >
        <div className="min-w-0 flex-1">
          {heading}
          <div className="mt-1 text-[11px] flex items-center gap-x-3 gap-y-0.5 flex-wrap">
            <span className="px-1.5 py-0.5 rounded font-mono font-bold bg-slate-100 text-slate-800 border border-slate-200">
              Batch: {batch.batch_number || '—'}
            </span>
            <span className="text-slate-500">Exp: {batch.expiry_date ? String(batch.expiry_date).slice(0, 10) : '—'}</span>
            <span className={info.blocked ? 'font-bold text-rose-600' : 'text-emerald-700 font-medium'}>{info.text}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono font-bold text-xs text-slate-700">
            {price > 0 ? `₹${price.toFixed(2)} ${isStrip ? '/ strip' : '/ unit'}` : 'No price'}
          </span>
          {!blocked && (
            <span className="px-3 py-1 rounded-lg text-xs font-bold text-white bg-[#087E80] group-hover:bg-[#066567] inline-flex items-center gap-1 shadow-2xs">
              <Plus className="w-3 h-3 stroke-[3]" />
              Add
            </span>
          )}
        </div>
      </div>
    );
  });
}
