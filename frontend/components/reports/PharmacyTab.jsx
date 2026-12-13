'use client';

import React, { useState } from 'react';
import {
  Pill,
  ArrowDownRight,
  ArrowUpRight,
  History,
  FileText,
  CreditCard,
  DollarSign,
  PackageCheck,
  Users,
} from 'lucide-react';
import MedicineSalesTable from './MedicineSalesTable';
import PatientPurchasesTable from './PatientPurchasesTable';
import { formatProfit, profitClass } from './profitDisplay';

export default function PharmacyTab({
  pharmacyData = {},
  isLoading = false,
}) {
  const [subTab, setSubTab] = useState('medicines'); // 'medicines' | 'patients' | 'movements' | 'dispensing'

  const summary = pharmacyData?.summary || {};
  const movements = pharmacyData?.stock_movements || [];
  const dispensing = pharmacyData?.dispensing_history || [];
  const medicineSales = pharmacyData?.medicine_sales || [];
  const patientPurchases = pharmacyData?.patient_purchases || [];
  const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-6">
      {/* Pharmacy Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">Pharmacy Sales Value</span>
          <div className="text-2xl font-black text-slate-900 mt-1">₹{Number(summary.total_sales || 0).toLocaleString()}</div>
          <p className="text-[10px] font-semibold text-slate-500 mt-1">
            Revenue from dispensed drugs · Actual profit{' '}
            <span className={`font-bold ${profitClass(summary.profit)}`}>{formatProfit(summary.profit, 'cost unknown')}</span>
            {summary.margin_percent != null ? ` (${summary.margin_percent}%)` : ''}
          </p>
          {summary.lines_without_cost > 0 && (
            <p className="text-[10px] font-bold text-amber-700">
              {summary.lines_without_cost} sale line(s) without purchase cost (not in profit)
            </p>
          )}
          <p className="text-[10px] font-semibold text-slate-500">
            Discount {inr(summary.discount)} · GST {inr(summary.gst)}
            {summary.due > 0 ? <span className="text-rose-700 font-bold"> · Due {inr(summary.due)}</span> : null}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-purple-200 bg-purple-50/20 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-purple-800 uppercase tracking-wide">Units Dispensed</span>
          <div className="text-2xl font-black text-purple-900 mt-1">{summary.units_sold || 0}</div>
          <p className="text-[10px] font-bold text-purple-700 mt-1">Tablets, syrups &amp; consumables</p>
        </div>

        <div className="bg-white rounded-xl border border-blue-200 bg-blue-50/20 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-blue-800 uppercase tracking-wide">Active Stock Valuation</span>
          <div className="text-2xl font-black text-blue-900 mt-1">₹{Number(summary.total_valuation || 0).toLocaleString()}</div>
          <p className="text-[10px] font-bold text-blue-700 mt-1">Total current inventory asset value</p>
        </div>

        <div className="bg-white rounded-xl border border-amber-200 bg-amber-50/20 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wide">Low Stock Items</span>
          <div className="text-2xl font-black text-amber-900 mt-1">{summary.low_stock_count || 0}</div>
          <p className="text-[10px] font-bold text-amber-700 mt-1">Drugs below reorder threshold</p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto pb-2 scrollbar-none">
        {[
          { id: 'medicines', label: 'Medicine-wise Sales', icon: Pill },
          { id: 'patients', label: 'Patient-wise Purchases', icon: Users },
          { id: 'movements', label: 'Stock Movement Audit Ledger', icon: History },
          { id: 'dispensing', label: 'Dispensing & POS Transactions', icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = subTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-all shrink-0 ${
                isActive
                  ? 'bg-[#087E80] text-white shadow-sm'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'medicines' && <MedicineSalesTable rows={medicineSales} totals={summary} />}
      {subTab === 'patients' && (
        <PatientPurchasesTable
          rows={patientPurchases}
          totals={{ ...summary, gross_sales: summary.gross_sales, billed_amount: summary.total_sales }}
        />
      )}

      {/* VIEW 1: Stock Movements */}
      {subTab === 'movements' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-sm font-black text-slate-900">Stock Movements &amp; Inventory Audit Ledger</h3>
            <p className="text-xs font-semibold text-slate-600">Complete log of Stock In, Dispensed, Audit Adjustments, and Discards</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">Movement ID</th>
                  <th className="p-3">Medicine Name</th>
                  <th className="p-3">Movement Type</th>
                  <th className="p-3 text-center">Qty Change</th>
                  <th className="p-3 text-center">Previous Stock</th>
                  <th className="p-3 text-center">Updated Stock</th>
                  <th className="p-3">Batch / Ref</th>
                  <th className="p-3">Performed By</th>
                  <th className="p-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {movements.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-6 text-center text-slate-500 font-bold">
                      No stock movement audit records found in this range.
                    </td>
                  </tr>
                ) : (
                  movements.map((m, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-mono font-bold text-slate-700">{m.id}</td>
                      <td className="p-3 font-black text-slate-900">{m.medicine_name}</td>
                      <td className="p-3 font-semibold text-slate-800">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          m.movement_type.includes('Stock In')
                            ? 'bg-emerald-100 text-emerald-800'
                            : m.movement_type.includes('Dispensed')
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {m.movement_type}
                        </span>
                      </td>
                      <td className={`p-3 text-center font-black ${m.quantity_change > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change}
                      </td>
                      <td className="p-3 text-center font-semibold text-slate-600">{m.previous_stock}</td>
                      <td className="p-3 text-center font-black text-slate-900">{m.new_stock}</td>
                      <td className="p-3 font-mono text-slate-600">{m.batch_no || m.reference_no || '—'}</td>
                      <td className="p-3 font-semibold text-slate-700">{m.performed_by}</td>
                      <td className="p-3 font-semibold text-slate-600">{m.date}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: Dispensing History */}
      {subTab === 'dispensing' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-sm font-black text-slate-900">Dispensing &amp; Pharmacy POS Transactions</h3>
            <p className="text-xs font-semibold text-slate-600">Prescription medicines dispensed directly from the clinic pharmacy</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">Dispense ID</th>
                  <th className="p-3">Patient Name</th>
                  <th className="p-3">Prescribing Doctor</th>
                  <th className="p-3 text-center">Items Count</th>
                  <th className="p-3 text-right">Total Bill</th>
                  <th className="p-3 text-right">Discount</th>
                  <th className="p-3 text-right">Net Paid</th>
                  <th className="p-3 text-right">Actual Profit</th>
                  <th className="p-3 text-center">Payment Mode</th>
                  <th className="p-3">Dispensed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dispensing.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-6 text-center text-slate-500 font-bold">
                      No dispensing tickets recorded in this period.
                    </td>
                  </tr>
                ) : (
                  dispensing.map((d, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-black text-[#087E80]">{d.id}</td>
                      <td className="p-3 font-bold text-slate-900">{d.patient_name}</td>
                      <td className="p-3 font-semibold text-slate-700">{d.doctor_name || '—'}</td>
                      <td className="p-3 text-center font-bold text-slate-800">{d.items_count} items</td>
                      <td className="p-3 text-right font-semibold text-slate-700">₹{d.total_amount.toLocaleString()}</td>
                      <td className="p-3 text-right font-semibold text-rose-600">₹{d.discount_amount.toLocaleString()}</td>
                      <td className="p-3 text-right font-black text-slate-950">₹{d.net_paid.toLocaleString()}</td>
                      <td className={`p-3 text-right font-black ${profitClass(d.profit)}`}>
                        {d.invoice_status && ['cancelled', 'refunded', 'draft'].includes(String(d.invoice_status).toLowerCase())
                          ? <span className="text-slate-500 font-bold">{d.invoice_status}</span>
                          : formatProfit(d.profit)}
                        {d.margin_percent != null && <span className="block text-[10px] font-bold text-slate-500">{d.margin_percent}% margin</span>}
                        {d.profit != null && d.lines_without_cost > 0 && <span className="block text-[10px] font-bold text-amber-700">partial</span>}
                      </td>
                      <td className="p-3 text-center font-bold text-slate-800">{d.payment_mode}</td>
                      <td className="p-3 font-semibold text-slate-600">{d.date}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

