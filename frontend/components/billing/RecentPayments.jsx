'use client';

import React, { useState } from 'react';
import { ArrowUpRight, Eye, X, CheckCircle2 } from 'lucide-react';
import { initialPayments } from '@/data/mockPayments';

export default function RecentPayments({
  payments = [],
  onSelectPayment,
}) {
  const [showAllModal, setShowAllModal] = useState(false);

  return (
    <>
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-slate-900 tracking-tight">
            Recent Payments
          </h3>
          {payments.length > 0 && (
            <button
              onClick={() => setShowAllModal(true)}
              className="text-[11px] font-semibold text-[#087E80] hover:underline"
            >
              View All
            </button>
          )}
        </div>

        {payments.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            No payments recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {payments.slice(0, 5).map((pay) => (
              <div
                key={pay.id}
                onClick={() => onSelectPayment && onSelectPayment(pay)}
                className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between hover:bg-slate-50/60 rounded-md transition-colors cursor-pointer px-1"
              >
                <div className="flex items-center gap-2.5">
                  {pay.patientAvatar ? (
                    <img
                      src={pay.patientAvatar}
                      alt={pay.patientName}
                      className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-200"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-teal-50 text-[#087E80] font-bold text-[11px] flex items-center justify-center shrink-0">
                      {pay.patientName.charAt(0)}
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-semibold text-slate-900 leading-tight">
                      {pay.patientName}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                      {pay.invoiceNumber}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-xs font-bold text-slate-900">
                    ₹{pay.amount.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] text-emerald-600 font-medium flex items-center justify-end gap-0.5 mt-0.5">
                    <ArrowUpRight className="w-2.5 h-2.5 stroke-[2.5]" />
                    <span>{pay.timeAgo || 'Just now'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* View All Payments Modal */}
      {showAllModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
              onClick={() => setShowAllModal(false)}
            />
            <div className="relative bg-white rounded-xl shadow-xl w-full max-w-lg p-5 border border-slate-200">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    Recent Payment Transactions
                  </h3>
                  <p className="text-xs text-slate-500">Live feed of clinic collections</p>
                </div>
                <button
                  onClick={() => setShowAllModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="py-3 max-h-96 overflow-y-auto divide-y divide-slate-100">
                {payments.map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900">{p.patientName}</div>
                        <div className="text-[11px] text-slate-400">
                          {p.invoiceNumber} • {p.method} • {p.date}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-slate-900">
                        ₹{p.amount.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {p.transactionReference}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  onClick={() => setShowAllModal(false)}
                  className="px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg border border-slate-200"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
