'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function ClientsPagination({ page, pageCount, pageSize, total, itemsOnPage, onPageChange, isLoading }) {
  if (total === 0) return null;
  const first = page * pageSize + 1;
  const last = page * pageSize + itemsOnPage;
  const button =
    'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer';
  return (
    <div className="flex items-center justify-between gap-3 text-xs text-slate-600">
      <span>
        Showing <b>{first}</b>–<b>{last}</b> of <b>{total}</b> patients
        {isLoading && <span className="ml-2 text-slate-400">Updating…</span>}
      </span>
      {pageCount > 1 && (
        <div className="flex items-center gap-2">
          <button type="button" className={button} disabled={page === 0} onClick={() => onPageChange(page - 1)}>
            <ChevronLeft className="w-3.5 h-3.5" /> Previous
          </button>
          <span className="font-semibold">
            Page {page + 1} of {pageCount}
          </span>
          <button type="button" className={button} disabled={page >= pageCount - 1} onClick={() => onPageChange(page + 1)}>
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
