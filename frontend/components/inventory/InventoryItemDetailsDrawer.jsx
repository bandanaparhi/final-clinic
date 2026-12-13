'use client';

import React from 'react';
import {
  X,
  Pill,
  Package,
  Calendar,
  AlertTriangle,
  Building,
  DollarSign,
  Tag,
  Clock,
  Layers,
  Percent,
  CheckCircle2,
  AlertCircle,
  FileText,
  Boxes,
  Pencil,
  Sliders,
  History,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { formatSignedRupees, formatPercent, profitTone } from '@/services/inventoryValuation';

const BATCH_STATUS_LABEL = {
  sellable: null,
  expired: 'Expired: not sellable, excluded',
  missing_cost: 'No purchase price: profit unknown',
  missing_mrp: 'No MRP: cannot be valued',
  empty: null,
};

export default function InventoryItemDetailsDrawer({
  isOpen,
  onClose,
  item,
  onManagePrice,
  onEditMedicine,
  onAddBatch,
  onAdjustStock,
  onViewHistory,
  onDeleteMedicine,
  onRestoreMedicine,
  isSuperAdmin = true,
}) {
  if (!isOpen || !item) return null;

  // Basic info calculations
  const name = item.name || 'N/A';
  const category = item.category || 'General Medicine';
  const hsnCode = item.hsnCode || item.hsn_code || 'N/A';
  const batchNo = item.batchNumber || item.batch_no || 'N/A';
  const packSize = item.packSize ?? item.pack_size ?? 10;
  const medId = item.id || 'N/A';
  const batchId = item.batchId || item.batches?.[0]?.id || `BATCH-${item.id}`;
  const packaging = item.packagingBreakdown || item.packaging_breakdown || item.packaging || 'Standard Packaging';

  // Stock calculations
  const paidStock = Number(item.stockQuantity ?? item.stock_qty ?? 0);
  const freeStock = Number(item.freeQuantity ?? item.free_qty ?? 0);
  const totalPhysicalStock = paidStock + freeStock;
  const minStock = Number(item.minimumStock ?? item.min_stock_level ?? item.reorder_level ?? 20);
  const status = item.status || (paidStock === 0 ? 'Out of Stock' : paidStock <= minStock ? 'Low Stock' : 'In Stock');

  // Pricing calculations
  const unitCost = Number(item.costPrice ?? item.cost_price ?? item.purchasePrice ?? 0);
  const unitMrp = Number(item.unitPrice ?? item.unit_price ?? item.sellingPrice ?? 0);

  // Potential profit at MRP of the sellable stock, computed by the server batch by batch
  // (backend/app/core/inventory_valuation.py). Nothing is estimated here.
  const pot = item.potential || null;
  const potProfit = pot?.potential_profit ?? null;
  const potMargin = pot?.margin_percent ?? null;
  const gstRate = item.gstRate ?? item.gst_rate ?? item.gstPercent ?? item.gst_percent ?? 12;

  // Expiry calculations
  const today = new Date();
  const expStr = item.expiryDate || item.expiry_date || null;
  const mfgStr = item.manufacturingDate || item.manufacturing_date || null;

  let remainingDays = null;
  let expiryStatus = 'Safe';
  let expiryBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';

  if (expStr) {
    try {
      const expDate = new Date(expStr);
      if (!isNaN(expDate.getTime())) {
        const diffTime = expDate - today;
        remainingDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (remainingDays < 0) {
          expiryStatus = 'Expired';
          expiryBadgeClass = 'bg-rose-50 text-rose-700 border-rose-200';
        } else if (remainingDays <= 90) {
          expiryStatus = 'Expiring Soon';
          expiryBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        } else {
          expiryStatus = 'Safe';
          expiryBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        }
      }
    } catch {
      // fallback
    }
  }

  // Audit dates
  const createdDate = item.createdAt || item.created_at
    ? new Date(item.createdAt || item.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : 'System Initialized';
  const updatedDate = item.updatedAt || item.updated_at
    ? new Date(item.updatedAt || item.updated_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : 'Recent';

  // Multi-batch items list
  const batches = item.batches || [];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className="w-screen max-w-full sm:max-w-lg bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-14 px-4 sm:px-6 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0">
                <Pill className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 text-sm truncate">{name}</h3>
                <p className="text-[11px] text-slate-500 font-mono truncate">
                  ID: {medId} • Batch: {batchNo}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors shrink-0"
              title="Close drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {/* Top Quick Status Pill Bar */}
            <div className="flex items-center justify-between bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
              <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#087E80]" />
                <span>{category}</span>
              </span>
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${expiryBadgeClass}`}>
                  {expiryStatus}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                    status === 'Out of Stock'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : status === 'Low Stock'
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {status}
                </span>
              </div>
            </div>

            {/* Quick Super Admin Action Toolbar */}
            {isSuperAdmin && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {onEditMedicine && (
                  <button
                    type="button"
                    onClick={() => onEditMedicine(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-bold transition-colors shadow-2xs shrink-0 cursor-pointer"
                    title="Edit all medicine & batch fields"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Medicine</span>
                  </button>
                )}
                {onAddBatch && (
                  <button
                    type="button"
                    onClick={() => onAddBatch(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors shadow-2xs shrink-0 cursor-pointer"
                    title="Add a new batch to this medicine"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#087E80]" />
                    <span>+ Add Batch</span>
                  </button>
                )}
                {onAdjustStock && (
                  <button
                    type="button"
                    onClick={() => onAdjustStock(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors shadow-2xs shrink-0 cursor-pointer"
                    title="Adjust physical stock level"
                  >
                    <Sliders className="w-3.5 h-3.5 text-blue-600" />
                    <span>Adjust Stock</span>
                  </button>
                )}
                {onViewHistory && (
                  <button
                    type="button"
                    onClick={() => onViewHistory(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors shadow-2xs shrink-0 cursor-pointer"
                    title="View audit history & change tracking"
                  >
                    <History className="w-3.5 h-3.5 text-amber-600" />
                    <span>History</span>
                  </button>
                )}
                {status === 'Archived' && onRestoreMedicine ? (
                  <button
                    type="button"
                    onClick={() => onRestoreMedicine(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition-colors shadow-2xs shrink-0 cursor-pointer ml-auto"
                    title="Restore archived medicine"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore</span>
                  </button>
                ) : onDeleteMedicine ? (
                  <button
                    type="button"
                    onClick={() => onDeleteMedicine(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors shadow-2xs shrink-0 cursor-pointer ml-auto"
                    title="Archive or delete medicine"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Archive</span>
                  </button>
                ) : null}
              </div>
            )}

            {/* A. Basic Medicine Information */}
            <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 space-y-2.5 shadow-2xs">
              <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#087E80]" />
                <span>A. Basic Medicine Information</span>
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px]">Medicine Name</span>
                  <span className="font-bold text-slate-900">{name}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">HSN Code</span>
                  <span className="font-mono font-semibold text-slate-800">{hsnCode}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Active Batch Number</span>
                  <span className="font-mono font-semibold text-slate-800">{batchNo}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Pack Size</span>
                  <span className="font-semibold text-slate-800">{packSize} units/strip</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Medicine ID</span>
                  <span className="font-mono text-slate-700">{medId}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Manufacturer</span>
                  <span className="text-slate-800">{item.manufacturer || 'Standard Pharma'}</span>
                </div>
              </div>
            </div>

            {/* B. Stock & Packaging Information */}
            <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 space-y-2.5 shadow-2xs">
              <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Boxes className="w-3.5 h-3.5 text-blue-600" />
                <span>B. Stock &amp; Packaging Information</span>
              </h4>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-500 block">Available (Paid)</span>
                  <span className="font-bold font-mono text-slate-900 text-sm">{paidStock}</span>
                </div>
                <div className="p-2 rounded-lg bg-teal-50/60 border border-teal-100">
                  <span className="text-[10px] text-teal-700 block">Free Bonus Stock</span>
                  <span className="font-bold font-mono text-teal-800 text-sm">{freeStock}</span>
                </div>
                <div className="p-2 rounded-lg bg-emerald-50/60 border border-emerald-100">
                  <span className="text-[10px] text-emerald-700 block">Total Physical</span>
                  <span className="font-bold font-mono text-emerald-900 text-sm">{totalPhysicalStock}</span>
                </div>
              </div>
              <div className="pt-1 text-xs space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Packaging Breakdown:</span>
                  <span className="font-medium text-slate-800 bg-slate-100 px-2 py-0.5 rounded">{packaging}</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Reorder Threshold Level:</span>
                  <span className="font-mono text-slate-700">Min {minStock} units</span>
                </div>
              </div>
            </div>

            {/* C. Financial Valuation & Profit */}
            <div className="bg-emerald-50/50 rounded-xl border border-emerald-200/80 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                  <span>C. Pricing &amp; Profit Valuation</span>
                </h4>
                <span
                  className={`text-[11px] font-bold font-mono bg-white px-2 py-0.5 rounded border ${
                    potMargin != null && potMargin < 0 ? 'text-rose-700 border-rose-200' : 'text-emerald-800 border-emerald-200'
                  }`}
                  title="Potential profit ÷ MRP value without GST"
                >
                  {formatPercent(potMargin)} Potential Margin
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block text-[10px]">Unit Purchase Cost (Buy)</span>
                  <span className="font-mono font-bold text-slate-800">₹{unitCost.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Unit Retail Price (MRP)</span>
                  <span className="font-mono font-bold text-[#087E80]">₹{unitMrp.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Sellable Purchase Value (incl. GST)</span>
                  <span className="font-mono font-bold text-slate-900 text-sm">{pot ? formatSignedRupees(pot.purchase_value) : '—'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Sellable MRP Value (incl. GST)</span>
                  <span className="font-mono font-bold text-slate-900 text-sm">{pot ? formatSignedRupees(pot.mrp_value) : '—'}</span>
                  {pot && pot.gst_in_mrp > 0 && (
                    <span className="block text-[10px] text-slate-400">GST inside: {formatSignedRupees(pot.gst_in_mrp, 2)}</span>
                  )}
                </div>
                <div>
                  <span className="text-emerald-800 block text-[10px] font-semibold">Total Potential Profit</span>
                  <span className={`font-mono font-bold text-sm ${profitTone(potProfit)}`}>{formatSignedRupees(potProfit, 2)}</span>
                  <span className="block text-[10px] text-slate-400">If sold at MRP · unsold, not revenue</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Applicable GST Rate</span>
                  <span className="font-mono font-semibold text-slate-800">{gstRate}%</span>
                </div>
              </div>
              {pot && (pot.expired?.batches > 0 || pot.missing_cost?.batches > 0 || pot.missing_mrp?.batches > 0) && (
                <div className="space-y-1 text-[10px] font-semibold">
                  {pot.expired?.batches > 0 && (
                    <div className="px-2 py-1 rounded bg-rose-50 border border-rose-200 text-rose-700">
                      Expired, excluded: {pot.expired.units} units · {formatSignedRupees(pot.expired.purchase_value)} at cost · {formatSignedRupees(pot.expired.mrp_value)} at MRP
                    </div>
                  )}
                  {pot.missing_cost?.batches > 0 && (
                    <div className="px-2 py-1 rounded bg-amber-50 border border-amber-200 text-amber-800">
                      No purchase price on {pot.missing_cost.batches} batch{pot.missing_cost.batches === 1 ? '' : 'es'} ({pot.missing_cost.units} units, {formatSignedRupees(pot.missing_cost.mrp_value)} at MRP): profit unknown, not counted
                    </div>
                  )}
                  {pot.missing_mrp?.batches > 0 && (
                    <div className="px-2 py-1 rounded bg-amber-50 border border-amber-200 text-amber-800">
                      No MRP on {pot.missing_mrp.batches} batch{pot.missing_mrp.batches === 1 ? '' : 'es'}: cannot be valued
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* D. Manufacturing & Expiry Timeline */}
            <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 space-y-2.5 shadow-2xs">
              <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-600" />
                <span>D. Manufacturing &amp; Expiry Information</span>
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px]">Manufacturing Date</span>
                  <span className="font-mono text-slate-800">{mfgStr || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Expiry Date</span>
                  <span className={`font-mono font-semibold ${expiryStatus === 'Expired' ? 'text-rose-600' : 'text-slate-800'}`}>
                    {expStr || 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Remaining Shelf Life</span>
                  <span className="font-semibold text-slate-800">
                    {remainingDays != null ? (remainingDays > 0 ? `${remainingDays} days remaining` : `${Math.abs(remainingDays)} days ago`) : 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Expiry Status</span>
                  <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${expiryBadgeClass}`}>
                    {expiryStatus}
                  </span>
                </div>
              </div>
            </div>

            {/* E. Record & Audit Identifiers */}
            <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 space-y-2.5 shadow-2xs">
              <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-slate-600" />
                <span>E. Record &amp; System Identifiers</span>
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px]">Batch ID</span>
                  <span className="font-mono text-slate-700">{batchId}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Medicine ID</span>
                  <span className="font-mono text-slate-700">{medId}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Record Created</span>
                  <span className="text-slate-700">{createdDate}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Last Updated</span>
                  <span className="text-slate-700">{updatedDate}</span>
                </div>
              </div>
            </div>

            {/* Associated Batches Listing */}
            {batches.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 space-y-2 shadow-2xs">
                <h4 className="text-[11px] font-bold text-slate-900 uppercase tracking-wider flex items-center justify-between">
                  <span>Associated Batches ({batches.length})</span>
                  <span className="text-[10px] text-slate-400 normal-case">Preserved distinct batch inventory records</span>
                </h4>
                <div className="space-y-1.5">
                  {batches.map((b, idx) => (
                    <div key={b.id || idx} className="p-2 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-slate-900">{b.batch_number}</span>
                          {b.s_no && (
                            <span className="text-[9px] px-1 py-0.2 rounded bg-slate-200 text-slate-700 font-mono">
                              #{b.s_no}
                            </span>
                          )}
                          <span className={`text-[9px] px-1.5 py-0.2 rounded font-semibold ${
                            (b.batch_quantity || 0) <= 0
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}>
                            {(b.batch_quantity || 0) <= 0 ? 'Out of Stock' : 'In Stock'}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Exp: {b.expiry_date || 'N/A'} • HSN: {b.hsn_code || '—'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-bold text-slate-800">{b.batch_quantity} units {b.free_quantity > 0 ? `+ ${b.free_quantity} free` : ''}</div>
                        <div className="text-[10px] text-emerald-700 font-semibold">Cost: ₹{Number(b.purchase_price).toFixed(2)} • MRP: ₹{Number(b.mrp).toFixed(2)}{b.potential ? ` / ${b.potential.pack_size}` : ''}</div>
                        {b.potential && (b.batch_quantity || 0) > 0 && (
                          <div
                            className="text-[10px] font-mono"
                            title={`MRP without ${b.potential.gst_percent}% GST: ₹${Number(b.potential.mrp_ex_gst_per_pack).toFixed(2)} per pack`}
                          >
                            {b.potential.profit_per_pack != null && (
                              <span className={profitTone(b.potential.profit_per_pack)}>
                                {formatSignedRupees(b.potential.profit_per_pack, 2)}/pack · {formatSignedRupees(b.potential.profit_per_unit, 2)}/unit ·{' '}
                              </span>
                            )}
                            <span className={`font-bold ${b.potential.status === 'sellable' ? profitTone(b.potential.potential_profit) : 'text-slate-400 line-through'}`}>
                              {formatSignedRupees(b.potential.potential_profit, 2)}
                            </span>
                          </div>
                        )}
                        {b.potential && BATCH_STATUS_LABEL[b.potential.status] && (
                          <div className={`text-[10px] font-semibold ${b.potential.status === 'expired' ? 'text-rose-600' : 'text-amber-700'}`}>
                            {BATCH_STATUS_LABEL[b.potential.status]}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer Controls */}
          <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Close
            </button>
            <div className="flex items-center gap-2">
              {onViewHistory && (
                <button
                  type="button"
                  onClick={() => onViewHistory(item)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-amber-600" />
                  <span>History</span>
                </button>
              )}
              {onEditMedicine && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditMedicine(item);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-bold transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Medicine</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

