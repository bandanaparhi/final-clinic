'use client';

import React from 'react';
import { Pill, AlertTriangle, Calendar, Database, PackageCheck } from 'lucide-react';

export default function PharmacyStats({ medicines = [] }) {
  const totalMedicines = medicines.length;
  
  const today = new Date();
  
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let expiredCount = 0;
  let expiringSoonCount = 0;
  let inStockCount = 0;
  let totalValue = 0;
  let totalInvestment = 0;

  medicines.forEach((m) => {
    const qty = Number(m.stockQuantity ?? m.stock_qty ?? 0);
    const reorder = Number(m.minimumStock ?? m.min_stock_level ?? m.reorder_level ?? 20);
    const price = Number(m.sellingPrice ?? m.selling_price ?? m.unitPrice ?? m.unit_price ?? 0);
    const cost = Number(m.costPrice ?? m.cost_price ?? m.purchasePrice ?? m.purchase_price ?? 0);

    const pkg = String(m.packagingBreakdown || m.packaging_breakdown || '').toLowerCase();
    const ps = Number(m.pack_size || m.packSize || 1);
    let mult = qty;
    if (pkg.includes('strip')) {
      const match = pkg.match(/(\d+)\s*strip/);
      const looseMatch = pkg.match(/strip\w*\s*\+\s*(\d+)/);
      if (match) {
        const strips = parseFloat(match[1]);
        const loose = looseMatch ? parseFloat(looseMatch[1]) : 0;
        mult = ps > 1 ? strips + (loose / ps) : strips;
      } else if (ps > 1) {
        mult = qty / ps;
      }
    } else if (ps > 1) {
      mult = qty / ps;
    }

    const itemCostVal = m.purchase_value != null ? Number(m.purchase_value) : mult * cost;
    const itemRetailVal = m.retail_value != null ? Number(m.retail_value) : mult * price;

    totalValue += itemRetailVal;
    totalInvestment += itemCostVal;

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
  const projectedProfit = Math.max(0, totalValue - totalInvestment);
  const profitMargin = totalValue > 0 ? ((projectedProfit / totalValue) * 100).toFixed(1) : '0.0';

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
            ₹{Math.round(totalValue).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] font-semibold text-emerald-600 mt-0.5">
            +₹{Math.round(projectedProfit).toLocaleString('en-IN')} ({profitMargin}%) Profit
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Investment (Cost):</span>
          <span className="font-mono font-semibold text-slate-800">₹{Math.round(totalInvestment).toLocaleString('en-IN')}</span>
        </div>
      </div>
    </div>
  );
}
