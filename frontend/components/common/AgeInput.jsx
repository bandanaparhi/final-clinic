'use client';

import React from 'react';
import { MAX_AGE_MONTHS, MAX_AGE_YEARS } from '@/services/age';

/** Age box with a Years / Months choice. `inputClass` styles both controls. */
export default function AgeInput({ value, unit, onValueChange, onUnitChange, inputClass }) {
  return (
    <div className="flex gap-1.5">
      <input
        type="number"
        min="0"
        max={unit === 'months' ? MAX_AGE_MONTHS : MAX_AGE_YEARS}
        step="1"
        placeholder={unit === 'months' ? 'e.g. 8' : 'e.g. 34'}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        className={`${inputClass} min-w-0 flex-1`}
        aria-label="Age"
      />
      <select
        value={unit}
        onChange={(e) => onUnitChange(e.target.value)}
        className={`${inputClass} !w-auto shrink-0 cursor-pointer`}
        aria-label="Age unit"
      >
        <option value="years">Years</option>
        <option value="months">Months</option>
      </select>
    </div>
  );
}
