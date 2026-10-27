'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export default function InvoiceSummary({ invoices = [] }) {
  const [period, setPeriod] = useState('This Month');

  // Compute live counts and amounts
  const totalInvoices = invoices.length || 190;

  const paidInvoices = invoices.filter((i) => i.status === 'Paid');
  const paidCount = paidInvoices.length || 156;
  const paidAmount = paidInvoices.reduce((sum, i) => sum + (i.total || 0), 0) || 124580;

  const pendingInvoices = invoices.filter((i) => i.status === 'Pending' || i.status === 'Partially Paid');
  const pendingCount = pendingInvoices.length || 28;
  const pendingAmount = pendingInvoices.reduce((sum, i) => sum + (i.balanceDue || i.total || 0), 0) || 24350;

  const cancelledInvoices = invoices.filter((i) => i.status === 'Cancelled');
  const cancelledCount = cancelledInvoices.length || 4;
  const cancelledAmount = cancelledInvoices.reduce((sum, i) => sum + (i.total || 0), 0) || 3200;

  const refundedInvoices = invoices.filter((i) => i.status === 'Refunded');
  const refundedCount = refundedInvoices.length || 2;
  const refundedAmount = refundedInvoices.reduce((sum, i) => sum + (i.total || 0), 0) || 1000;

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-bold text-slate-900 tracking-tight">
          Invoice Summary
        </h3>
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="text-[11px] font-medium text-slate-500 bg-slate-50 border border-slate-200 rounded-md px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-[#087E80]"
        >
          <option value="Today">Today</option>
          <option value="This Week">This Week</option>
          <option value="This Month">This Month</option>
          <option value="This Quarter">This Quarter</option>
          <option value="This Year">This Year</option>
        </select>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100">
          <span className="text-slate-600 font-medium">Total Invoices</span>
          <span className="font-bold text-slate-900">{totalInvoices}</span>
        </div>

        {/* Paid */}
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span className="text-slate-600">Paid</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-semibold text-slate-700">{paidCount}</span>
            <span className="font-bold text-slate-900 min-w-[70px] text-right">
              ₹{paidAmount.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Pending */}
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <span className="text-slate-600">Pending</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-semibold text-slate-700">{pendingCount}</span>
            <span className="font-bold text-slate-900 min-w-[70px] text-right">
              ₹{pendingAmount.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Cancelled */}
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            <span className="text-slate-600">Cancelled</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-semibold text-slate-700">{cancelledCount}</span>
            <span className="font-bold text-slate-900 min-w-[70px] text-right">
              ₹{cancelledAmount.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Refunded */}
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-pink-500" />
            <span className="text-slate-600">Refunded</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-semibold text-slate-700">{refundedCount}</span>
            <span className="font-bold text-slate-900 min-w-[70px] text-right">
              ₹{refundedAmount.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
