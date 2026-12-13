'use client';

import React, { useEffect, useRef, useState } from 'react';
import { unitsFromParts, splitUnits, packUnitNouns } from '@/services/pharmacyPricing';

/**
 * Quantity entry as whole packs (strips) plus loose units, for any pack size.
 * Total units = packs × packSize + loose (unitsFromParts, mirrored on the server).
 *
 * Controlled by `units` (the stored base-unit quantity): `onChange(units | null)` fires on
 * every edit, null while the entry isn't a valid positive whole number. What the user typed
 * is kept as typed (e.g. 0 strips + 25 tablets); an outside change of `units` (a reset)
 * re-splits it into packs + loose. Medicines with pack size 1 get a single units box.
 */
export default function PackUnitQuantityInput({
  packSize = 1,
  dosageForm,
  units,
  onChange,
  max,
  disabled = false,
  label,
  compact = false,
  allowZero = false,
  inputClassName = '',
}) {
  const pack = Math.max(1, Math.floor(Number(packSize) || 1));
  const [packNoun, unitNoun] = packUnitNouns(dosageForm);
  const [packsText, setPacksText] = useState('');
  const [looseText, setLooseText] = useState('');
  const lastEmitted = useRef(undefined);

  // Re-split when the parent sets a different quantity (open, reset, pack size change).
  useEffect(() => {
    if (units === lastEmitted.current) return;
    const n = Math.max(0, Math.floor(Number(units) || 0));
    if (pack === 1) {
      setPacksText('');
      setLooseText(units == null ? '' : String(n));
    } else {
      const [p, l] = splitUnits(n, pack);
      setPacksText(units == null ? '' : String(p));
      setLooseText(units == null ? '' : String(l));
    }
    lastEmitted.current = units;
  }, [units, pack]);

  const emit = (p, l) => {
    const total = unitsFromParts(p, l, pack);
    const zeroOk = allowZero && (p === '' || Number(p) === 0) && (l === '' || Number(l) === 0);
    const next = total ?? (zeroOk ? 0 : null);
    lastEmitted.current = next;
    onChange?.(next);
  };

  const total = unitsFromParts(packsText, looseText, pack);
  const over = max != null && total != null && total > max;
  const invalid =
    (packsText !== '' && !Number.isInteger(Number(packsText))) ||
    (looseText !== '' && !Number.isInteger(Number(looseText)));

  const box = `w-full ${compact ? 'text-[11px] px-1.5 py-1' : 'text-xs px-2.5 py-1.5'} border rounded-lg bg-white font-semibold font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] disabled:bg-slate-100 disabled:text-slate-400 ${
    over || invalid ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
  } ${inputClassName}`;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  if (pack === 1) {
    return (
      <div>
        {label !== null && (
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">{label || `Qty (${cap(unitNoun)}s)`}</label>
        )}
        <input
          type="number"
          min="0"
          step="1"
          inputMode="numeric"
          value={looseText}
          disabled={disabled}
          onChange={(e) => {
            setLooseText(e.target.value);
            emit('', e.target.value);
          }}
          className={box}
          aria-label={`${cap(unitNoun)}s`}
        />
        {!compact && over && <span className="text-[10px] text-rose-600 block mt-0.5">Only {max} available</span>}
      </div>
    );
  }

  return (
    <div>
      {label !== null && (
        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
          {label || 'Quantity'}{' '}
          <span className="font-normal text-slate-500">(1 {packNoun} = {pack} {unitNoun}s)</span>
        </label>
      )}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="relative">
          <input
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={packsText}
            disabled={disabled}
            onChange={(e) => {
              setPacksText(e.target.value);
              emit(e.target.value, looseText);
            }}
            className={compact ? box : `${box} pr-12`}
            aria-label={`${cap(packNoun)}s`}
          />
          <span className={compact ? 'block text-[9px] text-slate-400 text-center mt-0.5' : 'absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 pointer-events-none'}>{packNoun}s</span>
        </div>
        <div className="relative">
          <input
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={looseText}
            disabled={disabled}
            onChange={(e) => {
              setLooseText(e.target.value);
              emit(packsText, e.target.value);
            }}
            className={compact ? box : `${box} pr-14`}
            aria-label={`Loose ${unitNoun}s`}
          />
          <span className={compact ? 'block text-[9px] text-slate-400 text-center mt-0.5' : 'absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 pointer-events-none'}>{unitNoun}s</span>
        </div>
      </div>
      {!compact && (
        <span className={`text-[10px] block mt-0.5 ${over || invalid ? 'text-rose-600' : 'text-slate-500'}`}>
          {invalid
            ? 'Whole numbers only'
            : total != null
            ? `= ${total} ${unitNoun}${total === 1 ? '' : 's'} in total${over ? ` · only ${max} available` : ''}`
            : `Enter ${packNoun}s, loose ${unitNoun}s or both`}
        </span>
      )}
    </div>
  );
}
