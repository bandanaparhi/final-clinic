import React from 'react';

/** Batches in stock first, then by earliest expiry. Shared with InventoryCells so price rows follow the same order. */
export const sortBatches = (batches) =>
  [...(batches || [])].sort(
    (a, b) =>
      Number((b.batch_quantity || 0) > 0) - Number((a.batch_quantity || 0) > 0) ||
      String(a.expiry_date || '9999').localeCompare(String(b.expiry_date || '9999'))
  );

/** Every batch number of a medicine, earliest expiry first. Empty batches are greyed. */
export default function BatchList({ medicine }) {
  const batches = sortBatches(medicine.batches);
  // Old records without batch rows still carry one number on the medicine itself.
  const rows = batches.length
    ? batches
    : [{ id: 'own', batch_number: medicine.batch_no, expiry_date: medicine.expiry_date, batch_quantity: medicine.stock_qty }];

  return (
    <ul className="space-y-1 max-h-24 overflow-y-auto pr-2 whitespace-nowrap">
      {rows.map((b) => (
        <li key={b.id} className={(b.batch_quantity || 0) > 0 ? '' : 'opacity-50'}>
          <div className="font-mono text-[11px] font-bold text-slate-800">{b.batch_number || '—'}</div>
          <div className="text-[10px] font-medium text-slate-500">
            Exp: {b.expiry_date ? String(b.expiry_date).slice(0, 10) : '—'} · {b.batch_quantity || 0} units
          </div>
        </li>
      ))}
    </ul>
  );
}
