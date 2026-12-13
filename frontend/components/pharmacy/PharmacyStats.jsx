'use client';

import React from 'react';
import { Pill, AlertTriangle, Calendar, Database, PackageCheck } from 'lucide-react';
import {
  summarizeInventoryPotential,
  formatSignedRupees,
  formatPercent,
  profitTone,
} from '@/services/inventoryValuation';

function PharmacyStats({ medicines = [] }) {
  const totalMedicines = medicines.length;
  
  const today = new Date();
  
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let expiredCount = 0;
  let expiringSoonCount = 0;
  let inStockCount = 0;

  medicines.forEach((m) => {
    const qty = Number(m.stockQuantity ?? m.stock_qty ?? 0);
    const reorder = Number(m.minimumStock ?? m.min_stock_level ?? m.reorder_level ?? 20);
    if (m.expiryDate || m.expiry_date) {
      const expDate = new Date(m.expiryDate || m.expiry_date);
      const diffDays = Math.ceil((expDate - today) / (1000 * 60 * 60 * 24));
      if (diffDays < 0) {
        expiredCount += 1;
      } else if (diffDays <= 90) {
        expiringSoonCount += 1;
      }
    }

    if (qty <= 0) {
      outOfStockCount += 1;
    } else if (qty <= reorder) {
      lowStockCount += 1;
    } else {
      inStockCount += 1;
    }
  });

  const totalAlerts = expiredCount + expiringSoonCount;
  // Same server figures as the Inventory page: sellable stock only, GST excluded from profit.
  const valuation = summarizeInventoryPotential(medicines);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Card 1: Total Catalogue Medicines */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Total Medicines</span>
          <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
            <Pill className="w-4 h-4" />
          </div>
        </div>

        <div className="my-1.5">
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {totalMedicines}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5 text-[11px] text-emerald-600 font-semibold">
          <PackageCheck className="w-3.5 h-3.5" />
          <span>{inStockCount} items in stock</span>
        </div>
      </div>

      {/* Card 2: Low Stock Items */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Low Stock & Out of Stock</span>
          <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
            <AlertTriangle className="w-4 h-4" />
          </div>
        </div>

        <div className="my-1.5">
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {lowStockCount + outOfStockCount}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5 text-[11px] text-amber-600 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
          <span>
            {lowStockCount} low stock · {outOfStockCount} out of stock
          </span>
        </div>
      </div>

      {/* Card 3: Expired / Expiring Soon */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Expiry Warnings</span>
          <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500">
            <Calendar className="w-4 h-4" />
          </div>
        </div>

        <div className="my-1.5">
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {totalAlerts}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-[11px] font-medium text-slate-600">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block" />
            <span className="text-rose-600 font-semibold">{expiredCount} expired</span>
          </span>
          <span>·</span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
            <span className="text-amber-700">{expiringSoonCount} expiring &lt;90d</span>
          </span>
        </div>
      </div>

      {/* Card 4: Total Stock Valuation */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Inventory Valuation</span>
          <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
            <Database className="w-4 h-4" />
          </div>
        </div>

        <div className="my-1.5">
          <div className="text-xl font-bold font-mono text-slate-900 tracking-tight">
            {formatSignedRupees(valuation.mrpValue)}
          </div>
          <div
            className={`text-[11px] font-semibold mt-0.5 ${profitTone(valuation.potentialProfit)}`}
            title="If the sellable stock sells at MRP: MRP minus purchase price, both without GST. Unsold, not revenue."
          >
            {formatSignedRupees(valuation.potentialProfit)} ({formatPercent(valuation.marginPercent)}) Potential profit
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Purchase value:</span>
          <span className="font-mono font-semibold text-slate-800">{formatSignedRupees(valuation.purchaseValue)}</span>
        </div>
      </div>
    </div>
  );
}

// Recomputes only when the medicine list changes, not on every keystroke or toast.
export default React.memo(PharmacyStats);
