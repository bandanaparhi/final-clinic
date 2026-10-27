'use client';

import React from 'react';

export default function JobFormSection({ title, children, className = '' }) {
  return (
    <div className={`space-y-3 ${className}`}>
      {title && (
        <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
          {title}
        </h4>
      )}
      {children}
    </div>
  );
}
