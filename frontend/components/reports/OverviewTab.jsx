'use client';

import React from 'react';
import {
  Users,
  CalendarCheck,
  CheckCircle2,
  DollarSign,
  CreditCard,
  AlertCircle,
  Pill,
  RotateCcw,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  ExternalLink,
  Stethoscope,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

export default function OverviewTab({
  overviewData = {},
  onNavigateTab,
  onViewInvoice,
  isLoading = false,
}) {
  const kpis = overviewData?.kpis || {};
  const revTrend = overviewData?.revenue_trend || [];
  const aptTrend = overviewData?.appointment_trend || [];
  const topDoctors = overviewData?.top_doctors || [];
  const topMedicines = overviewData?.top_medicines || [];
  const recentInvoices = overviewData?.recent_invoices || [];

  const cardsConfig = [
    {
      id: 'total_patients',
      label: 'Total Patients',
      kpiKey: 'total_patients',
      icon: Users,
      color: 'text-blue-600 bg-blue-50 border-blue-200',
      tabTarget: 'patients',
      isCurrency: false,
    },
    {
      id: 'total_appointments',
      label: 'Total Appointments',
      kpiKey: 'total_appointments',
      icon: CalendarCheck,
      color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
      tabTarget: 'appointments',
      isCurrency: false,
    },
    {
      id: 'completed_consultations',
      label: 'Completed Consultations',
      kpiKey: 'completed_consultations',
      icon: CheckCircle2,
      color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
      tabTarget: 'appointments',
      isCurrency: false,
    },
    {
      id: 'total_invoiced',
      label: 'Total Invoiced Amount',
      kpiKey: 'total_invoiced',
      icon: DollarSign,
      color: 'text-slate-800 bg-slate-100 border-slate-300',
      tabTarget: 'financial',
      isCurrency: true,
    },
    {
      id: 'total_collected',
      label: 'Total Amount Collected',
      kpiKey: 'total_collected',
      icon: CreditCard,
      color: 'text-teal-700 bg-teal-50 border-teal-200',
      tabTarget: 'financial',
      isCurrency: true,
    },
    {
      id: 'pending_payments',
      label: 'Pending Payments',
      kpiKey: 'pending_payments',
      icon: AlertCircle,
      color: 'text-amber-600 bg-amber-50 border-amber-200',
      tabTarget: 'financial',
      isCurrency: true,
    },
    {
      id: 'total_pharmacy_sales',
      label: 'Total Pharmacy Sales',
      kpiKey: 'total_pharmacy_sales',
      icon: Pill,
      color: 'text-purple-600 bg-purple-50 border-purple-200',
      tabTarget: 'pharmacy',
      isCurrency: true,
    },
    {
      id: 'total_refunds',
      label: 'Total Refunds',
      kpiKey: 'total_refunds',
      icon: RotateCcw,
      color: 'text-rose-600 bg-rose-50 border-rose-200',
      tabTarget: 'financial',
      isCurrency: true,
    },
  ];

  if (isLoading) {
    return (
      <div className="py-24 text-center">
        <div className="w-10 h-10 border-4 border-[#087E80] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm font-bold text-slate-800">Calculating analytics from database...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 8 Summary KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cardsConfig.map((c) => {
          const item = kpis[c.kpiKey] || {
            formatted_current: c.isCurrency ? '₹0.00' : '0',
            formatted_previous: c.isCurrency ? '₹0.00' : '0',
            change_pct: 0,
            is_increase: true,
          };
          const Icon = c.icon;

          return (
            <div
              key={c.id}
              onClick={() => onNavigateTab && onNavigateTab(c.tabTarget)}
              className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm hover:shadow-md hover:border-[#087E80] transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 tracking-wide">
                  {c.label}
                </span>
                <div className={`p-2 rounded-lg border shrink-0 ${c.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <div className="mt-2">
                <div className="text-2xl font-black text-slate-950 tracking-tight">
                  {item.formatted_current}
                </div>

                <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1 text-[11px] font-bold">
                    {item.change_pct >= 0 ? (
                      <span className="text-emerald-800 flex items-center gap-0.5">
                        <TrendingUp className="w-3.5 h-3.5" />
                        +{item.change_pct}%
                      </span>
                    ) : (
                      <span className="text-rose-800 flex items-center gap-0.5">
                        <TrendingDown className="w-3.5 h-3.5" />
                        {item.change_pct}%
                      </span>
                    )}
                    <span className="text-slate-600 font-semibold ml-1">vs prev period</span>
                  </div>

                  <span className="text-[11px] font-bold text-[#087E80] flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    View <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Row 2: Charts (Revenue Trends & Appointment Volume) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Trends Chart */}
        <div className="bg-white rounded-xl border border-slate-300 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-black text-slate-900">Revenue Flow &amp; Collections</h3>
              <p className="text-xs font-semibold text-slate-600">Daily Invoiced vs Collected vs Outstanding</p>
            </div>
            <button
              onClick={() => onNavigateTab && onNavigateTab('financial')}
              className="text-xs font-bold text-[#087E80] hover:underline flex items-center gap-1"
            >
              Details <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          <div className="h-64 w-full">
            {revTrend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs font-bold text-slate-500">
                No revenue records in this date range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorInvoiced" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#087E80" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#087E80" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="colorCollected" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fill: '#334155', fontSize: 11, fontWeight: 'bold' }} />
                  <YAxis tick={{ fill: '#334155', fontSize: 11, fontWeight: 'bold' }} tickFormatter={(v) => `₹${v}`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0F172A', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                    formatter={(val) => [`₹${Number(val).toLocaleString()}`, '']}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                  <Area type="monotone" dataKey="invoiced" name="Invoiced Amount" stroke="#087E80" fillOpacity={1} fill="url(#colorInvoiced)" strokeWidth={2} />
                  <Area type="monotone" dataKey="collected" name="Collected Amount" stroke="#10B981" fillOpacity={1} fill="url(#colorCollected)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Appointment Trends Chart */}
        <div className="bg-white rounded-xl border border-slate-300 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-black text-slate-900">Appointment &amp; Consultation Throughput</h3>
              <p className="text-xs font-semibold text-slate-600">Daily appointment volume by status</p>
            </div>
            <button
              onClick={() => onNavigateTab && onNavigateTab('appointments')}
              className="text-xs font-bold text-[#087E80] hover:underline flex items-center gap-1"
            >
              Details <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          <div className="h-64 w-full">
            {aptTrend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs font-bold text-slate-500">
                No appointment records in this date range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={aptTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fill: '#334155', fontSize: 11, fontWeight: 'bold' }} />
                  <YAxis tick={{ fill: '#334155', fontSize: 11, fontWeight: 'bold' }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0F172A', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                  <Bar dataKey="total" name="Total Bookings" fill="#64748B" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="completed" name="Completed" fill="#087E80" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="cancelled" name="Cancelled" fill="#F43F5E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Top Performers & Recent Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top Doctors Card */}
        <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
            <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <Stethoscope className="w-4 h-4 text-[#087E80]" />
              Top Doctors by Revenue
            </h4>
            <button
              onClick={() => onNavigateTab && onNavigateTab('doctor_performance')}
              className="text-[11px] font-bold text-[#087E80] hover:underline"
            >
              All Doctors
            </button>
          </div>

          <div className="space-y-2.5">
            {topDoctors.length === 0 ? (
              <p className="text-xs font-semibold text-slate-500 py-4 text-center">No doctor records found.</p>
            ) : (
              topDoctors.map((doc, idx) => (
                <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors">
                  <div>
                    <div className="text-xs font-bold text-slate-900">{doc.doctor_name}</div>
                    <div className="text-[11px] font-semibold text-slate-600">{doc.specialty} • {doc.consultations} consults</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-black text-slate-900">₹{doc.revenue.toLocaleString()}</div>
                    <div className="text-[10px] font-bold text-emerald-700">Attributed</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Top Dispensed Medicines */}
        <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
            <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <Pill className="w-4 h-4 text-purple-600" />
              Top Medicines Dispensed
            </h4>
            <button
              onClick={() => onNavigateTab && onNavigateTab('pharmacy')}
              className="text-[11px] font-bold text-[#087E80] hover:underline"
            >
              Pharmacy
            </button>
          </div>

          <div className="space-y-2.5">
            {topMedicines.length === 0 ? (
              <p className="text-xs font-semibold text-slate-500 py-4 text-center">No medicine sales recorded.</p>
            ) : (
              topMedicines.map((med, idx) => (
                <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors">
                  <div>
                    <div className="text-xs font-bold text-slate-900 truncate max-w-[150px]">{med.medicine_name}</div>
                    <div className="text-[11px] font-semibold text-slate-600">{med.quantity} units dispensed</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-black text-slate-900">₹{med.amount.toLocaleString()}</div>
                    <div className="text-[10px] font-bold text-purple-700">Gross Sales</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Invoices Preview */}
        <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
            <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-teal-700" />
              Recent Billing Transactions
            </h4>
            <button
              onClick={() => onNavigateTab && onNavigateTab('financial')}
              className="text-[11px] font-bold text-[#087E80] hover:underline"
            >
              View Invoices
            </button>
          </div>

          <div className="space-y-2">
            {recentInvoices.length === 0 ? (
              <p className="text-xs font-semibold text-slate-500 py-4 text-center">No invoices generated.</p>
            ) : (
              recentInvoices.map((inv) => (
                <div
                  key={inv.id}
                  onClick={() => onViewInvoice && onViewInvoice(inv)}
                  className="flex items-center justify-between p-2 rounded-lg bg-slate-50 hover:bg-teal-50/50 hover:border-teal-200 border border-transparent transition-all cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900">{inv.patient_name}</div>
                    <div className="text-[11px] font-semibold text-slate-600">{inv.invoice_number} • {inv.payment_method}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-black text-slate-900">₹{inv.net_payable.toLocaleString()}</div>
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-black ${
                        inv.payment_status === 'Paid'
                          ? 'bg-emerald-100 text-emerald-800'
                          : inv.payment_status === 'Partially Paid'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {inv.payment_status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

