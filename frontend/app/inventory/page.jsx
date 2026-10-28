'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import { Package, AlertTriangle, Plus, Search, Loader2, CheckCircle2, ArrowRight } from 'lucide-react';
import StockInDrawer from '@/components/pharmacy/StockInDrawer';
import { getMedicines, receiveStockIn } from '@/services/api';

export default function InventoryPage() {
  const [medicines, setMedicines] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [isStockInOpen, setIsStockInOpen] = useState(false);
  const [selectedMedId, setSelectedMedId] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadInventory = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getMedicines();
      setMedicines(data || []);
    } catch (err) {
      console.error('Failed to load inventory from PostgreSQL:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const handleConfirmStockIn = async (stockInData) => {
    try {
      await receiveStockIn(stockInData);
      showToast(`Stock updated for ${stockInData.medicineName}. Stored in database.`);
      setIsStockInOpen(false);
      setSelectedMedId(null);
      await loadInventory();
    } catch (err) {
      console.error('Error during stock in:', err);
      alert(`Could not record stock: ${err.message}`);
    }
  };

  const filteredItems = medicines.filter((item) => {
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = item.name?.toLowerCase().includes(q);
      const matchCat = item.category?.toLowerCase().includes(q);
      const matchBatch = (item.batchNumber || item.batch_no)?.toLowerCase().includes(q);
      if (!matchName && !matchCat && !matchBatch) return false;
    }
    const stock = Number(item.stockQuantity ?? item.stock_qty ?? 0);
    const min = Number(item.minimumStock ?? item.reorder_level ?? 20);

    if (filterType === 'LOW_STOCK') return stock > 0 && stock <= min;
    if (filterType === 'OUT_OF_STOCK') return stock === 0;
    if (filterType === 'IN_STOCK') return stock > min;
    return true;
  });

  return (
    <DashboardLayout
      title="Clinic Inventory & Supplies"
      subtitle="Live database tracking of clinical consumables, pharmaceuticals, and storage levels."
    >
      <div className="space-y-4 max-w-[1536px] mx-auto">
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs px-4 py-2.5 rounded-lg shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-medium">{toastMessage}</span>
          </div>
        )}

        {/* Top Control Bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Medical Supplies & Drug Storage</h2>
            <p className="text-[11px] text-slate-500">Live storage monitoring from PostgreSQL database</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/pharmacy"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <span>Full Pharmacy POS</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <button
              onClick={() => {
                setSelectedMedId(null);
                setIsStockInOpen(true);
              }}
              className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Restock Order (GRN)</span>
            </button>
          </div>
        </div>

        {/* Filters & Search */}
        <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item by name, category, or batch..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {['ALL', 'LOW_STOCK', 'OUT_OF_STOCK', 'IN_STOCK'].map((type) => (
              <button
                key={type}
                onClick={() => setFilterType(type)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors shrink-0 ${
                  filterType === type
                    ? 'bg-[#087E80] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {type === 'ALL' && 'All Items'}
                {type === 'LOW_STOCK' && 'Low Stock'}
                {type === 'OUT_OF_STOCK' && 'Out of Stock'}
                {type === 'IN_STOCK' && 'Adequate Stock'}
              </button>
            ))}
          </div>
        </div>

        {/* Inventory Table */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 shadow-card">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-[#087E80]" />
              <span className="text-xs font-medium">Loading inventory from PostgreSQL...</span>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              No inventory items matched your criteria.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] uppercase font-bold text-slate-400">
                    <th className="pb-3">Item / Drug Name</th>
                    <th className="pb-3">Category</th>
                    <th className="pb-3">Batch & Expiry</th>
                    <th className="pb-3">Current Stock</th>
                    <th className="pb-3">Min Safe Level</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Quick Restock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.map((item) => {
                    const stock = Number(item.stockQuantity ?? item.stock_qty ?? 0);
                    const min = Number(item.minimumStock ?? item.reorder_level ?? 20);

                    return (
                      <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3">
                          <div className="font-semibold text-slate-900">{item.name}</div>
                          <div className="text-[10px] text-slate-400">{item.genericName || item.strength || item.dosageForm}</div>
                        </td>
                        <td className="py-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700">
                            {item.category}
                          </span>
                        </td>
                        <td className="py-3">
                          <div className="font-mono text-slate-800 text-[11px]">{item.batchNumber || item.batch_no || '—'}</div>
                          <div className="text-[10px] text-slate-400">Exp: {item.expiryDate || item.expiry_date || '—'}</div>
                        </td>
                        <td className="py-3">
                          <span className={`font-mono font-bold text-xs ${stock === 0 ? 'text-rose-600' : stock <= min ? 'text-amber-600' : 'text-slate-800'}`}>
                            {stock} {item.unit || 'units'}
                          </span>
                        </td>
                        <td className="py-3 text-slate-600 font-mono">{min}</td>
                        <td className="py-3">
                          {stock === 0 ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-600 border border-rose-200">
                              Out of Stock
                            </span>
                          ) : stock <= min ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              Low Stock
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              In Stock
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            onClick={() => {
                              setSelectedMedId(item.id);
                              setIsStockInOpen(true);
                            }}
                            className="text-[#087E80] hover:text-[#06696B] hover:underline font-semibold text-xs"
                          >
                            + Restock
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Stock In Drawer */}
        <StockInDrawer
          isOpen={isStockInOpen}
          onClose={() => {
            setIsStockInOpen(false);
            setSelectedMedId(null);
          }}
          medicines={medicines}
          selectedMedicineId={selectedMedId}
          onSubmitStockIn={handleConfirmStockIn}
        />
      </div>
    </DashboardLayout>
  );
}
