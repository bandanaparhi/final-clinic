'use client';

import React, { useState } from 'react';
import {
  Search,
  Filter,
  CheckCircle,
  Eye,
  FileText,
  DollarSign,
  Download,
  Clock,
  User,
  Package,
  Calendar,
  X,
} from 'lucide-react';

export default function DispensingHistoryTable({
  dispensingList = [],
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecord, setSelectedRecord] = useState(null);

  const filteredHistory = (dispensingList || []).filter((item) => {
    if (!item) return false;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (item.id || '').toLowerCase().includes(q) ||
      (item.patientName || item.patient_name || '').toLowerCase().includes(q) ||
      (item.patientId || item.patient_id || '').toLowerCase().includes(q) ||
      (item.medicineName || item.medicine_name || '').toLowerCase().includes(q) ||
      (item.batchNumber || item.batch_no || '').toLowerCase().includes(q) ||
      (item.dispensedBy || item.dispensed_by || '').toLowerCase().includes(q) ||
      (item.date || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-3.5">
      {/* Search toolbar */}
      <div className="bg-white p-3 rounded-xl border border-slate-300 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[280px] max-w-sm">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400 stroke-[2.5]" />
          <input
            type="text"
            placeholder="Search by transaction ID, patient, medicine, or batch..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs font-semibold pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] text-black placeholder-slate-400"
          />
        </div>

        <div className="text-xs font-bold text-slate-600">
          Showing <span className="font-black text-black">{filteredHistory.length}</span> dispensing record{filteredHistory.length === 1 ? '' : 's'}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-300 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700 font-black uppercase text-[11px] tracking-wider border-b border-slate-300">
                <th className="py-3 px-4">Transaction ID</th>
                <th className="py-3 px-4">Date &amp; Exact Time</th>
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Medicine &amp; Batch</th>
                <th className="py-3 px-4 text-center">Qty</th>
                <th className="py-3 px-4">Total Amount</th>
                <th className="py-3 px-4">Dispensed By</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right pr-5">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-500 font-bold">
                    No dispensing transactions recorded in database
                  </td>
                </tr>
              ) : (
                filteredHistory.map((item) => {
                  const patName = item.patientName || item.patient_name || 'Walk-in Customer';
                  const patId = item.patientId || item.patient_id || 'WALK-IN';
                  const itemsList = Array.isArray(item.items) ? item.items : [];
                  const medName = itemsList.length > 0
                    ? itemsList.map((it) => it.name || it.medicine_name).filter(Boolean).join(', ')
                    : item.medicineName || item.medicine_name || 'Dispensed Medicine';
                  const batchNo = itemsList.length > 0
                    ? itemsList.map((it) => it.batch_no || it.batchNumber).filter(Boolean).join(', ')
                    : item.batchNumber || item.batch_no || 'N/A';
                  const totalQty = itemsList.length > 0
                    ? itemsList.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0)
                    : (item.quantity || 1);
                  const totalAmt = Number(item.total ?? item.net_paid ?? item.total_amount ?? 0);
                  const exactTime = item.time || '10:30 AM';

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                        {item.id}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-bold text-slate-900">{item.date}</div>
                        <div className="text-[11px] font-mono font-bold text-[#087E80] flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 stroke-[2.5]" />
                          <span>{exactTime}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-black text-slate-900 text-xs sm:text-sm">
                          {patName}
                        </div>
                        <div className="text-[11px] text-slate-600 font-mono font-bold mt-0.5">
                          {patId}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-[240px]">
                        <div className="font-bold text-slate-900 truncate" title={medName}>
                          {medName}
                        </div>
                        <div className="text-[11px] text-slate-600 font-mono mt-0.5 truncate" title={`Batch: ${batchNo}`}>
                          Batch: <span className="font-bold text-slate-800">{batchNo}</span>
                          {itemsList.length > 1 && (
                            <span className="ml-1 text-[10px] text-[#087E80] font-semibold">({itemsList.length} items)</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center font-black text-slate-900 text-xs sm:text-sm">
                        {totalQty}
                      </td>
                      <td className="py-3.5 px-4 font-black font-mono text-[#087E80] text-xs sm:text-sm">
                        ₹{totalAmt.toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 font-semibold">
                        {item.dispensedBy || item.dispensed_by || 'Staff Pharmacist'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-950 border border-emerald-300">
                          <CheckCircle className="w-3 h-3 text-emerald-600 stroke-[2.5]" />
                          <span>Completed</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right pr-5">
                        <button
                          type="button"
                          onClick={() => setSelectedRecord(item)}
                          className="p-1.5 text-slate-600 hover:text-[#087E80] hover:bg-teal-50 rounded-lg transition-colors border border-slate-300 cursor-pointer shadow-2xs"
                          title="View Receipt Breakdown"
                        >
                          <Eye className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receipt Breakdown Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 overflow-y-auto animate-in fade-in duration-150">
          <div className="flex min-h-full items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
              onClick={() => setSelectedRecord(null)}
            />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 border border-slate-300 space-y-4">
              <div className="flex justify-between items-start pb-3.5 border-b border-slate-200">
                <div>
                  <h3 className="font-black text-slate-900 text-sm sm:text-base">
                    Pharmacy Dispense Receipt
                  </h3>
                  <p className="text-xs text-slate-500 font-mono font-bold mt-0.5">
                    {selectedRecord.id}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-950 border border-emerald-300">
                    Paid
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedRecord(null)}
                    className="p-1 text-slate-400 hover:text-black rounded-lg"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Patient & Time Details */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2 text-xs font-semibold">
                <div className="flex justify-between">
                  <span className="text-slate-500">Patient:</span>
                  <span className="font-black text-slate-900">
                    {selectedRecord.patientName || selectedRecord.patient_name || 'Walk-in Patient'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">UHID / Patient ID:</span>
                  <span className="font-mono font-bold text-slate-800">
                    {selectedRecord.patientId || selectedRecord.patient_id || 'WALK-IN'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date &amp; Exact Time:</span>
                  <span className="font-bold text-[#087E80]">
                    {selectedRecord.date} at {selectedRecord.time}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Dispensed By:</span>
                  <span className="text-slate-800 font-bold">
                    {selectedRecord.dispensedBy || selectedRecord.dispensed_by || 'Staff Pharmacist'}
                  </span>
                </div>
              </div>

              {/* Itemized Breakdown Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="p-2.5">Medicine</th>
                      <th className="p-2.5 text-center">Batch</th>
                      <th className="p-2.5 text-center">Qty</th>
                      <th className="p-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {Array.isArray(selectedRecord.items) && selectedRecord.items.length > 0 ? (
                      selectedRecord.items.map((it, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="p-2.5 font-bold text-slate-900">
                            {it.name || it.medicine_name || selectedRecord.medicineName}
                          </td>
                          <td className="p-2.5 text-center font-mono text-[11px] text-slate-600">
                            {it.batch_no || it.batchNumber || selectedRecord.batchNumber}
                          </td>
                          <td className="p-2.5 text-center font-bold text-slate-900">
                            {it.quantity}
                          </td>
                          <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                            ₹{Number(it.total_price || it.totalPrice || (it.quantity * (it.unit_price || it.unitPrice || 0))).toFixed(2)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="p-2.5 font-bold text-slate-900">
                          {selectedRecord.medicineName}
                        </td>
                        <td className="p-2.5 text-center font-mono text-[11px] text-slate-600">
                          {selectedRecord.batchNumber}
                        </td>
                        <td className="p-2.5 text-center font-bold text-slate-900">
                          {selectedRecord.quantity}
                        </td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                          ₹{Number(selectedRecord.total || 0).toFixed(2)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Total & Payment Method */}
              <div className="pt-2 border-t border-slate-200 space-y-1.5 text-xs">
                <div className="flex justify-between items-center text-sm font-black text-slate-900">
                  <span>Net Paid Amount:</span>
                  <span className="text-[#087E80] text-base font-mono">
                    ₹{Number(selectedRecord.total ?? selectedRecord.net_paid ?? selectedRecord.total_amount ?? 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] font-semibold text-slate-500">
                  <span>Payment Mode:</span>
                  <span className="font-bold text-slate-800">
                    {selectedRecord.paymentMode || selectedRecord.payment_mode || 'Cash'}
                  </span>
                </div>
                {selectedRecord.notes && (
                  <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                    <span>Note: </span>
                    <span className="italic">{selectedRecord.notes}</span>
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-xl border border-slate-300 transition-colors cursor-pointer"
                >
                  Close Receipt
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
