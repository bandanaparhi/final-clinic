'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export default function CancelFollowUpDialog({
  followUp,
  isOpen,
  onClose,
  onConfirmCancel,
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

  if (!isOpen || !followUp) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 text-center">
          <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3 border border-rose-100">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            Cancel Patient Follow-up?
          </h3>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
            Are you sure you want to cancel the scheduled review for{' '}
            <strong className="text-slate-800">{followUp.patientName}</strong> with{' '}
            <span className="font-semibold text-slate-700">{followUp.doctorName}</span> on{' '}
            {followUp.formattedFollowUpDate}?
          </p>

          <div className="mt-5 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition-colors"
            >
              Keep Follow-up
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirmCancel(followUp.id);
                onClose();
              }}
              className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-xs transition-colors"
            >
              Confirm Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
