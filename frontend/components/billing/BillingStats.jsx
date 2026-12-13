'use client';

import React from 'react';
import { Wallet, Stethoscope, Pill, Activity, ArrowUpRight, Banknote, QrCode, Receipt } from 'lucide-react';
import { useAuth } from '@/context/AppContext';

export default function BillingStats({
  invoices = [],
  analytics = null,
  isDoctor = false,
}) {
  const { user } = useAuth();
  const isReceptionist = (user?.role || '').toLowerCase() === 'receptionist';
  const isPharmacist = (user?.role || '').toLowerCase() === 'pharmacist';
  const isDoc = isDoctor || (user?.role || '').toLowerCase() === 'doctor';

  // Current month & year for fallback calculations
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  const todayStr = `${curYear}-${String(curMonth).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  // 1. Total Revenue in this month
  const totalRevenueMonth = analytics?.total_revenue_month !== undefined
    ? Number(analytics.total_revenue_month || 0)
    : invoices
        .filter((inv) => {
          if (inv.status !== 'Paid' && inv.status !== 'Partially Paid') return false;
          if (!inv.date) return true;
          try {
            const d = new Date(inv.date);
            if (!isNaN(d.getTime())) {
              return d.getFullYear() === curYear && (d.getMonth() + 1) === curMonth;
            }
          } catch (e) {}
          return true;
        })
        .reduce((sum, inv) => sum + (Number(inv.amountPaid ?? inv.total ?? 0)), 0);

  // 2. Total Doctors Revenue
  const doctorsRevenue = analytics?.doctors_revenue !== undefined
    ? Number(analytics.doctors_revenue || 0)
    : invoices
        .filter((inv) => inv.status === 'Paid' || inv.status === 'Partially Paid')
        .reduce((sum, inv) => {
          if (inv.items && Array.isArray(inv.items)) {
            const docSum = inv.items.reduce((s, it) => {
              const cat = String(it.category || '').toLowerCase();
              const desc = String(it.description || '').toLowerCase();
              if (
                cat.includes('consult') ||
                cat.includes('doctor') ||
                cat.includes('opd') ||
                desc.includes('consult') ||
                desc.includes('doctor')
              ) {
                return s + (Number(it.total) || (Number(it.unitPrice || it.unit_price || 0) * Number(it.quantity || 1)));
              }
              return s;
            }, 0);
            if (docSum > 0) return sum + docSum;
          }
          if (inv.invoiceType === 'Consultation' || inv.invoice_type === 'Consultation') {
            return sum + Number(inv.amountPaid ?? inv.total ?? 0);
          }
          return sum;
        }, 0);

  // 3. Medicine Revenue
  const medicineRevenue = analytics?.medicine_revenue !== undefined
    ? Number(analytics.medicine_revenue || 0)
    : invoices
        .filter((inv) => inv.status === 'Paid' || inv.status === 'Partially Paid')
        .reduce((sum, inv) => {
          if (inv.subtotalMedicines) return sum + Number(inv.subtotalMedicines);
          if (inv.subtotal_medicines) return sum + Number(inv.subtotal_medicines);
          if (inv.items && Array.isArray(inv.items)) {
            const medSum = inv.items.reduce((s, it) => {
              const cat = String(it.category || '').toLowerCase();
              if (cat.includes('med') || cat.includes('pharm')) {
                return s + (Number(it.total) || (Number(it.unitPrice || it.unit_price || 0) * Number(it.quantity || 1)));
              }
              return s;
            }, 0);
            if (medSum > 0) return sum + medSum;
          }
          if (inv.invoiceType === 'Pharmacy' || inv.invoice_type === 'Pharmacy') {
            return sum + Number(inv.amountPaid ?? inv.total ?? 0);
          }
          return sum;
        }, 0);

  // 4. Clinic Services Revenue
  const clinicServicesRevenue = analytics?.clinic_services_revenue !== undefined
    ? Number(analytics.clinic_services_revenue || 0)
    : invoices
        .filter((inv) => inv.status === 'Paid' || inv.status === 'Partially Paid')
        .reduce((sum, inv) => {
          if (
            inv.subtotalServices &&
            inv.invoiceType !== 'Consultation' &&
            inv.invoice_type !== 'Consultation'
          ) {
            return sum + Number(inv.subtotalServices);
          }
          if (
            inv.subtotal_services &&
            inv.invoiceType !== 'Consultation' &&
            inv.invoice_type !== 'Consultation'
          ) {
            return sum + Number(inv.subtotal_services);
          }
          if (inv.items && Array.isArray(inv.items)) {
            const srvSum = inv.items.reduce((s, it) => {
              const cat = String(it.category || '').toLowerCase();
              const desc = String(it.description || '').toLowerCase();
              if (
                !cat.includes('med') &&
                !cat.includes('pharm') &&
                !cat.includes('consult') &&
                !cat.includes('doctor') &&
                !desc.includes('consult') &&
                !desc.includes('doctor')
              ) {
                return s + (Number(it.total) || (Number(it.unitPrice || it.unit_price || 0) * Number(it.quantity || 1)));
              }
              return s;
            }, 0);
            if (srvSum > 0) return sum + srvSum;
          }
          if (['Procedure', 'Service'].includes(inv.invoiceType || inv.invoice_type)) {
            return sum + Number(inv.amountPaid ?? inv.total ?? 0);
          }
          return sum;
        }, 0);

  // 5. Medicine Profit Created (Procurement cost vs Selling price)
  // Only the server's figure (net sales ex-GST minus the batch cost recorded at sale). It is
  // absent while loading and for roles that may not see purchase costs: shown as "—", never estimated.
  const medicineProfit = analytics?.medicine_profit != null ? Number(analytics.medicine_profit) : null;
  const medicineProfitText = medicineProfit == null ? '—' : `₹${Math.round(medicineProfit).toLocaleString('en-IN')}`;

  // Cash & UPI Analytics calculations
  const cashReceivedToday = Number(
    analytics?.receptionist_cash_today ??
    analytics?.cash_received_today ??
    invoices
      .filter((inv) => {
        const isCash = (inv.paymentMethod || inv.payment_method || '').toLowerCase() === 'cash';
        return isCash && (inv.status === 'Paid' || (inv.amountPaid || 0) > 0) && inv.date === todayStr;
      })
      .reduce((sum, inv) => sum + Number(inv.amountPaid ?? inv.total ?? 0), 0)
  );

  const cashReceivedMonth = Number(
    analytics?.receptionist_cash_month ??
    analytics?.cash_received_month ??
    invoices
      .filter((inv) => {
        const isCash = (inv.paymentMethod || inv.payment_method || '').toLowerCase() === 'cash';
        return isCash && (inv.status === 'Paid' || (inv.amountPaid || 0) > 0);
      })
      .reduce((sum, inv) => sum + Number(inv.amountPaid ?? inv.total ?? 0), 0)
  );

  const cashReceivedCount = Number(
    analytics?.receptionist_cash_count ??
    analytics?.cash_received_count ??
    invoices.filter((inv) => {
      const isCash = (inv.paymentMethod || inv.payment_method || '').toLowerCase() === 'cash';
      return isCash && (inv.status === 'Paid' || (inv.amountPaid || 0) > 0) && inv.date === todayStr;
    }).length
  );

  const upiReceivedToday = Number(
    analytics?.receptionist_upi_today ??
    analytics?.upi_received_today ??
    invoices
      .filter((inv) => {
        const isUpi = (inv.paymentMethod || inv.payment_method || '').toLowerCase().includes('upi');
        return isUpi && (inv.status === 'Paid' || (inv.amountPaid || 0) > 0) && inv.date === todayStr;
      })
      .reduce((sum, inv) => sum + Number(inv.amountPaid ?? inv.total ?? 0), 0)
  );

  const upiReceivedMonth = Number(
    analytics?.receptionist_upi_month ??
    analytics?.upi_received_month ??
    invoices
      .filter((inv) => {
        const isUpi = (inv.paymentMethod || inv.payment_method || '').toLowerCase().includes('upi');
        return isUpi && (inv.status === 'Paid' || (inv.amountPaid || 0) > 0);
      })
      .reduce((sum, inv) => sum + Number(inv.amountPaid ?? inv.total ?? 0), 0)
  );

  const upiReceivedCount = Number(
    analytics?.receptionist_upi_count ??
    analytics?.upi_received_count ??
    invoices.filter((inv) => {
      const isUpi = (inv.paymentMethod || inv.payment_method || '').toLowerCase().includes('upi');
      return isUpi && (inv.status === 'Paid' || (inv.amountPaid || 0) > 0) && inv.date === todayStr;
    }).length
  );

  const receptionistName = analytics?.receptionist_name || 'Unattributed';

  if (isPharmacist) {
    const pharmCash = invoices
      .filter((inv) => {
        const mode = (inv.paymentMethod || inv.payment_method || inv.payment_mode || '').toLowerCase();
        return mode.includes('cash') && (inv.status === 'Paid' || (Number(inv.amountPaid) || 0) > 0);
      })
      .reduce((sum, inv) => sum + Number(inv.amountPaid ?? inv.total ?? 0), 0);

    const pharmUpi = invoices
      .filter((inv) => {
        const mode = (inv.paymentMethod || inv.payment_method || inv.payment_mode || '').toLowerCase();
        return mode.includes('upi') && (inv.status === 'Paid' || (Number(inv.amountPaid) || 0) > 0);
      })
      .reduce((sum, inv) => sum + Number(inv.amountPaid ?? inv.total ?? 0), 0);

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 items-stretch">
        {/* Card 1: Pharmacy Revenue (This Month) */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">Pharmacy Revenue (Month)</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              ₹{Math.round(totalRevenueMonth).toLocaleString('en-IN')}
            </div>
            <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-600 font-bold">
              <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Dispensing Collections</span>
            </div>
          </div>
        </div>

        {/* Card 2: Medicine Sales Total */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">Medicine Sales</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <Pill className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              ₹{Math.round(medicineRevenue || totalRevenueMonth).toLocaleString('en-IN')}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-indigo-600 font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
              <span>FEFO Batch Dispensing</span>
            </div>
          </div>
        </div>

        {/* Card 3: Pharmacy Counter Cash */}
        <div className="bg-white rounded-xl border border-amber-300 bg-amber-50/20 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-950">Pharmacy Cash Counter</span>
            <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-800">
              <Banknote className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
              ₹{Math.round(pharmCash).toLocaleString('en-IN')}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-amber-950 font-bold truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
              <span>Cash Register ({invoices.filter(i => (i.paymentMethod || i.payment_mode || '').toLowerCase().includes('cash')).length} bills)</span>
            </div>
          </div>
        </div>

        {/* Card 4: Pharmacy UPI / Online */}
        <div className="bg-white rounded-xl border border-blue-300 bg-blue-50/20 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-950">Pharmacy UPI / QR</span>
            <div className="w-8 h-8 rounded-lg bg-blue-100 border border-blue-300 flex items-center justify-center text-blue-800">
              <QrCode className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
              ₹{Math.round(pharmUpi).toLocaleString('en-IN')}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-blue-950 font-bold truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
              <span>Digital Collections ({invoices.filter(i => (i.paymentMethod || i.payment_mode || '').toLowerCase().includes('upi')).length} bills)</span>
            </div>
          </div>
        </div>

        {/* Card 5: Dispensed Bills Count */}
        <div className="bg-white rounded-xl border border-teal-200 bg-teal-50/20 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-teal-950">Dispensed Invoices</span>
            <div className="w-8 h-8 rounded-lg bg-teal-100 border border-teal-300 flex items-center justify-center text-teal-800">
              <Receipt className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
              {invoices.length}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-teal-900 font-bold truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0" />
              <span>Pharmacy Total Bills</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isDoc) {
    const docTotalRevenue = invoices
      .filter((inv) => inv.status === 'Paid' || inv.status === 'Partially Paid')
      .reduce((sum, inv) => sum + Number(inv.amountPaid ?? inv.total ?? 0), 0);

    const docMonthRevenue = invoices
      .filter((inv) => {
        if (inv.status !== 'Paid' && inv.status !== 'Partially Paid') return false;
        if (!inv.date) return true;
        try {
          const d = new Date(inv.date);
          if (!isNaN(d.getTime())) {
            return d.getFullYear() === curYear && (d.getMonth() + 1) === curMonth;
          }
        } catch (e) {}
        return true;
      })
      .reduce((sum, inv) => sum + Number(inv.amountPaid ?? inv.total ?? 0), 0);

    const docCash = invoices
      .filter((inv) => {
        const isCash = (inv.paymentMethod || inv.payment_method || '').toLowerCase() === 'cash';
        return isCash && (inv.status === 'Paid' || (inv.amountPaid || 0) > 0);
      })
      .reduce((sum, inv) => sum + Number(inv.amountPaid ?? inv.total ?? 0), 0);

    const docCashCount = invoices.filter((inv) => {
      const isCash = (inv.paymentMethod || inv.payment_method || '').toLowerCase() === 'cash';
      return isCash && (inv.status === 'Paid' || (inv.amountPaid || 0) > 0);
    }).length;

    const docUpi = invoices
      .filter((inv) => {
        const isUpi = (inv.paymentMethod || inv.payment_method || '').toLowerCase().includes('upi');
        return isUpi && (inv.status === 'Paid' || (inv.amountPaid || 0) > 0);
      })
      .reduce((sum, inv) => sum + Number(inv.amountPaid ?? inv.total ?? 0), 0);

    const docUpiCount = invoices.filter((inv) => {
      const isUpi = (inv.paymentMethod || inv.payment_method || '').toLowerCase().includes('upi');
      return isUpi && (inv.status === 'Paid' || (inv.amountPaid || 0) > 0);
    }).length;

    const docPendingInvoices = invoices.filter(
      (inv) => inv.status === 'Pending' || inv.status === 'Partially Paid'
    );
    const docPendingAmount = docPendingInvoices.reduce(
      (sum, inv) => sum + Number(inv.balanceDue ?? inv.balance_due ?? (Number(inv.total || 0) - Number(inv.amountPaid || 0))),
      0
    );

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 items-stretch">
        {/* Card 1: My Consultation Revenue (Month) */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">Consultation Revenue (Month)</span>
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              ₹{Math.round(docMonthRevenue || docTotalRevenue).toLocaleString('en-IN')}
            </div>
            <div className="mt-1 flex items-center gap-1 text-[11px] text-teal-700 font-bold">
              <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Personalized OPD Fees</span>
            </div>
          </div>
        </div>

        {/* Card 2: Consultations Billed */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">Total Consultations</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
              <Stethoscope className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {invoices.length}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-emerald-700 font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Billed by Receptionist</span>
            </div>
          </div>
        </div>

        {/* Card 3: Cash Collected (Receptionist) */}
        <div className="bg-white rounded-xl border border-amber-300 bg-amber-50/20 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-950">Cash Received</span>
            <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-800">
              <Banknote className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
              ₹{Math.round(docCash).toLocaleString('en-IN')}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-amber-950 font-bold truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-600 shrink-0" />
              <span>Reception Desk ({docCashCount} cash bill{docCashCount === 1 ? '' : 's'})</span>
            </div>
          </div>
        </div>

        {/* Card 4: UPI / Online Received */}
        <div className="bg-white rounded-xl border border-blue-300 bg-blue-50/20 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-950">UPI / QR Received</span>
            <div className="w-8 h-8 rounded-lg bg-blue-100 border border-blue-300 flex items-center justify-center text-blue-800">
              <QrCode className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
              ₹{Math.round(docUpi).toLocaleString('en-IN')}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-blue-950 font-bold truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
              <span>Digital Payments ({docUpiCount} receipt{docUpiCount === 1 ? '' : 's'})</span>
            </div>
          </div>
        </div>

        {/* Card 5: Pending or Total Invoices */}
        <div className="bg-white rounded-xl border border-teal-200 bg-teal-50/20 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-teal-950">
              {docPendingInvoices.length > 0 ? 'Pending Dues' : 'Total Invoiced'}
            </span>
            <div className="w-8 h-8 rounded-lg bg-teal-100 border border-teal-300 flex items-center justify-center text-teal-800">
              <Receipt className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
              {docPendingInvoices.length > 0
                ? `₹${Math.round(docPendingAmount).toLocaleString('en-IN')}`
                : `₹${Math.round(docTotalRevenue).toLocaleString('en-IN')}`}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-teal-900 font-bold truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0" />
              <span>
                {docPendingInvoices.length > 0
                  ? `${docPendingInvoices.length} bill(s) pending`
                  : `${invoices.length} settled bills`}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 items-stretch">
      {/* Card 1: Total Revenue in this month with 3-Pillar Breakdown */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">Total Revenue (This Month)</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              ₹{Math.round(totalRevenueMonth).toLocaleString('en-IN')}
            </div>
            <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-600 font-bold">
              <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>This Month Collections</span>
            </div>
          </div>
        </div>

        {/* 3 Pillars: Doctor Earned | Medicine Profit | Clinical Service */}
        <div className="mt-2.5 pt-2 border-t border-slate-100 grid grid-cols-3 gap-1 text-[9.5px]">
          <div className="bg-teal-50/90 border border-teal-100 rounded p-1 text-center" title="Total money earned by consulting doctors">
            <span className="text-teal-800 font-bold block truncate">Doctor</span>
            <span className="text-teal-950 font-black block">₹{Math.round(doctorsRevenue).toLocaleString('en-IN')}</span>
          </div>
          <div className="bg-amber-50/90 border border-amber-100 rounded p-1 text-center" title={`Profit created in medicines (Gross Sales: ₹${Math.round(medicineRevenue).toLocaleString('en-IN')})`}>
            <span className="text-amber-800 font-bold block truncate">Med Profit</span>
            <span className="text-amber-950 font-black block">{medicineProfitText}</span>
          </div>
          <div className="bg-sky-50/90 border border-sky-100 rounded p-1 text-center" title="Clinical services and consultations">
            <span className="text-sky-800 font-bold block truncate">Service</span>
            <span className="text-sky-950 font-black block">₹{Math.round(clinicServicesRevenue > 0 ? clinicServicesRevenue : doctorsRevenue).toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>

      {/* Card 2: Total Doctors Revenue */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Total Doctors Revenue</span>
          <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-600">
            <Stethoscope className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            ₹{Math.round(doctorsRevenue).toLocaleString('en-IN')}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-teal-600 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
            <span>Consultation & OPD</span>
          </div>
        </div>
      </div>

      {/* Card 3: For Receptionist -> Cash Received (replaces Medicine) | For Admin -> Medicine Revenue */}
      {isReceptionist ? (
        <div className="bg-white rounded-xl border border-amber-300 bg-amber-50/20 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-950">Cash Received</span>
            <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-800">
              <Banknote className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
              ₹{Math.round(cashReceivedToday).toLocaleString('en-IN')}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-amber-950 font-bold truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
              <span className="truncate">
                Today ({cashReceivedCount} cash bill{cashReceivedCount === 1 ? '' : 's'})
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">Medicine Revenue</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <Pill className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              ₹{Math.round(medicineRevenue).toLocaleString('en-IN')}
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] font-medium gap-1">
              <span className="text-indigo-600 flex items-center gap-1 truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                <span className="truncate">Pharmacy Sales</span>
              </span>
              <span className="text-amber-800 font-extrabold text-[10.5px] bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200/70 shrink-0" title="Net profit generated from medicine sales">
                Profit: {medicineProfitText}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Card 4: For Receptionist -> UPI Received (replaces Medicine) | For Admin -> Cash Received */}
      {isReceptionist ? (
        <div className="bg-white rounded-xl border border-blue-300 bg-blue-50/20 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-950">UPI Received</span>
            <div className="w-8 h-8 rounded-lg bg-blue-100 border border-blue-300 flex items-center justify-center text-blue-800">
              <QrCode className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
              ₹{Math.round(upiReceivedToday).toLocaleString('en-IN')}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-blue-950 font-bold truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
              <span className="truncate">
                Today ({upiReceivedCount} UPI receipt{upiReceivedCount === 1 ? '' : 's'})
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-amber-300 bg-amber-50/30 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-950">Cash Received</span>
            <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-900">
              <Banknote className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
              ₹{Math.round(cashReceivedToday).toLocaleString('en-IN')}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-amber-950 font-bold truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
              <span className="truncate" title={`Today's cash received by ${receptionistName}`}>
                Today by {receptionistName} ({cashReceivedCount} bill{cashReceivedCount === 1 ? '' : 's'})
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Card 5: For Receptionist -> Clinic Services | For Admin -> UPI Received */}
      {isReceptionist ? (
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Clinic Services</span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-600">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              ₹{Math.round(clinicServicesRevenue).toLocaleString('en-IN')}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-sky-600 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
              <span>Treatments & Procedures</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-blue-300 bg-blue-50/20 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-950">UPI Received</span>
            <div className="w-8 h-8 rounded-lg bg-blue-100 border border-blue-300 flex items-center justify-center text-blue-800">
              <QrCode className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
              ₹{Math.round(upiReceivedToday).toLocaleString('en-IN')}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-blue-950 font-bold truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
              <span className="truncate">
                Today ({upiReceivedCount} UPI receipt{upiReceivedCount === 1 ? '' : 's'})
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
