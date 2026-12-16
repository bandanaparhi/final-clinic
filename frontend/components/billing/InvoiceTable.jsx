'use client';

import NewInvoiceButton from '@/components/billing/NewInvoiceButton';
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
  Receipt,
  Banknote,
  Stethoscope,
} from 'lucide-react';

export default function InvoiceTable({
  invoices = [],
  isSuperAdmin = false,
  canChooseInvoiceType = false,
  isPharmacyInvoice = null,
  onViewInvoice,
  onPrintInvoice,
  onOpenReceipt,
  onRecordPayment,
  onEditInvoice,
  onCancelInvoice,
  onRefundInvoice,
  onDeleteInvoice,
}) {
  const [selectedItems, setSelectedItems] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [openDropdownId, setOpenDropdownId] = useState(null);
  const itemsPerPage = 10;

  const checkIsPharmacy = (inv) => {
    if (typeof isPharmacyInvoice === 'function') return isPharmacyInvoice(inv);
    const type = (inv.invoiceType || inv.invoice_type || '').toLowerCase();
    const role = (inv.created_by_role || inv.createdByRole || '').toLowerCase();
    const name = (inv.created_by_name || inv.createdByName || '').toLowerCase();
    if (type === 'pharmacy' || type === 'medicines' || role === 'pharmacist' || name.includes('pharmacist')) return true;
    if (Array.isArray(inv.items) && inv.items.some((it) => String(it.category || '').toLowerCase().includes('pharm'))) return true;
    return false;
  };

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
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-950 border border-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
            Paid
          </span>
        );
      case 'Pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-100 text-amber-950 border border-amber-300">
            <span className="w-2 h-2 rounded-full bg-amber-600" />
            Pending
          </span>
        );
      case 'Partially Paid':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-blue-100 text-blue-950 border border-blue-300">
            <span className="w-2 h-2 rounded-full bg-blue-600" />
            Partially Paid
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-100 text-rose-950 border border-rose-300">
            <span className="w-2 h-2 rounded-full bg-rose-600" />
            Cancelled
          </span>
        );
      case 'Refunded':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-purple-100 text-purple-950 border border-purple-300">
            <span className="w-2 h-2 rounded-full bg-purple-600" />
            Refunded
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-800 border border-slate-300">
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
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs overflow-hidden w-full">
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
      <div className="overflow-x-auto w-full">
        <table className="w-full text-left border-collapse text-xs font-bold text-black">
          <thead>
            <tr className="bg-slate-100 text-black font-black uppercase text-xs tracking-wider border-b border-slate-300">
              <th className="py-3 px-3.5 w-10 text-center">
                <input
                  type="checkbox"
                  checked={
                    currentInvoices.length > 0 &&
                    selectedItems.length === currentInvoices.length
                  }
                  onChange={handleSelectAll}
                  className="rounded border-slate-300 text-[#087E80] focus:ring-[#087E80] w-4 h-4 cursor-pointer"
                />
              </th>
              <th className="py-3 px-3.5">
                <div className="flex items-center gap-1 cursor-pointer hover:text-slate-800">
                  <span>INVOICE NO</span>
                  <ArrowUpDown className="w-3.5 h-3.5" />
                </div>
              </th>
              <th className="py-3 px-3.5">DATE & TIME</th>
              <th className="py-3 px-3.5">
                <div className="flex items-center gap-1 cursor-pointer hover:text-slate-800">
                  <span>PATIENT</span>
                  <ArrowUpDown className="w-3.5 h-3.5" />
                </div>
              </th>
              <th className="py-3 px-3.5">SERVICES / ITEMS</th>
              <th className="py-3 px-3.5">AMOUNT</th>
              <th className="py-3 px-3.5">PAYMENT METHOD</th>
              <th className="py-3 px-3.5 text-right pr-4">ACTIONS</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {currentInvoices.length === 0 ? (
              <tr>
                <td colSpan="8" className="py-12 sm:py-16 text-center text-black">
                  <div className="flex flex-col items-center justify-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-center text-black mb-0.5">
                      <FileText className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-bold text-black">No invoices found matching the selected filters.</p>
                    <NewInvoiceButton
                      isSuperAdmin={canChooseInvoiceType}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#087E80] hover:bg-[#066668] text-white text-xs font-black rounded-lg shadow-sm transition-colors mt-0.5"
                    >
                      <Plus className="w-4 h-4 stroke-[3]" />
                      <span>Create New Invoice</span>
                    </NewInvoiceButton>
                  </div>
                </td>
              </tr>
            ) : (
              currentInvoices.map((inv) => (
                <tr
                  key={inv.id}
                  className={`hover:bg-slate-50 transition-colors ${
                    selectedItems.includes(inv.id) ? 'bg-teal-50/70' : ''
                  }`}
                >
                  {/* Select Checkbox */}
                  <td className="py-3 px-3.5 text-center">
                    <input
                      type="checkbox"
                      checked={selectedItems.includes(inv.id)}
                      onChange={() => handleSelectItem(inv.id)}
                      className="rounded border-slate-300 text-[#087E80] focus:ring-[#087E80] w-4 h-4 cursor-pointer"
                    />
                  </td>

                  {/* Invoice No */}
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="font-mono font-black text-black text-xs sm:text-sm">
                      {inv.invoiceNumber}
                    </div>
                    {isSuperAdmin && (
                      <div className="mt-1">
                        {checkIsPharmacy(inv) ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-black bg-emerald-100 text-emerald-950 border border-emerald-300">
                            <Pill className="w-2.5 h-2.5 text-emerald-700 stroke-[2.5]" />
                            <span>Pharmacist</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-black bg-teal-100 text-teal-950 border border-teal-300">
                            <Stethoscope className="w-2.5 h-2.5 text-[#087E80] stroke-[2.5]" />
                            <span>Receptionist</span>
                          </span>
                        )}
                      </div>
                    )}
                  </td>

                  {/* Date & Time */}
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="font-black text-black">{inv.date}</div>
                    <div className="text-xs font-bold text-slate-800">{inv.time || '10:30 AM'}</div>
                  </td>

                  {/* Patient */}
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      {inv.patientAvatar ? (
                        <img
                          src={inv.patientAvatar}
                          alt={inv.patientName}
                          className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-300"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-teal-100 text-[#087E80] font-black text-xs flex items-center justify-center shrink-0 border border-teal-300">
                          {inv.patientName.charAt(0)}
                        </div>
                      )}
                      <div>
                        <div className="font-black text-black text-xs sm:text-sm">{inv.patientName}</div>
                        <div className="text-xs font-bold text-slate-800 font-mono">{inv.patientId}</div>
                      </div>
                    </div>
                  </td>

                  {/* Services / Items */}
                  <td className="py-3 px-3 max-w-[200px]">
                    {(() => {
                      const hasMedicines = inv.items?.some((it) => it.category === 'Medicines' || it.category === 'Pharmacy');
                      return (
                        <>
                          <div className="font-bold text-black truncate flex items-center gap-1.5" title={inv.summaryService || inv.items?.[0]?.description}>
                            {hasMedicines && (
                              <span title="Includes prescribed medicines">
                                <Pill className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                              </span>
                            )}
                            <span className="truncate">{inv.summaryService || inv.items?.[0]?.description || 'General Consultation'}</span>
                          </div>
                          {inv.summaryItems && (
                            <div className="text-xs font-bold text-slate-800 truncate">
                              {inv.summaryItems}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </td>

                  {/* Amount */}
                  <td className="py-3 px-3 whitespace-nowrap font-black text-black text-xs sm:text-sm">
                    ₹{inv.total.toLocaleString('en-IN')}
                  </td>

                  {/* Payment Method & Cashier Attribution */}
                  <td className="py-3 px-3 whitespace-nowrap text-black font-bold text-xs">
                    <div className="flex items-center gap-1.5">
                      {String(inv.paymentMethod || '').toLowerCase() === 'cash' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-black bg-emerald-100 text-emerald-950 border border-emerald-300">
                          <Banknote className="w-3 h-3 text-emerald-700" />
                          <span>Cash</span>
                        </span>
                      ) : (
                        <span className="text-slate-900">{inv.paymentMethod || '—'}</span>
                      )}
                    </div>
                    {(inv.receivedBy || inv.received_by || inv.createdByName) && (
                      <div className="text-[10px] font-bold text-slate-700 mt-0.5 flex items-center gap-1">
                        <span className="text-slate-400">By:</span>
                        <span className="truncate max-w-[140px]" title={inv.receivedBy || inv.received_by || inv.createdByName}>
                          {inv.receivedBy || inv.received_by || inv.createdByName}
                        </span>
                      </div>
                    )}
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5 relative">
                      {/* View Button */}
                      <button
                        onClick={() => onViewInvoice(inv)}
                        className="p-1.5 text-black hover:text-[#087E80] hover:bg-teal-50 rounded-lg transition-colors border border-slate-300"
                        title="View Invoice"
                      >
                        <Eye className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>

                      {/* Official Receipt Button */}
                      <button
                        onClick={() => onOpenReceipt ? onOpenReceipt(inv) : onViewInvoice(inv)}
                        className="p-1.5 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 hover:text-emerald-950 rounded-lg transition-colors border border-emerald-300 cursor-pointer"
                        title="View Payment Receipt"
                      >
                        <Receipt className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>

                      {/* Print Button */}
                      <button
                        onClick={() => onPrintInvoice(inv)}
                        className="p-1.5 text-black hover:bg-slate-100 rounded-lg transition-colors border border-slate-300"
                        title="Print Invoice"
                      >
                        <Printer className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>

                      {/* More Menu Dropdown */}
                      <div className="relative">
                        <button
                          onClick={() => setOpenDropdownId(openDropdownId === inv.id ? null : inv.id)}
                          className="p-1.5 text-black hover:bg-slate-100 rounded-lg transition-colors border border-slate-300"
                          title="More Actions"
                        >
                          <MoreVertical className="w-3.5 h-3.5 stroke-[2.5]" />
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
                                if (onOpenReceipt) onOpenReceipt(inv);
                              }}
                              className="w-full px-3 py-1.5 text-left text-xs text-emerald-800 hover:bg-emerald-50 flex items-center gap-2 font-black"
                            >
                              <Receipt className="w-3.5 h-3.5 text-emerald-700" />
                              View Receipt
                            </button>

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

                            {onDeleteInvoice && (
                              <button
                                onClick={() => {
                                  setOpenDropdownId(null);
                                  onDeleteInvoice(inv);
                                }}
                                className="w-full px-3 py-1.5 text-left text-xs text-rose-700 hover:bg-rose-50 flex items-center gap-2 border-t border-slate-100 font-bold"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete Invoice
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
