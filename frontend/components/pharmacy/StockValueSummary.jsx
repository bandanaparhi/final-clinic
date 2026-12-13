'use client';

import React from 'react';
import { entryValuation } from '@/services/stockEntry';

const money = (v) =>
  v === null ? '—' : `₹${v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Total units and value of the stock being entered. A missing cost is flagged, never assumed. */
export default function StockValueSummary({ units, freeUnits = 0, packSize, purchasePrice, mrp, gstPercent }) {
  const { purchaseValue, mrpValue, potentialProfit } = entryValuation({ units, packSize, purchasePrice, mrp, gstPercent });
  const free = Number(freeUnits) || 0;
  const missingCost = !(Number(purchasePrice) > 0);
  return (
    <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-100 text-xs">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div>
          <span className="text-[10px] text-slate-500 block">Units to add</span>
          <span className="font-mono font-bold text-slate-900">
            {(Number(units) || 0) + free}
            {free > 0 ? ` (${free} free)` : ''}
          </span>
        </div>
        <div>
          <span className="text-[10px] text-slate-500 block">Purchase value</span>
          <span className="font-mono font-bold text-slate-900">{money(purchaseValue)}</span>
        </div>
        <div>
          <span className="text-[10px] text-slate-500 block">MRP value</span>
          <span className="font-mono font-bold text-slate-900">{money(mrpValue)}</span>
        </div>
        <div>
          <span className="text-[10px] text-emerald-700 block font-semibold">Potential profit</span>
          <span className={`font-mono font-bold ${potentialProfit < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            {money(potentialProfit)}
          </span>
        </div>
      </div>
      {missingCost && (
        <p className="mt-2 text-[11px] font-semibold text-amber-700">
          Purchase cost missing: this stock is saved as cost unknown and left out of profit figures.
        </p>
      )}
    </div>
  );
}
