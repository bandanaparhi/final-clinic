'use client';

import React from 'react';
import { Wallet, Stethoscope, Pill, Activity, ArrowUpRight, Banknote } from 'lucide-react';

export default function BillingStats({
  invoices = [],
  analytics = null,
}) {
  // Current month & year for fallback calculations
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;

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

  // 5. Receptionist Cash Received Today (Admin tracking)
  const todayStr = `${curYear}-${String(curMonth).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const receptionistCashToday = analytics?.receptionist_cash_today !== undefined
    ? Number(analytics.receptionist_cash_today || 0)
    : invoices
        .filter((inv) => {
          const isCash = (inv.paymentMethod || inv.payment_method || '').toLowerCase() === 'cash';
          if (!isCash || (inv.status !== 'Paid' && (inv.amountPaid || 0) <= 0)) return false;
          return inv.date === todayStr;
        })
        .reduce((sum, inv) => sum + Number(inv.amountPaid ?? inv.total ?? 0), 0);

  const receptionistCashCount = analytics?.receptionist_cash_count !== undefined
    ? analytics.receptionist_cash_count
    : invoices.filter((inv) => {
        const isCash = (inv.paymentMethod || inv.payment_method || '').toLowerCase() === 'cash';
        return isCash && (inv.status === 'Paid' || (inv.amountPaid || 0) > 0) && inv.date === todayStr;
      }).length;

  const receptionistName = analytics?.receptionist_name || 'Kavita Sen';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 items-stretch">
      {/* Card 1: Total Revenue in this month */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Total Revenue (This Month)</span>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
            <Wallet className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            ₹{Math.round(totalRevenueMonth).toLocaleString('en-IN')}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-600 font-medium">
            <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>This Month Collections</span>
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

      {/* Card 3: Medicine Revenue */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Medicine Revenue</span>
          <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
            <Pill className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            ₹{Math.round(medicineRevenue).toLocaleString('en-IN')}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-indigo-600 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
            <span>Pharmacy & Prescriptions</span>
          </div>
        </div>
      </div>

      {/* Card 4: Clinic Services */}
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

      {/* Card 5: Receptionist Cash (Front Desk) */}
      <div className="bg-white rounded-xl border border-amber-300 bg-amber-50/30 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-amber-950">Receptionist Cash</span>
          <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-900">
            <Banknote className="w-4 h-4 stroke-[2.5]" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
            ₹{Math.round(receptionistCashToday).toLocaleString('en-IN')}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-amber-950 font-bold truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
            <span className="truncate" title={`Today's cash received by ${receptionistName}`}>
              Today by {receptionistName} ({receptionistCashCount} bill{receptionistCashCount === 1 ? '' : 's'})
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
