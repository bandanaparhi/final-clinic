import React from 'react';
import { sortBatches } from '@/components/pharmacy/BatchList';
import { splitUnits, packUnitNouns } from '@/services/pharmacyPricing';

const plural = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;
const rupees = (value) => (Number(value) > 0 ? `₹${Number(value).toFixed(2)}` : '—');

/** MRP and buy price per pack. Shown once when every batch costs the same, otherwise per batch. */
export function PriceCell({ medicine, showBuy = true }) {
  const batches = sortBatches(medicine.batches);
  const rows = (batches.length ? batches : [medicine]).map((b) => ({
    id: b.id,
    batch: b.batch_number,
    empty: batches.length > 0 && !((b.batch_quantity || 0) > 0),
    mrp: rupees(Number(b.mrp) || b.selling_price),
    buy: rupees(b.purchase_price),
  }));
  const same = rows.every((r) => r.mrp === rows[0].mrp && (!showBuy || r.buy === rows[0].buy));

  return (
    <ul className="space-y-2 max-h-28 overflow-y-auto whitespace-nowrap">
      {(same ? rows.slice(0, 1) : rows).map((r) => (
        <li key={r.id} className={!same && r.empty ? 'opacity-50' : ''}>
          {!same && <div className="text-[10px] text-slate-400 font-mono">{r.batch || '—'}</div>}
          <div className="font-mono font-semibold text-slate-900">{r.mrp}</div>
          {showBuy && <div className="text-[10px] text-slate-500">Buy <span className="font-mono">{r.buy}</span></div>}
        </li>
      ))}
    </ul>
  );
}

/** Packs (plus any loose units) over paid + free units. Free units are shown but not sold. */
export function StockCell({ units, freeUnits, packSize, dosageForm, toneClass }) {
  const pack = Math.max(1, Math.floor(Number(packSize) || 1));
  const paid = Math.max(0, Math.floor(Number(units) || 0));
  const free = Math.max(0, Math.floor(Number(freeUnits) || 0));
  const [packs, loose] = splitUnits(paid + free, pack);
  const [packNoun, unitNoun] = packUnitNouns(dosageForm);

  return (
    <div className="whitespace-nowrap" title={pack > 1 ? `${pack} ${unitNoun}s per ${packNoun}` : undefined}>
      <div className={`font-semibold ${toneClass}`}>
        {pack > 1 ? plural(packs, packNoun) : plural(paid + free, unitNoun)}
        {pack > 1 && loose > 0 && <span className="font-normal"> + {loose}</span>}
      </div>
      {(pack > 1 || free > 0) && (
        <div className="text-[10px] text-slate-500">
          {free > 0 ? `${paid} + ${free} free` : plural(paid, unitNoun)}
        </div>
      )}
    </div>
  );
}
