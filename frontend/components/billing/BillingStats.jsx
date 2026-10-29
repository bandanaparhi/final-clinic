'use client';

import React from 'react';
import { Wallet, CheckCircle2, ArrowUpRight } from 'lucide-react';
import QuickActions from './QuickActions';

export default function BillingStats({
  invoices = [],
  analytics = null,
  onCreateInvoice,
  onGenerateReceipt,
  onAddPatient,
  onViewReports,
  onAddMedicineBill,
}) {
  // Derive metrics dynamically from PostgreSQL analytics or live invoices
  const totalRevenue = analytics?.total_revenue !== undefined
    ? analytics.total_revenue
    : invoices
        .filter((inv) => inv.status === 'Paid' || inv.status === 'Partially Paid')
        .reduce((sum, inv) => sum + (inv.amountPaid || inv.total || 0), 0);

  const paidInvoicesCount = analytics?.paid_invoices_count !== undefined
    ? analytics.paid_invoices_count
    : invoices.filter((inv) => inv.status === 'Paid').length;

  const totalInvoicesCount = analytics?.total_invoices_count !== undefined
    ? analytics.total_invoices_count
    : invoices.length;

  const paidPercent = totalInvoicesCount > 0
    ? Math.round((paidInvoicesCount / totalInvoicesCount) * 100)
    : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-stretch">
      {/* Card 1: Total Revenue */}
      <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Total Revenue</span>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
            <Wallet className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            ₹{totalRevenue.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-600 font-medium">
            <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Live Database Collections</span>
          </div>
        </div>
      </div>

      {/* Card 2: Paid Invoices */}
      <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Paid Invoices</span>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {paidInvoicesCount}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>{paidPercent}% of {totalInvoicesCount} total invoices</span>
          </div>
        </div>
      </div>

      {/* Quick Actions (spanning right half) */}
      <QuickActions
        className="sm:col-span-2 lg:col-span-6"
        onCreateInvoice={onCreateInvoice}
        onGenerateReceipt={onGenerateReceipt}
        onAddPatient={onAddPatient}
        onViewReports={onViewReports}
        onAddMedicineBill={onAddMedicineBill}
      />
    </div>
  );
}
