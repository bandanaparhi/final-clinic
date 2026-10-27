'use client';

import React from 'react';
import {
  Plus,
  ArrowDownToLine,
  ArrowUpFromLine,
  FileText,
  AlertCircle,
  Pill,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { medicineCategories } from '@/data/mockMedicines';

export default function PharmacyAlerts({
  onOpenAddMedicine,
  onOpenStockIn,
  onOpenDispense,
  onViewExpiryAlerts,
  onSelectCategory,
}) {
  const expiryAlertsList = [
    {
      name: 'Amoxicillin 625mg',
      note: 'Expiring in 5 days',
      badge: '5 days',
      badgeColor: 'bg-rose-100 text-rose-700',
    },
    {
      name: 'Doxycycline 100mg',
      note: 'Expiring in 12 days',
      badge: '12 days',
      badgeColor: 'bg-amber-100 text-amber-700',
    },
    {
      name: 'Metronidazole 400mg',
      note: 'Expiring in 18 days',
      badge: '18 days',
      badgeColor: 'bg-amber-100 text-amber-700',
    },
    {
      name: 'Pantoprazole 40mg',
      note: 'Expired on 10 Oct 2026',
      badge: 'Expired',
      badgeColor: 'bg-rose-500 text-white font-bold',
    },
    {
      name: 'Ranitidine 150mg',
      note: 'Expired on 05 Oct 2026',
      badge: 'Expired',
      badgeColor: 'bg-rose-500 text-white font-bold',
    },
  ];

  return (
    <div className="space-y-4">
      {/* 1. Quick Actions Card */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-card">
        <h3 className="text-xs font-bold text-slate-900 mb-3 tracking-tight">
          Quick Actions
        </h3>
        <div className="space-y-1.5">
          <button
            onClick={onOpenAddMedicine}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:text-[#087E80] hover:bg-teal-50/60 border border-slate-200/70 transition-colors text-left"
          >
            <Plus className="w-3.5 h-3.5 text-[#087E80]" />
            <span>Add Medicine</span>
          </button>

          <button
            onClick={onOpenStockIn}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:text-[#087E80] hover:bg-teal-50/60 border border-slate-200/70 transition-colors text-left"
          >
            <ArrowDownToLine className="w-3.5 h-3.5 text-teal-600" />
            <span>Record Stock In</span>
          </button>

          <button
            onClick={onOpenDispense}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:text-[#087E80] hover:bg-teal-50/60 border border-slate-200/70 transition-colors text-left"
          >
            <ArrowUpFromLine className="w-3.5 h-3.5 text-blue-600" />
            <span>Record Stock Out</span>
          </button>

          <button
            onClick={onViewExpiryAlerts}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:text-[#087E80] hover:bg-teal-50/60 border border-slate-200/70 transition-colors text-left"
          >
            <FileText className="w-3.5 h-3.5 text-slate-500" />
            <span>View Purchase History</span>
          </button>
        </div>
      </div>

      {/* 2. Expiry Alerts Widget */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-card">
        <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
          <h3 className="text-xs font-bold text-slate-900 tracking-tight">
            Expiry Alerts
          </h3>
          <button
            onClick={onViewExpiryAlerts}
            className="text-[11px] font-semibold text-[#087E80] hover:underline"
          >
            View All
          </button>
        </div>

        <div className="space-y-2.5">
          {expiryAlertsList.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between text-xs py-1 hover:bg-slate-50 px-1 rounded transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0 pr-2">
                <div className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200">
                  <Pill className="w-3 h-3 text-slate-600" />
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-slate-800 text-[11px] truncate">
                    {item.name}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {item.note}
                  </div>
                </div>
              </div>

              <span
                className={`px-2 py-0.5 rounded text-[10px] shrink-0 font-semibold ${item.badgeColor}`}
              >
                {item.badge}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Medicine Categories Widget */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-card">
        <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
          <h3 className="text-xs font-bold text-slate-900 tracking-tight">
            Medicine Categories
          </h3>
          <button
            onClick={() => onSelectCategory && onSelectCategory('All Categories')}
            className="text-[11px] font-semibold text-[#087E80] hover:underline"
          >
            View All
          </button>
        </div>

        <div className="space-y-1.5">
          {medicineCategories.map((cat) => (
            <button
              key={cat.name}
              onClick={() => onSelectCategory && onSelectCategory(cat.name)}
              className="w-full flex items-center justify-between p-1.5 rounded-lg text-xs hover:bg-slate-50 transition-colors text-left group"
            >
              <div className="flex items-center gap-2">
                <span className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] ${cat.color}`}>
                  <Pill className="w-3 h-3" />
                </span>
                <span className="font-medium text-slate-700 group-hover:text-slate-900">
                  {cat.name}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-slate-400 group-hover:text-slate-700">
                {cat.count}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
