'use client';

import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

export default function LabTestDeleteModal({
  isOpen,
  onClose,
  test,
  onConfirm,
  isDeleting = false,
}) {
  if (!isOpen || !test) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-md rounded-2xl border border-slate-300 shadow-2xl overflow-hidden text-slate-800">
        <div className="p-6 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
            <AlertTriangle className="w-6 h-6 stroke-[2.2]" />
          </div>

          <div>
            <h3 className="text-base font-black text-black">
              Delete Lab Test from Catalogue?
            </h3>
            <p className="text-xs font-bold text-slate-500 mt-1 leading-relaxed">
              Are you sure you want to delete{' '}
              <strong className="text-black font-extrabold">{test.test_name}</strong> (
              <span className="font-mono text-teal-700">{test.test_code}</span>)?
            </p>
          </div>

          <div className="p-3 bg-rose-50/60 border border-rose-200 rounded-xl text-xs font-bold text-rose-900">
            This action will remove the test from the active laboratory catalogue and cannot be undone.
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-black hover:bg-slate-100 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(test)}
            disabled={isDeleting}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black transition cursor-pointer flex items-center gap-1.5 shadow-sm disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{isDeleting ? 'Deleting...' : 'Delete Permanently'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

