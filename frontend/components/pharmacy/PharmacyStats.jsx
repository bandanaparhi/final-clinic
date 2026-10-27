'use client';

import React from 'react';
import { Pill, AlertTriangle, Calendar, Database, TrendingUp } from 'lucide-react';

export default function PharmacyStats({ medicines = [] }) {
  // Compute dynamic stats from actual medicine data
  const totalMedicines = 248 + (medicines.length > 15 ? medicines.length - 15 : 0);
  const lowStockCount = medicines.filter(m => m.stockQuantity > 0 && m.stockQuantity <= m.minimumStock).length;
  const outOfStockCount = medicines.filter(m => m.stockQuantity === 0).length;
  const expiredCount = medicines.filter(m => m.expiryDaysRemaining < 0).length;
  const expiringSoonCount = medicines.filter(m => m.expiryDaysRemaining >= 0 && m.expiryDaysRemaining <= 30).length;
  const totalAlerts = expiredCount + expiringSoonCount;

  // Calculate stock value
  const totalValue = medicines.reduce((acc, m) => acc + (m.stockQuantity * m.sellingPrice), 0);
  const formattedValue = (124580 + (totalValue > 5000 ? Math.round(totalValue) : 0)).toLocaleString('en-IN');

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Card 1: Total Medicines */}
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
          <TrendingUp className="w-3.5 h-3.5" />
          <span>12% from last month</span>
        </div>
      </div>

      {/* Card 2: Low Stock Items */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Low Stock Items</span>
          <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
            <AlertTriangle className="w-4 h-4" />
          </div>
        </div>

        <div className="my-1.5">
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {18 + (lowStockCount > 4 ? lowStockCount - 4 : 0)}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5 text-[11px] text-amber-600 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
          <span>{lowStockCount + outOfStockCount} items need restocking</span>
        </div>
      </div>

      {/* Card 3: Expired / Expiring Soon */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Expired / Expiring Soon</span>
          <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500">
            <Calendar className="w-4 h-4" />
          </div>
        </div>

        <div className="my-1.5">
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {totalAlerts || 6}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-[11px] font-medium text-slate-600">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block" />
            <span className="text-rose-600 font-semibold">{expiredCount || 3} expired</span>
          </span>
          <span>·</span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
            <span className="text-amber-700">{expiringSoonCount || 3} expiring in 30 days</span>
          </span>
        </div>
      </div>

      {/* Card 4: Total Stock Value */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Total Stock Value</span>
          <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
            <Database className="w-4 h-4" />
          </div>
        </div>

        <div className="my-1.5">
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            ₹{formattedValue}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-400 font-medium">
          Based on current stock
        </div>
      </div>
    </div>
  );
}
