import React from 'react';
import { sortBatches } from './BatchList';

const priceOf = (value) => (Number(value) > 0 ? `₹${Number(value).toFixed(2)}` : '—');

/**
 * A medicine's buy price or MRP per pack, one line per batch in the same order as
 * BatchList, because batches of one medicine can have different prices.
 */
export default function BatchPrices({ medicine, field }) {
  const pick = (b) => (field === 'mrp' ? Number(b.mrp) || b.selling_price : b.purchase_price);
  const batches = sortBatches(medicine.batches);
  if (batches.length === 0) {
    return priceOf(field === 'mrp' ? Number(medicine.mrp) || medicine.selling_price : medicine.purchase_price);
  }
  if (batches.length === 1) return priceOf(pick(batches[0]));

  return (
    <ul className="space-y-1 max-h-24 overflow-y-auto whitespace-nowrap">
      {batches.map((b) => (
        <li key={b.id} className={(b.batch_quantity || 0) > 0 ? '' : 'opacity-50'}>
          <div className="text-[11px]">{priceOf(pick(b))}</div>
          <div className="text-[10px] font-medium text-slate-500">{b.batch_number || '—'}</div>
        </li>
      ))}
    </ul>
  );
}
