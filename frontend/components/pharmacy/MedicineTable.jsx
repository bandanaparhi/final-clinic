'use client';

import React, { useState } from 'react';
import { Eye, Edit2, PlusCircle, Trash2, ArrowUpDown, Pill, PackagePlus, AlertCircle } from 'lucide-react';

export default function MedicineTable({
  medicines = [],
  onViewDetails,
  onEditMedicine,
  onStockIn,
  onDispense,
  onDeleteMedicine,
}) {
  const [selectedItems, setSelectedItems] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Pagination calculation
  const totalItems = medicines.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentMedicines = medicines.slice(startIndex, startIndex + itemsPerPage);

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedItems(currentMedicines.map((m) => m.id));
    } else {
      setSelectedItems([]);
    }
  };

  const handleSelectItem = (id) => {
    if (selectedItems.includes(id)) {
      setSelectedItems(selectedItems.filter((i) => i !== id));
    } else {
      setSelectedItems([...selectedItems, id]);
    }
  };

  const getStatusBadge = (status, stock, expiryDays) => {
    if (status === 'Expired' || expiryDays < 0) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-100 text-rose-950 border border-rose-300">
          <span className="w-2 h-2 rounded-full bg-rose-600" />
          Expired
        </span>
      );
    }
    if (stock === 0 || status === 'Out of Stock') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-100 text-rose-950 border border-rose-300">
          <span className="w-2 h-2 rounded-full bg-rose-600" />
          Out of Stock
        </span>
      );
    }
    if (status === 'Low Stock' || (stock <= 20 && stock > 0)) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-100 text-amber-950 border border-amber-300">
          <span className="w-2 h-2 rounded-full bg-amber-600" />
          Low Stock
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-950 border border-emerald-300">
        <span className="w-2 h-2 rounded-full bg-emerald-600" />
        In Stock
      </span>
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
      <div className="overflow-x-auto min-h-[380px]">
        {medicines.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center justify-center">
            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-black mb-2">
              <Pill className="w-5 h-5" />
            </div>
            <p className="text-sm text-black font-bold">
              No medicines match your current filter criteria.
            </p>
          </div>
        ) : (
          <table className="w-full min-w-[900px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-100 text-xs font-black text-black uppercase tracking-wider">
                <th className="py-3 px-3 w-8 text-center">
                  <input
                    type="checkbox"
                    checked={
                      currentMedicines.length > 0 &&
                      currentMedicines.every((m) => selectedItems.includes(m.id))
                    }
                    onChange={handleSelectAll}
                    className="rounded text-[#087E80] focus:ring-[#087E80] w-4 h-4 border-slate-300"
                  />
                </th>
                <th className="py-3 px-3 whitespace-nowrap">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-slate-800">
                    <span>MEDICINE</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </div>
                </th>
                <th className="py-3 px-3 whitespace-nowrap">SKU</th>
                <th className="py-3 px-3 whitespace-nowrap">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-slate-800">
                    <span>CATEGORY</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </div>
                </th>
                <th className="py-3 px-3 whitespace-nowrap">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-slate-800">
                    <span>MANUFACTURER</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </div>
                </th>
                <th className="py-3 px-3 whitespace-nowrap">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-slate-800">
                    <span>STOCK</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </div>
                </th>
                <th className="py-3 px-3 whitespace-nowrap text-right">UNIT MRP</th>
                <th className="py-3 px-3 whitespace-nowrap text-right text-slate-800">INVESTMENT (₹)</th>
                <th className="py-3 px-3 whitespace-nowrap text-right text-emerald-800">PROFIT (₹)</th>
                <th className="py-3 px-3 whitespace-nowrap">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-slate-800">
                    <span>EXPIRY DATE</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </div>
                </th>
                <th className="py-3 px-3 whitespace-nowrap">STATUS</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs font-bold text-black">
              {currentMedicines.map((med) => {
                const isSelected = selectedItems.includes(med.id);
                const stock = Number(med.stockQuantity ?? med.stock_qty ?? 0);
                const minStock = Number(med.minimumStock ?? med.min_stock_level ?? 20);
                const isLow = stock <= minStock && stock > 0;
                const isZero = stock === 0;
                const unitRate = Number(med.sellingPrice ?? med.selling_price ?? med.unitPrice ?? med.unit_price ?? 0);
                const buyRate = Number(med.costPrice ?? med.cost_price ?? med.purchasePrice ?? med.purchase_price ?? 0);
                const pkg = String(med.packagingBreakdown || med.packaging_breakdown || '').toLowerCase();
                const ps = Number(med.pack_size || med.packSize || 1);
                let mult = stock;
                if (ps > 1) {
                  mult = stock / ps;
                } else if (pkg.includes('strip')) {
                  const match = pkg.match(/(\d+)\s*strip/);
                  const looseMatch = pkg.match(/strip\w*\s*\+\s*(\d+)/);
                  if (match) {
                    const strips = parseFloat(match[1]);
                    const loose = looseMatch ? parseFloat(looseMatch[1]) : 0;
                    mult = ps > 1 ? strips + (loose / ps) : strips;
                  }
                }

                const investment = med.purchase_value != null ? Number(med.purchase_value) : mult * buyRate;
                const retailVal = med.retail_value != null ? Number(med.retail_value) : mult * unitRate;
                const profit = med.gross_margin != null ? Number(med.gross_margin) : Math.max(0, retailVal - investment);
                const marginPct = med.margin_percent != null && Number(med.margin_percent) > 0
                  ? Number(med.margin_percent)
                  : (retailVal > 0 ? (profit / retailVal) * 100 : 0);
                const expiry = med.expiryDate || med.expiry_date || 'N/A';

                return (
                  <tr
                    key={med.id}
                    className={`hover:bg-slate-50 transition-colors group ${
                      isSelected ? 'bg-teal-50/70' : ''
                    }`}
                  >
                    {/* Checkbox */}
                    <td className="py-3 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleSelectItem(med.id)}
                        className="rounded text-[#087E80] focus:ring-[#087E80] w-4 h-4 border-slate-300"
                      />
                    </td>

                    {/* Medicine Name with Icon/Thumbnail */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-teal-100 border border-teal-300 flex items-center justify-center shrink-0 shadow-2xs">
                          <Pill className="w-4 h-4 text-[#087E80] stroke-[2.5]" />
                        </div>
                        <div>
                          <div
                            onClick={() => onViewDetails && onViewDetails(med)}
                            className="font-black text-black leading-tight hover:text-[#087E80] cursor-pointer transition-colors text-xs sm:text-sm"
                          >
                            {med.name}
                          </div>
                          <div className="text-xs font-bold text-slate-800 mt-0.5">
                            {med.brandName}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* SKU */}
                    <td className="py-3 px-3 font-mono text-xs font-bold text-slate-800 whitespace-nowrap">
                      {med.sku || med.id}
                    </td>

                    {/* Category */}
                    <td className="py-3 px-3 text-black font-bold whitespace-nowrap">
                      {med.category}
                    </td>

                    {/* Manufacturer */}
                    <td className="py-3 px-3 text-slate-900 font-bold whitespace-nowrap">
                      {med.manufacturer}
                    </td>

                    {/* Stock */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span
                          className={`font-black text-xs sm:text-sm ${
                            isZero
                              ? 'text-rose-700'
                              : isLow
                              ? 'text-amber-700'
                              : 'text-black'
                          }`}
                        >
                          {ps > 1 ? (
                            <span>
                              {(stock / ps) % 1 === 0 ? (stock / ps) : (stock / ps).toFixed(1)} strips
                            </span>
                          ) : (
                            <span>{stock} units</span>
                          )}
                        </span>
                        {ps > 1 && (
                          <span className="text-[10px] text-slate-500 font-normal">
                            ({stock} tabs)
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Unit MRP */}
                    <td className="py-3 px-3 font-black text-black whitespace-nowrap text-right text-xs sm:text-sm">
                      ₹{unitRate.toFixed(2)}
                    </td>

                    {/* Total Investment Amount */}
                    <td className="py-3 px-3 font-mono font-black text-slate-800 whitespace-nowrap text-right text-xs sm:text-sm">
                      ₹{Math.round(investment).toLocaleString('en-IN')}
                    </td>

                    {/* Total Profit with Margin Badge */}
                    <td className="py-3 px-3 font-mono font-black text-emerald-700 whitespace-nowrap text-right text-xs sm:text-sm">
                      <div className="flex flex-col items-end">
                        <span>+₹{Math.round(profit).toLocaleString('en-IN')}</span>
                        <span className="text-[10px] text-emerald-600 font-bold">({marginPct.toFixed(1)}%)</span>
                      </div>
                    </td>

                    {/* Expiry Date */}
                    <td className="py-3 px-3 text-black whitespace-nowrap font-bold">
                      {expiry}
                    </td>

                    {/* Status Badge */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      {getStatusBadge(med.status, stock, med.expiryDaysRemaining)}
                    </td>

                    {/* Action Icon Buttons */}
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {/* View Details */}
                        <button
                          type="button"
                          onClick={() => onViewDetails && onViewDetails(med)}
                          className="p-1 rounded bg-teal-100 border border-teal-300 text-[#087E80] hover:bg-teal-200 transition-colors"
                          title="View medicine details"
                        >
                          <Eye className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>

                        {/* Edit */}
                        <button
                          type="button"
                          onClick={() => onEditMedicine && onEditMedicine(med)}
                          className="p-1 rounded border border-slate-300 bg-white text-black hover:text-amber-700 hover:border-amber-400 hover:bg-amber-50 transition-colors"
                          title="Edit medicine"
                        >
                          <Edit2 className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>

                        {/* Stock In / Dispense Quick Action */}
                        <button
                          type="button"
                          onClick={() => onStockIn && onStockIn(med)}
                          className="p-1 rounded border border-slate-300 bg-white text-black hover:text-[#087E80] hover:border-teal-400 hover:bg-teal-50 transition-colors"
                          title="Record Stock In"
                        >
                          <PackagePlus className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>

                        {/* Delete */}
                        <button
                          type="button"
                          onClick={() => onDeleteMedicine && onDeleteMedicine(med)}
                          className="p-1 rounded border border-rose-300 bg-rose-50 text-rose-700 hover:text-rose-900 hover:border-rose-400 hover:bg-rose-100 transition-colors"
                          title="Delete medicine"
                        >
                          <Trash2 className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination Footer */}
      <div className="px-4 py-3 border-t border-slate-100 bg-white flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
        <div>
          Showing {medicines.length === 0 ? 0 : startIndex + 1} to{' '}
          {Math.min(startIndex + itemsPerPage, totalItems)} of {totalItems} medicines
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none"
          >
            &lt;
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
            <button
              key={pageNum}
              onClick={() => setCurrentPage(pageNum)}
              className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors ${
                currentPage === pageNum
                  ? 'bg-[#087E80] text-white shadow-2xs font-bold'
                  : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {pageNum}
            </button>
          ))}

          <button
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none"
          >
            &gt;
          </button>
        </div>
      </div>
    </div>
  );
}
