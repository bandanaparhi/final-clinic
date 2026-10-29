'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Eye,
  Printer,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  CreditCard,
  Ban,
  RotateCcw,
  Edit2,
  Trash2,
  Download,
  CheckSquare,
  Pill,
  Plus,
  FileText,
} from 'lucide-react';

export default function InvoiceTable({
  invoices = [],
  onViewInvoice,
  onPrintInvoice,
  onRecordPayment,
  onEditInvoice,
  onCancelInvoice,
  onRefundInvoice,
}) {
  const [selectedItems, setSelectedItems] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [openDropdownId, setOpenDropdownId] = useState(null);
  const itemsPerPage = 10;

  // Pagination calculation
  const totalItems = invoices.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentInvoices = invoices.slice(startIndex, startIndex + itemsPerPage);

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedItems(currentInvoices.map((inv) => inv.id));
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

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Paid':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Paid
          </span>
        );
      case 'Pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Pending
          </span>
        );
      case 'Partially Paid':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            Partially Paid
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Cancelled
          </span>
        );
      case 'Refunded':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-pink-50 text-pink-700 border border-pink-200">
            <span className="w-1.5 h-1.5 rounded-full bg-pink-500" />
            Refunded
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  const handleBulkExport = () => {
    const selected = invoices.filter((i) => selectedItems.includes(i.id));
    const headers = ['Invoice No,Patient,Date,Amount,Status,Method'];
    const rows = selected.map((i) => `"${i.invoiceNumber}","${i.patientName}","${i.date}",${i.total},"${i.status}","${i.paymentMethod}"`);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `selected_invoices_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs overflow-hidden flex-1 flex flex-col justify-between w-full">
      {/* Bulk actions banner if selected */}
      {selectedItems.length > 0 && (
        <div className="bg-teal-50/80 border-b border-teal-200/60 px-4 py-2 flex items-center justify-between text-xs">
          <span className="font-semibold text-[#087E80]">
            {selectedItems.length} invoices selected
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleBulkExport}
              className="px-2.5 py-1 bg-white hover:bg-slate-50 border border-teal-200 text-[#087E80] font-semibold rounded-lg flex items-center gap-1 transition-colors"
            >
              <Download className="w-3 h-3" />
              Export Selected
            </button>
            <button
              onClick={() => {
                alert(`Printing ${selectedItems.length} selected invoices...`);
              }}
              className="px-2.5 py-1 bg-white hover:bg-slate-50 border border-teal-200 text-slate-700 font-semibold rounded-lg flex items-center gap-1 transition-colors"
            >
              <Printer className="w-3 h-3" />
              Print Selected
            </button>
            <button
              onClick={() => setSelectedItems([])}
              className="text-slate-500 hover:text-slate-800 text-[11px] underline ml-2"
            >
              Deselect All
            </button>
          </div>
        </div>
      )}

      {/* Table Content */}
      <div className="overflow-x-auto flex-1 w-full flex flex-col">
        <table className="w-full text-left border-collapse text-xs flex-1">
          <thead>
            <tr className="bg-slate-50/90 text-slate-500 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-200">
              <th className="py-3 px-3.5 w-10 text-center">
                <input
                  type="checkbox"
                  checked={
                    currentInvoices.length > 0 &&
                    selectedItems.length === currentInvoices.length
                  }
                  onChange={handleSelectAll}
                  className="rounded border-slate-300 text-[#087E80] focus:ring-[#087E80] w-3.5 h-3.5 cursor-pointer"
                />
              </th>
              <th className="py-3 px-3.5">
                <div className="flex items-center gap-1 cursor-pointer hover:text-slate-700">
                  <span>INVOICE NO</span>
                  <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
              <th className="py-3 px-3.5">DATE & TIME</th>
              <th className="py-3 px-3.5">
                <div className="flex items-center gap-1 cursor-pointer hover:text-slate-700">
                  <span>PATIENT</span>
                  <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
              <th className="py-3 px-3.5">SERVICES / ITEMS</th>
              <th className="py-3 px-3.5">AMOUNT</th>
              <th className="py-3 px-3.5">PAYMENT STATUS</th>
              <th className="py-3 px-3.5">PAYMENT METHOD</th>
              <th className="py-3 px-3.5 text-right pr-4">ACTIONS</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {currentInvoices.length === 0 ? (
              <tr>
                <td colSpan="9" className="py-28 sm:py-36 text-center text-slate-400">
                  <div className="flex flex-col items-center justify-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-slate-100/90 border border-slate-200/80 flex items-center justify-center text-slate-400 mb-0.5">
                      <FileText className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-medium text-slate-600">No invoices found matching the selected filters.</p>
                    <Link
                      href="/invoices/new"
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#087E80] hover:bg-[#066668] text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors mt-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create New Invoice</span>
                    </Link>
                  </div>
                </td>
              </tr>
            ) : (
              currentInvoices.map((inv) => (
                <tr
                  key={inv.id}
                  className={`hover:bg-slate-50/70 transition-colors ${
                    selectedItems.includes(inv.id) ? 'bg-teal-50/30' : ''
                  }`}
                >
                  {/* Select Checkbox */}
                  <td className="py-3 px-3.5 text-center">
                    <input
                      type="checkbox"
                      checked={selectedItems.includes(inv.id)}
                      onChange={() => handleSelectItem(inv.id)}
                      className="rounded border-slate-300 text-[#087E80] focus:ring-[#087E80] w-3.5 h-3.5 cursor-pointer"
                    />
                  </td>

                  {/* Invoice No */}
                  <td className="py-3 px-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                    {inv.invoiceNumber}
                  </td>

                  {/* Date & Time */}
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="font-medium text-slate-800">{inv.date}</div>
                    <div className="text-[11px] text-slate-400">{inv.time || '10:30 AM'}</div>
                  </td>

                  {/* Patient */}
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      {inv.patientAvatar ? (
                        <img
                          src={inv.patientAvatar}
                          alt={inv.patientName}
                          className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-200"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-teal-100 text-[#087E80] font-bold text-[11px] flex items-center justify-center shrink-0">
                          {inv.patientName.charAt(0)}
                        </div>
                      )}
                      <div>
                        <div className="font-semibold text-slate-900 text-xs">{inv.patientName}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{inv.patientId}</div>
                      </div>
                    </div>
                  </td>

                  {/* Services / Items */}
                  <td className="py-3 px-3 max-w-[200px]">
                    {(() => {
                      const hasMedicines = inv.items?.some((it) => it.category === 'Medicines' || it.category === 'Pharmacy');
                      return (
                        <>
                          <div className="font-medium text-slate-800 truncate flex items-center gap-1.5" title={inv.summaryService || inv.items?.[0]?.description}>
                            {hasMedicines && (
                              <span title="Includes prescribed medicines">
                                <Pill className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              </span>
                            )}
                            <span className="truncate">{inv.summaryService || inv.items?.[0]?.description || 'General Consultation'}</span>
                          </div>
                          {inv.summaryItems && (
                            <div className="text-[11px] text-slate-400 truncate">
                              {inv.summaryItems}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </td>

                  {/* Amount */}
                  <td className="py-3 px-3 whitespace-nowrap font-bold text-slate-900">
                    ₹{inv.total.toLocaleString('en-IN')}
                  </td>

                  {/* Payment Status */}
                  <td className="py-3 px-3 whitespace-nowrap">
                    {getStatusBadge(inv.status)}
                  </td>

                  {/* Payment Method */}
                  <td className="py-3 px-3 whitespace-nowrap text-slate-700 font-medium text-xs">
                    {inv.paymentMethod || '—'}
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5 relative">
                      {/* View Button */}
                      <button
                        onClick={() => onViewInvoice(inv)}
                        className="p-1.5 text-slate-400 hover:text-[#087E80] hover:bg-teal-50 rounded-lg transition-colors border border-slate-200/80"
                        title="View Invoice"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      {/* Print Button */}
                      <button
                        onClick={() => onPrintInvoice(inv)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200/80"
                        title="Print Invoice"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>

                      {/* More Menu Dropdown */}
                      <div className="relative">
                        <button
                          onClick={() => setOpenDropdownId(openDropdownId === inv.id ? null : inv.id)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200/80"
                          title="More Actions"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>

                        {openDropdownId === inv.id && (
                          <div
                            className="absolute right-0 top-8 z-30 w-40 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-left animate-in fade-in zoom-in-95 duration-100"
                            onMouseLeave={() => setOpenDropdownId(null)}
                          >
                            {(inv.status === 'Pending' || inv.status === 'Partially Paid') && (
                              <button
                                onClick={() => {
                                  setOpenDropdownId(null);
                                  onRecordPayment(inv);
                                }}
                                className="w-full px-3 py-1.5 text-left text-xs text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 font-medium"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                Record Payment
                              </button>
                            )}

                            <button
                              onClick={() => {
                                setOpenDropdownId(null);
                                onEditInvoice(inv);
                              }}
                              className="w-full px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              Edit Invoice
                            </button>

                            {inv.status === 'Paid' && (
                              <button
                                onClick={() => {
                                  setOpenDropdownId(null);
                                  onRefundInvoice(inv);
                                }}
                                className="w-full px-3 py-1.5 text-left text-xs text-pink-700 hover:bg-pink-50 flex items-center gap-2"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Process Refund
                              </button>
                            )}

                            {inv.status !== 'Cancelled' && inv.status !== 'Refunded' && (
                              <button
                                onClick={() => {
                                  setOpenDropdownId(null);
                                  onCancelInvoice(inv);
                                }}
                                className="w-full px-3 py-1.5 text-left text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 border-t border-slate-100"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                Cancel Invoice
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 bg-white shrink-0 mt-auto">
        <div>
          Showing <span className="font-semibold text-slate-800">{totalItems > 0 ? startIndex + 1 : 0}</span> to{' '}
          <span className="font-semibold text-slate-800">
            {Math.min(startIndex + itemsPerPage, totalItems)}
          </span>{' '}
          of <span className="font-semibold text-slate-800">{totalItems}</span> invoices
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
            const pageNum = i + 1;
            const isCurrent = pageNum === currentPage;
            return (
              <button
                key={pageNum}
                onClick={() => setCurrentPage(pageNum)}
                className={`w-7 h-7 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors ${
                  isCurrent
                    ? 'bg-[#087E80] text-white shadow-xs'
                    : 'border border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                {pageNum}
              </button>
            );
          })}

          {totalPages > 5 && (
            <>
              <span className="px-1 text-slate-400">...</span>
              <button
                onClick={() => setCurrentPage(totalPages)}
                className={`w-7 h-7 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors ${
                  currentPage === totalPages
                    ? 'bg-[#087E80] text-white shadow-xs'
                    : 'border border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                {totalPages}
              </button>
            </>
          )}

          <button
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages || totalPages === 0}
            className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
