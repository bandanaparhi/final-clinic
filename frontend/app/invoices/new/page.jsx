'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  Clock,
  User,
  Phone,
  Stethoscope,
  FileText,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Pill,
  Sparkles,
  Percent,
  Receipt,
  CreditCard,
  Building,
  QrCode,
  Banknote,
  Tag,
  ShieldCheck,
  Check,
} from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { getPatients, getDoctors, getInvoices, createInvoice } from '@/services/api';
import SelectMedicineModal from '@/components/billing/SelectMedicineModal';
import SelectServiceModal from '@/components/billing/SelectServiceModal';
import MedicineDiscountModal from '@/components/billing/MedicineDiscountModal';

function NewInvoiceForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const queryPatientId = searchParams?.get('patientId') || searchParams?.get('patient');
  const queryDoctorId = searchParams?.get('doctorId') || searchParams?.get('doctor');
  const queryType = searchParams?.get('type') || 'Consultation';

  // Live database data
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Modals state
  const [isMedicineModalOpen, setIsMedicineModalOpen] = useState(false);
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);

  // Form State
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState(() => {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  });
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [invoiceType, setInvoiceType] = useState(() => queryType || 'Consultation');

  // Patient & Doctor
  const [patientId, setPatientId] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [doctorSpecialty, setDoctorSpecialty] = useState('');

  // Line items
  const [items, setItems] = useState([
    {
      id: 1,
      description: 'General Consultation (OPD)',
      category: 'Consultation',
      quantity: 1,
      unitPrice: 500,
      discount: 0,
      discountPercent: 0,
      total: 500,
    },
  ]);

  // Tax & Totals
  const [taxPercentage, setTaxPercentage] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState('Paid');
  const [amountPaid, setAmountPaid] = useState(500);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [transactionReference, setTransactionReference] = useState('');
  const [notes, setNotes] = useState('');

  const [errors, setErrors] = useState({});

  // Load live patients, doctors, and compute next sequential invoice number from database
  useEffect(() => {
    let isMounted = true;
    Promise.all([getPatients(), getDoctors(), getInvoices()])
      .then(([pts, docs, invs]) => {
        if (!isMounted) return;

        const ptsList = Array.isArray(pts) ? pts : [];
        const docsList = Array.isArray(docs) ? docs : [];
        const invsList = Array.isArray(invs) ? invs : [];

        setPatients(ptsList);
        setDoctors(docsList);

        // Derive next sequential invoice number (e.g. INV-2026-1008)
        let maxSeq = 1000;
        invsList.forEach((inv) => {
          const match = (inv.invoiceNumber || inv.id || '').match(/\d+/g);
          if (match) {
            const num = parseInt(match[match.length - 1], 10);
            if (!isNaN(num) && num > maxSeq) maxSeq = num;
          }
        });
        const nextInvoiceNo = `INV-2026-${maxSeq + 1}`;
        setInvoiceNumber(nextInvoiceNo);

        // Preselect patient if matched or default to first
        if (ptsList.length > 0) {
          const matchedPatient = queryPatientId
            ? ptsList.find((p) => p.id === queryPatientId)
            : ptsList[0];
          const selectedPt = matchedPatient || ptsList[0];
          setPatientId(selectedPt.id);
          setPatientName(selectedPt.name);
          setPatientPhone(selectedPt.phone || selectedPt.mobile || '');
        }

        // Preselect doctor if matched or default to first
        if (docsList.length > 0) {
          const matchedDoc = queryDoctorId
            ? docsList.find((d) => d.id === queryDoctorId)
            : docsList[0];
          const selectedDoc = matchedDoc || docsList[0];
          setDoctorId(selectedDoc.id);
          setDoctorName(selectedDoc.name);
          setDoctorSpecialty(selectedDoc.specialization || 'General OPD');
        }

        // If queryType was pharmacy, adjust default item
        if (queryType === 'Pharmacy') {
          setInvoiceType('Pharmacy');
          setItems([
            {
              id: 1,
              description: 'Prescription Medicines Dispensed',
              category: 'Medicines',
              quantity: 1,
              unitPrice: 250,
              discount: 0,
              discountPercent: 0,
              total: 250,
            },
          ]);
          setAmountPaid(250);
        }
      })
      .catch((err) => {
        console.error('Failed to load clinic billing dependencies:', err);
        setErrorMessage('Failed to connect to database for patients and doctors.');
      })
      .finally(() => {
        if (isMounted) setIsLoadingData(false);
      });

    return () => {
      isMounted = false;
    };
  }, [queryPatientId, queryDoctorId, queryType]);

  // Handle Patient Change
  const handlePatientSelect = (e) => {
    const pId = e.target.value;
    setPatientId(pId);
    const client = patients.find((p) => p.id === pId);
    if (client) {
      setPatientName(client.name);
      setPatientPhone(client.phone || client.mobile || '');
    }
  };

  // Handle Doctor Change
  const handleDoctorSelect = (e) => {
    const dId = e.target.value;
    setDoctorId(dId);
    const doc = doctors.find((d) => d.id === dId);
    if (doc) {
      setDoctorName(doc.name);
      setDoctorSpecialty(doc.specialization || 'General OPD');
    }
  };

  // Line Item Handlers
  const handleAddItem = () => {
    const newItem = {
      id: Date.now(),
      description: 'Clinical Service / Procedure',
      category: 'Consultation',
      quantity: 1,
      unitPrice: 500,
      discount: 0,
      discountPercent: 0,
      total: 500,
    };
    setItems((prev) => [...prev, newItem]);
  };

  const handleAddMedicineItem = (medicineItem) => {
    setItems((prev) => {
      // If there's an empty or generic consultation item with no description, we can append cleanly
      return [...prev, medicineItem];
    });
  };

  const handleAddServiceItem = (serviceItem) => {
    setItems((prev) => [...prev, serviceItem]);
  };

  const handleRemoveItem = (id) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleItemChange = (id, field, value) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const updated = { ...item, [field]: value };
          const qty = Number(field === 'quantity' ? value : updated.quantity) || 0;
          const price = Number(field === 'unitPrice' ? value : updated.unitPrice) || 0;
          let disc = Number(field === 'discount' ? value : updated.discount) || 0;

          if (field === 'discountPercent') {
            const pct = Math.max(0, Math.min(100, Number(value) || 0));
            disc = Math.round((qty * price * pct) / 100);
            updated.discountPercent = pct;
            updated.discount = disc;
          } else if (field === 'discount') {
            updated.discount = disc;
            updated.discountPercent = qty * price > 0 ? Math.round((disc / (qty * price)) * 100) : 0;
          } else if (updated.discountPercent !== undefined && updated.discountPercent > 0) {
            disc = Math.round((qty * price * Number(updated.discountPercent)) / 100);
            updated.discount = disc;
          }

          updated.total = Math.max(0, qty * price - disc);
          return updated;
        }
        return item;
      })
    );
  };

  const handleApplyMedicineDiscount = (percent, targetScope) => {
    setItems((prev) =>
      prev.map((item) => {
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
      })
    );
  };

  // Quick preset medicines
  const quickPrescribeMedicine = (name, strength, form, price) => {
    const newItem = {
      id: Date.now(),
      description: `${name} ${strength} (${form})`,
      category: 'Medicines',
      quantity: 1,
      unitPrice: price,
      discount: 0,
      discountPercent: 0,
      total: price,
      dosageInstructions: 'As directed by physician',
    };
    handleAddMedicineItem(newItem);
  };

  // Financial Calculations
  const subtotal = useMemo(() => {
    return items.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0), 0);
  }, [items]);

  const totalDiscount = useMemo(() => {
    return items.reduce((sum, item) => sum + (Number(item.discount) || 0), 0);
  }, [items]);

  const taxAmount = useMemo(() => {
    const taxable = Math.max(0, subtotal - totalDiscount);
    return Math.round((taxable * (Number(taxPercentage) || 0)) / 100);
  }, [subtotal, totalDiscount, taxPercentage]);

  const grandTotal = useMemo(() => {
    return Math.max(0, subtotal - totalDiscount + taxAmount);
  }, [subtotal, totalDiscount, taxAmount]);

  // Keep amountPaid in sync when status is Paid
  useEffect(() => {
    if (paymentStatus === 'Paid') {
      setAmountPaid(grandTotal);
    } else if (paymentStatus === 'Pending') {
      setAmountPaid(0);
    }
  }, [grandTotal, paymentStatus]);

  const balanceDue = useMemo(() => {
    return Math.max(0, grandTotal - (Number(amountPaid) || 0));
  }, [grandTotal, amountPaid]);

  // Validation
  const validate = () => {
    const newErrors = {};
    if (!patientName.trim()) newErrors.patientName = 'Patient full name is required';
    if (!invoiceNumber.trim()) newErrors.invoiceNumber = 'Invoice number is required';
    if (items.length === 0) newErrors.items = 'At least one line item is required';

    for (const item of items) {
      if (!item.description.trim()) {
        newErrors.items = 'Every line item must have a description';
        break;
      }
      if (Number(item.quantity) <= 0) {
        newErrors.items = 'Item quantity must be greater than 0';
        break;
      }
      if (Number(item.unitPrice) < 0) {
        newErrors.items = 'Item unit price cannot be negative';
        break;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Submit Handler: Saves permanently in PostgreSQL database
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!validate()) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsSubmitting(true);

    const firstItem = items[0];
    const summaryService = firstItem ? firstItem.description : 'Clinical Services';
    const otherItemCount = items.length - 1;
    const summaryItems = otherItemCount > 0 ? `${otherItemCount} additional item${otherItemCount > 1 ? 's' : ''}` : '';

    const payload = {
      invoiceNumber: invoiceNumber.trim(),
      patientId: patientId || undefined,
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim() || undefined,
      doctorId: doctorId || undefined,
      doctorName: doctorName.trim() || 'Dr. jiyu',
      doctorSpecialty: doctorSpecialty || 'General OPD',
      date: date,
      time: time || '10:30 AM',
      dueDate: dueDate || date,
      invoiceType: invoiceType,
      items: items,
      summaryService,
      summaryItems,
      subtotal: subtotal,
      discount: totalDiscount,
      taxPercentage: Number(taxPercentage) || 0,
      tax: taxAmount,
      total: grandTotal,
      amountPaid: Number(amountPaid) || 0,
      balanceDue: balanceDue,
      status: paymentStatus,
      paymentMethod: paymentMethod,
      transactionReference: transactionReference.trim() || undefined,
      notes: notes.trim() || undefined,
    };

    try {
      const created = await createInvoice(payload);
      setSuccessMessage(
        `Invoice ${created.invoiceNumber || created.id} successfully generated and recorded in PostgreSQL!`
      );
      setTimeout(() => {
        router.push('/billing');
      }, 1500);
    } catch (err) {
      console.error('Failed to create invoice in database:', err);
      setErrorMessage(err.message || 'Failed to save invoice to database.');
      setIsSubmitting(false);
    }
  };

  const invoiceTypeOptions = [
    'Consultation',
    'Pharmacy',
    'Dermatology Procedure',
    'Diagnostic',
    'Package',
  ];

  const paymentMethodOptions = [
    { label: 'UPI / QR Code', value: 'UPI', icon: QrCode },
    { label: 'Cash', value: 'Cash', icon: Banknote },
    { label: 'Debit / Credit Card', value: 'Card', icon: CreditCard },
    { label: 'Net Banking', value: 'Net Banking', icon: Building },
    { label: 'Insurance / TPA', value: 'Insurance', icon: ShieldCheck },
  ];

  return (
    <DashboardLayout
      title="Create New Invoice"
      subtitle="Generate itemized clinical OPD bills, prescribe medicines, and record payment collections in PostgreSQL."
      searchPlaceholder="Search patients by name, mobile or UHID..."
      actionButton={
        <Link
          href="/billing"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors shadow-2xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Billing</span>
        </Link>
      }
    >
      <div className="w-full min-w-0 max-w-[1200px] mx-auto space-y-5">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Link href="/billing" className="hover:text-slate-800 transition-colors">
              Billing &amp; Invoices
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-800">Create Invoice</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-[#087E80] border border-teal-200">
              <span className="w-1.5 h-1.5 rounded-full bg-[#087E80] animate-pulse" />
              Direct PostgreSQL Sync
            </span>
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2.5 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <p className="font-medium">{errorMessage}</p>
          </div>
        )}

        {/* Success Alert */}
        {successMessage && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2.5 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <p className="font-medium">{successMessage}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Card 1: Bill Header & Meta Information */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                  <Receipt className="w-4 h-4" />
                </div>
                <span>Invoice Metadata &amp; Clinic Classification</span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                Auto-assigned sequential serial
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Invoice Number */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Invoice Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="e.g. INV-2026-1008"
                  className="w-full text-xs font-mono font-bold px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all"
                  required
                />
              </div>

              {/* Invoice Type */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Invoice Type
                </label>
                <select
                  value={invoiceType}
                  onChange={(e) => setInvoiceType(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all"
                >
                  {invoiceTypeOptions.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              {/* Invoice Date */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Invoice Date
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full text-xs pl-8 pr-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all"
                  />
                </div>
              </div>

              {/* Due Date */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Due Date
                </label>
                <div className="relative">
                  <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full text-xs pl-8 pr-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Patient & Doctor Assignment */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                  <User className="w-4 h-4" />
                </div>
                <span>Patient &amp; Attending Doctor Details</span>
              </div>
              <span className="text-[11px] text-slate-400">
                Linked directly to hospital UHID &amp; staff registry
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Patient Selection */}
              <div className="space-y-3 p-4 rounded-xl bg-slate-50/60 border border-slate-200/70">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#087E80]" />
                    <span>Select Patient</span>
                    <span className="text-rose-500">*</span>
                  </label>
                  {patientId && (
                    <span className="text-[11px] font-mono text-teal-700 bg-teal-100/70 px-2 py-0.5 rounded">
                      {patientId}
                    </span>
                  )}
                </div>

                {isLoadingData ? (
                  <div className="flex items-center gap-2 text-xs text-slate-400 py-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#087E80]" />
                    <span>Loading registered clinic patients...</span>
                  </div>
                ) : (
                  <select
                    value={patientId}
                    onChange={handlePatientSelect}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all"
                  >
                    <option value="">-- Choose Existing Patient or Enter Name Below --</option>
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · ({p.id}) {p.mobile ? `· ${p.mobile}` : ''}
                      </option>
                    ))}
                  </select>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Patient Full Name
                    </label>
                    <input
                      type="text"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      placeholder="e.g. Ramesh Chandra"
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Mobile Number (Optional)
                    </label>
                    <input
                      type="tel"
                      value={patientPhone}
                      onChange={(e) => setPatientPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                </div>
              </div>

              {/* Doctor Selection */}
              <div className="space-y-3 p-4 rounded-xl bg-slate-50/60 border border-slate-200/70">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <Stethoscope className="w-3.5 h-3.5 text-[#087E80]" />
                    <span>Attending / Prescribing Doctor</span>
                  </label>
                  {doctorSpecialty && (
                    <span className="text-[11px] text-slate-500 bg-slate-200/70 px-2 py-0.5 rounded">
                      {doctorSpecialty}
                    </span>
                  )}
                </div>

                {isLoadingData ? (
                  <div className="flex items-center gap-2 text-xs text-slate-400 py-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#087E80]" />
                    <span>Loading consulting doctors...</span>
                  </div>
                ) : (
                  <select
                    value={doctorId}
                    onChange={handleDoctorSelect}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all"
                  >
                    <option value="">-- Select Consulting Doctor --</option>
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.specialization || 'General OPD'})
                      </option>
                    ))}
                  </select>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Doctor Name
                    </label>
                    <input
                      type="text"
                      value={doctorName}
                      onChange={(e) => setDoctorName(e.target.value)}
                      placeholder="e.g. Dr. jiyu"
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Specialization
                    </label>
                    <input
                      type="text"
                      value={doctorSpecialty}
                      onChange={(e) => setDoctorSpecialty(e.target.value)}
                      placeholder="e.g. Dermatology"
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Itemized Line Items Table */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                  <FileText className="w-4 h-4" />
                </div>
                <span>Itemized Clinical Services &amp; Medicines</span>
                <span className="text-xs text-slate-400 font-normal">
                  ({items.length} item{items.length === 1 ? '' : 's'})
                </span>
              </div>

              {/* Action Buttons: Add Service, Add Medicine, Apply Discount */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsServiceModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-[#087E80] border border-teal-200 rounded-lg text-xs font-semibold transition-colors"
                >
                  <Stethoscope className="w-3.5 h-3.5" />
                  <span>+ Add Clinical Service</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsMedicineModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors"
                >
                  <Pill className="w-3.5 h-3.5" />
                  <span>+ Add Pharmacy Medicine</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsDiscountModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-xs font-semibold transition-colors"
                >
                  <Percent className="w-3.5 h-3.5" />
                  <span>% Medicine Discount</span>
                </button>

                <button
                  type="button"
                  onClick={handleAddItem}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Custom Item</span>
                </button>
              </div>
            </div>

            {/* Quick Prescription Presets */}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-500">
              <span className="font-medium text-slate-700 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-500" />
                Quick Presets:
              </span>
              <button
                type="button"
                onClick={() => quickPrescribeMedicine('Paracetamol', '500mg', 'Tablet', 30)}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-md text-[11px] font-medium text-slate-700 transition-colors"
              >
                + Paracetamol 500mg (₹30)
              </button>
              <button
                type="button"
                onClick={() => quickPrescribeMedicine('Cetirizine', '10mg', 'Tablet', 45)}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-md text-[11px] font-medium text-slate-700 transition-colors"
              >
                + Cetirizine 10mg (₹45)
              </button>
              <button
                type="button"
                onClick={() => quickPrescribeMedicine('Amoxicillin', '500mg', 'Capsule', 120)}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-md text-[11px] font-medium text-slate-700 transition-colors"
              >
                + Amoxicillin 500mg (₹120)
              </button>
              <button
                type="button"
                onClick={() => quickPrescribeMedicine('Vitamin C + Zinc', '500mg', 'Chewable', 85)}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-md text-[11px] font-medium text-slate-700 transition-colors"
              >
                + Vit C + Zinc (₹85)
              </button>
            </div>

            {errors.items && (
              <p className="text-xs text-rose-600 font-medium">{errors.items}</p>
            )}

            {/* Line Items Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full min-w-[700px] text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
                    <th className="py-2.5 px-3 w-10 text-center">#</th>
                    <th className="py-2.5 px-3">Description &amp; Details</th>
                    <th className="py-2.5 px-3 w-32">Category</th>
                    <th className="py-2.5 px-3 w-20 text-center">Qty</th>
                    <th className="py-2.5 px-3 w-28 text-right">Unit Price (₹)</th>
                    <th className="py-2.5 px-3 w-24 text-right">Disc (%)</th>
                    <th className="py-2.5 px-3 w-28 text-right">Line Total (₹)</th>
                    <th className="py-2.5 px-3 w-12 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3 text-center text-slate-400 font-mono">
                        {idx + 1}
                      </td>

                      {/* Description */}
                      <td className="py-3 px-3">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                          placeholder="e.g. Skin Biopsy / Paracetamol 500mg"
                          className="w-full text-xs px-2.5 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                          required
                        />
                        {item.dosageInstructions && (
                          <div className="text-[10px] text-slate-400 mt-1 pl-1">
                            Dosage: {item.dosageInstructions}
                          </div>
                        )}
                      </td>

                      {/* Category */}
                      <td className="py-3 px-3">
                        <select
                          value={item.category || 'Consultation'}
                          onChange={(e) => handleItemChange(item.id, 'category', e.target.value)}
                          className="w-full text-xs px-2 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:border-[#087E80]"
                        >
                          <option value="Consultation">Consultation</option>
                          <option value="Medicines">Medicines</option>
                          <option value="Procedures">Procedures</option>
                          <option value="Diagnostics">Diagnostics</option>
                          <option value="Consumables">Consumables</option>
                        </select>
                      </td>

                      {/* Quantity */}
                      <td className="py-3 px-3 text-center">
                        <input
                          type="number"
                          min="1"
                          max="999"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(item.id, 'quantity', e.target.value)}
                          className="w-16 text-center text-xs px-2 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:border-[#087E80]"
                          required
                        />
                      </td>

                      {/* Unit Price */}
                      <td className="py-3 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={item.unitPrice}
                          onChange={(e) => handleItemChange(item.id, 'unitPrice', e.target.value)}
                          className="w-24 text-right text-xs px-2 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:border-[#087E80]"
                          required
                        />
                      </td>

                      {/* Discount % */}
                      <td className="py-3 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={item.discountPercent !== undefined ? item.discountPercent : 0}
                          onChange={(e) => handleItemChange(item.id, 'discountPercent', e.target.value)}
                          placeholder="0"
                          className="w-16 text-right text-xs px-2 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:border-[#087E80]"
                        />
                      </td>

                      {/* Total */}
                      <td className="py-3 px-3 text-right font-bold text-slate-800 font-mono">
                        ₹{(item.total || 0).toLocaleString('en-IN')}
                      </td>

                      {/* Delete */}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          disabled={items.length <= 1}
                          className="p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors rounded"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Card 4: Billing Summary & Payment Ledger */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left side: Notes & Payment Method Details */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-card space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 pb-3 border-b border-slate-100">
                <CreditCard className="w-4 h-4 text-[#087E80]" />
                <span>Payment Settlement &amp; Transaction Details</span>
              </div>

              {/* Payment Status Toggle */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Payment Status
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {['Paid', 'Partially Paid', 'Pending'].map((st) => {
                    const isSelected = paymentStatus === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setPaymentStatus(st)}
                        className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all flex items-center justify-center gap-1.5 ${
                          isSelected
                            ? st === 'Paid'
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800 shadow-2xs'
                              : st === 'Partially Paid'
                              ? 'bg-blue-50 border-blue-300 text-blue-800 shadow-2xs'
                              : 'bg-amber-50 border-amber-300 text-amber-800 shadow-2xs'
                            : 'bg-slate-50/70 border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                        <span>{st}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Payment Mode */}
              {paymentStatus !== 'Pending' && (
                <div className="space-y-3 pt-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Payment Method
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {paymentMethodOptions.map((opt) => {
                      const IconComp = opt.icon;
                      const isSelected = paymentMethod === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setPaymentMethod(opt.value)}
                          className={`p-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 transition-all ${
                            isSelected
                              ? 'border-[#087E80] bg-teal-50/80 text-[#087E80] font-semibold shadow-2xs'
                              : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <IconComp className="w-4 h-4 shrink-0" />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Transaction Reference / UTR */}
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Transaction Reference / UPI UTR / Card Auth Code (Optional)
                    </label>
                    <input
                      type="text"
                      value={transactionReference}
                      onChange={(e) => setTransactionReference(e.target.value)}
                      placeholder="e.g. UPI-1234567890 / POS-AUTH-987"
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80]"
                    />
                  </div>
                </div>
              )}

              {/* Notes */}
              <div className="pt-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Clinical / Billing Instructions (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Follow-up review scheduled in 10 days. Take medication after food."
                  className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                />
              </div>
            </div>

            {/* Right side: Calculation Breakdown Card */}
            <div className="lg:col-span-5 bg-gradient-to-br from-slate-50 to-teal-50/20 rounded-xl border border-teal-200/60 p-5 sm:p-6 shadow-card space-y-4">
              <div className="text-sm font-bold text-slate-900 pb-3 border-b border-slate-200/60 flex items-center justify-between">
                <span>Summary Breakdown</span>
                <span className="text-xs font-mono font-normal text-slate-500">
                  INR (₹)
                </span>
              </div>

              <div className="space-y-3 text-xs">
                {/* Subtotal */}
                <div className="flex items-center justify-between text-slate-600">
                  <span>Gross Subtotal:</span>
                  <span className="font-semibold text-slate-800 font-mono">
                    ₹{subtotal.toLocaleString('en-IN')}
                  </span>
                </div>

                {/* Total Discounts */}
                {totalDiscount > 0 && (
                  <div className="flex items-center justify-between text-emerald-700">
                    <span className="flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5" />
                      Total Item Discounts:
                    </span>
                    <span className="font-semibold font-mono">
                      -₹{totalDiscount.toLocaleString('en-IN')}
                    </span>
                  </div>
                )}

                {/* Tax / GST Selection */}
                <div className="pt-2 pb-2 border-t border-b border-slate-200/60 space-y-2">
                  <div className="flex items-center justify-between text-slate-700">
                    <span className="font-medium">GST / Applicable Tax:</span>
                    <span className="font-semibold font-mono text-slate-800">
                      ₹{taxAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {[0, 5, 12, 18].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setTaxPercentage(pct)}
                        className={`flex-1 py-1 text-center rounded text-[11px] font-semibold border transition-all ${
                          taxPercentage === pct
                            ? 'bg-[#087E80] text-white border-[#087E80]'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Grand Total */}
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-sm font-bold text-slate-900">
                    Net Grand Total:
                  </span>
                  <span className="text-xl font-extrabold text-[#087E80] font-mono">
                    ₹{grandTotal.toLocaleString('en-IN')}
                  </span>
                </div>

                {/* Amount Paid & Balance Due */}
                <div className="pt-3 border-t border-slate-200/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-medium text-slate-700">Amount Paid:</label>
                    <div className="w-32">
                      <input
                        type="number"
                        min="0"
                        max={grandTotal}
                        value={amountPaid}
                        onChange={(e) => setAmountPaid(Number(e.target.value) || 0)}
                        className="w-full text-right text-xs font-mono font-bold px-2 py-1.5 rounded border border-slate-200 bg-white focus:outline-none focus:border-[#087E80]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between font-semibold pt-1">
                    <span className={balanceDue > 0 ? 'text-amber-700' : 'text-slate-600'}>
                      Balance Due:
                    </span>
                    <span
                      className={`font-mono text-sm font-bold ${
                        balanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      ₹{balanceDue.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Form Action Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200">
            <Link
              href="/billing"
              className="px-4 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
            >
              Cancel &amp; Return
            </Link>

            <button
              type="submit"
              disabled={isSubmitting || isLoadingData}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-bold shadow-sm transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Recording in Database...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Save &amp; Generate Invoice</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Select Clinical Service Modal */}
      <SelectServiceModal
        isOpen={isServiceModalOpen}
        onClose={() => setIsServiceModalOpen(false)}
        onAddService={handleAddServiceItem}
      />

      {/* Select Pharmacy Medicine Modal */}
      <SelectMedicineModal
        isOpen={isMedicineModalOpen}
        onClose={() => setIsMedicineModalOpen(false)}
        onAddMedicine={handleAddMedicineItem}
      />

      {/* Medicine Discount Modal */}
      <MedicineDiscountModal
        isOpen={isDiscountModalOpen}
        onClose={() => setIsDiscountModalOpen(false)}
        medicineItems={items.filter(
          (it) => it.category === 'Medicines' || it.category === 'Pharmacy'
        )}
        onApplyDiscount={handleApplyMedicineDiscount}
      />
    </DashboardLayout>
  );
}

export default function NewInvoicePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 text-[#087E80] animate-spin" />
            <p className="text-xs text-slate-500 font-medium">Loading Clinical Invoice Billing...</p>
          </div>
        </div>
      }
    >
      <NewInvoiceForm />
    </Suspense>
  );
}
