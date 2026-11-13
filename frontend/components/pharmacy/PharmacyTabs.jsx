'use client';

import React from 'react';
import { Package, FileText, History, ArrowLeftRight, Users2 } from 'lucide-react';

export default function PharmacyTabs({
  activeTab,
  onTabChange,
  subTab,
  onSubTabChange,
  activeMainTab,
  setActiveMainTab,
  activeSubFilter,
  setActiveSubFilter,
  counts = {},
}) {
  const currentTab = activeTab || activeMainTab || 'inventory';
  const handleTabChange = onTabChange || setActiveMainTab || (() => {});
  const currentSubTab = subTab || activeSubFilter || 'all';
  const handleSubTabChange = onSubTabChange || setActiveSubFilter || (() => {});

  const mainTabs = [
    { id: 'inventory', label: 'Inventory', icon: Package, badge: counts.totalMedicines },
    { id: 'prescriptions', label: 'Prescriptions', icon: FileText, badge: counts.pendingPrescriptions },
    { id: 'history', label: 'Dispensing History', icon: History },
    { id: 'movements', label: 'Stock Movements', icon: ArrowLeftRight },
    { id: 'suppliers', label: 'Suppliers', icon: Users2 },
  ];

  const subFilters = [
    { id: 'all', label: 'All Medicines' },
    { id: 'low-stock', label: 'Low Stock' },
    { id: 'expiring', label: 'Expiring Soon' },
    { id: 'expired', label: 'Expired' },
    { id: 'categories', label: 'Categories' },
  ];

  return (
    <div className="space-y-3">
      {/* Top Main Section Switcher Tabs */}
      <div className="bg-white border border-slate-300 rounded-xl px-3 py-1.5 shadow-2xs flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto w-full sm:w-auto">
          {mainTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.id || (tab.id === 'history' && currentTab === 'dispensing');
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-teal-50 text-[#087E80] border border-teal-300 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 stroke-[2.5] ${isActive ? 'text-[#087E80]' : 'text-slate-500'}`} />
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge !== null && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                      isActive ? 'bg-[#087E80] text-white' : 'bg-slate-100 text-slate-700'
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

      {/* Sub-Filters Bar (Visible on Inventory tab) */}
      {currentTab === 'inventory' && (
        <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 pb-2">
          {subFilters.map((sub) => {
            const isSubActive =
              currentSubTab === sub.id ||
              (sub.id === 'low-stock' && currentSubTab === 'low_stock');
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => handleSubTabChange(sub.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  isSubActive
                    ? 'bg-teal-50 text-[#087E80] border border-teal-300'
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
