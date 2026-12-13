'use client';

import React, { useMemo } from 'react';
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
import { medicineCategories as categoryOptions } from '@/data/options';

export default function PharmacyAlerts({
  medicines = [],
  onQuickAction,
  onOpenAddMedicine,
  onOpenStockIn,
  onOpenDispense,
  onViewExpiryAlerts,
  onSelectCategory,
  onStockInMedicine,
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

  // Category counts from the real medicines; categories not in the list count as "Others".
  const medicineCategories = useMemo(() => {
    const known = new Set(categoryOptions.map((c) => c.name.toLowerCase()));
    const counts = {};
    (medicines || []).forEach((m) => {
      const raw = (m.category || '').trim();
      const name = known.has(raw.toLowerCase())
        ? categoryOptions.find((c) => c.name.toLowerCase() === raw.toLowerCase()).name
        : 'Others';
      counts[name] = (counts[name] || 0) + 1;
    });
    return categoryOptions.map((c) => ({ ...c, count: counts[c.name] || 0 }));
  }, [medicines]);

  // Dynamic calculation from real database medicines if available
  const displayExpiryAlerts = useMemo(() => {
    if (!medicines || medicines.length === 0) return expiryAlertsList;
    const now = new Date();
    const list = medicines
      .filter((m) => {
        const expStr = m.expiryDate || m.expiry_date;
        if (!expStr) return false;
        const exp = new Date(expStr);
        if (isNaN(exp.getTime())) return false;
        const diffDays = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
        return diffDays <= 90;
      })
      .map((m) => {
        const exp = new Date(m.expiryDate || m.expiry_date);
        const diffDays = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
        const isExpired = diffDays <= 0;
        return {
          id: m.id,
          name: m.name,
          med: m,
          note: isExpired
            ? `Expired (${String(m.expiryDate || m.expiry_date).slice(0, 10)})`
            : `Expiring in ${diffDays} day${diffDays === 1 ? '' : 's'}`,
          badge: isExpired ? 'Expired' : `${diffDays} days`,
          badgeColor: isExpired
            ? 'bg-rose-500 text-white font-bold'
            : diffDays <= 15
            ? 'bg-rose-100 text-rose-700 font-bold'
            : 'bg-amber-100 text-amber-700 font-bold',
        };
      })
      .sort((a, b) => {
        if (a.badge === 'Expired' && b.badge !== 'Expired') return -1;
        if (b.badge === 'Expired' && a.badge !== 'Expired') return 1;
        return 0;
      });

    return list.length > 0 ? list.slice(0, 5) : expiryAlertsList;
  }, [medicines]);

  const handleAddMedicine = () => {
    if (onOpenAddMedicine) onOpenAddMedicine();
    else if (onQuickAction) onQuickAction('add');
  };

  const handleStockIn = (med = null) => {
    if (med && onStockInMedicine) {
      onStockInMedicine(med);
    } else if (onOpenStockIn) {
      onOpenStockIn();
    } else if (onQuickAction) {
      onQuickAction('stock-in');
    }
  };

  const handleDispense = () => {
    if (onOpenDispense) onOpenDispense();
    else if (onQuickAction) onQuickAction('dispense');
  };

  const handleViewHistory = () => {
    if (onQuickAction) onQuickAction('history');
    else if (onViewExpiryAlerts) onViewExpiryAlerts();
  };

  const handleExpiryAlerts = () => {
    if (onViewExpiryAlerts) onViewExpiryAlerts();
    else if (onQuickAction) onQuickAction('expiring');
  };

  const handleCategoryClick = (catName) => {
    if (onSelectCategory) onSelectCategory(catName);
    else if (onQuickAction) onQuickAction('category', catName);
  };

  return (
    <div className="space-y-4">
      {/* 1. Quick Actions Card */}
      <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
        <h3 className="text-xs font-black text-slate-950 mb-3 uppercase tracking-wider">
          Quick Actions
        </h3>
        <div className="space-y-2">
          <button
            type="button"
            onClick={handleAddMedicine}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-bold text-slate-800 hover:text-[#087E80] hover:bg-teal-50 border border-slate-300 transition-colors text-left cursor-pointer active:scale-[0.99]"
          >
            <div className="w-6 h-6 rounded-md bg-teal-100 flex items-center justify-center text-[#087E80] shrink-0">
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
            </div>
            <span>+ Add Medicine</span>
          </button>

          <button
            type="button"
            onClick={() => handleStockIn()}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-bold text-slate-800 hover:text-emerald-800 hover:bg-emerald-50 border border-slate-300 transition-colors text-left cursor-pointer active:scale-[0.99]"
          >
            <div className="w-6 h-6 rounded-md bg-emerald-100 flex items-center justify-center text-emerald-700 shrink-0">
              <ArrowDownToLine className="w-3.5 h-3.5 stroke-[2.5]" />
            </div>
            <span>Record Stock In (GRN)</span>
          </button>

          <button
            type="button"
            onClick={handleDispense}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-bold text-slate-800 hover:text-blue-800 hover:bg-blue-50 border border-slate-300 transition-colors text-left cursor-pointer active:scale-[0.99]"
          >
            <div className="w-6 h-6 rounded-md bg-blue-100 flex items-center justify-center text-blue-700 shrink-0">
              <ArrowUpFromLine className="w-3.5 h-3.5 stroke-[2.5]" />
            </div>
            <span>Dispense Medicine (POS)</span>
          </button>

          <button
            type="button"
            onClick={handleViewHistory}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-bold text-slate-800 hover:text-purple-800 hover:bg-purple-50 border border-slate-300 transition-colors text-left cursor-pointer active:scale-[0.99]"
          >
            <div className="w-6 h-6 rounded-md bg-purple-100 flex items-center justify-center text-purple-700 shrink-0">
              <FileText className="w-3.5 h-3.5 stroke-[2.5]" />
            </div>
            <span>View Dispensing History</span>
          </button>
        </div>
      </div>

      {/* 2. Expiry Alerts Widget */}
      <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
        <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-200">
          <h3 className="text-xs font-black text-slate-950 uppercase tracking-wider">
            Expiry Alerts
          </h3>
          <button
            type="button"
            onClick={handleExpiryAlerts}
            className="text-[11px] font-bold text-[#087E80] hover:underline cursor-pointer"
          >
            View All →
          </button>
        </div>

        <div className="space-y-2">
          {displayExpiryAlerts.map((item, idx) => (
            <div
              key={idx}
              onClick={() => handleStockIn(item.med)}
              className="flex items-center justify-between text-xs py-1.5 hover:bg-slate-50 px-2 rounded-lg transition-colors cursor-pointer border border-transparent hover:border-slate-200"
              title={item.med ? `Click to record stock in for ${item.name}` : item.name}
            >
              <div className="flex items-center gap-2 min-w-0 pr-2">
                <div className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200">
                  <Pill className="w-3 h-3 text-slate-700" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 text-xs truncate">
                    {item.name}
                  </div>
                  <div className="text-[10px] text-slate-500 font-medium truncate">
                    {item.note}
                  </div>
                </div>
              </div>

              <span
                className={`px-2 py-0.5 rounded text-[10px] shrink-0 font-bold ${item.badgeColor}`}
              >
                {item.badge}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Medicine Categories Widget */}
      <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
        <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-200">
          <h3 className="text-xs font-black text-slate-950 uppercase tracking-wider">
            Medicine Categories
          </h3>
          <button
            type="button"
            onClick={() => handleCategoryClick('ALL')}
            className="text-[11px] font-bold text-[#087E80] hover:underline cursor-pointer"
          >
            View All
          </button>
        </div>

        <div className="space-y-1.5">
          {medicineCategories.map((cat) => (
            <button
              type="button"
              key={cat.name}
              onClick={() => handleCategoryClick(cat.name)}
              className="w-full flex items-center justify-between p-1.5 rounded-lg text-xs hover:bg-slate-50 transition-colors text-left group cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <span className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] ${cat.color}`}>
                  <Pill className="w-3 h-3" />
                </span>
                <span className="font-semibold text-slate-700 group-hover:text-slate-950">
                  {cat.name}
                </span>
              </div>
              <span className="text-[11px] font-bold text-slate-400 group-hover:text-slate-800">
                {cat.count}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
