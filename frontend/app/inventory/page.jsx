'use client';

import React, { useState, useEffect, useCallback, useMemo, useDeferredValue, useRef } from 'react';
import { onClinicDataChange } from '@/services/realtime';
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
import { packUnitsText } from '@/services/pharmacyPricing';
import DeleteMedicineDialog from '@/components/pharmacy/DeleteMedicineDialog';
import {
  getMedicines,
  receiveStockIn,
  updateMedicine,
  createMedicine,
  deleteMedicine,
  restoreMedicine,
  getCachedData,
} from '@/services/api';
import { useAuth } from '@/context/AppContext';
import {
  summarizeInventoryPotential,
  formatSignedRupees,
  formatPercent,
  profitTone,
} from '@/services/inventoryValuation';
import dynamic from 'next/dynamic';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const StockInDrawer = dynamic(() => import('@/components/pharmacy/StockInDrawer'), { ssr: false, loading: () => null });
const ManageMedicinePriceModal = dynamic(() => import('@/components/inventory/ManageMedicinePriceModal'), { ssr: false, loading: () => null });
const InventoryItemDetailsDrawer = dynamic(() => import('@/components/inventory/InventoryItemDetailsDrawer'), { ssr: false, loading: () => null });
const ImportMedicineModal = dynamic(() => import('@/components/inventory/ImportMedicineModal'), { ssr: false, loading: () => null });
const EditMedicineModal = dynamic(() => import('@/components/inventory/EditMedicineModal'), { ssr: false, loading: () => null });
const AddBatchModal = dynamic(() => import('@/components/inventory/AddBatchModal'), { ssr: false, loading: () => null });
const StockAdjustmentModal = dynamic(() => import('@/components/inventory/StockAdjustmentModal'), { ssr: false, loading: () => null });
const InventoryAuditModal = dynamic(() => import('@/components/inventory/InventoryAuditModal'), { ssr: false, loading: () => null });
const AddMedicineDrawer = dynamic(() => import('@/components/pharmacy/AddMedicineDrawer'), { ssr: false, loading: () => null });

