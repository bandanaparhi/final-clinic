'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Printer,
  CreditCard,
  Building,
  CheckCircle2,
  Clock,
  Download,
  Phone,
  Mail,
  MapPin,
  Calendar,
  User,
  Pill,
  Plus,
  Stethoscope,
  Percent,
  Tag,
  Receipt,
  Trash2,
} from 'lucide-react';
import SelectMedicineModal from './SelectMedicineModal';
import SelectServiceModal from './SelectServiceModal';
import MedicineDiscountModal from './MedicineDiscountModal';
import { getInvoiceLayoutSettings, DEFAULT_INVOICE_LAYOUT } from '@/services/api';

export default function InvoiceDetailsDrawer({
  isOpen,
  onClose,
  invoice,
  onRecordPayment,
  onUpdateInvoice,
  onOpenReceipt,
  onDeleteInvoice,
}) {
  const [mounted, setMounted] = useState(false);
  const [isAddMedicineOpen, setIsAddMedicineOpen] = useState(false);
  const [isAddServiceOpen, setIsAddServiceOpen] = useState(false);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);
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
      document.body.classList.add('invoice-print-open');
    } else {
      document.body.classList.remove('invoice-print-open');
    }
    return () => {
      document.body.classList.remove('invoice-print-open');
    };
  }, [isOpen]);

  useEffect(() => {
    const handleAfterPrint = () => {
      if (typeof document !== 'undefined' && !isOpen) {
        document.body.classList.remove('invoice-print-open');
      }
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      if (typeof document !== 'undefined' && !isOpen) {
        document.body.classList.remove('invoice-print-open');
      }
    };
  }, [isOpen]);

  if (!isOpen || !invoice || !mounted) return null;

  const isPharmacy =
    (invoice.invoiceType || invoice.type || '').toLowerCase() === 'pharmacy' ||
    (invoice.category || '').toLowerCase() === 'pharmacy' ||
    String(invoice.invoiceNumber || invoice.id || '').startsWith('DSP-') ||
    (invoice.summaryService || '').toLowerCase().includes('pharmacy') ||
    (invoice.summaryService || '').toLowerCase().includes('medicine') ||
    (Array.isArray(invoice.items) && invoice.items.length > 0 && invoice.items.some((it) => (it.category || '').toLowerCase() === 'medicines' || (it.category || '').toLowerCase() === 'pharmacy'));

  const handlePrint = () => {
    if (typeof document !== 'undefined') {
      document.body.classList.add('invoice-print-open');
    }
    window.print();
  };

  const handleAddMedicineToBill = (medicineItem) => {
    if (!onUpdateInvoice) return;
    const currentItems = invoice.items || [];
    const updatedItems = [...currentItems, medicineItem];
    const newSubtotal = updatedItems.reduce((acc, it) => acc + (it.quantity * it.unitPrice), 0);
    const newDiscount = updatedItems.reduce((acc, it) => acc + (Number(it.discount) || 0), 0);
    const newTotal = newSubtotal - newDiscount;
    const newBalance = Math.max(0, newTotal - (invoice.amountPaid || 0));

    const updatedInvoice = {
      ...invoice,
      items: updatedItems,
      subtotal: newSubtotal,
      discount: newDiscount,
      total: newTotal,
      balanceDue: newBalance,
      summaryItems: `${updatedItems.length} items (incl. Medicines)`,
    };
    onUpdateInvoice(updatedInvoice);
  };

  const handleAddServiceToBill = (serviceItem) => {
    if (!onUpdateInvoice) return;
    const currentItems = invoice.items || [];
    const updatedItems = [...currentItems, serviceItem];
    const newSubtotal = updatedItems.reduce((acc, it) => acc + (it.quantity * it.unitPrice), 0);
    const newDiscount = updatedItems.reduce((acc, it) => acc + (Number(it.discount) || 0), 0);
    const newTotal = newSubtotal - newDiscount;
    const newBalance = Math.max(0, newTotal - (invoice.amountPaid || 0));

    const updatedInvoice = {
      ...invoice,
      items: updatedItems,
      subtotal: newSubtotal,
      discount: newDiscount,
      total: newTotal,
      balanceDue: newBalance,
      summaryItems: `${updatedItems.length} items`,
    };
    onUpdateInvoice(updatedInvoice);
  };

  const handleApplyMedicineDiscount = (percent, targetScope) => {
    if (!onUpdateInvoice) return;
    const currentItems = invoice.items || [];
    const updatedItems = currentItems.map((item) => {
      const isMed = item.category === 'Medicines' || item.category === 'Pharmacy';
      if (isMed && (targetScope === 'ALL' || item.id === targetScope)) {
        const qty = Number(item.quantity) || 0;
        const price = Number(item.unitPrice) || 0;
        const pct = Math.max(0, Math.min(100, Number(percent) || 0));
        const discountAmt = Math.round((qty * price * pct) / 100);
        return {
          ...item,
          discountPercent: pct,
          discount: discountAmt,
          total: Math.max(0, qty * price - discountAmt),
        };
      }
      return item;
    });

    const newSubtotal = updatedItems.reduce((acc, it) => acc + (it.quantity * it.unitPrice), 0);
    const newDiscount = updatedItems.reduce((acc, it) => acc + (Number(it.discount) || 0), 0);
    const newTotal = newSubtotal - newDiscount;
    const newBalance = Math.max(0, newTotal - (invoice.amountPaid || 0));

    const updatedInvoice = {
      ...invoice,
      items: updatedItems,
      subtotal: newSubtotal,
      discount: newDiscount,
      total: newTotal,
      balanceDue: newBalance,
    };
    onUpdateInvoice(updatedInvoice);
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Paid':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Paid
          </span>
        );
      case 'Pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Pending
          </span>
        );
      case 'Partially Paid':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            Partially Paid
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Cancelled
          </span>
        );
      case 'Refunded':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-pink-50 text-pink-700 border border-pink-200">
            <span className="w-1.5 h-1.5 rounded-full bg-pink-500" />
            Refunded
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  const drawerContent = (
    <div id="invoice-drawer-portal" className="fixed inset-0 z-50 overflow-hidden print:static print:z-auto print:overflow-visible">
      {/* Isolated Invoice Print Stylesheet */}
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
              #invoice-drawer-portal {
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
              #invoice-drawer-portal > .fixed.inset-0,
              #invoice-drawer-portal > .fixed.inset-y-0 {
                position: static !important;
                width: 100% !important;
                max-width: 100% !important;
                padding: 0 !important;
                margin: 0 !important;
                display: block !important;
                background: transparent !important;
              }
              #invoice-drawer-shell {
                width: 100% !important;
                max-width: 190mm !important;
                margin: 0 auto !important;
                padding: 0 !important;
                border: none !important;
                box-shadow: none !important;
                background: #ffffff !important;
              }
              #invoice-backdrop,
              #invoice-drawer-header,
              #invoice-drawer-footer,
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
              #invoice-paper-wrapper {
                display: block !important;
                visibility: visible !important;
                position: static !important;
                width: 100% !important;
                max-width: 190mm !important;
                margin: 0 auto !important;
                padding: 0 !important;
                border: none !important;
                box-shadow: none !important;
                background: #ffffff !important;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
              }
              #invoice-paper-card {
                border: 1.5px solid #0f172a !important;
                border-radius: 8px !important;
                box-shadow: none !important;
                padding: 5mm 6mm !important;
                margin: 0 !important;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
                background: #ffffff !important;
              }
              tr {
                page-break-inside: avoid !important;
                break-inside: avoid !important;
              }
            }
          `,
        }}
      />

      {/* Backdrop */}
      <div
        id="invoice-backdrop"
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200 print:hidden"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10 print:static print:pl-0 print:max-w-none">
        <div
          id="invoice-drawer-shell"
          className="w-screen max-w-full sm:max-w-2xl bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between print:w-full print:max-w-none print:shadow-none print:border-none"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div id="invoice-drawer-header" className="h-14 px-4 sm:px-6 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70 print:hidden">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                <Printer className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Invoice Preview</h3>
                <p className="text-[11px] text-slate-500 font-mono">{invoice.invoiceNumber}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Printable Invoice Container */}
          <div id="invoice-paper-wrapper" className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-4 bg-slate-50/30 print:p-0 print:m-0 print:bg-white print:overflow-visible">
            <div id="invoice-paper-card" className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200/90 shadow-xs space-y-4 print:border-[1.5px] print:border-slate-900 print:shadow-none print:p-4">
              {/* Clinic Branding Header */}
              <div className="flex justify-between items-start pb-3 border-b-2 border-slate-900 gap-3">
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

                <div className="text-right shrink-0">
                  <span className="inline-block px-2.5 py-1 rounded text-[10px] font-black uppercase tracking-wider bg-slate-900 text-white">
                    {isPharmacy ? 'Pharmacy Retail Cash Memo' : 'Tax Invoice'}
                  </span>
                  <div className="text-sm font-black text-slate-950 font-mono mt-1">
                    {invoice.invoiceNumber}
                  </div>
                  <div className="mt-1">{getStatusBadge(invoice.status)}</div>
                  <p className="text-[11px] text-slate-500 font-medium mt-1">
                    Date: <span className="text-slate-800 font-bold">{invoice.date}</span>
                  </p>
                  {invoice.dueDate && invoice.dueDate !== invoice.date && (
                    <p className="text-[10px] text-slate-400">
                      Due: <span className="text-slate-600 font-medium">{invoice.dueDate}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Patient & Doctor Meta Card */}
              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50/80 p-2.5 rounded-lg border border-slate-200">
                <div>
                  <span className="text-[9.5px] uppercase font-bold text-slate-500 tracking-wider block mb-0.5">
                    Billed To (Patient)
                  </span>
                  <div className="font-black text-slate-950 text-xs sm:text-sm">{invoice.patientName}</div>
                  <div className="text-slate-600 font-mono text-[10.5px] mt-0.5">UHID: {invoice.patientId || 'WALK-IN'}</div>
                  {invoice.patientPhone && (
                    <div className="text-slate-600 text-[10.5px]">{invoice.patientPhone}</div>
                  )}
                </div>

                <div className="text-right">
                  <span className="text-[9.5px] uppercase font-bold text-slate-500 tracking-wider block mb-0.5">
                    {isPharmacy ? 'Dispensing Counter / Desk' : 'Consulting Practitioner'}
                  </span>
                  <div className="font-black text-slate-950 text-xs sm:text-sm">
                    {isPharmacy && (!invoice.doctorName || invoice.doctorName.toLowerCase().includes('abhishek') || invoice.doctorName.toLowerCase().includes('abhisek'))
                      ? 'Staff Pharmacist / OTC'
                      : (invoice.doctorName || (isPharmacy ? 'Staff Pharmacist' : '—'))}
                  </div>
                  <div className="text-slate-600 text-[10.5px]">
                    {isPharmacy ? 'Pharmacy Department · Outpatient Counter' : (invoice.doctorSpecialty || 'Clinical Specialist')}
                  </div>
                  <div className="text-slate-500 text-[10px] mt-0.5 font-medium">Payment Mode: <strong className="text-slate-800">{invoice.paymentMethod || 'Cash'}</strong></div>
                </div>
              </div>

              {/* Items Table Header with + Add Medicine button */}
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-black text-slate-600 tracking-wider">
                  Itemized Clinical Services &amp; Prescribed Medicines
                </span>
                {onUpdateInvoice && (
                  <div className="flex items-center gap-1.5 print:hidden print-hide">
                    <button
                      type="button"
                      onClick={() => setIsAddServiceOpen(true)}
                      className="text-[11px] font-bold text-white bg-[#087E80] hover:bg-[#066567] px-2 py-1 rounded-md transition-all flex items-center gap-1 shadow-2xs cursor-pointer"
                    >
                      <Stethoscope className="w-3 h-3" />
                      <span>+ Services</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddMedicineOpen(true)}
                      className="text-[11px] font-bold text-[#087E80] hover:text-white bg-teal-50 hover:bg-[#087E80] border border-teal-200 px-2 py-1 rounded-md transition-all flex items-center gap-1 shadow-2xs cursor-pointer"
                    >
                      <Pill className="w-3 h-3" />
                      <span>+ Medicine</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsDiscountModalOpen(true)}
                      className="text-[11px] font-bold text-emerald-700 hover:text-white bg-emerald-50 hover:bg-emerald-600 border border-emerald-300 px-2 py-1 rounded-md transition-all flex items-center gap-1 shadow-2xs cursor-pointer"
                      title="Add specific % discount on medicines"
                    >
                      <Percent className="w-3 h-3" />
                      <span>% Discount</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Items Table */}
              <div className="border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-900 font-black uppercase text-[9.5px] tracking-wider border-b border-slate-200">
                      <th className="py-2 px-2.5 w-8 text-center">#</th>
                      <th className="py-2 px-2.5">Item / Medicine Description</th>
                      <th className="py-2 px-2.5 text-center">Category</th>
                      <th className="py-2 px-2.5 text-center">Qty</th>
                      <th className="py-2 px-2.5 text-right">Unit Rate (₹)</th>
                      <th className="py-2 px-2.5 text-right">Disc (₹)</th>
                      <th className="py-2 px-2.5 text-right">Net Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[11px]">
                    {invoice.items && invoice.items.length > 0 ? (
                      invoice.items.map((item, idx) => {
                        const isMedicine = item.category === 'Medicines' || item.category === 'Pharmacy';
                        return (
                          <tr key={idx} className="hover:bg-slate-50/50">
                            <td className="py-2 px-2.5 text-center text-slate-400 font-mono text-[10px]">{idx + 1}</td>
                            <td className="py-2 px-2.5">
                              <div className="font-bold text-slate-900 flex items-center gap-1">
                                {isMedicine && (
                                  <Pill className="w-3 h-3 text-emerald-600 shrink-0" />
                                )}
                                <span>{item.description}</span>
                              </div>
                              {item.dosageInstructions && (
                                <div className="text-[9.5px] text-slate-500 italic mt-0.5">
                                  Dosage: {item.dosageInstructions}
                                </div>
                              )}
                              {item.batch_no && (
                                <div className="text-[9px] text-slate-400 font-mono mt-0.5">
                                  Batch: {item.batch_no}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-2.5 text-center">
                              {isMedicine ? (
                                <span className="inline-block px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  Medicine
                                </span>
                              ) : (
                                <span className="text-slate-600 font-medium text-[10px]">{item.category}</span>
                              )}
                            </td>
                            <td className="py-2 px-2.5 text-center font-bold text-slate-800">
                              {item.quantity} {item.unit_type ? item.unit_type : ''}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono text-slate-700">
                              ₹{Number(item.unitPrice).toFixed(2)}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono text-emerald-700">
                              {Number(item.discount || 0) > 0 ? `-₹${Number(item.discount).toFixed(2)}` : '—'}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono font-bold text-slate-950">
                              ₹{Number(item.total).toFixed(2)}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td className="py-2 px-2.5 text-center text-slate-400 font-mono text-[10px]">1</td>
                        <td className="py-2 px-2.5 font-bold text-slate-900">
                          {invoice.summaryService || 'Outpatient Consultation'}
                        </td>
                        <td className="py-2 px-2.5 text-center text-slate-500">{invoice.invoiceType}</td>
                        <td className="py-2 px-2.5 text-center font-bold text-slate-800">1</td>
                        <td className="py-2 px-2.5 text-right font-mono text-slate-700">
                          ₹{Number(invoice.total).toFixed(2)}
                        </td>
                        <td className="py-2 px-2.5 text-right text-slate-400">—</td>
                        <td className="py-2 px-2.5 text-right font-mono font-bold text-slate-950">
                          ₹{Number(invoice.total).toFixed(2)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Totals & Breakdown */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pt-2 border-t-2 border-slate-200">
                {/* Left: Payment Method & Notes */}
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="p-2 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-700 max-w-sm">
                    <div className="text-[10px] font-bold uppercase text-slate-500">Payment Settlement:</div>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {invoice.paymentMethod || (invoice.status === 'Paid' ? 'Cash at Counter' : 'Payment Pending')}
                      {invoice.transactionReference && (
                        <span className="text-slate-500 font-mono text-[10px] ml-1.5">
                          (Ref: {invoice.transactionReference})
                        </span>
                      )}
                    </div>
                  </div>

                  {layoutSettings.terms_note && (
                    <p className="text-[9.5px] text-slate-500 italic max-w-sm leading-tight">
                      {layoutSettings.terms_note}
                    </p>
                  )}
                </div>

                {/* Right: Summary Box & Authorized Signatory */}
                <div className="w-full sm:w-64 space-y-1.5 text-xs shrink-0">
                  <div className="bg-slate-50/70 p-2.5 rounded-lg border border-slate-200 space-y-1 font-mono">
                    <div className="flex justify-between text-slate-600 text-[11px]">
                      <span className="font-sans">Subtotal (Gross):</span>
                      <span className="font-semibold text-slate-900">
                        ₹{Number(invoice.subtotal || invoice.total).toFixed(2)}
                      </span>
                    </div>

                    {invoice.discount > 0 && (
                      <div className="flex justify-between text-emerald-700 text-[11px]">
                        <span className="font-sans">Total Discount:</span>
                        <span>- ₹{Number(invoice.discount).toFixed(2)}</span>
                      </div>
                    )}

                    {invoice.tax > 0 && (
                      <div className="flex justify-between text-slate-600 text-[11px]">
                        <span className="font-sans">Tax / GST:</span>
                        <span>+ ₹{Number(invoice.tax).toFixed(2)}</span>
                      </div>
                    )}

                    <div className="flex justify-between text-sm font-black text-slate-950 pt-1 border-t-2 border-slate-300">
                      <span className="font-sans text-xs uppercase tracking-wide">Net Payable:</span>
                      <span className="text-[#087E80] text-sm">
                        ₹{Number(invoice.total).toFixed(2)}
                      </span>
                    </div>

                    <div className="flex justify-between text-[11px] text-slate-700 pt-0.5 border-t border-slate-200">
                      <span className="font-sans">Amount Paid:</span>
                      <span className="font-bold text-emerald-700">
                        ₹{Number(invoice.amountPaid !== undefined ? invoice.amountPaid : invoice.total).toFixed(2)}
                      </span>
                    </div>

                    {invoice.balanceDue > 0 ? (
                      <div className="flex justify-between text-[11px] text-amber-800 font-bold">
                        <span className="font-sans">Balance Due:</span>
                        <span>₹{Number(invoice.balanceDue).toFixed(2)}</span>
                      </div>
                    ) : (
                      <div className="flex justify-between text-[10px] text-slate-500 font-medium">
                        <span className="font-sans">Balance Due:</span>
                        <span>₹0.00 (Cleared)</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 text-right">
                    <div className="inline-block border-t border-slate-800 w-44 text-center pt-1">
                      <span className="text-slate-800 block text-[9.5px] uppercase font-black tracking-wider">
                        Authorized Signatory
                      </span>
                      <span className="text-slate-600 font-serif italic text-[11px]">
                        {isPharmacy
                          ? `${layoutSettings.pharmacy_name || 'New Life Pharmacy'} Desk`
                          : `${layoutSettings.clinic_name || 'New Life Clinic'} Desk`}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Actions (Screen only) */}
          <div id="invoice-drawer-footer" className="p-3 sm:p-4 px-6 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0 print:hidden">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition-colors border border-slate-300 cursor-pointer"
            >
              Close
            </button>

            <div className="flex items-center gap-2">
              {(invoice.status === 'Pending' || invoice.status === 'Partially Paid') && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRecordPayment(invoice);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  Record Payment
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (onOpenReceipt) onOpenReceipt(invoice);
                }}
                className="px-4 py-2 text-xs font-semibold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Receipt className="w-3.5 h-3.5 text-emerald-800" />
                View Receipt
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="px-5 py-2 text-xs font-bold text-white bg-[#087E80] hover:bg-[#066567] rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Official Invoice
              </button>

              {onDeleteInvoice && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteInvoice(invoice);
                  }}
                  className="px-3.5 py-2 text-xs font-bold text-rose-700 hover:text-white bg-rose-50 hover:bg-rose-600 border border-rose-300 rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Delete Invoice and restore medicine stock"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Select Service Modal */}
      <SelectServiceModal
        isOpen={isAddServiceOpen}
        onClose={() => setIsAddServiceOpen(false)}
        onAddService={handleAddServiceToBill}
      />

      {/* Select Medicine Modal */}
      <SelectMedicineModal
        isOpen={isAddMedicineOpen}
        onClose={() => setIsAddMedicineOpen(false)}
        onAddMedicine={handleAddMedicineToBill}
      />

      {/* Medicine Discount Modal */}
      <MedicineDiscountModal
        isOpen={isDiscountModalOpen}
        onClose={() => setIsDiscountModalOpen(false)}
        medicineItems={(invoice.items || []).filter(
          (it) => it.category === 'Medicines' || it.category === 'Pharmacy'
        )}
        onApplyDiscount={handleApplyMedicineDiscount}
      />
    </div>
  );

  return createPortal(drawerContent, document.body);
}
