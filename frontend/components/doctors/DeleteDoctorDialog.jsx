'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export default function DeleteDoctorDialog({
  doctor,
  isOpen,
  onClose,
  onConfirmDelete,
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !doctor) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 mb-3">
            <AlertTriangle className="w-6 h-6 stroke-[2.2]" />
          </div>

          <h3 className="font-bold text-slate-900 text-sm mb-1">
            Remove {doctor.name}?
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed max-w-xs mb-4">
            Are you sure you want to remove <strong className="text-slate-800">{doctor.name}</strong> ({doctor.specialization}) from the clinic roster? All upcoming appointment mappings and OPD cabin allocations for this doctor will be released.
          </p>

          <div className="flex items-center gap-2 w-full">
            <button
              onClick={onClose}
              className="flex-1 py-2 px-3 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                onConfirmDelete(doctor.id);
                onClose();
              }}
              className="flex-1 py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-xs transition-colors"
            >
              Confirm Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