export default function InventoryPage() {
  const { user, hasPermission } = useAuth();
  const canAddStock = hasPermission('pharmacy:create');
  const isSuperAdmin = Boolean(
    user?.is_super_admin ||
    ['super_admin', 'admin', 'clinic_admin'].includes((user?.role || '').toLowerCase())
  );

  const [medicines, setMedicines] = useState(() => (typeof window !== 'undefined' ? getCachedData('medicines:{}') : null) || []);
  const [isLoading, setIsLoading] = useState(() => (typeof window !== 'undefined' ? !getCachedData('medicines:{}') : true));
  const [search, setSearch] = useState('');
  // Filtering may lag typing by a frame, so the input never stutters on long lists.
  const deferredSearch = useDeferredValue(search);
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

  // Read through a ref so loadInventory stays one stable function (subscribed once).
  const detailsItemRef = useRef(detailsItem);
  detailsItemRef.current = detailsItem;

  const loadInventory = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getMedicines();
      setMedicines(data || []);
      // If details drawer is open, keep its item synced
      const openItem = detailsItemRef.current;
      if (openItem) {
        const refreshedItem = (data || []).find((m) => m.id === openItem.id);
        if (refreshedItem) setDetailsItem(refreshedItem);
      }
    } catch (err) {
      console.error('Failed to load inventory from PostgreSQL:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInventory();
    // Stock changes made anywhere (a sale at the counter, another user's stock-in) show
    // here without a manual reload; unrelated writes (bookings) don't refetch the list.
    return onClinicDataChange(() => loadInventory(), 300, { resources: ['pharmacy', 'billing', 'invoices', 'patients'] });
  }, [loadInventory]);

  // Errors propagate to the drawer, which stays open and shows them.
  const handleConfirmStockIn = async (stockInData) => {
    await receiveStockIn(stockInData);
    showToast(`Stock updated for ${stockInData.medicineName}. Stored in database.`);
    loadInventory();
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
      loadInventory(); // background refresh; the list stays on screen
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
      loadInventory(); // background refresh; the list stays on screen
    } catch (err) {
      console.error('Failed to update medicine:', err);
      alert(`Could not save medicine changes: ${err.message}`);
    }
  };

  const handleCreateNewMedicine = async (medData) => {
    await createMedicine(medData);
    showToast(`New medicine '${medData.name}' added to inventory.`);
    loadInventory();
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
      loadInventory(); // background refresh; the list stays on screen
    } catch (err) {
      console.error('Failed to archive medicine:', err);
      alert(`Could not archive: ${err.message}`);
    }
  };

  const handleRestoreMedicine = async (med) => {
    try {
      await restoreMedicine(med.id);
      showToast(`Medicine '${med.name}' restored to active catalogue.`);
      loadInventory(); // background refresh; the list stays on screen
    } catch (err) {
      console.error('Failed to restore medicine:', err);
      alert(`Could not restore: ${err.message}`);
    }
  };

  // Potential profit of the stock on hand: the server prices every batch (both without GST
  // vs purchase price, expired and uncosted stock kept apart); here it is only added up.
  const inventoryStats = useMemo(() => {
    const lowStockCount = medicines.filter((m) => {
      const stock = Number(m.stockQuantity ?? m.stock_qty ?? 0);
      const min = Number(m.minimumStock ?? m.min_stock_level ?? m.reorder_level ?? 20);
      return stock <= min;
    }).length;
    return {
      ...summarizeInventoryPotential(medicines),
      lowStockCount,
      totalCount: medicines.length,
    };
  }, [medicines]);

  const filteredItems = useMemo(() => {
    return medicines.filter((item) => {
      if (deferredSearch.trim()) {
        const q = deferredSearch.toLowerCase();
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
  }, [medicines, deferredSearch, filterType]);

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
            {canAddStock && (
            <button
              onClick={() => setIsAddMedicineOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs shrink-0 cursor-pointer"
              title="Add a new medicine to catalogue"
            >
              <Plus className="w-3.5 h-3.5 text-[#087E80]" />
              <span>Add Medicine</span>
            </button>
            )}
            <Link
              href="/pharmacy"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <span>Full Pharmacy POS</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            {canAddStock && (
            <Link
              href="/inventory/restock"
              className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
              title="Open Restock Order Form"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Restock Order (GRN)</span>
            </Link>
            )}
          </div>
        </div>

        {/* Potential profit of the sellable stock (unsold; never part of revenue or actual profit) */}
        {(() => {
          const s = inventoryStats;
          const loading = isLoading && medicines.length === 0;
          const show = (v) => (loading ? '—' : formatSignedRupees(v));
          return (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div
                  className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs"
                  title="Purchase price of the unexpired stock whose cost is recorded, GST included."
                >
                  <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
                    <span>Total Inventory Purchase Value</span>
                    <Package className="w-4 h-4 text-slate-600" />
                  </div>
                  <div className="text-xl font-bold font-mono text-slate-800">{show(s.purchaseValue)}</div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Sellable stock at purchase price (incl. GST)
                  </div>
                </div>

                <div
                  className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs"
                  title={`MRP of the same stock, GST included. GST inside it: ${formatSignedRupees(s.gstInMrp)}; without GST: ${formatSignedRupees(s.mrpValueExGst)}.`}
                >
                  <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
                    <span>Total Inventory MRP Value</span>
                    <DollarSign className="w-4 h-4 text-[#087E80]" />
                  </div>
                  <div className="text-xl font-bold font-mono text-slate-900">{show(s.mrpValue)}</div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {loading ? 'Sellable stock at MRP' : `At MRP · incl. ${formatSignedRupees(s.gstInMrp)} GST`}
                  </div>
                </div>

                <div
                  className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs"
                  title="Estimated gross profit if every sellable unit sells at MRP: MRP minus purchase price, both without GST, batch by batch. Unsold stock: not included in revenue or clinic earnings."
                >
                  <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
                    <span>Total Potential Profit</span>
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className={`text-xl font-bold font-mono ${loading ? 'text-slate-400' : profitTone(s.potentialProfit)}`}>
                    {show(s.potentialProfit)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    If all sellable stock sells at MRP · GST excluded
                  </div>
                </div>

                <div
                  className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs"
                  title="Potential profit ÷ MRP value without GST."
                >
                  <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
                    <span>Potential Profit Margin</span>
                    <Percent className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className={`text-xl font-bold font-mono ${loading ? 'text-slate-400' : profitTone(s.marginPercent)}`}>
                    {loading ? '—' : formatPercent(s.marginPercent)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Of MRP value excl. GST
                  </div>
                </div>

                <div
                  className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs"
                  title="Expired batches can't be sold, so they are left out of the sellable value and the potential profit."
                >
                  <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
                    <span>Expired Stock (excluded)</span>
                    <AlertTriangle className={`w-4 h-4 ${s.expired.batches > 0 ? 'text-rose-500' : 'text-slate-400'}`} />
                  </div>
                  <div className={`text-xl font-bold font-mono ${s.expired.batches > 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                    {show(s.expired.purchaseValue)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {s.expired.batches > 0
                      ? `${s.expired.batches} batch${s.expired.batches === 1 ? '' : 'es'} · ${s.expired.units} units · MRP ${formatSignedRupees(s.expired.mrpValue)}`
                      : 'No expired stock on hand'}
                  </div>
                </div>
              </div>

              {!loading && (
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-600">
                    <Boxes className="w-3.5 h-3.5 text-amber-600" />
                    {s.totalCount} items ·{' '}
                    {s.lowStockCount > 0
                      ? <span className="text-amber-600 font-semibold">{s.lowStockCount} need reorder</span>
                      : <span className="text-emerald-600 font-semibold">all well stocked</span>}
                  </span>
                  {s.missingCost.batches > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {s.missingCost.batches} batch{s.missingCost.batches === 1 ? '' : 'es'} ({s.missingCost.medicines} medicine{s.missingCost.medicines === 1 ? '' : 's'}) have no purchase price: {formatSignedRupees(s.missingCost.mrpValue)} at MRP not counted in profit
                    </span>
                  )}
                  {s.negativeBatches > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {s.negativeBatches} batch{s.negativeBatches === 1 ? '' : 'es'} below cost at MRP: {formatSignedRupees(s.negativeLoss)}
                    </span>
                  )}
                  {s.missingMrpBatches > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {s.missingMrpBatches} batch{s.missingMrpBatches === 1 ? '' : 'es'} have no MRP and can't be valued
                    </span>
                  )}
                  {s.packSizeDiffersBatches > 0 && (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-600"
                      title="Valued with the batch's own pack size; a sale uses the medicine's pack size."
                    >
                      {s.packSizeDiffersBatches} batch{s.packSizeDiffersBatches === 1 ? '' : 'es'} with a pack size different from the medicine
                    </span>
                  )}
                </div>
              )}
            </>
          );
        })()}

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
                    <th className="pb-3 text-right font-black text-slate-700" title="Unexpired stock with a recorded cost, at purchase price (incl. GST)">Purchase Value (₹)</th>
                    <th className="pb-3 text-right font-black text-emerald-700" title="If the sellable stock sells at MRP: MRP minus purchase price, both without GST, summed over batches">Potential Profit (₹)</th>
                    <th className="pb-3 text-center" title="Potential profit ÷ MRP value without GST">Potential Margin</th>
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
                    
                    // Server figures, batch by batch (see services/inventoryValuation.js).
                    const pot = item.potential || null;
                    const potProfit = pot?.potential_profit ?? null;
                    const potMargin = pot?.margin_percent ?? null;
                    const uncosted = pot?.missing_cost?.batches || 0;
                    const expiredBatches = pot?.expired?.batches || 0;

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
                                {packUnitsText(stock, item.pack_size || item.packSize, item.dosage_form || item.dosageForm)}{' '}
                                <span className="text-[10px] text-slate-400 font-normal">({stock}u)</span>
                              </span>
                            ) : (
                              <span>{stock} {item.unit || 'units'}</span>
                            )}
                          </span>
                        </td>

                        {/* Purchase value of the sellable stock (₹) */}
                        <td className="py-3 text-right font-mono font-bold text-slate-900">
                          {pot ? formatSignedRupees(pot.purchase_value) : '—'}
                          {expiredBatches > 0 && (
                            <div
                              className="text-[10px] font-semibold text-rose-600"
                              title={`${pot.expired.units} expired units, MRP ${formatSignedRupees(pot.expired.mrp_value)}: not sellable, left out of the profit`}
                            >
                              +{formatSignedRupees(pot.expired.purchase_value)} expired
                            </div>
                          )}
                        </td>

                        {/* Potential profit (₹), negative when below cost */}
                        <td className={`py-3 text-right font-mono font-bold ${profitTone(potProfit)}`}>
                          {potProfit != null ? formatSignedRupees(potProfit) : '—'}
                          {uncosted > 0 && (
                            <div
                              className="text-[10px] font-semibold text-amber-700"
                              title={`${pot.missing_cost.units} units (MRP ${formatSignedRupees(pot.missing_cost.mrp_value)}) have no purchase price, so their profit is unknown and not counted`}
                            >
                              Cost missing · {uncosted} batch{uncosted === 1 ? '' : 'es'}
                            </div>
                          )}
                        </td>

                        {/* Potential margin % */}
                        <td className="py-3 text-center">
                          {potMargin != null ? (
                            <span
                              className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                potMargin < 0
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {formatPercent(potMargin)}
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
          onAddBatch={canAddStock ? (med) => {
            setBatchTargetMedicine(med);
            setIsAddBatchOpen(true);
          } : undefined}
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
          medicines={medicines}
          onUseExisting={(med) => {
            setIsAddMedicineOpen(false);
            setSelectedMedId(med.id);
            setIsStockInOpen(true);
          }}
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
