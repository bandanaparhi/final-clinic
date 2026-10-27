'use client';

import React from 'react';

export default function FormField({
  label,
  required = false,
  error,
  helperText,
  children,
  className = '',
}) {
  return (
    <div className={`space-y-1 ${className}`}>
      {label && (
        <label className="block text-xs font-medium text-slate-700">
          {label} {required && <span className="text-rose-500 font-bold">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-[11px] text-rose-500 font-medium leading-tight mt-0.5">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-[10px] text-slate-400 leading-tight mt-0.5">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
