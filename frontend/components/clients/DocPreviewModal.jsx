'use client';

import React, { useEffect } from 'react';
import { X, Printer, Download, Sparkles, FileText, CheckCircle2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function DocPreviewModal() {
  const { activeDocPreview, setActiveDocPreview } = useApp();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && activeDocPreview) {
        setActiveDocPreview(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeDocPreview, setActiveDocPreview]);

  if (!activeDocPreview) return null;

  const isRegistration = activeDocPreview === 'registration';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={() => setActiveDocPreview(null)}
    >
      <div
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Bar */}
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#087E80]" />
            <h3 className="text-xs font-bold text-slate-900">
              {isRegistration
                ? 'Blank Client Registration Form'
                : 'Blank Cleaning Service Agreement'}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              <span>Print / Download</span>
            </button>
            <button
              onClick={() => setActiveDocPreview(null)}
              className="p-1 rounded text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="p-8 overflow-y-auto space-y-6 text-xs text-slate-800 bg-white font-sans">
          {/* Document Header with Logo */}
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-[#087E80] tracking-tight">CleanFlow</span>
                <span className="text-[10px] uppercase font-bold text-slate-400 bg-slate-100 px-1 py-0.5 rounded">FM HQ</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Facility &amp; Environmental Sanitization Management Services
              </p>
            </div>
            <div className="text-right text-[10px] text-slate-400 font-mono">
              <div>DOC-REF: {isRegistration ? 'REG-FORM-2026' : 'SRV-AGR-2026'}</div>
              <div>DATE: ___ / ___ / 2026</div>
            </div>
          </div>

          {isRegistration ? (
            /* Registration Form Content */
            <div className="space-y-4">
              <h4 className="text-center font-bold text-sm uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-2">
                Client Registration &amp; Site Intake Form
              </h4>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-4">
                  <div className="border-b border-slate-300 pb-1">
                    <span className="text-[10px] text-slate-400 uppercase block">Client Name</span>
                    <span className="text-slate-300">______________________________________</span>
                  </div>
                  <div className="border-b border-slate-300 pb-1">
                    <span className="text-[10px] text-slate-400 uppercase block">Contact Phone Number</span>
                    <span className="text-slate-300">+91 __________________________________</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="border-b border-slate-300 pb-1">
                    <span className="text-[10px] text-slate-400 uppercase block">Email Address</span>
                    <span className="text-slate-300">______________________________________</span>
                  </div>
                  <div className="border-b border-slate-300 pb-1">
                    <span className="text-[10px] text-slate-400 uppercase block">Client Type</span>
                    <span className="text-slate-500">[ &nbsp; ] Residential &nbsp;&nbsp;&nbsp;&nbsp; [ &nbsp; ] Commercial Office</span>
                  </div>
                </div>

                <div className="border-b border-slate-300 pb-1">
                  <span className="text-[10px] text-slate-400 uppercase block">Complete Facility / Property Address</span>
                  <span className="text-slate-300 block h-8 border-b border-dashed border-slate-200" />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="border-b border-slate-300 pb-1">
                    <span className="text-[10px] text-slate-400 uppercase block">Total Area (Sq Ft)</span>
                    <span className="text-slate-300">____________</span>
                  </div>
                  <div className="border-b border-slate-300 pb-1">
                    <span className="text-[10px] text-slate-400 uppercase block">Preferred Shift</span>
                    <span className="text-slate-300">Morning / Evening</span>
                  </div>
                  <div className="border-b border-slate-300 pb-1">
                    <span className="text-[10px] text-slate-400 uppercase block">Key Storage / Entry</span>
                    <span className="text-slate-300">Lockbox / Concierge</span>
                  </div>
                </div>
              </div>

              <div className="pt-6 grid grid-cols-2 gap-8 border-t border-slate-200 mt-6">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase block">Client Authorized Signature</span>
                  <div className="h-12 border-b border-slate-400 mt-2" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase block">CleanFlow Ops Supervisor</span>
                  <div className="h-12 border-b border-slate-400 mt-2" />
                </div>
              </div>
            </div>
          ) : (
            /* Service Agreement Content */
            <div className="space-y-4">
              <h4 className="text-center font-bold text-sm uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-2">
                Standard Cleaning Services &amp; Retainer Agreement
              </h4>

              <div className="space-y-2 text-[11px] text-slate-600 leading-relaxed">
                <p>
                  <strong>1. Scope of Work:</strong> CleanFlow guarantees multi-stage surface disinfection, HEPA vacuuming, trash evacuation, and eco-certified sanitization as scheduled in the operational dispatch schedule.
                </p>
                <p>
                  <strong>2. Health &amp; Safety:</strong> All dispatched technicians carry full background checks, OSHA safety gear, and hospital-grade non-toxic chemicals.
                </p>
                <p>
                  <strong>3. Payment Terms:</strong> Invoices are rendered per-job or monthly retainer. Payment terms are net 15 days from issuance.
                </p>
                <p>
                  <strong>4. Cancellation Notice:</strong> Rescheduling requires a minimum 4-hour advance dispatch notice to prevent slot allocation fees.
                </p>
              </div>

              <div className="pt-6 grid grid-cols-2 gap-8 border-t border-slate-200 mt-6">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase block">Authorized Client Signatory</span>
                  <div className="h-12 border-b border-slate-400 mt-2" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase block">CleanFlow Representative</span>
                  <div className="h-12 border-b border-slate-400 mt-2" />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
