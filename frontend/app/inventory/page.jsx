'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import {
  Package,
  AlertTriangle,
  Plus,
  Search,
  Loader2,
  CheckCircle2,
  ArrowRight,
  Tag,
  DollarSign,
  TrendingUp,
  Boxes,
  Percent,
  Upload,
  Eye,
  Pencil,
  Layers,
  Sliders,
  History,
  Trash2,
} from 'lucide-react';
import StockInDrawer from '@/components/pharmacy/StockInDrawer';
import ManageMedicinePriceModal from '@/components/inventory/ManageMedicinePriceModal';
import InventoryItemDetailsDrawer from '@/components/inventory/InventoryItemDetailsDrawer';
import ImportMedicineModal from '@/components/inventory/ImportMedicineModal';
import EditMedicineModal from '@/components/inventory/EditMedicineModal';
import AddBatchModal from '@/components/inventory/AddBatchModal';
import StockAdjustmentModal from '@/components/inventory/StockAdjustmentModal';
import InventoryAuditModal from '@/components/inventory/InventoryAuditModal';
import DeleteMedicineDialog from '@/components/pharmacy/DeleteMedicineDialog';
import AddMedicineDrawer from '@/components/pharmacy/AddMedicineDrawer';
import {
  getMedicines,
  receiveStockIn,
  updateMedicine,
  createMedicine,
  deleteMedicine,
  restoreMedicine,
  getCachedData,
} from '@/services/api';
import { useApp } from '@/context/AppContext';

