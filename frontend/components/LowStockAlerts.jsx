'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';

export default function LowStockAlerts() {
  const { stockAlerts } = useApp();

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-2">
        <h2 className="text-xs font-semibold text-slate-800">
          Low Stock Alerts
        </h2>
        <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-100">
          {stockAlerts.length} ITEMS
        </span>
      </div>

      {/* Rows */}
      {stockAlerts.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-400">
          0 low stock alerts · All supplies optimal
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          {stockAlerts.map((item) => {
            const percentage = Math.min(Math.round((item.current / item.min) * 100), 100);
            const isCritical = item.severity === 'critical' || item.current <= item.min * 0.2;

            return (
              <div key={item.id} className="group">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-700 font-medium group-hover:text-slate-900 transition-colors">
                    {item.name}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    <span className={`font-semibold ${isCritical ? 'text-rose-600' : 'text-slate-700'}`}>
                      {item.current}
                    </span>
                    {' '}/ {item.min}
                  </span>
                </div>

                {/* Thin horizontal stock bar matching screenshot */}
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isCritical
                        ? 'bg-rose-500'
                        : 'bg-amber-500'
                    }`}
                    style={{ width: `${Math.max(percentage, 6)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
