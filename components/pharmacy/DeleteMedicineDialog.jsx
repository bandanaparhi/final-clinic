'use client';

import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

export default function DeleteMedicineDialog({
  isOpen,
  onClose,
  medicine,
  onConfirmDelete,
}) {
  if (!isOpen || !medicine) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-full items-center justify-center p-4 text-center">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />

        {/* Modal Box */}
        <div className="relative transform overflow-hidden rounded-xl bg-white text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-md border border-slate-200">
          <div className="p-6">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-bold text-slate-900">
                  Delete Medicine Confirmation
                </h3>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                  Are you sure you want to permanently delete{' '}
                  <span className="font-bold text-slate-900">{medicine.name}</span> (SKU:{' '}
                  <span className="font-mono">{medicine.sku || medicine.id}</span>)?
                </p>
                <div className="mt-3 p-2.5 bg-slate-50 rounded-lg border border-slate-100 text-xs text-slate-500">
                  Current Stock: <strong>{medicine.stockQuantity} {medicine.unit}s</strong> • Batch:{' '}
                  <span className="font-mono">{medicine.batchNumber}</span>
                </div>
                <p className="mt-2 text-[11px] text-rose-600 font-medium">
                  This action cannot be undone and will remove all stock references for this batch.
                </p>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition-colors border border-slate-300"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirmDelete(medicine.id);
                onClose();
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Medicine
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
