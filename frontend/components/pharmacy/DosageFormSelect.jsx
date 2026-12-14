'use client';

import React, { useMemo, useState } from 'react';
import { useClinicData } from '@/context/AppContext';
import { dosageForms } from '@/data/options';

const ADD_NEW = '__add_new_type__';

/** Medicine type picker: built-in types, types already on medicines, or a new one. */
export default function DosageFormSelect({ value, onChange, className = '' }) {
  const { medicines = [] } = useClinicData();
  const [adding, setAdding] = useState(false);

  const options = useMemo(() => {
    const byKey = new Map();
    [...dosageForms, ...medicines.map((m) => m.dosageForm), adding ? '' : value].forEach((form) => {
      const name = String(form || '').trim();
      if (name && !byKey.has(name.toLowerCase())) byKey.set(name.toLowerCase(), name);
    });
    return [...byKey.values()];
  }, [medicines, value, adding]);

  if (adding) {
    // "powder" typed by hand is the same type as "Powder".
    const finish = () => {
      const typed = value.trim();
      const existing = options.find((o) => o.toLowerCase() === typed.toLowerCase());
      onChange(existing || typed);
    };
    return (
      <div className="flex gap-1.5">
        <input
          type="text"
          autoFocus
          required
          maxLength={40}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={finish}
          placeholder="Type the new medicine type"
          aria-label="New medicine type"
          className={className}
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setAdding(false);
            onChange(dosageForms[0]);
          }}
          className="shrink-0 text-[11px] font-semibold text-slate-500 hover:text-slate-800 px-1"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <select
      value={value}
      aria-label="Medicine type"
      onChange={(e) => {
        if (e.target.value === ADD_NEW) {
          setAdding(true);
          onChange('');
        } else {
          onChange(e.target.value);
        }
      }}
      className={`${className} bg-white`}
    >
      {options.map((o) => (
        <option key={o} value={o}>{o}</option>
      ))}
      <option value={ADD_NEW}>+ Add new type…</option>
    </select>
  );
}
