'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Printer,
  Receipt,
  User,
  Phone,
  Stethoscope,
  Pill,
} from 'lucide-react';
import { getInvoiceLayoutSettings, DEFAULT_INVOICE_LAYOUT } from '@/services/api';
import { lineQuantityText } from '@/services/pharmacyPricing';

export default function ReceiptModal({
  isOpen,
  onClose,
  invoice,
}) {
  const [mounted, setMounted] = useState(false);
  const [layoutSettings, setLayoutSettings] = useState(DEFAULT_INVOICE_LAYOUT);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  useEffect(() => {
    let isMounted = true;
    getInvoiceLayoutSettings().then((data) => {
      if (isMounted && data) {
        setLayoutSettings(data);
      }
    }).catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isOpen) {
      document.body.classList.add('receipt-print-open');
    } else {
      document.body.classList.remove('receipt-print-open');
    }
    return () => {
      document.body.classList.remove('receipt-print-open');
    };
  }, [isOpen]);

  const handlePrint = () => {
    if (typeof document !== 'undefined') {
      document.body.classList.add('receipt-print-open');
    }
    window.print();
  };

  useEffect(() => {
    const handleAfterPrint = () => {
      if (typeof document !== 'undefined' && !isOpen) {
        document.body.classList.remove('receipt-print-open');
      }
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      if (typeof document !== 'undefined' && !isOpen) {
        document.body.classList.remove('receipt-print-open');
      }
    };
  }, [isOpen]);

  if (!isOpen || !invoice || !mounted) return null;

  const receiptNo =
    invoice.receiptNumber ||
    (invoice.invoiceNumber
      ? invoice.invoiceNumber.replace(/^INV-/, 'REC-')
      : `REC-${invoice.id || '2026-0001'}`);

  const receiptDate = invoice.paymentDate || invoice.date || new Date().toISOString().slice(0, 10);
  const receiptTime = invoice.time || new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  const items = Array.isArray(invoice.items) && invoice.items.length > 0 ? invoice.items : [];
  const subtotal = Number(invoice.subtotal || invoice.total || 0);
  const discount = Number(invoice.discount || 0);
  const tax = Number(invoice.tax || 0);
  const total = Number(invoice.total || 0);
  const amountPaid = Number(invoice.amountPaid !== undefined ? invoice.amountPaid : total);
  const balanceDue = Number(invoice.balanceDue !== undefined ? invoice.balanceDue : Math.max(0, total - amountPaid));
  const paymentMode = invoice.paymentMethod || invoice.paymentMode || 'Cash';
  const isFullyPaid = balanceDue <= 0 || invoice.status === 'Paid';

  const isPharmacy =
    (invoice.invoiceType || invoice.type || '').toLowerCase() === 'pharmacy' ||
    (invoice.category || '').toLowerCase() === 'pharmacy' ||
    String(invoice.invoiceNumber || invoice.id || '').startsWith('DSP-') ||
    (invoice.summaryService || '').toLowerCase().includes('pharmacy') ||
    (invoice.summaryService || '').toLowerCase().includes('medicine') ||
    (Array.isArray(items) && items.length > 0 && items.some((it) => (it.category || '').toLowerCase() === 'medicines' || (it.category || '').toLowerCase() === 'pharmacy'));

  const modalContent = (
    <div
      id="receipt-modal-portal"
      className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200 print:static print:z-auto print:p-0 print:m-0 print:bg-white print:overflow-visible"
    >
      {/* Isolated Receipt Print Stylesheet */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              @page {
                size: A4 portrait;
                margin: 8mm 10mm !important;
              }
              *, *::before, *::after {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                box-sizing: border-box !important;
              }
              html, body {
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                width: 210mm !important;
                height: auto !important;
                min-height: 100% !important;
                overflow: visible !important;
              }
              #receipt-modal-portal {
                display: block !important;
                visibility: visible !important;
                position: static !important;
                width: 100% !important;
                max-width: 190mm !important;
                margin: 0 auto !important;
                padding: 0 !important;
                background: transparent !important;
                z-index: auto !important;
                overflow: visible !important;
              }
              #receipt-modal-shell {
                display: block !important;
                visibility: visible !important;
                position: static !important;
                width: 100% !important;
                max-width: 190mm !important;
                margin: 0 auto !important;
                padding: 0 !important;
                border: none !important;
                box-shadow: none !important;
                background: transparent !important;
                max-height: none !important;
                overflow: visible !important;
              }
              #receipt-top-header,
              #receipt-modal-footer,
              .print-hide {
                display: none !important;
                visibility: hidden !important;
                height: 0 !important;
                max-height: 0 !important;
                overflow: hidden !important;
                padding: 0 !important;
                margin: 0 !important;
                border: none !important;
              }
              #printable-receipt {
                display: block !important;
                visibility: visible !important;
                position: static !important;
                width: 100% !important;
                max-width: 190mm !important;
                margin: 0 auto !important;
                padding: 5mm 6mm !important;
                border: 1.5px solid #0f172a !important;
                border-radius: 8px !important;
                box-shadow: none !important;
                background: #ffffff !important;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
              }
              tr {
                page-break-inside: avoid !important;
                break-inside: avoid !important;
              }
            }
          `,
        }}
      />

      <div
        id="receipt-modal-shell"
        className="relative bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-2xl max-h-[92vh] overflow-y-auto flex flex-col text-slate-900 my-auto sm:my-8 print:w-full print:max-w-none print:shadow-none print:border-none print:overflow-visible print:my-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Header (Print / Close) */}
        <div id="receipt-top-header" className="px-3 sm:px-6 py-3 bg-slate-100 border-b border-slate-300 flex items-center justify-between gap-2 shrink-0 print:hidden">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-md bg-emerald-100 border border-emerald-300 text-emerald-950 text-xs font-black truncate">
              <Receipt className="w-3.5 h-3.5 text-emerald-700 stroke-[2.5] shrink-0" />
              <span className="hidden xs:inline">Official Clinic Payment Receipt</span>
              <span className="xs:hidden">Receipt</span>
            </span>
            <span className="text-xs font-mono font-bold text-slate-700 truncate">#{receiptNo}</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#087E80] hover:bg-[#066567] text-white rounded-lg text-xs font-black shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Receipt</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-black hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Paper Container */}
        <div
          id="printable-receipt"
          className="p-4 sm:p-6 space-y-3.5 bg-white print:p-0 print:m-0 text-xs"
        >
          {/* Clinic Brand & Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b-2 border-slate-900">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <img
                  src={layoutSettings.logo_url || "/logo.png"}
                  alt={isPharmacy ? (layoutSettings.pharmacy_name || "New Life Pharmacy") : (layoutSettings.clinic_name || "Clinic Logo")}
                  className="w-12 h-12 rounded-full object-cover shrink-0 border-2 border-amber-400 shadow-2xs"
                />
                <div>
                  <h1 className="text-lg font-black text-slate-950 tracking-tight leading-tight">
                    {isPharmacy ? (layoutSettings.pharmacy_name || 'New Life Pharmacy') : (layoutSettings.clinic_name || 'Dr. Abhisek Anand')}
                  </h1>
                  <span className="text-[10px] uppercase font-extrabold text-[#087E80] tracking-wider block mt-0.5">
                    {isPharmacy
                      ? (layoutSettings.pharmacy_heading || 'New Life Clinic · Pharmacy & Dispensary')
                      : (layoutSettings.clinic_subheading || 'New Life Clinic · Pediatric Surgery')}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-600 font-medium mt-1 leading-snug">
                {isPharmacy
                  ? (layoutSettings.pharmacy_subtitle || 'Speciality Pharmacy & Outpatient Prescription Dispensary')
                  : (layoutSettings.clinic_subtitle || 'Speciality Dermatology, Trichology & Family Care')}
              </p>
              <p className="text-[10.5px] text-slate-500 mt-0.5 leading-snug">
                {layoutSettings.address || '14/B, Healthcare Boulevard, Sector 4, New Delhi - 110001'}
              </p>
              <p className="text-[10.5px] text-slate-700 font-semibold mt-0.5">
                Phone: {layoutSettings.phone || '+91 (800) 246-CLINIC'} • DL: {layoutSettings.dl_number || 'DL-DL2026-9988'} • GSTIN: {layoutSettings.gstin || '07AAAAA0000A1Z5'}
              </p>
            </div>

            <div className="text-left sm:text-right shrink-0">
              <span className="inline-block px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-slate-900 text-white">
                {isPharmacy ? 'Pharmacy Retail Bill / Receipt' : 'Official Payment Receipt'}
              </span>
              <div className="mt-1.5 text-xs font-black font-mono text-[#087E80]">
                {receiptNo}
              </div>
              <div className="text-[10.5px] text-slate-500 font-medium mt-0.5">
                Date: <strong className="text-slate-800">{receiptDate}</strong> {receiptTime && `• ${receiptTime}`}
              </div>
              <div className="text-[10.5px] text-slate-500 font-medium">
                Bill Ref: <span className="font-mono text-slate-800">{invoice.invoiceNumber || invoice.id}</span>
              </div>
            </div>
          </div>

          {/* Patient & Doctor Two-Column Meta Card */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
            {/* Patient Meta */}
            <div className="space-y-0.5">
              <span className="text-[9.5px] font-black uppercase text-slate-500 tracking-wider block">
                Billed To (Patient Details)
              </span>
              <div className="text-xs font-black text-slate-950 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#087E80] shrink-0" />
                <span className="truncate">{invoice.patientName || invoice.patient_name || 'Patient'}</span>
              </div>
              <div className="text-[10.5px] text-slate-600 font-medium">
                UHID: <strong className="font-mono text-slate-900">{invoice.patientId || invoice.patient_id || 'UHID-2026-XXXX'}</strong>
              </div>
              {(invoice.patientPhone || invoice.patient_phone) && (
                <div className="text-[10.5px] text-slate-600 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                  <span>{invoice.patientPhone || invoice.patient_phone}</span>
                </div>
              )}
            </div>

            {/* Doctor / Attending Meta */}
            <div className="space-y-0.5 sm:text-right">
              <span className="text-[9.5px] font-black uppercase text-slate-500 tracking-wider block">
                {isPharmacy ? 'Dispensing Desk / Practitioner' : 'Consulting Clinician / Dept'}
              </span>
              <div className="text-xs font-black text-slate-950 flex items-center gap-1.5 sm:justify-end">
                <Stethoscope className="w-3.5 h-3.5 text-[#087E80] shrink-0" />
                <span className="truncate">
                  {isPharmacy && (!invoice.doctorName || invoice.doctorName.toLowerCase().includes('abhishek') || invoice.doctorName.toLowerCase().includes('abhisek'))
                    ? 'Staff Pharmacist / OTC'
                    : (invoice.doctorName || invoice.doctor_name || (isPharmacy ? 'Staff Pharmacist' : 'Dr. Consultant'))}
                </span>
              </div>
              <div className="text-[10.5px] text-[#087E80] font-bold">
                {isPharmacy
                  ? 'Pharmacy Department · Outpatient Counter'
                  : (invoice.doctorSpecialty || invoice.doctor_specialty || invoice.summaryService || 'Outpatient Department')}
              </div>
              <div className="text-[10.5px] text-slate-600 font-medium">
                Payment Status:{' '}
                <strong className={isFullyPaid ? 'text-emerald-700' : 'text-amber-700'}>
                  {isFullyPaid ? 'Paid in Full' : 'Pending'}
                </strong>
              </div>
            </div>
          </div>

          {/* Itemized Table */}
          <div className="border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full min-w-[500px] sm:min-w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 text-black font-black uppercase text-[9.5px] tracking-wider border-b border-slate-200">
                  <th className="py-2 px-2.5 w-8 text-center">#</th>
                  <th className="py-2 px-2.5">Item Description</th>
                  <th className="py-2 px-2.5 text-center">Category</th>
                  <th className="py-2 px-2.5 text-center">Qty</th>
                  <th className="py-2 px-2.5 text-right">Unit Rate</th>
                  <th className="py-2 px-2.5 text-right">Disc</th>
                  <th className="py-2 px-2.5 text-right">Net Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[11px]">
                {items.length > 0 ? (
                  items.map((it, idx) => {
                    const qty = Number(it.quantity) || 1;
                    const price = Number(it.unitPrice) || 0;
                    const itDisc = Number(it.discount) || 0;
                    const itTotal = Number(it.total) !== undefined && it.total !== null ? Number(it.total) : (qty * price - itDisc);
                    const isMed = it.category === 'Medicines' || it.category === 'Pharmacy';

                    return (
                      <tr key={it.id || idx} className="hover:bg-slate-50/50">
                        <td className="py-1.5 px-2.5 text-center text-slate-400 font-mono text-[10px]">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-2.5">
                          <div className="font-bold text-slate-950 flex items-center gap-1.5">
                            {isMed && <Pill className="w-3 h-3 text-emerald-600 shrink-0" />}
                            <span>{it.description || it.name || 'Clinical Item'}</span>
                          </div>
                          {it.dosageInstructions && (
                            <div className="text-[9.5px] text-slate-500 font-medium italic">
                              {it.dosageInstructions}
                            </div>
                          )}
                        </td>
                        <td className="py-1.5 px-2.5 text-center">
                          <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                            isMed ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-teal-50 text-teal-800 border border-teal-200'
                          }`}>
                            {it.category || 'Service'}
                          </span>
                        </td>
                        <td className="py-1.5 px-2.5 text-center font-mono font-bold text-slate-900">
                          {isMed && (it.pack_size || it.quantity_label) ? lineQuantityText(it) : qty}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono text-slate-700">
                          ₹{price.toFixed(2)}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono text-emerald-700 font-bold">
                          {itDisc > 0 ? `-₹${itDisc.toFixed(2)}` : '—'}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono font-black text-slate-950">
                          ₹{itTotal.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td className="py-2 px-2.5 text-center text-slate-400 font-mono">1</td>
                    <td className="py-2 px-2.5 font-bold text-slate-900">
                      {invoice.summaryService || 'Outpatient Clinical Consultation & Medicines'}
                    </td>
                    <td className="py-2 px-2.5 text-center text-slate-500">OPD Service</td>
                    <td className="py-2 px-2.5 text-center font-mono font-bold">1</td>
                    <td className="py-2 px-2.5 text-right font-mono">₹{total.toFixed(2)}</td>
                    <td className="py-2 px-2.5 text-right font-mono text-emerald-700 font-bold">
                      {discount > 0 ? `-₹${discount.toFixed(2)}` : '—'}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono font-black text-slate-950">
                      ₹{total.toFixed(2)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Financial Breakdown & Receipt Stamp */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            {/* Stamp & Payment Method */}
            <div className="space-y-2 flex flex-col justify-between">
              {/* Official Paid Stamp */}
              {isFullyPaid ? (
                <div className="inline-flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-400 text-emerald-950 shadow-2xs max-w-xs">
                  <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center font-black text-xs shrink-0">
                    ✓
                  </div>
                  <div>
                    <span className="font-black text-[11px] uppercase tracking-wider block text-emerald-900">
                      Received with Thanks
                    </span>
                    <span className="text-[10px] font-bold text-emerald-700 block">
                      Paid via {paymentMode} {invoice.transactionReference && `(Ref: ${invoice.transactionReference})`}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-black max-w-xs">
                  <span>Partially Paid / Balance Due: ₹{balanceDue.toFixed(2)}</span>
                </div>
              )}

              {/* Terms */}
              <div className="text-[9.5px] text-slate-500 leading-tight">
                * Medicines once sold cannot be returned without original batch receipt.<br />
                * Computer generated receipt for Goclinicbox EMR. Valid without physical stamp.
              </div>
            </div>

            {/* Totals Box */}
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1 text-xs">
              <div className="flex justify-between text-slate-600 font-medium text-[11px]">
                <span>Gross Subtotal:</span>
                <span className="font-mono font-bold text-slate-900">₹{subtotal.toFixed(2)}</span>
              </div>

              {discount > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold text-[11px]">
                  <span>Discount Applied:</span>
                  <span className="font-mono">- ₹{discount.toFixed(2)}</span>
                </div>
              )}

              {tax > 0 && (
                <div className="flex justify-between text-slate-600 font-medium text-[11px]">
                  <span>GST / Tax:</span>
                  <span className="font-mono font-bold text-slate-900">+ ₹{tax.toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between text-xs font-black text-slate-950 pt-1.5 border-t border-slate-300">
                <span>Net Payable:</span>
                <span className="text-[#087E80] font-mono text-sm">₹{total.toFixed(2)}</span>
              </div>

              <div className="flex justify-between text-[11px] text-slate-700 pt-1 border-t border-slate-200">
                <span className="font-bold">Total Amount Paid:</span>
                <span className="font-mono font-black text-emerald-700">₹{amountPaid.toFixed(2)}</span>
              </div>

              {balanceDue > 0 ? (
                <div className="flex justify-between text-[11px] text-rose-700 font-bold">
                  <span>Balance Outstanding:</span>
                  <span className="font-mono">₹{balanceDue.toFixed(2)}</span>
                </div>
              ) : (
                <div className="flex justify-between text-[10.5px] text-slate-500 font-medium">
                  <span>Balance Due:</span>
                  <span className="font-mono font-bold text-slate-800">₹0.00</span>
                </div>
              )}
            </div>
          </div>

          {/* Authorized Signature Block */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10.5px] text-slate-600">
            <div>
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">
                {isPharmacy ? 'Dispensing Pharmacist' : 'Cashier / Pharmacist'}
              </span>
              <span className="font-serif italic text-xs text-slate-900">
                {isPharmacy
                  ? `${layoutSettings.pharmacy_name || 'New Life Pharmacy'} Staff`
                  : invoice.receivedBy || invoice.createdByName || 'Front Desk'}
              </span>
            </div>

            <div className="text-right">
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Authorized Signatory</span>
              <span className="font-serif italic text-xs text-[#087E80]">
                {isPharmacy ? (layoutSettings.pharmacy_name || 'New Life Pharmacy') : (layoutSettings.clinic_name || 'New Life Clinic Hospital')}
              </span>
            </div>
          </div>

          {layoutSettings.terms_note && (
            <p className="text-[9.5px] text-slate-400 text-center italic mt-2 pt-1.5 border-t border-slate-100">
              {layoutSettings.terms_note}
            </p>
          )}
        </div>

        {/* Modal Footer (Screen only) */}
        <div id="receipt-modal-footer" className="px-4 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-black text-slate-700 hover:bg-slate-200 rounded-lg transition-colors border border-slate-300 cursor-pointer"
          >
            Close Receipt
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="px-5 py-2 bg-[#087E80] hover:bg-[#066567] text-white text-xs font-black rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Official Receipt</span>
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
