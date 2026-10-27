'use client';

import React from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { initialStockAlerts } from '@/data/mockData';
import { Package, AlertTriangle, Plus } from 'lucide-react';

export default function InventoryPage() {
  return (
    <DashboardLayout title="Inventory & Supplies">
      <div className="space-y-4 max-w-[1536px] mx-auto">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Clinical Consumables & Medical Supplies Stock</h2>
            <p className="text-[11px] text-slate-500">Live storage monitoring across clinic treatment rooms and storage</p>
          </div>
          <button className="flex items-center justify-center gap-1.5 bg-[#087E80] text-white px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0">
            <Plus className="w-3.5 h-3.5" />
            <span>Restock Order</span>
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] uppercase font-bold text-slate-400">
                  <th className="pb-3">Item Name</th>
                  <th className="pb-3">Unit</th>
                  <th className="pb-3">Current Stock</th>
                  <th className="pb-3">Minimum Safe Level</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {initialStockAlerts.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-3 font-semibold text-slate-800">{item.name}</td>
                    <td className="py-3 text-slate-500">{item.unit}</td>
                    <td className="py-3 font-bold text-slate-900">{item.current}</td>
                    <td className="py-3 text-slate-600">{item.min}</td>
                    <td className="py-3">
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-600 border border-rose-200">
                        Low Stock
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button className="text-[#087E80] hover:underline font-semibold">Reorder</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
