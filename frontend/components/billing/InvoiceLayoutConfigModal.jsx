'use client';

import React from 'react';
import { X, Sliders, Palette } from 'lucide-react';
import InvoiceLayoutConfigForm from './InvoiceLayoutConfigForm';

export default function InvoiceLayoutConfigModal({ isOpen, onClose, onSaveSuccess }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#087E80] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">Customize Invoice &amp; Bill Layout</h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
                  Super Admin
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Configure clinic titles, pharmacy branding, address, phone numbers, DL and GSTIN on all invoices.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-slate-50/50">
          <InvoiceLayoutConfigForm
            onSaveSuccess={(updated) => {
              if (onSaveSuccess) onSaveSuccess(updated);
            }}
          />
        </div>
      </div>
    </div>
  );
}