export default function InventoryPage() {
  const { user } = useApp() || {};
  const isSuperAdmin = Boolean(
    user?.is_super_admin ||
    ['super_admin', 'admin', 'clinic_admin'].includes((user?.role || '').toLowerCase())
  );

  const [medicines, setMedicines] = useState(() => (typeof window !== 'undefined' ? getCachedData('medicines:{}') : null) || []);
  const [isLoading, setIsLoading] = useState(() => (typeof window !== 'undefined' ? !getCachedData('medicines:{}') : true));
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [isStockInOpen, setIsStockInOpen] = useState(false);
  const [selectedMedId, setSelectedMedId] = useState(null);
  const [isPriceModalOpen, setIsPriceModalOpen] = useState(false);
  const [priceTargetMedicine, setPriceTargetMedicine] = useState(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [detailsItem, setDetailsItem] = useState(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Super Admin Management Modals State
  const [isAddMedicineOpen, setIsAddMedicineOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editTargetMedicine, setEditTargetMedicine] = useState(null);
  const [isAddBatchOpen, setIsAddBatchOpen] = useState(false);
  const [batchTargetMedicine, setBatchTargetMedicine] = useState(null);
  const [isAdjustStockOpen, setIsAdjustStockOpen] = useState(false);
  const [adjustTargetMedicine, setAdjustTargetMedicine] = useState(null);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [auditTargetMedicine, setAuditTargetMedicine] = useState(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deleteTargetMedicine, setDeleteTargetMedicine] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadInventory = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getMedicines();
      setMedicines(data || []);
      // If details drawer is open, keep its item synced
      if (detailsItem) {
        const refreshedItem = (data || []).find((m) => m.id === detailsItem.id);
        if (refreshedItem) setDetailsItem(refreshedItem);
      }
    } catch (err) {
      console.error('Failed to load inventory from PostgreSQL:', err);
    } finally {
      setIsLoading(false);
    }
  }, [detailsItem]);

  useEffect(() => {
    loadInventory();
  }, []);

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

  const handleSaveMedicinePrice = async (priceData) => {
    try {
      await updateMedicine(priceData.id, {
        costPrice: priceData.costPrice,
        unitPrice: priceData.unitPrice,
        gstPercent: priceData.gstPercent,
        minimumStock: priceData.minimumStock,
      });
      showToast(`Prices updated for ${priceData.name}: Buy ₹${priceData.costPrice.toFixed(2)} • Sell ₹${priceData.unitPrice.toFixed(2)}`);
      await loadInventory();
    } catch (err) {
      console.error('Error updating price:', err);
      alert(`Could not update price: ${err.message}`);
    }
  };

  const handleSaveEditedMedicine = async (medData) => {
    try {
      await updateMedicine(medData.id, medData);
      showToast(`Medicine '${medData.name}' updated successfully in PostgreSQL.`);
      setIsEditModalOpen(false);
      setEditTargetMedicine(null);
      await loadInventory();
    } catch (err) {
      console.error('Failed to update medicine:', err);
      alert(`Could not save medicine changes: ${err.message}`);
    }
  };

  const handleCreateNewMedicine = async (medData) => {
    try {
      await createMedicine(medData);
      showToast(`New medicine '${medData.name}' added to inventory.`);
      setIsAddMedicineOpen(false);
      await loadInventory();
    } catch (err) {
      console.error('Failed to create medicine:', err);
      alert(`Could not add medicine: ${err.message}`);
    }
  };

  const handleConfirmDeleteMedicine = async (medId) => {
    try {
      await deleteMedicine(medId, false);
      showToast('Medicine archived successfully.');
      setIsDeleteDialogOpen(false);
      setDeleteTargetMedicine(null);
      if (detailsItem?.id === medId) {
        setIsDetailsOpen(false);
        setDetailsItem(null);
      }
      await loadInventory();
    } catch (err) {
      console.error('Failed to archive medicine:', err);
      alert(`Could not archive: ${err.message}`);
    }
  };

  const handleRestoreMedicine = async (med) => {
    try {
      await restoreMedicine(med.id);
      showToast(`Medicine '${med.name}' restored to active catalogue.`);
      await loadInventory();
    } catch (err) {
      console.error('Failed to restore medicine:', err);
      alert(`Could not restore: ${err.message}`);
    }
  };

  // Helper to compute strips multiplier (Rule: multiply with strips if strips packaging, else quantity)
  const getStripsMultiplier = (m, stock) => {
    const pkg = String(m.packagingBreakdown || m.packaging_breakdown || '').toLowerCase();
    const ps = Number(m.pack_size || m.packSize || 1);
    if (ps > 1) {
      return stock / ps;
    }
    if (pkg.includes('strip')) {
      const match = pkg.match(/(\d+)\s*strip/);
      const looseMatch = pkg.match(/strip\w*\s*\+\s*(\d+)/);
      if (match) {
        const strips = parseFloat(match[1]);
        const loose = looseMatch ? parseFloat(looseMatch[1]) : 0;
        return ps > 1 ? strips + (loose / ps) : strips;
      }
    }
    return stock;
  };

  // Financial Overview of Stock Valuation
  const inventoryStats = useMemo(() => {
    let totalSellingVal = 0;
    let totalBuyingVal = 0;
    let lowStockCount = 0;

    medicines.forEach((m) => {
      const stock = Number(m.stockQuantity ?? m.stock_qty ?? 0);
      const min = Number(m.minimumStock ?? m.min_stock_level ?? m.reorder_level ?? 20);
      const buy = Number(m.costPrice ?? m.cost_price ?? m.purchasePrice ?? m.purchase_price ?? 0);
      const sell = Number(m.sellingPrice ?? m.selling_price ?? m.unitPrice ?? m.unit_price ?? 0);

      const mult = getStripsMultiplier(m, stock);
      const itemCostVal = m.purchase_value != null ? Number(m.purchase_value) : mult * buy;
      const itemRetailVal = m.retail_value != null ? Number(m.retail_value) : mult * sell;

      totalSellingVal += itemRetailVal;
      totalBuyingVal += itemCostVal;
      if (stock <= min) lowStockCount++;
    });

    totalSellingVal = Math.round(totalSellingVal * 100) / 100;
    totalBuyingVal = Math.round(totalBuyingVal * 100) / 100;
    const projectedProfit = Math.max(0, Math.round((totalSellingVal - totalBuyingVal) * 100) / 100);
    const overallMargin = totalSellingVal > 0 ? Math.round(((totalSellingVal - totalBuyingVal) / totalSellingVal) * 1000) / 10 : 0;
    const overallMarkup = totalBuyingVal > 0 ? Math.round(((totalSellingVal - totalBuyingVal) / totalBuyingVal) * 1000) / 10 : 0;

    return {
      totalSellingVal,
      totalBuyingVal,
      projectedProfit,
      overallMargin,
      overallMarkup,
      lowStockCount,
      totalCount: medicines.length,
    };
  }, [medicines]);

  const filteredItems = useMemo(() => {
    return medicines.filter((item) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = item.name?.toLowerCase().includes(q);
        const matchCode = (item.item_code || item.itemCode)?.toLowerCase().includes(q);
        const matchCat = item.category?.toLowerCase().includes(q);
        const matchBatch = (item.batchNumber || item.batch_no)?.toLowerCase().includes(q);
        const matchHsn = (item.hsnCode || item.hsn_code)?.toLowerCase().includes(q);
        const matchId = (item.id)?.toLowerCase().includes(q);
        const matchPackaging = (item.packagingBreakdown || item.packaging_breakdown || item.packaging)?.toLowerCase().includes(q);
        const matchInBatches = (item.batches || []).some((b) =>
          b.batch_number?.toLowerCase().includes(q) ||
          b.id?.toLowerCase().includes(q) ||
          b.hsn_code?.toLowerCase().includes(q) ||
          b.packaging_breakdown?.toLowerCase().includes(q)
        );
        if (!matchName && !matchCode && !matchCat && !matchBatch && !matchHsn && !matchId && !matchPackaging && !matchInBatches) return false;
      }
      const stock = Number(item.stockQuantity ?? item.stock_qty ?? 0);
      const min = Number(item.minimumStock ?? item.reorder_level ?? 20);

      // Expiry check
      const expStr = item.expiryDate || item.expiry_date;
      const today = new Date();
      let isExpired = false;
      let isExpiringSoon = false;
      if (expStr) {
        const expDate = new Date(expStr);
        if (!isNaN(expDate.getTime())) {
          const diffDays = Math.ceil((expDate - today) / (1000 * 60 * 60 * 24));
          if (diffDays < 0) isExpired = true;
          else if (diffDays <= 90) isExpiringSoon = true;
        }
      }

      if (filterType === 'LOW_STOCK') return stock > 0 && stock <= min;
      if (filterType === 'OUT_OF_STOCK') return stock === 0;
      if (filterType === 'IN_STOCK') return stock > min;
      if (filterType === 'EXPIRED') return isExpired;
      if (filterType === 'EXPIRING_SOON') return isExpiringSoon;
      if (filterType === 'SAFE') return !isExpired && !isExpiringSoon && stock > 0;
      return true;
    });
  }, [medicines, search, filterType]);

  return (
    <DashboardLayout
      title="Clinic Inventory & Supplies"
      subtitle="Live database tracking of clinical consumables, medicine purchase costs, selling prices, and storage levels."
    >
      <div className="w-full min-w-0 space-y-4">
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs px-4 py-2.5 rounded-lg shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-medium">{toastMessage}</span>
          </div>
        )}

        {/* Top Control Bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Medical Supplies &amp; Drug Storage</h2>
            <p className="text-[11px] text-slate-500">Live storage &amp; pricing monitoring from PostgreSQL database</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs shrink-0 cursor-pointer"
              title="Import Excel (.xlsx) or CSV (.csv) database"
            >
              <Upload className="w-3.5 h-3.5 text-[#087E80]" />
              <span>Import Excel / CSV</span>
            </button>
            <button
              onClick={() => setIsAddMedicineOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs shrink-0 cursor-pointer"
              title="Add a new medicine to catalogue"
            >
              <Plus className="w-3.5 h-3.5 text-[#087E80]" />
              <span>Add Medicine</span>
            </button>
            <Link
              href="/pharmacy"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <span>Full Pharmacy POS</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/inventory/restock"
              className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
              title="Open Restock Order Form"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Restock Order (GRN)</span>
            </Link>
          </div>
        </div>

        {/* 4 Financial & Pricing KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
              <span>Total Inventory Value (Retail)</span>
              <DollarSign className="w-4 h-4 text-[#087E80]" />
            </div>
            <div className="text-xl font-bold font-mono text-slate-900">
              ₹{inventoryStats.totalSellingVal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              At current selling prices (MRP)
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
              <span>Total Investment Amount (Cost)</span>
              <Package className="w-4 h-4 text-slate-600" />
            </div>
            <div className="text-xl font-bold font-mono text-slate-800">
              ₹{inventoryStats.totalBuyingVal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Total capital invested in inventory stock
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
              <span>Projected Total Profit</span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-xl font-bold font-mono text-emerald-700">
              ₹{inventoryStats.projectedProfit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-1">
              +{inventoryStats.overallMargin}% Commercial Margin (+{inventoryStats.overallMarkup}% Markup)
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
              <span>Catalogue SKUs</span>
              <Boxes className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-xl font-bold font-mono text-slate-900">
              {inventoryStats.totalCount} <span className="text-xs font-normal text-slate-400">items</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {inventoryStats.lowStockCount > 0 ? (
                <span className="text-amber-600 font-semibold">{inventoryStats.lowStockCount} items need reorder</span>
              ) : (
                <span className="text-emerald-600 font-semibold">All items well stocked</span>
              )}
            </div>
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
              placeholder="Search by name, batch, HSN, medicine ID, or packaging..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {[
              { id: 'ALL', label: 'All Items' },
              { id: 'LOW_STOCK', label: 'Low Stock' },
              { id: 'OUT_OF_STOCK', label: 'Out of Stock' },
              { id: 'IN_STOCK', label: 'Adequate Stock' },
              { id: 'EXPIRING_SOON', label: 'Expiring Soon' },
              { id: 'EXPIRED', label: 'Expired' },
              { id: 'SAFE', label: 'Safe Stock' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilterType(f.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors shrink-0 ${
                  filterType === f.id
                    ? 'bg-[#087E80] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Inventory & Pricing Table */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 shadow-card">
          {isLoading && medicines.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-[#087E80]" />
              <span className="text-xs font-medium">Loading inventory...</span>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              No inventory items matched your criteria.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] uppercase font-bold text-slate-400">
                    <th className="pb-3">Item / Drug Name</th>
                    <th className="pb-3">Category</th>
                    <th className="pb-3">Batch &amp; Expiry</th>
                    <th className="pb-3 text-right">Unit Buy (₹)</th>
                    <th className="pb-3 text-right">Unit MRP (₹)</th>
                    <th className="pb-3 text-center">Stock</th>
                    <th className="pb-3 text-right font-black text-slate-700">Total Investment (₹)</th>
                    <th className="pb-3 text-right font-black text-emerald-700">Total Profit (₹)</th>
                    <th className="pb-3 text-center">Margin %</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Manage Pricing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.map((item) => {
                    const stock = Number(item.stockQuantity ?? item.stock_qty ?? 0);
                    const min = Number(item.minimumStock ?? item.reorder_level ?? 20);
                    const buyPrice = Number(item.costPrice ?? item.cost_price ?? item.purchasePrice ?? 0);
                    const sellPrice = Number(item.unitPrice ?? item.unit_price ?? item.sellingPrice ?? 0);
                    
                    const mult = getStripsMultiplier(item, stock);
                    const totalCost = item.purchase_value != null ? Number(item.purchase_value) : mult * buyPrice;
                    const totalMRP = item.retail_value != null ? Number(item.retail_value) : mult * sellPrice;
                    const totalProfit = item.gross_margin != null ? Number(item.gross_margin) : Math.max(0, totalMRP - totalCost);
                    const marginPct = item.margin_percent != null && Number(item.margin_percent) > 0
                      ? Number(item.margin_percent)
                      : (totalMRP > 0 ? (totalProfit / totalMRP) * 100 : 0);

                    return (
                      <tr
                        key={item.id}
                        onClick={() => {
                          setDetailsItem(item);
                          setIsDetailsOpen(true);
                        }}
                        className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                      >
                        <td className="py-3">
                          <div className="font-semibold text-slate-900 group-hover:text-[#087E80] transition-colors">{item.name}</div>
                          <div className="text-[10px] text-slate-400">
                            {item.genericName || item.strength || item.dosageForm}
                          </div>
                        </td>
                        <td className="py-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700">
                            {item.category}
                          </span>
                        </td>
                        <td className="py-3">
                          <div className="font-mono text-slate-800 text-[11px]">
                            {item.batchNumber || item.batch_no || '—'}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Exp: {item.expiryDate || item.expiry_date || '—'}
                          </div>
                        </td>

                        {/* Buy Price */}
                        <td className="py-3 text-right font-mono font-semibold text-slate-700">
                          ₹{buyPrice.toFixed(2)}
                        </td>

                        {/* Sell Price */}
                        <td className="py-3 text-right font-mono font-bold text-slate-900">
                          ₹{sellPrice.toFixed(2)}
                        </td>

                        {/* Current Stock */}
                        <td className="py-3 text-center">
                          <span
                            className={`font-mono font-bold text-xs ${
                              stock === 0
                                ? 'text-rose-600'
                                : stock <= min
                                ? 'text-amber-600'
                                : 'text-slate-800'
                            }`}
                          >
                            {Number(item.pack_size || item.packSize || 1) > 1 ? (
                              <span title={`${stock} units in inventory`}>
                                {(stock / Number(item.pack_size || item.packSize || 1)) % 1 === 0
                                  ? (stock / Number(item.pack_size || item.packSize || 1))
                                  : (stock / Number(item.pack_size || item.packSize || 1)).toFixed(1)}{' '}
                                strip{(stock / Number(item.pack_size || item.packSize || 1)) === 1 ? '' : 's'}{' '}
                                <span className="text-[10px] text-slate-400 font-normal">({stock}u)</span>
                              </span>
                            ) : (
                              <span>{stock} {item.unit || 'units'}</span>
                            )}
                          </span>
                        </td>

                        {/* Total Investment Amount (₹) */}
                        <td className="py-3 text-right font-mono font-bold text-slate-900">
                          ₹{Math.round(totalCost).toLocaleString('en-IN')}
                        </td>

                        {/* Total Profit (₹) */}
                        <td className="py-3 text-right font-mono font-bold text-emerald-700">
                          +₹{Math.round(totalProfit).toLocaleString('en-IN')}
                        </td>

                        {/* Margin % */}
                        <td className="py-3 text-center">
                          {totalMRP > 0 ? (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              +{marginPct.toFixed(1)}%
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400">—</span>
                          )}
                        </td>

                        {/* Status */}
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

                        {/* Actions: Edit, Details, Price & Restock */}
                        <td className="py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditTargetMedicine(item);
                                setIsEditModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-teal-50 hover:bg-teal-100 text-[#087E80] border border-teal-200 text-xs font-semibold transition-colors cursor-pointer"
                              title="Edit complete medicine &amp; batch details"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setDetailsItem(item);
                                setIsDetailsOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                              title="View Full Item Details"
                            >
                              <Eye className="w-3 h-3 text-[#087E80]" />
                              <span>Details</span>
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setPriceTargetMedicine(item);
                                setIsPriceModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                              title="Edit Buy &amp; Sell Prices"
                            >
                              <Tag className="w-3 h-3 text-slate-500" />
                              <span>Price</span>
                            </button>
                            <Link
                              href={`/inventory/restock?medicineId=${item.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-[#087E80] hover:text-[#06696B] hover:underline font-bold text-xs px-1"
                              title={`Restock ${item.name}`}
                            >
                              + Restock
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Manage Price Modal */}
        <ManageMedicinePriceModal
          isOpen={isPriceModalOpen}
          onClose={() => {
            setIsPriceModalOpen(false);
            setPriceTargetMedicine(null);
          }}
          medicine={priceTargetMedicine}
          onSavePrice={handleSaveMedicinePrice}
        />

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

        {/* View Details Drawer */}
        <InventoryItemDetailsDrawer
          isOpen={isDetailsOpen}
          onClose={() => {
            setIsDetailsOpen(false);
            setDetailsItem(null);
          }}
          item={detailsItem}
          isSuperAdmin={isSuperAdmin}
          onManagePrice={(med) => {
            setPriceTargetMedicine(med);
            setIsPriceModalOpen(true);
          }}
          onEditMedicine={(med) => {
            setEditTargetMedicine(med);
            setIsEditModalOpen(true);
          }}
          onAddBatch={(med) => {
            setBatchTargetMedicine(med);
            setIsAddBatchOpen(true);
          }}
          onAdjustStock={(med) => {
            setAdjustTargetMedicine(med);
            setIsAdjustStockOpen(true);
          }}
          onViewHistory={(med) => {
            setAuditTargetMedicine(med);
            setIsAuditModalOpen(true);
          }}
          onDeleteMedicine={(med) => {
            setDeleteTargetMedicine(med);
            setIsDeleteDialogOpen(true);
          }}
          onRestoreMedicine={handleRestoreMedicine}
        />

        {/* Super Admin Edit Medicine Modal */}
        <EditMedicineModal
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            setEditTargetMedicine(null);
          }}
          medicine={editTargetMedicine}
          onSave={handleSaveEditedMedicine}
        />

        {/* Add Batch Modal */}
        <AddBatchModal
          isOpen={isAddBatchOpen}
          onClose={() => {
            setIsAddBatchOpen(false);
            setBatchTargetMedicine(null);
          }}
          medicine={batchTargetMedicine}
          onBatchAdded={() => {
            showToast('New batch added to medicine inventory.');
            loadInventory();
          }}
        />

        {/* Stock Adjustment Modal */}
        <StockAdjustmentModal
          isOpen={isAdjustStockOpen}
          onClose={() => {
            setIsAdjustStockOpen(false);
            setAdjustTargetMedicine(null);
          }}
          medicine={adjustTargetMedicine}
          onAdjustmentSuccess={() => {
            showToast('Stock level adjusted and recorded in audit log.');
            loadInventory();
          }}
        />

        {/* Audit History & Change Tracking Modal */}
        <InventoryAuditModal
          isOpen={isAuditModalOpen}
          onClose={() => {
            setIsAuditModalOpen(false);
            setAuditTargetMedicine(null);
          }}
          medicine={auditTargetMedicine}
        />

        {/* Add New Medicine Drawer */}
        <AddMedicineDrawer
          isOpen={isAddMedicineOpen}
          onClose={() => setIsAddMedicineOpen(false)}
          onSave={handleCreateNewMedicine}
        />

        {/* Delete / Archive Confirmation Dialog */}
        <DeleteMedicineDialog
          isOpen={isDeleteDialogOpen}
          onClose={() => {
            setIsDeleteDialogOpen(false);
            setDeleteTargetMedicine(null);
          }}
          medicine={deleteTargetMedicine}
          onConfirmDelete={handleConfirmDeleteMedicine}
        />

        {/* Import Excel / CSV Modal */}
        <ImportMedicineModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          onImportSuccess={() => {
            showToast('Medicine database imported successfully!');
            loadInventory();
          }}
        />
      </div>
    </DashboardLayout>
  );
}
