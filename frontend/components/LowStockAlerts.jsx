'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Package } from 'lucide-react';
import { useAuth, useClinicData } from '@/context/AppContext';

export default function LowStockAlerts() {
  const { user } = useAuth();
  const { stockAlerts } = useClinicData();
  const roleSlug = (user?.role || '').toLowerCase();

  if (roleSlug === 'receptionist') return null;

  return (
    <div className="bg-white rounded-xl border border-slate-300 p-3 sm:p-3.5 shadow-sm flex flex-col justify-between h-full group/card hover:border-amber-500/60 transition-all">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-slate-200 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-lg bg-rose-100 border border-rose-300 flex items-center justify-center text-rose-800 shrink-0">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-black text-black leading-tight truncate">
                Low Stock Alerts
              </h2>
              <p className="text-xs font-bold text-slate-800 mt-0.5 leading-tight truncate">
                Supplies below threshold
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/inventory/restock"
              className="text-xs font-bold text-white bg-[#087E80] hover:bg-[#06696B] px-2 py-0.5 rounded transition-colors leading-none"
              title="New Restock Order"
            >
              + Restock
            </Link>
            <Link
              href="/inventory"
              className="text-xs font-black uppercase tracking-wider text-rose-950 bg-rose-100 hover:bg-rose-200/80 px-2 py-0.5 rounded border border-rose-300 transition-colors leading-none"
              title="View in Inventory"
            >
              {stockAlerts.length} ITEMS
            </Link>
          </div>
        </div>

        {/* Rows with internal scroll */}
        <div className="overflow-y-auto max-h-[220px] space-y-2 pt-0.5 scrollbar-thin">
          {stockAlerts.length === 0 ? (
            <div className="py-6 text-center text-xs font-bold text-slate-700">
              0 low stock alerts · Optimal inventory levels
            </div>
          ) : (
            stockAlerts.map((item) => {
              const percentage = Math.min(Math.round((item.current / item.min) * 100), 100);
              const isCritical = item.severity === 'critical' || item.current <= item.min * 0.2;

              return (
                <Link
                  key={item.id}
                  href={`/inventory/restock?medicineId=${item.id}`}
                  className="block group/item hover:bg-slate-50 p-2 rounded-lg border border-slate-200 hover:border-amber-400 transition-all cursor-pointer"
                  title={`Restock ${item.name}`}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5 leading-none">
                    <span className="text-black font-bold text-xs sm:text-sm group-hover/item:text-[#087E80] transition-colors truncate max-w-[170px]">
                      {item.name}
                    </span>
                    <span className="text-xs font-mono font-bold shrink-0 ml-1">
                      <span className={`font-black ${isCritical ? 'text-rose-700' : 'text-black'}`}>
                        {item.current}
                      </span>
                      <span className="text-slate-800"> / {item.min}</span>
                    </span>
                  </div>

                  {/* High contrast stock bar */}
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isCritical ? 'bg-rose-600' : 'bg-amber-600'
                      }`}
                      style={{ width: `${Math.max(percentage, 8)}%` }}
                    />
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-800 font-bold leading-none mt-2">
        <Link
          href="/inventory"
          className="text-[#087E80] hover:underline flex items-center gap-1 font-extrabold"
        >
          <Package className="w-3.5 h-3.5" />
          <span>Manage Inventory</span>
        </Link>
        <span className="text-black font-extrabold">
          Auto-reorder enabled
        </span>
      </div>
    </div>
  );
}
