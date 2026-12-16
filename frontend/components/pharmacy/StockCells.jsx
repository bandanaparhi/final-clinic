import React from 'react';
import { splitUnits, packUnitNouns } from '@/services/pharmacyPricing';

const plural = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/**
 * Two table cells for a medicine's stock: whole packs (strips), then the loose units.
 * Strips are counted over the paid units plus the free (bonus) units: `units` is the paid
 * stock and `freeUnits` the free stock. (Free units are still not sold by dispensing.)
 */
export default function StockCells({ units, freeUnits = 0, packSize, dosageForm, className = '', toneClass = 'text-slate-800' }) {
  const pack = Math.max(1, Math.floor(Number(packSize) || 1));
  const paid = Math.max(0, Math.floor(Number(units) || 0));
  const free = Math.max(0, Math.floor(Number(freeUnits) || 0));
  const total = paid + free;
  const [packs, loose] = splitUnits(total, pack);
  const [packNoun, unitNoun] = packUnitNouns(dosageForm);

  return (
    <>
      <td className={`${className} whitespace-nowrap text-center`}>
        {pack > 1 ? (
          <>
            <div className={`font-mono font-bold text-xs ${toneClass}`}>{plural(packs, packNoun)}</div>
            <div className="text-[10px] text-slate-500 font-normal">{pack} per {packNoun}</div>
          </>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
      <td className={`${className} whitespace-nowrap text-center`}>
        <div className={`font-mono font-bold text-xs ${toneClass}`}>{plural(loose, unitNoun)}</div>
        {(pack > 1 || free > 0) && (
          <div className="text-[10px] text-slate-500 font-normal">
            {total} in total{free > 0 ? ` (${paid} + ${free} free)` : ''}
          </div>
        )}
      </td>
    </>
  );
}
