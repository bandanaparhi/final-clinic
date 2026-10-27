'use client';

import React from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { BarChart3, Download, TrendingUp, DollarSign } from 'lucide-react';

export default function ReportsPage() {
  return (
    <DashboardLayout title="Reports & Financials">
      <div className="space-y-4 max-w-[1536px] mx-auto">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Clinic Performance &amp; Financial Analytics</h2>
            <p className="text-[11px] text-slate-500">Monthly OPD revenue trends, doctor consultation analytics, and patient retention metrics</p>
          </div>
          <button className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors">
            <Download className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
            <span className="text-xs font-medium text-slate-500">Gross Monthly Clinic Revenue</span>
            <div className="text-2xl font-bold text-slate-900 mt-1">₹12,84,500</div>
            <span className="text-[11px] text-emerald-600 font-medium">↑ 18.4% YoY</span>
          </div>
          <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
            <span className="text-xs font-medium text-slate-500">Consultation &amp; Procedure Margin</span>
            <div className="text-2xl font-bold text-slate-900 mt-1">68.2%</div>
            <span className="text-[11px] text-slate-500">Pharmacy &amp; consumables adjusted</span>
          </div>
          <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card sm:col-span-2 lg:col-span-1">
            <span className="text-xs font-medium text-slate-500">Patient Satisfaction (CSAT)</span>
            <div className="text-2xl font-bold text-slate-900 mt-1">98.6%</div>
            <span className="text-[11px] text-teal-700 font-medium">4.92 / 5 from 340 reviews</span>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
