'use client';

import React, { useState } from 'react';
import {
  PackageCheck,
  AlertTriangle,
  Clock,
  Layers,
  Search,
  Filter,
} from 'lucide-react';

export default function InventoryTab({
  pharmacyData = {},
  isLoading = false,
}) {
  const [activeSubTab, setActiveSubTab] = useState('inventory'); // 'inventory' | 'low_stock' | 'expiry' | 'batches'
  const [expiryFilter, setExpiryFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  const currentInventory = pharmacyData?.current_inventory || [];
  const lowStock = pharmacyData?.low_stock || [];
  const expiryList = pharmacyData?.expiry || [];
  const batches = pharmacyData?.batches || [];

  // Filtered Inventory
  const filteredInventory = currentInventory.filter((item) => {
    if (!searchTerm) return true;
    const s = searchTerm.toLowerCase();
    return (
      item.name.toLowerCase().includes(s) ||
      (item.generic_name || '').toLowerCase().includes(s) ||
      item.category.toLowerCase().includes(s) ||
      (item.batch_no || '').toLowerCase().includes(s)
    );
  });

  // Filtered Expiry
  const filteredExpiry = expiryList.filter((item) => {
    if (expiryFilter === 'All') return true;
    return item.status === expiryFilter;
  });

  return (
    <div className="space-y-6">
      {/* Sub-Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto pb-2 scrollbar-none">
        {[
          { id: 'inventory', label: 'Current Inventory & Valuation', icon: PackageCheck },
          { id: 'low_stock', label: 'Low Stock & Reorder Alerts', icon: AlertTriangle },
          { id: 'expiry', label: 'Expiry Tracking & Aging', icon: Clock },
          { id: 'batches', label: 'Batch-wise Inventory', icon: Layers },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-all shrink-0 ${
                isActive
                  ? 'bg-[#087E80] text-white shadow-sm'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* VIEW 1: Current Inventory */}
      {activeSubTab === 'inventory' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900">Current Stock Inventory &amp; Asset Valuation</h3>
              <p className="text-xs font-semibold text-slate-600">On-hand quantities, threshold levels, and real-time inventory valuations</p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search drug, generic, batch..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs font-semibold pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#087E80]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">Medicine Name</th>
                  <th className="p-3">Generic Salt</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Dosage Form</th>
                  <th className="p-3 text-center">Available Stock</th>
                  <th className="p-3 text-center">Reorder Level</th>
                  <th className="p-3 text-right">Unit Price</th>
                  <th className="p-3 text-right">Valuation</th>
                  <th className="p-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredInventory.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-black text-slate-900">{item.name}</td>
                    <td className="p-3 font-semibold text-slate-600">{item.generic_name || '—'}</td>
                    <td className="p-3 font-semibold text-slate-700">{item.category}</td>
                    <td className="p-3 font-semibold text-slate-700">{item.dosage_form} {item.strength}</td>
                    <td className="p-3 text-center font-black text-slate-950">{item.stock_qty}</td>
                    <td className="p-3 text-center font-semibold text-slate-600">{item.reorder_level}</td>
                    <td className="p-3 text-right font-semibold text-slate-800">₹{item.unit_price.toFixed(2)}</td>
                    <td className="p-3 text-right font-black text-[#087E80]">₹{item.valuation.toLocaleString()}</td>
                    <td className="p-3 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${
                        item.status === 'In Stock'
                          ? 'bg-emerald-100 text-emerald-800'
                          : item.status === 'Low Stock'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}>
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: Low Stock Alerts */}
      {activeSubTab === 'low_stock' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-sm font-black text-slate-900">Low Stock &amp; Reorder Shortage Alerts</h3>
            <p className="text-xs font-semibold text-slate-600">Medicines running below safe threshold levels requiring procurement</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">Medicine Name</th>
                  <th className="p-3">Category</th>
                  <th className="p-3 text-center">Available Stock</th>
                  <th className="p-3 text-center">Min Threshold</th>
                  <th className="p-3 text-center">Shortage Quantity</th>
                  <th className="p-3 text-center">Recommended Order</th>
                  <th className="p-3 text-center">Severity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {lowStock.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-emerald-700 font-bold">
                      ✓ All medicines have healthy inventory levels above their reorder thresholds.
                    </td>
                  </tr>
                ) : (
                  lowStock.map((ls, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-black text-slate-900">{ls.medicine_name}</td>
                      <td className="p-3 font-semibold text-slate-700">{ls.category}</td>
                      <td className="p-3 text-center font-black text-amber-800">{ls.current_stock}</td>
                      <td className="p-3 text-center font-bold text-slate-700">{ls.reorder_level}</td>
                      <td className="p-3 text-center font-black text-rose-700">-{ls.shortage}</td>
                      <td className="p-3 text-center font-bold text-blue-800">+{ls.recommended_reorder}</td>
                      <td className="p-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${
                          ls.status === 'Critical Shortage' ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}>
                          {ls.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: Expiry Tracking */}
      {activeSubTab === 'expiry' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900">Drug Expiry Tracking &amp; Aging Analysis</h3>
              <p className="text-xs font-semibold text-slate-600">Track expired stock and medicines expiring within 30, 60, or 90 days</p>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {['All', 'Already Expired', 'Expiring in 30 Days', 'Expiring in 60 Days', 'Expiring in 90 Days', 'Safe Stock'].map((st) => (
                <button
                  key={st}
                  onClick={() => setExpiryFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    expiryFilter === st
                      ? 'bg-[#087E80] text-white'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">Medicine Name</th>
                  <th className="p-3">Batch No</th>
                  <th className="p-3">Manufacturer</th>
                  <th className="p-3">Expiry Date</th>
                  <th className="p-3 text-center">Available Qty</th>
                  <th className="p-3 text-right">Unit Price</th>
                  <th className="p-3 text-center">Expiry Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredExpiry.map((ex, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-black text-slate-900">{ex.medicine_name}</td>
                    <td className="p-3 font-mono text-slate-700">{ex.batch_no}</td>
                    <td className="p-3 font-semibold text-slate-700">{ex.manufacturer}</td>
                    <td className="p-3 font-bold text-slate-800">{ex.expiry_date}</td>
                    <td className="p-3 text-center font-bold text-slate-900">{ex.current_stock}</td>
                    <td className="p-3 text-right font-semibold text-slate-800">₹{ex.unit_price.toFixed(2)}</td>
                    <td className="p-3 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${
                        ex.status === 'Already Expired'
                          ? 'bg-rose-100 text-rose-800 border border-rose-300'
                          : ex.status.includes('30 Days')
                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {ex.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 4: Batch-wise Inventory */}
      {activeSubTab === 'batches' && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-sm font-black text-slate-900">Batch-wise Inventory &amp; Traceability</h3>
            <p className="text-xs font-semibold text-slate-600">Track pharmaceutical batches, suppliers, and expiration status</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
                  <th className="p-3">Medicine Name</th>
                  <th className="p-3">Batch Number</th>
                  <th className="p-3">Manufacturer / Supplier</th>
                  <th className="p-3">Expiry Date</th>
                  <th className="p-3 text-center">Current Stock</th>
                  <th className="p-3 text-right">Unit MRP</th>
                  <th className="p-3 text-center">Batch Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {batches.map((b, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-black text-slate-900">{b.medicine_name}</td>
                    <td className="p-3 font-mono font-bold text-slate-800">{b.batch_no}</td>
                    <td className="p-3 font-semibold text-slate-700">{b.manufacturer}</td>
                    <td className="p-3 font-semibold text-slate-800">{b.expiry_date}</td>
                    <td className="p-3 text-center font-black text-slate-900">{b.stock_qty}</td>
                    <td className="p-3 text-right font-semibold text-slate-800">₹{b.unit_price.toFixed(2)}</td>
                    <td className="p-3 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${
                        b.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}>
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

