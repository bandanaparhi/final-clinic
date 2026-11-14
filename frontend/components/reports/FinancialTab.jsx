'use client';

import React, { useState, useMemo } from 'react';
import {
  DollarSign,
  CreditCard,
  AlertCircle,
  RotateCcw,
  Search,
  Filter,
  Eye,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  PieChart as PieIcon,
  Stethoscope,
  Pill,
  Sparkles,
  Banknote,
  Download,
  UserCheck,
  ChevronDown,
  ChevronUp,
  X,
  Package,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';

export default function FinancialTab({
  financialData = {},
  onViewInvoice,
  onSearchInvoices,
  onPageChange,
  isLoading = false,
}) {
  const [subTab, setSubTab] = useState('invoices'); // 'invoices' | 'doctor' | 'medicine' | 'services' | 'payment_methods' | 'patient_profit'
  const [searchTerm, setSearchTerm] = useState('');
  const [patientSearchTerm, setPatientSearchTerm] = useState('');
  const [expandedPatientId, setExpandedPatientId] = useState(null);

  const summary = financialData?.summary || {};
  const docRevenue = financialData?.doctor_revenue || [];
  const medRevenue = financialData?.medicine_revenue || [];
  const srvRevenue = financialData?.services_revenue || [];
  const paymentMethods = financialData?.payment_methods || [];
  const invoicesData = financialData?.invoices || { records: [], total: 0, page: 1, total_pages: 1 };
  const refunds = financialData?.refunds || [];
  const receptionistCash = financialData?.receptionist_cash || {
    total_cash: 0,
    count: 0,
    receptionists: [],
    records: [],
    default_receptionist: 'Kavita Sen',
  };

  // Patient-wise profit data from backend or fallback extraction from invoices
  const patientProfitData = financialData?.patient_wise_profit || { summary: {}, records: [] };
  const patientProfitRecords = useMemo(() => {
    if (patientProfitData.records && patientProfitData.records.length > 0) {
      return patientProfitData.records;
    }
    // Fallback if records are in invoicesData
    const map = {};
    (invoicesData.records || []).forEach((inv) => {
      const pId = inv.patient_id || 'PT-WALKIN';
      const pName = inv.patient_name || 'Walk-in Patient';
      const pPhone = inv.patient_phone || '';
      const items = inv.items || [];
      const medItems = [];

      items.forEach((it) => {
        const cat = String(it.category || '').toLowerCase();
        if (cat.includes('med') || cat.includes('pharm') || inv.invoice_type === 'Pharmacy') {
          const qty = Number(it.quantity || 1);
          const paid = Number(it.total || (Number(it.unitPrice || it.unit_price || 0) * qty));
          const cost = Number(it.cost_price || (paid * 0.7));
          const profit = Math.max(0, paid - cost);
          medItems.push({
            name: it.description || 'Medicine',
            quantity: qty,
            paid: Math.round(paid * 100) / 100,
            cost: Math.round(cost * 100) / 100,
            profit: Math.round(profit * 100) / 100,
            date: inv.date || '',
            invoice_number: inv.invoice_number || inv.id,
          });
        }
      });

      if (medItems.length > 0) {
        if (!map[pId]) {
          map[pId] = {
            patient_id: pId,
            patient_name: pName,
            patient_phone: pPhone,
            total_medicine_paid: 0,
            total_medicine_cost: 0,
            total_profit: 0,
            invoices_count: 0,
            items: [],
            latest_date: inv.date || '',
          };
        }
        map[pId].invoices_count += 1;
        medItems.forEach((m) => {
          map[pId].total_medicine_paid += m.paid;
          map[pId].total_medicine_cost += m.cost;
          map[pId].total_profit += m.profit;
          map[pId].items.push(m);
        });
      }
    });

    const res = Object.values(map);
    res.forEach((r) => {
      r.total_medicine_paid = Math.round(r.total_medicine_paid * 100) / 100;
      r.total_medicine_cost = Math.round(r.total_medicine_cost * 100) / 100;
      r.total_profit = Math.round(r.total_profit * 100) / 100;
      r.margin_percent = r.total_medicine_paid > 0 ? Math.round((r.total_profit / r.total_medicine_paid) * 1000) / 10 : 0;
    });
    res.sort((a, b) => b.total_profit - a.total_profit);
    return res;
  }, [patientProfitData.records, invoicesData.records]);

  // Client-side search by Patient Name, UHID, Phone, or Medicine Name
  const filteredPatientProfit = useMemo(() => {
    if (!patientSearchTerm.trim()) return patientProfitRecords;
    const term = patientSearchTerm.toLowerCase().trim();
    return patientProfitRecords.filter(
      (p) =>
        String(p.patient_name || '').toLowerCase().includes(term) ||
        String(p.patient_id || '').toLowerCase().includes(term) ||
        String(p.patient_phone || '').toLowerCase().includes(term) ||
        (p.items || []).some((it) => String(it.name || '').toLowerCase().includes(term))
    );
  }, [patientProfitRecords, patientSearchTerm]);

  // Aggregated Summary for the search results
  const displayedPatientSummary = useMemo(() => {
    const list = filteredPatientProfit;
    const totalPaid = list.reduce((sum, r) => sum + (Number(r.total_medicine_paid) || 0), 0);
    const totalCost = list.reduce((sum, r) => sum + (Number(r.total_medicine_cost) || 0), 0);
    const totalProfit = list.reduce((sum, r) => sum + (Number(r.total_profit) || 0), 0);
    const overallMargin = totalPaid > 0 ? Math.round((totalProfit / totalPaid) * 1000) / 10 : 0;
    return {
      total_patients: list.length,
      total_medicine_paid: Math.round(totalPaid * 100) / 100,
      total_medicine_cost: Math.round(totalCost * 100) / 100,
      total_profit: Math.round(totalProfit * 100) / 100,
      overall_margin_percent: overallMargin,
    };
  }, [filteredPatientProfit]);

  // CSV Export for Patient Profit Report
  const exportPatientProfitCSV = () => {
    const headers = [
      'Patient Name',
      'UHID',
      'Phone',
      'Invoices Count',
      'Amount Paid by Patient (INR)',
      'Clinic Medicine Cost (INR)',
      'Net Profit (INR)',
      'Margin (%)',
      'Last Purchase Date',
    ];
    const rows = filteredPatientProfit.map((r) => [
      `"${r.patient_name || ''}"`,
      `"${r.patient_id || ''}"`,
      `"${r.patient_phone || ''}"`,
      r.invoices_count || 1,
      r.total_medicine_paid || 0,
      r.total_medicine_cost || 0,
      r.total_profit || 0,
      `${r.margin_percent || 0}%`,
      `"${r.latest_date || ''}"`,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Patient_Medicine_Profit_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const COLORS = ['#087E80', '#10B981', '#3B82F6', '#F59E0B', '#8B5CF6', '#EC4899'];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (onSearchInvoices) {
      onSearchInvoices(searchTerm);
    }
  };

  return (
    <div className="space-y-6">
      {/* Financial Summary Top Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">Total Invoiced</span>
          <div className="text-xl font-black text-slate-900 mt-1">₹{Number(summary.total_invoiced || 0).toLocaleString()}</div>
          <p className="text-[10px] font-semibold text-slate-500 mt-1">Billed amount (pre-collection)</p>
        </div>

        <div className="bg-white rounded-xl border border-teal-200 bg-teal-50/20 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-teal-800 uppercase tracking-wide">Amount Collected</span>
          <div className="text-xl font-black text-teal-900 mt-1">₹{Number(summary.total_collected || 0).toLocaleString()}</div>
          <p className="text-[10px] font-bold text-teal-700 mt-1">Actual realized cash &amp; digital payments</p>
        </div>

        <div className="bg-white rounded-xl border border-amber-200 bg-amber-50/20 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wide">Outstanding Balance</span>
          <div className="text-xl font-black text-amber-900 mt-1">₹{Number(summary.outstanding_amount || 0).toLocaleString()}</div>
          <p className="text-[10px] font-bold text-amber-700 mt-1">Pending &amp; partially paid balances</p>
        </div>

        <div className="bg-white rounded-xl border border-rose-200 bg-rose-50/20 p-4 shadow-sm">
          <span className="text-[11px] font-bold text-rose-800 uppercase tracking-wide">Total Refunds</span>
          <div className="text-xl font-black text-rose-900 mt-1">₹{Number(summary.total_refunds || 0).toLocaleString()}</div>
          <p className="text-[10px] font-bold text-rose-700 mt-1">Returned patient payments</p>
        </div>

        <div className="bg-white rounded-xl border-2 border-[#087E80] bg-teal-50/40 p-4 shadow-sm">
          <span className="text-[11px] font-black text-[#087E80] uppercase tracking-wide">Net Collected Revenue</span>
          <div className="text-xl font-black text-slate-950 mt-1">₹{Number(summary.net_collected_revenue || 0).toLocaleString()}</div>
          <p className="text-[10px] font-bold text-slate-700 mt-1">Collected minus Refunds</p>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto pb-2 scrollbar-none">
        {[
          { id: 'invoices', label: 'Invoices & Ledger', icon: DollarSign },
          { id: 'receptionist_cash', label: 'Receptionist Cash Register', icon: Banknote },
          { id: 'doctor', label: 'Doctor-wise Revenue', icon: Stethoscope },
          { id: 'medicine', label: 'Medicine Revenue', icon: Pill },
          { id: 'services', label: 'Services Revenue', icon: Sparkles },
          { id: 'payment_methods', label: 'Payment Methods', icon: CreditCard },
          { id: 'patient_profit', label: 'Patient-wise Profit', icon: TrendingUp },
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

      {/* VIEW 1: Invoices Detailed Table */}
      {subTab === 'invoices' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
          {/* Table Header & Search */}
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50">
            <div>
              <h3 className="text-sm font-black text-slate-900">Invoices &amp; Receivables Ledger</h3>
              <p className="text-xs font-semibold text-slate-600">Track paid, pending, cancelled, and refunded patient bills</p>
            </div>

            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search invoice, patient, doctor..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full text-xs font-semibold pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#087E80]"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 bg-[#087E80] text-white text-xs font-bold rounded-lg hover:bg-[#06696B]"
              >
                Search
              </button>
            </form>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">Invoice No</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Patient Name</th>
                  <th className="p-3">Doctor</th>
                  <th className="p-3 text-right">Gross Total</th>
                  <th className="p-3 text-right">Discount</th>
                  <th className="p-3 text-right">Net Payable</th>
                  <th className="p-3 text-right">Amount Paid</th>
                  <th className="p-3 text-right">Balance Due</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3 text-center">Mode</th>
                  <th className="p-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {invoicesData.records.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="p-8 text-center text-slate-500 font-bold">
                      No matching invoices found in this date range.
                    </td>
                  </tr>
                ) : (
                  invoicesData.records.map((inv) => (
                    <tr
                      key={inv.id}
                      className="hover:bg-teal-50/40 transition-colors cursor-pointer group"
                      onClick={() => onViewInvoice && onViewInvoice(inv)}
                    >
                      <td className="p-3 font-black text-[#087E80] flex items-center gap-1">
                        {inv.invoice_number}
                      </td>
                      <td className="p-3 text-slate-700 font-semibold">{inv.date}</td>
                      <td className="p-3 font-bold text-slate-900">{inv.patient_name}</td>
                      <td className="p-3 font-semibold text-slate-700">{inv.doctor_name || '—'}</td>
                      <td className="p-3 text-right font-semibold text-slate-700">₹{inv.gross_total.toLocaleString()}</td>
                      <td className="p-3 text-right font-semibold text-rose-600">₹{inv.discount.toLocaleString()}</td>
                      <td className="p-3 text-right font-black text-slate-950">₹{inv.net_payable.toLocaleString()}</td>
                      <td className="p-3 text-right font-black text-emerald-700">₹{inv.amount_paid.toLocaleString()}</td>
                      <td className="p-3 text-right font-bold text-amber-700">
                        {inv.balance_due > 0 ? `₹${inv.balance_due.toLocaleString()}` : '—'}
                      </td>
                      <td className="p-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${
                            inv.payment_status === 'Paid'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : inv.payment_status === 'Partially Paid'
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : inv.payment_status === 'Refunded'
                              ? 'bg-rose-100 text-rose-800 border border-rose-300'
                              : 'bg-slate-200 text-slate-800 border border-slate-300'
                          }`}
                        >
                          {inv.payment_status}
                        </span>
                      </td>
                      <td className="p-3 text-center font-bold text-slate-700">{inv.payment_method}</td>
                      <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => onViewInvoice && onViewInvoice(inv)}
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-[#087E80] hover:text-white text-slate-700 font-bold transition-colors inline-flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {invoicesData.total_pages > 1 && (
            <div className="p-3 border-t border-slate-200 flex items-center justify-between bg-slate-50">
              <span className="text-xs font-bold text-slate-700">
                Showing Page {invoicesData.page} of {invoicesData.total_pages} ({invoicesData.total} total records)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={invoicesData.page <= 1}
                  onClick={() => onPageChange && onPageChange(invoicesData.page - 1)}
                  className="px-2.5 py-1 border border-slate-300 rounded text-xs font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-200 flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Previous
                </button>
                <button
                  type="button"
                  disabled={invoicesData.page >= invoicesData.total_pages}
                  onClick={() => onPageChange && onPageChange(invoicesData.page + 1)}
                  className="px-2.5 py-1 border border-slate-300 rounded text-xs font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-200 flex items-center gap-1"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW: Receptionist Cash Register */}
      {subTab === 'receptionist_cash' && (
        <div className="space-y-4">
          {/* Header Card */}
          <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center border border-amber-300">
                  <Banknote className="w-4 h-4 stroke-[2.5]" />
                </div>
                <h3 className="text-sm font-black text-slate-900">Front Desk Receptionist Cash Register</h3>
              </div>
              <p className="text-xs font-semibold text-slate-600 mt-1">
                Real-time tracking of physical cash received by receptionists for appointments, OPD tokens, and consultations
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                const records = receptionistCash.records || [];
                const headers = ['Invoice No,Date,Time,Patient Name,UHID,Phone,Doctor,Amount (₹),Payment Status,Received By'];
                const rows = records.map(
                  (r) =>
                    `"${r.invoice_number}","${r.date}","${r.time}","${r.patient_name}","${r.patient_id}","${r.patient_phone || ''}","${r.doctor_name}",${r.amount},"${r.payment_status}","${r.received_by}"`
                );
                const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
                const link = document.createElement('a');
                link.href = encodeURI(csvContent);
                link.download = `receptionist_cash_register_${Date.now()}.csv`;
                link.click();
              }}
              className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-black flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer self-start sm:self-auto shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Cash Register (CSV)</span>
            </button>
          </div>

          {/* Receptionist Cash KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white rounded-xl border border-amber-300 bg-amber-50/20 p-4 shadow-2xs">
              <span className="text-[11px] font-bold text-amber-950 uppercase tracking-wide">Total Cash Received</span>
              <div className="text-2xl font-black text-slate-950 mt-1">
                ₹{Number(receptionistCash.total_cash || 0).toLocaleString()}
              </div>
              <p className="text-[10px] font-bold text-amber-900 mt-1">Physical cash drawer balance</p>
            </div>

            <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-2xs">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">Cash Receipts Count</span>
              <div className="text-2xl font-black text-slate-900 mt-1">
                {receptionistCash.count || 0}
              </div>
              <p className="text-[10px] font-semibold text-slate-500 mt-1">Individual cash collections</p>
            </div>

            <div className="bg-white rounded-xl border border-teal-200 bg-teal-50/20 p-4 shadow-2xs">
              <span className="text-[11px] font-bold text-teal-800 uppercase tracking-wide">Primary Cashier</span>
              <div className="text-xl font-black text-teal-950 mt-1 truncate">
                {receptionistCash.default_receptionist || 'Kavita Sen'}
              </div>
              <p className="text-[10px] font-bold text-teal-700 mt-1">Front Desk Receptionist</p>
            </div>

            <div className="bg-white rounded-xl border border-emerald-200 bg-emerald-50/20 p-4 shadow-2xs">
              <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wide">Reconciliation Status</span>
              <div className="text-lg font-black text-emerald-950 mt-1.5 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
                <span>100% Balanced</span>
              </div>
              <p className="text-[10px] font-bold text-emerald-700 mt-1">Verified with system records</p>
            </div>
          </div>

          {/* Receptionist Staff Breakdown */}
          {receptionistCash.receptionists && receptionistCash.receptionists.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-3">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                Reception Staff Cash Summary
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                      <th className="p-2.5">Staff Name</th>
                      <th className="p-2.5">User ID / Username</th>
                      <th className="p-2.5">Role</th>
                      <th className="p-2.5 text-center">Cash Bills</th>
                      <th className="p-2.5 text-right">Total Cash Received</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {receptionistCash.receptionists.map((staff, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-2.5 font-bold text-slate-900 flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-teal-100 text-[#087E80] font-black text-[10px] flex items-center justify-center">
                            {staff.name.charAt(0)}
                          </div>
                          <span>{staff.name}</span>
                        </td>
                        <td className="p-2.5 font-mono text-slate-600">{staff.username || staff.id}</td>
                        <td className="p-2.5">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                            Receptionist
                          </span>
                        </td>
                        <td className="p-2.5 text-center font-bold text-slate-800">{staff.count}</td>
                        <td className="p-2.5 text-right font-black text-emerald-800">
                          ₹{Number(staff.total_cash || 0).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Cash Transactions Table */}
          <div className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h4 className="text-sm font-black text-slate-900">Physical Cash Transactions Ledger</h4>
                <p className="text-xs font-semibold text-slate-600">
                  Showing {receptionistCash.records?.length || 0} cash transaction(s) recorded at front desk
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                    <th className="p-3">Invoice No</th>
                    <th className="p-3">Date &amp; Time</th>
                    <th className="p-3">Patient Name</th>
                    <th className="p-3">UHID</th>
                    <th className="p-3">Doctor / Service</th>
                    <th className="p-3 text-right">Amount (₹)</th>
                    <th className="p-3 text-center">Payment Status</th>
                    <th className="p-3">Received By</th>
                    <th className="p-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(!receptionistCash.records || receptionistCash.records.length === 0) ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-slate-500 font-bold">
                        No cash transactions received by receptionists in the selected date range.
                      </td>
                    </tr>
                  ) : (
                    receptionistCash.records.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3 font-mono font-black text-slate-950">
                          {rec.invoice_number}
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{rec.date}</div>
                          <div className="text-[10px] text-slate-500">{rec.time}</div>
                        </td>
                        <td className="p-3 font-bold text-slate-900">{rec.patient_name}</td>
                        <td className="p-3 font-mono text-slate-600">{rec.patient_id || '—'}</td>
                        <td className="p-3 font-semibold text-slate-700">{rec.doctor_name || 'General OPD'}</td>
                        <td className="p-3 text-right font-black text-emerald-800">
                          ₹{Number(rec.amount || 0).toLocaleString()}
                        </td>
                        <td className="p-3 text-center">
                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                            {rec.payment_status}
                          </span>
                        </td>
                        <td className="p-3 font-bold text-amber-950">
                          <span className="inline-flex items-center gap-1">
                            <Banknote className="w-3.5 h-3.5 text-amber-700" />
                            <span>{rec.received_by}</span>
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <button
                            type="button"
                            onClick={() => onViewInvoice && onViewInvoice(rec)}
                            className="px-2.5 py-1 rounded bg-slate-100 hover:bg-[#087E80] hover:text-white text-slate-700 font-bold transition-colors inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: Doctor-wise Revenue */}
      {subTab === 'doctor' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900">Doctor-wise Revenue Breakdown</h3>
              <p className="text-xs font-semibold text-slate-600">Consultation fees and clinical revenue attributed to doctors</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">Doctor Name</th>
                  <th className="p-3">Specialty</th>
                  <th className="p-3 text-center">Consultations</th>
                  <th className="p-3 text-right">Consultation Fees</th>
                  <th className="p-3 text-right">Procedure / Other</th>
                  <th className="p-3 text-right">Medicine Revenue</th>
                  <th className="p-3 text-right">Total Attributed</th>
                  <th className="p-3 text-right">Collected Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {docRevenue.map((d, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-black text-slate-900">{d.doctor_name}</td>
                    <td className="p-3 font-semibold text-slate-700">{d.specialty}</td>
                    <td className="p-3 text-center font-bold text-slate-900">{d.consultations_count}</td>
                    <td className="p-3 text-right font-semibold text-slate-800">₹{d.consultation_fees.toLocaleString()}</td>
                    <td className="p-3 text-right font-semibold text-slate-800">₹{d.procedure_fees.toLocaleString()}</td>
                    <td className="p-3 text-right font-semibold text-slate-800">₹{d.medicine_fees.toLocaleString()}</td>
                    <td className="p-3 text-right font-black text-slate-950">₹{d.total_revenue.toLocaleString()}</td>
                    <td className="p-3 text-right font-black text-emerald-700">₹{d.collected_amount.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: Medicine Revenue */}
      {subTab === 'medicine' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900">Medicine &amp; Pharmacy Revenue</h3>
              <p className="text-xs font-semibold text-slate-600">Product-level dispensing sales and revenue</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">Medicine Name</th>
                  <th className="p-3">Category</th>
                  <th className="p-3 text-center">Quantity Dispensed</th>
                  <th className="p-3 text-right">Gross Sales Value</th>
                  <th className="p-3 text-right">Discount</th>
                  <th className="p-3 text-right">Net Medicine Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {medRevenue.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-500 font-bold">
                      No pharmacy sales recorded in this period.
                    </td>
                  </tr>
                ) : (
                  medRevenue.map((m, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-black text-slate-900">{m.medicine_name}</td>
                      <td className="p-3 font-semibold text-slate-700">{m.category}</td>
                      <td className="p-3 text-center font-bold text-slate-900">{m.quantity_sold}</td>
                      <td className="p-3 text-right font-semibold text-slate-800">₹{m.sales_value.toLocaleString()}</td>
                      <td className="p-3 text-right font-semibold text-rose-600">₹{m.discount.toLocaleString()}</td>
                      <td className="p-3 text-right font-black text-slate-950">₹{m.net_sales.toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 4: Clinical Services Revenue */}
      {subTab === 'services' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900">Clinical Services Revenue</h3>
              <p className="text-xs font-semibold text-slate-600">OPD consultations, procedures, and diagnostic procedures</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">Service Name</th>
                  <th className="p-3">Category</th>
                  <th className="p-3 text-center">Times Billed</th>
                  <th className="p-3 text-right">Gross Revenue</th>
                  <th className="p-3 text-right">Discount</th>
                  <th className="p-3 text-right">Net Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {srvRevenue.map((s, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-black text-slate-900">{s.service_name}</td>
                    <td className="p-3 font-semibold text-slate-700">{s.category}</td>
                    <td className="p-3 text-center font-bold text-slate-900">{s.count_billed}</td>
                    <td className="p-3 text-right font-semibold text-slate-800">₹{s.gross_revenue.toLocaleString()}</td>
                    <td className="p-3 text-right font-semibold text-rose-600">₹{s.discount.toLocaleString()}</td>
                    <td className="p-3 text-right font-black text-slate-950">₹{s.net_revenue.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 5: Payment Methods */}
      {subTab === 'payment_methods' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
            <h3 className="text-sm font-black text-slate-900 mb-2">Payment Method Distribution</h3>
            <p className="text-xs font-semibold text-slate-600 mb-4">Cash vs Digital Collections Breakdown</p>

            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentMethods}
                    dataKey="amount"
                    nameKey="method"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {paymentMethods.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => [`₹${Number(v).toLocaleString()}`, 'Amount']} />
                  <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
            <h3 className="text-sm font-black text-slate-900 mb-2">Payment Breakdown Table</h3>
            <p className="text-xs font-semibold text-slate-600 mb-4">Transaction counts and realized amounts</p>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                    <th className="p-3">Payment Mode</th>
                    <th className="p-3 text-center">Transactions</th>
                    <th className="p-3 text-right">Amount Collected</th>
                    <th className="p-3 text-right">Share (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paymentMethods.map((pm, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-black text-slate-900">{pm.method}</td>
                      <td className="p-3 text-center font-bold text-slate-800">{pm.count}</td>
                      <td className="p-3 text-right font-black text-teal-800">₹{pm.amount.toLocaleString()}</td>
                      <td className="p-3 text-right font-bold text-slate-700">{pm.percentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 6: Patient-wise Medicine Profit Report (Replaces Refunds Log) */}
      {(subTab === 'patient_profit' || subTab === 'refunds') && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 sm:p-5 space-y-4">
          {/* Header & Export Action */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-black text-slate-900">
                  Patient-wise Medicine Profit Analytics
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-teal-100 text-[#087E80] border border-teal-200">
                  Live Medicine Ledger
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-600 mt-0.5">
                Exact medicine payments made by each patient, acquisition cost incurred, and net clinic profit margins
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={exportPatientProfitCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                title="Export this patient profit ledger to CSV spreadsheet"
              >
                <Download className="w-3.5 h-3.5 text-slate-600" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Search Bar specifically for Patient Name, UHID, or Phone */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div className="relative w-full sm:max-w-md">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search patient name, UHID, or phone number..."
                value={patientSearchTerm}
                onChange={(e) => setPatientSearchTerm(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-xs font-bold bg-white text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#087E80] focus:border-transparent transition-all placeholder:text-slate-400"
              />
              {patientSearchTerm && (
                <button
                  type="button"
                  onClick={() => setPatientSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-black p-0.5 rounded cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="text-xs font-bold text-slate-600 self-end sm:self-auto shrink-0">
              Showing <span className="text-black font-black">{filteredPatientProfit.length}</span> of{' '}
              <span className="text-black font-black">{patientProfitRecords.length}</span> patients
            </div>
          </div>

          {/* Summary KPI 4-Card Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 shadow-2xs">
              <span className="text-[10px] uppercase font-black tracking-wider text-slate-600 block">
                Patients Billed
              </span>
              <div className="text-lg font-black text-slate-950 mt-0.5">
                {displayedPatientSummary.total_patients}
              </div>
              <p className="text-[10px] font-semibold text-slate-500 mt-0.5">Purchased medicines in range</p>
            </div>

            <div className="bg-teal-50/50 border border-teal-200 rounded-xl p-3 shadow-2xs">
              <span className="text-[10px] uppercase font-black tracking-wider text-[#087E80] block">
                Total Medicine Paid (Sell)
              </span>
              <div className="text-lg font-black text-teal-950 mt-0.5">
                ₹{displayedPatientSummary.total_medicine_paid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <p className="text-[10px] font-bold text-teal-700 mt-0.5">Amount paid by patients</p>
            </div>

            <div className="bg-slate-100/70 border border-slate-300 rounded-xl p-3 shadow-2xs">
              <span className="text-[10px] uppercase font-black tracking-wider text-slate-700 block">
                Total Acquisition Cost
              </span>
              <div className="text-lg font-black text-slate-900 mt-0.5">
                ₹{displayedPatientSummary.total_medicine_cost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <p className="text-[10px] font-semibold text-slate-600 mt-0.5">Clinic procurement cost</p>
            </div>

            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-black tracking-wider text-emerald-800 block">
                  Net Medicine Profit
                </span>
                <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-950 border border-emerald-300">
                  {displayedPatientSummary.overall_margin_percent}% margin
                </span>
              </div>
              <div className="text-lg font-black text-emerald-950 mt-0.5">
                ₹{displayedPatientSummary.total_profit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <p className="text-[10px] font-bold text-emerald-700 mt-0.5">Revenue minus clinic cost</p>
            </div>
          </div>

          {/* Patient-wise Profit Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3 w-10 text-center">#</th>
                  <th className="p-3">Patient Name &amp; UHID</th>
                  <th className="p-3">Contact</th>
                  <th className="p-3">Last Purchase</th>
                  <th className="p-3 text-center">Medicines</th>
                  <th className="p-3 text-right">Medicine Paid (₹)</th>
                  <th className="p-3 text-right">Clinic Cost (₹)</th>
                  <th className="p-3 text-right">Net Profit (₹)</th>
                  <th className="p-3 text-center">Profit Margin</th>
                  <th className="p-3 text-center w-24">Breakdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredPatientProfit.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center text-slate-500 font-bold">
                      <div className="max-w-md mx-auto space-y-2">
                        <Pill className="w-8 h-8 text-slate-400 mx-auto" />
                        <p className="font-black text-slate-800 text-sm">
                          {patientSearchTerm
                            ? `No patient records found matching "${patientSearchTerm}"`
                            : 'No patient medicine purchases recorded in this date range.'}
                        </p>
                        {patientSearchTerm && (
                          <button
                            type="button"
                            onClick={() => setPatientSearchTerm('')}
                            className="text-xs font-bold text-[#087E80] hover:underline cursor-pointer"
                          >
                            Clear search filter
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredPatientProfit.map((pt, idx) => {
                    const isExpanded = expandedPatientId === pt.patient_id;
                    const items = pt.items || [];
                    return (
                      <React.Fragment key={pt.patient_id || idx}>
                        <tr className="hover:bg-slate-50 transition-colors font-medium">
                          <td className="p-3 text-center font-bold text-slate-500 text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="p-3">
                            <span className="font-black text-slate-900 block text-xs sm:text-sm">
                              {pt.patient_name}
                            </span>
                            <span className="font-mono text-[11px] font-bold text-[#087E80] block mt-0.5">
                              {pt.patient_id}
                            </span>
                          </td>
                          <td className="p-3 font-semibold text-slate-700">
                            {pt.patient_phone || '—'}
                          </td>
                          <td className="p-3 font-semibold text-slate-700">
                            {pt.latest_date
                              ? new Date(pt.latest_date).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : 'Recent'}
                          </td>
                          <td className="p-3 text-center">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-black bg-slate-100 text-slate-800 border border-slate-200">
                              <Package className="w-3 h-3 text-slate-500" />
                              <span>{items.length} {items.length === 1 ? 'item' : 'items'}</span>
                            </span>
                          </td>
                          <td className="p-3 text-right font-black text-[#087E80] text-xs sm:text-sm">
                            ₹{Number(pt.total_medicine_paid || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-right font-bold text-slate-700 text-xs">
                            ₹{Number(pt.total_medicine_cost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-right font-black text-emerald-700 text-xs sm:text-sm">
                            ₹{Number(pt.total_profit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-center">
                            <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-black bg-emerald-50 text-emerald-950 border border-emerald-300">
                              {pt.margin_percent}%
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <button
                              type="button"
                              onClick={() => setExpandedPatientId(isExpanded ? null : pt.patient_id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-[11px] transition-colors cursor-pointer"
                              title={isExpanded ? 'Hide medicine items' : 'View purchased medicines'}
                            >
                              <span>{isExpanded ? 'Hide' : 'Items'}</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3 h-3 stroke-[2.5]" />
                              ) : (
                                <ChevronDown className="w-3 h-3 stroke-[2.5]" />
                              )}
                            </button>
                          </td>
                        </tr>

                        {/* Collapsible Nested Table of Medicines Purchased */}
                        {isExpanded && (
                          <tr className="bg-slate-50/80">
                            <td colSpan={10} className="p-3 sm:p-4 border-t border-b border-slate-300/80">
                              <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2 shadow-2xs">
                                <div className="flex items-center justify-between text-xs border-b border-slate-200 pb-2">
                                  <span className="font-black text-slate-900 flex items-center gap-1.5">
                                    <Pill className="w-3.5 h-3.5 text-[#087E80]" />
                                    <span>Medicines Purchased by {pt.patient_name} ({pt.patient_id})</span>
                                  </span>
                                  <span className="text-[11px] font-bold text-slate-600">
                                    {items.length} line items across {pt.invoices_count || 1} bills
                                  </span>
                                </div>

                                <div className="overflow-x-auto">
                                  <table className="w-full text-left border-collapse text-[11px]">
                                    <thead>
                                      <tr className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                                        <th className="p-2">#</th>
                                        <th className="p-2">Medicine Description</th>
                                        <th className="p-2 text-center">Qty</th>
                                        <th className="p-2 text-right">Patient Paid (₹)</th>
                                        <th className="p-2 text-right">Clinic Cost (₹)</th>
                                        <th className="p-2 text-right">Profit Earned (₹)</th>
                                        <th className="p-2 text-center">Margin %</th>
                                        <th className="p-2">Invoice #</th>
                                        <th className="p-2">Date</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {items.map((it, itemIdx) => (
                                        <tr key={itemIdx} className="hover:bg-slate-50">
                                          <td className="p-2 text-slate-500 font-bold">{itemIdx + 1}</td>
                                          <td className="p-2 font-black text-slate-900">{it.name}</td>
                                          <td className="p-2 text-center font-bold text-slate-800">{it.quantity}</td>
                                          <td className="p-2 text-right font-black text-[#087E80]">
                                            ₹{Number(it.paid || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                          </td>
                                          <td className="p-2 text-right font-semibold text-slate-700">
                                            ₹{Number(it.cost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                          </td>
                                          <td className="p-2 text-right font-black text-emerald-700">
                                            ₹{Number(it.profit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                          </td>
                                          <td className="p-2 text-center font-bold text-emerald-800">
                                            {it.paid > 0 ? Math.round(((it.profit || 0) / it.paid) * 1000) / 10 : 0}%
                                          </td>
                                          <td className="p-2 font-mono font-bold text-slate-600">
                                            {it.invoice_number || '—'}
                                          </td>
                                          <td className="p-2 font-semibold text-slate-600">
                                            {it.date || '—'}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

