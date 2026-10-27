'use client';

import React from 'react';

export default function ToggleRow({ label, checked, onChange, id }) {
  return (
    <div className="flex items-center justify-between py-2 cursor-pointer select-none group" onClick={() => onChange(!checked)}>
      <span className="text-xs font-medium text-slate-700 group-hover:text-slate-900 transition-colors">
        {label}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        id={id}
        onClick={(e) => {
          e.stopPropagation();
          onChange(!checked);
        }}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-1 focus:ring-[#087E80] ${
          checked ? 'bg-[#087E80]' : 'bg-slate-200'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}
