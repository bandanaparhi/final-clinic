'use client';

import React from 'react';
import { Wallet, CheckCircle2, Clock, XCircle, ArrowUpRight } from 'lucide-react';

export default function BillingStats({ invoices = [], analytics = null }) {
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

  const pendingInvoices = invoices.filter((inv) => inv.status === 'Pending' || inv.status === 'Partially Paid');
  const pendingCount = analytics?.pending_count !== undefined
    ? analytics.pending_count
    : pendingInvoices.length;

  const pendingAmount = analytics?.pending_amount !== undefined
    ? analytics.pending_amount
    : pendingInvoices.reduce((sum, inv) => sum + (inv.balanceDue || inv.total || 0), 0);

  const cancelledOrRefunded = invoices.filter((inv) => inv.status === 'Cancelled' || inv.status === 'Refunded');
  const cancelledRefundedCount = analytics?.cancelled_refunded_count !== undefined
    ? analytics.cancelled_refunded_count
    : cancelledOrRefunded.length;

  const refundedAmount = analytics?.refunded_amount !== undefined
    ? analytics.refunded_amount
    : cancelledOrRefunded
        .filter((inv) => inv.status === 'Refunded')
        .reduce((sum, inv) => sum + (inv.total || 0), 0);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
      {/* Card 1: Total Revenue */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow">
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
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow">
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

      {/* Card 3: Pending Payments */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Pending Receivables</span>
          <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
            <Clock className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {pendingCount}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-amber-700 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <span>₹{pendingAmount.toLocaleString('en-IN')} pending</span>
          </div>
        </div>
      </div>

      {/* Card 4: Cancelled/Refunded */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Cancelled / Refunded</span>
          <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500">
            <XCircle className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {cancelledRefundedCount}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-rose-600 font-medium">
            <span>₹{refundedAmount.toLocaleString('en-IN')} refunded</span>
          </div>
        </div>
      </div>
    </div>
  );
}
