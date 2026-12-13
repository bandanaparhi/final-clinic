'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { formatProfit, profitClass } from './profitDisplay';

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const statusClass = (s) =>
  s === 'Paid'
    ? 'bg-emerald-100 text-emerald-800'
    : s === 'Partially Paid'
    ? 'bg-amber-100 text-amber-800'
    : 'bg-rose-100 text-rose-800';

/** Patient-wise medicine purchases with each patient's bills. All figures come from the server. */
export default function PatientPurchasesTable({ rows = [], totals = {} }) {
  const [query, setQuery] = useState('');
  const [onlyDues, setOnlyDues] = useState(false);
  const [open, setOpen] = useState(null);
  const deferredQuery = useDeferredValue(query);

  const visible = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!onlyDues || r.due > 0) &&
        (!q || [r.patient_name, r.patient_id].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)))
    );
  }, [rows, deferredQuery, onlyDues]);

  return (
    <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
      <div className="border-b border-slate-200 pb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-sm font-black text-slate-900">Patient-wise Medicine Purchases</h3>
          <p className="text-xs font-semibold text-slate-600">
            Medicine purchases, discounts, GST, bill amount, payments and pending dues per patient (matched by UHID).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={onlyDues} onChange={(e) => setOnlyDues(e.target.checked)} className="accent-[#087E80]" />
            Pending dues only
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search patient or UHID…"
              className="text-xs pl-8 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] w-52"
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
              <th className="p-3">Patient</th>
              <th className="p-3 text-center">Bills</th>
              <th className="p-3 text-right">Medicine Purchases</th>
              <th className="p-3 text-right">Discount</th>
              <th className="p-3 text-right">GST</th>
              <th className="p-3 text-right">Medicine Amount</th>
              <th className="p-3 text-right">Purchase Cost</th>
              <th className="p-3 text-right">Actual Profit</th>
              <th className="p-3 text-right">Final Bill Amount</th>
              <th className="p-3 text-right">Paid</th>
              <th className="p-3 text-right">Pending Dues</th>
              <th className="p-3">Last Purchase</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={12} className="p-6 text-center text-slate-500 font-bold">
                  {rows.length === 0 ? 'No medicine purchases recorded in this period.' : 'No patient matches these filters.'}
                </td>
              </tr>
            ) : (
              visible.map((r) => {
                const isOpen = open === r.patient_id;
                return (
                  <React.Fragment key={r.patient_id}>
                    <tr className="hover:bg-slate-50 transition-colors cursor-pointer" onClick={() => setOpen(isOpen ? null : r.patient_id)}>
                      <td className="p-3 font-black text-slate-900">
                        <span className="inline-flex items-center gap-1">
                          {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                          {r.patient_name}
                        </span>
                        <span className="block text-[10px] font-mono font-semibold text-slate-500 ml-5">{r.patient_id}</span>
                      </td>
                      <td className="p-3 text-center font-bold text-slate-800">{r.invoice_count}</td>
                      <td className="p-3 text-right font-semibold text-slate-700">{inr(r.medicine_gross)}</td>
                      <td className="p-3 text-right font-semibold text-rose-600">{inr(r.medicine_discount)}</td>
                      <td className="p-3 text-right font-semibold text-slate-700">{inr(r.medicine_gst)}</td>
                      <td className="p-3 text-right font-bold text-slate-900">{inr(r.medicine_amount)}</td>
                      <td className="p-3 text-right font-semibold text-slate-700">
                        {r.medicine_profit == null && r.lines_without_cost > 0 ? '—' : inr(r.medicine_cost)}
                        {r.lines_without_cost > 0 && (
                          <span className="block text-[10px] font-bold text-amber-700">{r.lines_without_cost} line(s) without cost</span>
                        )}
                      </td>
                      <td className={`p-3 text-right font-black ${profitClass(r.medicine_profit)}`}>
                        {formatProfit(r.medicine_profit)}
                        {r.margin_percent != null && <span className="block text-[10px] font-bold text-slate-500">{r.margin_percent}% margin</span>}
                      </td>
                      <td className="p-3 text-right font-black text-slate-950">{inr(r.bill_amount)}</td>
                      <td className="p-3 text-right font-bold text-emerald-700">{inr(r.paid)}</td>
                      <td className={`p-3 text-right font-black ${r.due > 0 ? 'text-rose-700' : 'text-slate-500'}`}>{inr(r.due)}</td>
                      <td className="p-3 font-semibold text-slate-600">{r.last_purchase || '—'}</td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={12} className="px-6 py-3 space-y-2">
                          {(r.invoices || []).map((inv) => (
                            <div key={inv.invoice_id} className="border border-slate-200 rounded-lg bg-white p-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <span className="font-mono font-black text-[#087E80]">{inv.invoice_id}</span>
                                <span className="font-semibold text-slate-600">{inv.date || '—'}</span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${statusClass(inv.status)}`}>{inv.status}</span>
                                <span className="font-semibold text-slate-700">
                                  Medicines {inr(inv.medicine_amount)} · Bill {inr(inv.bill_amount)} · Paid {inr(inv.paid)}
                                  {inv.due > 0 ? <strong className="text-rose-700"> · Due {inr(inv.due)}</strong> : null}
                                </span>
                              </div>
                              <table className="w-full text-[11px] mt-1.5">
                                <tbody>
                                  {(inv.items || []).map((it, idx) => (
                                    <tr key={idx} className="border-t border-slate-100">
                                      <td className="py-1 font-bold text-slate-800">{it.name}</td>
                                      <td className="py-1 text-slate-600">{it.units} units</td>
                                      <td className="py-1 text-right text-rose-600">{it.discount ? `− ${inr(it.discount)}` : ''}</td>
                                      <td className="py-1 text-right text-slate-500">GST {inr(it.gst)}</td>
                                      <td className="py-1 text-right font-mono font-bold">{inr(it.amount)}</td>
                                      <td className="py-1 text-right text-slate-500">{it.cost == null ? 'Cost —' : `Cost ${inr(it.cost)}`}</td>
                                      <td className={`py-1 text-right font-mono font-bold ${profitClass(it.profit)}`}>{formatProfit(it.profit)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ))}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-300 font-black text-slate-900">
                <td className="p-3">Total ({rows.length} patients)</td>
                <td className="p-3" />
                <td className="p-3 text-right">{inr(totals.gross_sales)}</td>
                <td className="p-3 text-right text-rose-700">{inr(totals.discount)}</td>
                <td className="p-3 text-right">{inr(totals.gst)}</td>
                <td className="p-3 text-right">{inr(totals.billed_amount)}</td>
                <td className="p-3 text-right">{inr(totals.cost)}</td>
                <td className={`p-3 text-right ${profitClass(totals.profit)}`}>{formatProfit(totals.profit)}</td>
                <td className="p-3 text-right">{inr(totals.bill_amount)}</td>
                <td className="p-3 text-right text-emerald-800">{inr(totals.paid)}</td>
                <td className="p-3 text-right text-rose-800">{inr(totals.due)}</td>
                <td className="p-3" />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="text-[10px] font-semibold text-slate-500">
        Medicine amount = medicine lines after discounts, with any GST added on the bill. Final bill amount, paid and pending dues are the whole bills that
        contain medicines (a bill may also include a consultation fee), exactly as recorded on the invoices. Walk-in counter sales are grouped under WALK-IN.
      </p>
    </div>
  );
}
