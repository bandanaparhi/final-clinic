'use client';

import React from 'react';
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
}) {
  const [isAddMedicineOpen, setIsAddMedicineOpen] = React.useState(false);
  const [isAddServiceOpen, setIsAddServiceOpen] = React.useState(false);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = React.useState(false);
  const [layoutSettings, setLayoutSettings] = React.useState(DEFAULT_INVOICE_LAYOUT);

  React.useEffect(() => {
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

  if (!isOpen || !invoice) return null;

  const isPharmacy =
    (invoice.invoiceType || invoice.type || '').toLowerCase() === 'pharmacy' ||
    (invoice.category || '').toLowerCase() === 'pharmacy' ||
    String(invoice.invoiceNumber || invoice.id || '').startsWith('DSP-') ||
    (invoice.summaryService || '').toLowerCase().includes('pharmacy') ||
    (invoice.summaryService || '').toLowerCase().includes('medicine') ||
    (Array.isArray(invoice.items) && invoice.items.length > 0 && invoice.items.some((it) => (it.category || '').toLowerCase() === 'medicines' || (it.category || '').toLowerCase() === 'pharmacy'));

  const handlePrint = () => {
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

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className="w-screen max-w-full sm:max-w-2xl bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-14 px-4 sm:px-6 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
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
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Printable Invoice Container */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-4 sm:space-y-6 bg-slate-50/30 print:p-0 print:bg-white">
            <div className="bg-white p-4 sm:p-6 rounded-xl border border-slate-200/90 shadow-xs space-y-5 sm:space-y-6 print:border-none print:shadow-none">
              {/* Clinic Branding Header */}
              <div className="flex justify-between items-start pb-5 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2.5">
                    <img
                      src={layoutSettings.logo_url || "/logo.png"}
                      alt={isPharmacy ? (layoutSettings.pharmacy_name || "New Life Pharmacy") : (layoutSettings.clinic_name || "Clinic Logo")}
                      className="w-9 h-9 rounded-full object-cover shrink-0 border border-amber-400 shadow-2xs"
                    />
                    <div>
                      <span className="text-base font-black text-slate-900 tracking-tight block leading-tight">
                        {isPharmacy ? (layoutSettings.pharmacy_name || 'New Life Pharmacy') : (layoutSettings.clinic_name || 'Dr. Abhisek Anand')}
                      </span>
                      <span className="text-[11px] font-bold text-[#087E80] block">
                        {isPharmacy
                          ? (layoutSettings.pharmacy_heading || 'New Life Clinic · Pharmacy & Dispensary')
                          : (layoutSettings.clinic_subheading || 'New Life Clinic · Pediatric Surgery')}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {isPharmacy
                      ? (layoutSettings.pharmacy_subtitle || 'Speciality Pharmacy & Outpatient Prescription Dispensary')
                      : (layoutSettings.clinic_subtitle || 'Speciality Dermatology, Trichology & Family Care')}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {layoutSettings.address || '14/B, Healthcare Boulevard, Sector 4, New Delhi - 110001'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Phone: {layoutSettings.phone || '+91 (800) 246-CLINIC'} • DL: {layoutSettings.dl_number || 'DL-DL2026-9988'} • GSTIN: {layoutSettings.gstin || '07AAAAA0000A1Z5'}
                  </p>
                </div>

                <div className="text-right">
                  <div className="text-lg font-bold text-slate-900 font-mono">
                    {invoice.invoiceNumber}
                  </div>
                  <div className="mt-1">{getStatusBadge(invoice.status)}</div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Date: <span className="text-slate-700 font-medium">{invoice.date}</span>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Due: <span className="text-slate-700 font-medium">{invoice.dueDate}</span>
                  </p>
                </div>
              </div>

              {/* Patient & Doctor Meta */}
              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
                    Bill To (Patient)
                  </span>
                  <div className="font-bold text-slate-900 text-sm">{invoice.patientName}</div>
                  <div className="text-slate-500 font-mono text-[11px] mt-0.5">UHID: {invoice.patientId}</div>
                  <div className="text-slate-500 text-[11px]">{invoice.patientPhone}</div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
                    {isPharmacy ? 'Dispensing Practitioner / Counter' : 'Consulting Practitioner'}
                  </span>
                  <div className="font-bold text-slate-900">
                    {isPharmacy && (!invoice.doctorName || invoice.doctorName.toLowerCase().includes('abhishek') || invoice.doctorName.toLowerCase().includes('abhisek'))
                      ? 'Staff Pharmacist / OTC'
                      : (invoice.doctorName || (isPharmacy ? 'Staff Pharmacist' : '—'))}
                  </div>
                  <div className="text-slate-500 text-[11px]">
                    {isPharmacy ? 'Pharmacy Department · Outpatient Counter' : (invoice.doctorSpecialty || 'Clinical Specialist')}
                  </div>
                  <div className="text-slate-400 text-[11px] mt-0.5">Type: {invoice.invoiceType}</div>
                </div>
              </div>

              {/* Items Table Header with + Add Medicine button */}
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase font-bold text-slate-500 tracking-wider">
                  Itemized Bill &amp; Prescribed Medicines
                </span>
                {onUpdateInvoice && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddServiceOpen(true)}
                      className="text-xs font-bold text-white bg-[#087E80] hover:bg-[#066567] px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 shadow-xs"
                    >
                      <Stethoscope className="w-3.5 h-3.5" />
                      <span>+ Add Services to Bill</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddMedicineOpen(true)}
                      className="text-xs font-bold text-[#087E80] hover:text-white bg-teal-50 hover:bg-[#087E80] border border-teal-200 px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 shadow-2xs"
                    >
                      <Pill className="w-3.5 h-3.5" />
                      <span>+ Add Medicine to Bill</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsDiscountModalOpen(true)}
                      className="text-xs font-bold text-emerald-700 hover:text-white bg-emerald-50 hover:bg-emerald-600 border border-emerald-300 px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 shadow-2xs"
                      title="Add specific % discount on medicines"
                    >
                      <Percent className="w-3.5 h-3.5" />
                      <span>% Medicine Discount</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Items Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 font-semibold uppercase text-[10px] border-b border-slate-200">
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Item / Service Description</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3 text-center">Qty</th>
                      <th className="py-2.5 px-3 text-right">Unit Price</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoice.items && invoice.items.length > 0 ? (
                      invoice.items.map((item, idx) => {
                        const isMedicine = item.category === 'Medicines' || item.category === 'Pharmacy';
                        return (
                          <tr key={idx} className="hover:bg-slate-50/50">
                            <td className="py-3 px-3 text-slate-400 font-mono">{idx + 1}</td>
                            <td className="py-3 px-3">
                              <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                                {isMedicine && (
                                  <Pill className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                )}
                                <span>{item.description}</span>
                              </div>
                              {item.dosageInstructions && (
                                <div className="text-[10px] text-slate-400 mt-0.5">
                                  Dosage: {item.dosageInstructions}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              {isMedicine ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-[#087E80] border border-teal-200">
                                  Medicine
                                </span>
                              ) : (
                                <span className="text-slate-500">{item.category}</span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-center font-medium text-slate-700">
                              {item.quantity}
                            </td>
                            <td className="py-3 px-3 text-right text-slate-600">
                              ₹{Number(item.unitPrice).toFixed(2)}
                            </td>
                            <td className="py-3 px-3 text-right font-bold text-slate-900">
                              <div>₹{Number(item.total).toFixed(2)}</div>
                              {item.discount > 0 && (
                                <div className="text-[10px] text-emerald-600 font-semibold font-sans">
                                  {item.discountPercent}% off (-₹{Number(item.discount).toFixed(2)})
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td className="py-3 px-3 text-slate-400 font-mono">1</td>
                        <td className="py-3 px-3 font-semibold text-slate-800">
                          {invoice.summaryService || 'Outpatient Consultation'}
                        </td>
                        <td className="py-3 px-3 text-slate-500">{invoice.invoiceType}</td>
                        <td className="py-3 px-3 text-center font-medium text-slate-700">1</td>
                        <td className="py-3 px-3 text-right text-slate-600">
                          ₹{Number(invoice.total).toFixed(2)}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-slate-900">
                          ₹{Number(invoice.total).toFixed(2)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Totals & Breakdown */}
              <div className="flex justify-end pt-2 border-t border-slate-200">
                <div className="w-64 space-y-2 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-semibold text-slate-800">
                      ₹{Number(invoice.subtotal || invoice.total).toFixed(2)}
                    </span>
                  </div>

                  {invoice.discount > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Discount</span>
                      <span>- ₹{Number(invoice.discount).toFixed(2)}</span>
                    </div>
                  )}

                  {invoice.tax > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Tax / GST</span>
                      <span className="font-semibold text-slate-800">
                        ₹{Number(invoice.tax).toFixed(2)}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                    <span>Grand Total</span>
                    <span className="text-[#087E80] text-base">
                      ₹{Number(invoice.total).toFixed(2)}
                    </span>
                  </div>

                  <div className="flex justify-between text-xs text-slate-600 pt-1">
                    <span>Amount Paid</span>
                    <span className="font-semibold text-emerald-700">
                      ₹{Number(invoice.amountPaid !== undefined ? invoice.amountPaid : invoice.total).toFixed(2)}
                    </span>
                  </div>

                  {invoice.balanceDue > 0 && (
                    <div className="flex justify-between text-xs text-amber-700 font-bold">
                      <span>Balance Due</span>
                      <span>₹{Number(invoice.balanceDue).toFixed(2)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Payment Settlement Information */}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 text-xs text-slate-600 flex items-center justify-between">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    Payment Method
                  </span>
                  <span className="font-semibold text-slate-800">
                    {invoice.paymentMethod || (invoice.status === 'Paid' ? 'Cash at Counter' : 'Payment Pending')}
                  </span>
                  {invoice.transactionReference && (
                    <span className="text-slate-400 font-mono text-[11px] ml-2">
                      (Ref: {invoice.transactionReference})
                    </span>
                  )}
                </div>

                <div className="text-right">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    Authorized Signatory
                  </span>
                  <span className="text-slate-700 font-serif italic text-xs">
                    {isPharmacy
                      ? `${layoutSettings.pharmacy_name || 'New Life Pharmacy'} Desk`
                      : `${layoutSettings.clinic_name || 'New Life Clinic'} Desk`}
                  </span>
                </div>
              </div>

              {layoutSettings.terms_note && (
                <div className="pt-2 text-center text-[10px] text-slate-400 italic">
                  {layoutSettings.terms_note}
                </div>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-4 px-6 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition-colors border border-slate-300"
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
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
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
                className="px-5 py-2 text-xs font-semibold text-white bg-[#087E80] hover:bg-[#066567] rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Invoice
              </button>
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
}
