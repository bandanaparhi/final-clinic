'use client';

import React from 'react';
import { Package, FileText, History, ArrowLeftRight, Users2 } from 'lucide-react';

export default function PharmacyTabs({
  activeMainTab = 'inventory',
  setActiveMainTab,
  activeSubFilter = 'all',
  setActiveSubFilter,
  counts = {},
}) {
  const mainTabs = [
    { id: 'inventory', label: 'Inventory', icon: Package, badge: counts.totalMedicines || 248 },
    { id: 'prescriptions', label: 'Prescriptions', icon: FileText, badge: counts.pendingPrescriptions || 2 },
    { id: 'dispensing', label: 'Dispensing History', icon: History },
    { id: 'movements', label: 'Stock Movements', icon: ArrowLeftRight },
    { id: 'suppliers', label: 'Suppliers', icon: Users2, badge: 5 },
  ];

  const subFilters = [
    { id: 'all', label: 'All Medicines' },
    { id: 'low_stock', label: 'Low Stock' },
    { id: 'expiring', label: 'Expiring Soon' },
    { id: 'expired', label: 'Expired' },
    { id: 'categories', label: 'Categories' },
  ];

  return (
    <div className="space-y-3">
      {/* Top Main Section Switcher Tabs */}
      <div className="bg-white border border-slate-200/90 rounded-xl px-3 py-1.5 shadow-2xs flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto w-full sm:w-auto">
          {mainTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeMainTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveMainTab(tab.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-teal-50 text-[#087E80] border border-teal-200/80 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#087E80]' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      isActive ? 'bg-[#087E80] text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-Filters Bar (Visible on Inventory tab, matching screenshot) */}
      {activeMainTab === 'inventory' && (
        <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200/80 pb-2">
          {subFilters.map((sub) => {
            const isSubActive = activeSubFilter === sub.id;
            return (
              <button
                key={sub.id}
                onClick={() => setActiveSubFilter(sub.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                  isSubActive
                    ? 'bg-teal-50 text-[#087E80] font-bold border border-teal-200/80'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent'
                }`}
              >
                {sub.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
