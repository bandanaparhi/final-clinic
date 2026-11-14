'use client';

import React from 'react';
import {
  X,
  Pill,
  Package,
  Calendar,
  AlertTriangle,
  Building,
  ShieldAlert,
  ArrowDownRight,
  ShoppingBag,
  Edit2,
  FileText,
  DollarSign,
  Tag,
  CheckCircle,
} from 'lucide-react';

export default function MedicineDetailsDrawer({
  isOpen,
  onClose,
  medicine,
  onEdit,
  onStockIn,
  onDispense,
}) {
  if (!isOpen || !medicine) return null;

  const isExpired =
    medicine.status === 'Expired' || new Date(medicine.expiryDate) < new Date('2026-10-26');

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className="w-screen max-w-full sm:max-w-md bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-14 px-4 sm:px-6 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                <Pill className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Medicine Details</h3>
                <p className="text-[11px] text-slate-500 font-mono">{medicine.sku || medicine.id}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {/* Main Title & Status */}
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{medicine.name}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Brand: <span className="font-semibold text-slate-700">{medicine.brandName || medicine.name}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Generic: <span className="text-slate-700">{medicine.genericName || medicine.name}</span>
                  </p>
                </div>
                <div>
                  {isExpired ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                      Expired
                    </span>
                  ) : medicine.stockQuantity === 0 ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                      Out of Stock
                    </span>
                  ) : medicine.stockQuantity <= medicine.minimumStock ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      Low Stock
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      In Stock
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Metrics Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                <span className="text-[11px] font-medium text-slate-500 block">Available Stock</span>
                <span className={`text-lg font-bold ${medicine.stockQuantity <= medicine.minimumStock ? 'text-amber-600' : 'text-slate-900'}`}>
                  {medicine.stockQuantity} <span className="text-xs font-normal text-slate-500">{medicine.unit || 'units'}</span>
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Threshold: Min {medicine.minimumStock}</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                <span className="text-[11px] font-medium text-slate-500 block">Unit MRP &amp; Cost</span>
                <span className="text-lg font-bold text-[#087E80]">
                  ₹{Number(medicine.sellingPrice ?? medicine.unitPrice ?? 0).toFixed(2)}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Cost: ₹{Number(medicine.purchasePrice ?? medicine.costPrice ?? 0).toFixed(2)}
                </span>
              </div>
            </div>

            {/* Total Investment & Profit Valuation Card */}
            <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                  Total Investment &amp; Profit
                </span>
                <span className="text-[11px] font-bold text-emerald-700 bg-white px-2 py-0.5 rounded border border-emerald-200">
                  {Number(medicine.margin_percent || medicine.marginPercent || 0).toFixed(1)}% Margin
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500 block text-[11px]">Total Investment (Cost)</span>
                  <span className="font-mono font-bold text-slate-800 text-sm">
                    ₹{Math.round(Number(medicine.purchase_value ?? medicine.purchaseValue ?? (medicine.stockQuantity * (medicine.costPrice || 0)))).toLocaleString('en-IN')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Total Projected Profit</span>
                  <span className="font-mono font-bold text-emerald-700 text-sm">
                    +₹{Math.round(Number(medicine.gross_margin ?? medicine.grossMargin ?? Math.max(0, (medicine.retail_value || 0) - (medicine.purchase_value || 0)))).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>

            {/* Clinical & Pharmaceutical Details */}
            <div className="border border-slate-200/80 rounded-xl p-4 bg-white space-y-2.5">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#087E80]" />
                Classification & Packaging
              </h4>

              <div className="grid grid-cols-2 gap-y-2 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px]">Category</span>
                  <span className="font-semibold text-slate-800">{medicine.category}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Dosage Form</span>
                  <span className="font-semibold text-slate-800">{medicine.dosageForm || 'Tablet'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Strength</span>
                  <span className="font-semibold text-slate-800">{medicine.strength || 'Standard'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Manufacturer</span>
                  <span className="font-semibold text-slate-800">{medicine.manufacturer || 'Standard Pharma'}</span>
                </div>
              </div>
            </div>

            {/* Batch & Expiry Card */}
            <div className="border border-slate-200/80 rounded-xl p-4 bg-white space-y-2.5">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#087E80]" />
                Batch & Expiry Information
              </h4>

              <div className="grid grid-cols-2 gap-y-2 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px]">Batch Number</span>
                  <span className="font-mono font-semibold text-slate-800">{medicine.batchNumber}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Expiry Date</span>
                  <span className={`font-semibold ${isExpired ? 'text-rose-600 font-bold' : 'text-slate-800'}`}>
                    {medicine.expiryDate}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Manufacturing Date</span>
                  <span className="text-slate-700">{medicine.manufacturingDate || '2026-01-15'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Supplier</span>
                  <span className="text-slate-700">{medicine.supplier || 'MedSource Distributors'}</span>
                </div>
              </div>
            </div>

            {/* Storage & Notes */}
            <div className="border border-slate-200/80 rounded-xl p-4 bg-white space-y-2">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#087E80]" />
                Storage & Handling Notes
              </h4>
              <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                {medicine.storageInstructions || 'Store below 25°C in a dry place away from direct sunlight.'}
              </p>
              {medicine.notes && (
                <p className="text-xs text-slate-500 italic mt-1">Note: {medicine.notes}</p>
              )}
            </div>
          </div>

          {/* Quick Action Footer */}
          <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                onClose();
                onEdit(medicine);
              }}
              className="flex-1 py-2 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition-colors border border-slate-300 flex items-center justify-center gap-1.5"
            >
              <Edit2 className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              onClick={() => {
                onClose();
                onStockIn(medicine);
              }}
              className="flex-1 py-2 px-3 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <ArrowDownRight className="w-3.5 h-3.5" />
              Stock In
            </button>
            <button
              onClick={() => {
                onClose();
                onDispense(medicine);
              }}
              disabled={isExpired || medicine.stockQuantity === 0}
              className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1.5 ${
                isExpired || medicine.stockQuantity === 0
                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  : 'bg-[#087E80] hover:bg-[#066567] text-white'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Dispense
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
