'use client';

import React, { useState } from 'react';
import { Eye, Edit2, Trash2, Pill, PackagePlus } from 'lucide-react';
import BatchList from '@/components/pharmacy/BatchList';
import { PriceCell, StockCell } from '@/components/inventory/InventoryCells';
import { formatSignedRupees, formatPercent, profitTone, totalProfit } from '@/services/inventoryValuation';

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

  // Only problems get a label; a medicine that is simply in stock shows none.
  const getStatusBadge = (status, stock, expiryDays) => {
    let label = null;
    let tone = 'bg-rose-50 text-rose-600';
    if (status === 'Expired' || expiryDays < 0) label = 'Expired';
    else if (stock === 0 || status === 'Out of Stock') label = 'Out of stock';
    else if (status === 'Low Stock' || stock <= 20) {
      label = 'Low stock';
      tone = 'bg-amber-50 text-amber-700';
    }
    return label && (
      <span className={`inline-block mt-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${tone}`}>
        {label}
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
          <table className="w-full min-w-[900px] xl:min-w-0 text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-400">
                <th className="hidden 2xl:table-cell py-3 pl-3 pr-1 w-8 text-center">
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
                <th className="py-3 pl-3 pr-1 2xl:px-2 font-semibold">Medicine</th>
                <th className="py-3 px-1 2xl:px-2 font-semibold">Batch &amp; Expiry</th>
                <th className="py-3 px-1 2xl:px-2 text-right font-semibold">MRP / Pack</th>
                <th className="py-3 px-1 2xl:px-2 font-semibold" title="Paid + free units. Free units are not sold">Stock</th>
                <th className="py-3 px-1 2xl:px-2 text-right font-semibold" title="Unexpired stock with a recorded cost, at purchase price (incl. GST)">Investment</th>
                <th className="py-3 px-1 2xl:px-2 text-right font-semibold" title="(MRP − purchase price) × stock, GST not removed. Unexpired stock with a recorded purchase price">Total Profit</th>
                <th className="py-3 px-1 2xl:px-2 text-right font-semibold" title="If the sellable stock sells at MRP: MRP minus purchase price, both without GST. The percentage is that profit ÷ MRP value without GST">Potential Profit</th>
                <th className="py-3 pl-2 pr-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {currentMedicines.map((med) => {
                const isSelected = selectedItems.includes(med.id);
                const stock = Number(med.stockQuantity ?? med.stock_qty ?? 0);
                const minStock = Number(med.minimumStock ?? med.min_stock_level ?? 20);
                const isLow = stock <= minStock && stock > 0;
                const isZero = stock === 0;
                // Server figures per batch (app/core/inventory_valuation.py); nothing estimated here.
                const pot = med.potential || null;
                const profit = pot?.potential_profit ?? null;
                const marginPct = pot?.margin_percent ?? null;
                const grossProfit = totalProfit(pot);
                const ps = Math.max(1, Number(med.pack_size ?? med.packSize ?? 1) || 1); // units per pack

                return (
                  <tr
                    key={med.id}
                    className={`hover:bg-slate-50 transition-colors group ${
                      isSelected ? 'bg-teal-50/70' : ''
                    }`}
                  >
                    <td className="hidden 2xl:table-cell py-3.5 pl-3 pr-1 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleSelectItem(med.id)}
                        className="rounded text-[#087E80] focus:ring-[#087E80] w-4 h-4 border-slate-300"
                      />
                    </td>
                    <td className="py-3.5 pl-3 pr-1 2xl:px-2 min-w-[110px]">
                      <button
                        type="button"
                        onClick={() => onViewDetails && onViewDetails(med)}
                        className="text-left font-semibold text-slate-900 hover:text-[#087E80] cursor-pointer transition-colors"
                      >
                        {med.name}
                      </button>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {[med.dosageForm, med.category].filter(Boolean).join(' · ')}
                      </div>
                      <div className="text-[10px] text-slate-400 break-all">
                        {[med.sku || med.id, med.manufacturer].filter(Boolean).join(' · ')}
                      </div>
                    </td>
                    <td className="py-3.5 px-1 2xl:px-2">
                      <BatchList medicine={med} />
                    </td>
                    <td className="py-3.5 px-1 2xl:px-2 text-right">
                      <PriceCell medicine={med} showBuy={false} />
                    </td>
                    <td className="py-3.5 px-1 2xl:px-2">
                      <StockCell
                        units={stock}
                        freeUnits={Number(med.freeQuantity ?? med.free_qty ?? 0)}
                        packSize={ps}
                        dosageForm={med.dosage_form || med.dosageForm}
                        toneClass={isZero ? 'text-rose-600' : isLow ? 'text-amber-600' : 'text-slate-800'}
                      />
                      {getStatusBadge(med.status, stock, med.expiryDaysRemaining)}
                    </td>
                    <td className="py-3.5 px-1 2xl:px-2 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {pot ? formatSignedRupees(pot.purchase_value) : '—'}
                    </td>
                    <td className={`py-3.5 px-1 2xl:px-2 text-right font-mono font-semibold whitespace-nowrap ${profitTone(grossProfit)}`}>
                      {formatSignedRupees(grossProfit)}
                    </td>
                    <td className={`py-3.5 px-1 2xl:px-2 text-right font-mono font-semibold whitespace-nowrap ${profitTone(profit)}`}>
                      {formatSignedRupees(profit)}
                      {marginPct != null && (
                        <div className={`mt-0.5 font-sans text-[10px] font-medium ${marginPct < 0 ? 'text-rose-600' : 'text-slate-500'}`}>
                          {formatPercent(marginPct)} margin
                        </div>
                      )}
                      {pot?.missing_cost?.batches > 0 && (
                        <div className="mt-0.5 font-sans text-[10px] font-semibold text-amber-700">Cost missing</div>
                      )}
                    </td>
                    <td className="py-3.5 pl-2 pr-3">
                      <div className="grid grid-cols-2 w-fit ml-auto gap-0.5 2xl:flex">
                        {[
                          { label: 'View details', Icon: Eye, run: onViewDetails },
                          { label: 'Edit', Icon: Edit2, run: onEditMedicine },
                          { label: 'Stock in', Icon: PackagePlus, run: onStockIn },
                          { label: 'Delete', Icon: Trash2, run: onDeleteMedicine, danger: true },
                        ].map(({ label, Icon, run, danger }) => (
                          <button
                            key={label}
                            type="button"
                            onClick={() => run && run(med)}
                            title={label}
                            aria-label={`${label}: ${med.name}`}
                            className={`p-1.5 rounded-md text-slate-500 transition-colors cursor-pointer ${
                              danger ? 'hover:text-rose-700 hover:bg-rose-50' : 'hover:text-[#087E80] hover:bg-teal-50'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </button>
                        ))}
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

        <div className="flex flex-wrap items-center justify-center gap-1">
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
