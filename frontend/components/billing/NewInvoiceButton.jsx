'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Stethoscope, Pill, X } from 'lucide-react';

/**
 * "Create invoice for…" dialog: one big button for a doctor (consultation) invoice and one for a
 * pharmacy (over-the-counter) invoice. Each goes to the same invoice screen with the matching type.
 */
export function InvoiceTypeDialog({ open, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const options = [
    {
      href: '/invoices/new?type=Consultation',
      title: 'Doctor Invoice',
      text: 'Consultation fees, clinical services and lab tests',
      Icon: Stethoscope,
      style: 'bg-[#087E80] border-[#087E80] text-white hover:bg-[#06696B]',
      sub: 'text-teal-50',
    },
    {
      href: '/invoices/new?type=Pharmacy',
      title: 'Pharmacy Invoice',
      text: 'Medicines sold at the counter, no doctor needed',
      Icon: Pill,
      style: 'bg-white border-slate-300 text-black hover:border-[#087E80] hover:bg-teal-50/60',
      sub: 'text-slate-700',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Choose invoice type"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white border border-slate-300 shadow-2xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-black text-black">Create invoice for</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {options.map(({ href, title, text, Icon, style, sub }) => (
            <Link
              key={title}
              href={href}
              onClick={onClose}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 px-4 py-5 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087E80] focus-visible:ring-offset-2 ${style}`}
            >
              <Icon aria-hidden="true" className="w-8 h-8 stroke-[1.75]" />
              <span className="text-base font-black leading-tight">{title}</span>
              <span className={`text-xs font-semibold leading-snug ${sub}`}>{text}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * The "Create Invoice" button. A super admin first chooses Doctor or Pharmacy; everyone else goes
 * straight to the invoice screen as before. `className` styles the button/link.
 */
export default function NewInvoiceButton({ isSuperAdmin = false, className = '', children }) {
  const [open, setOpen] = useState(false);

  if (!isSuperAdmin) {
    return (
      <Link href="/invoices/new" className={className}>
        {children}
      </Link>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      <InvoiceTypeDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}
