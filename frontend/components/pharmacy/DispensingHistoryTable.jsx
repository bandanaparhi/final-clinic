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
} from 'lucide-react';

export default function DispensingHistoryTable({
  dispensingList = [],
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecord, setSelectedRecord] = useState(null);

  const filteredHistory = dispensingList.filter((item) => {
    return (
      item.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.patientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.medicineName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.dispensedBy?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  return (
    <div className="space-y-3">
      {/* Search toolbar */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[280px] max-w-sm">
          <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search transaction, patient or medicine..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
          />
        </div>

        <div className="text-xs text-slate-500">
          Showing <span className="font-semibold text-slate-800">{filteredHistory.length}</span> dispensing records
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 text-slate-500 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <th className="py-3 px-4">Transaction ID</th>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Medicine & Batch</th>
                <th className="py-3 px-4 text-center">Qty</th>
                <th className="py-3 px-4">Total Amount</th>
                <th className="py-3 px-4">Dispensed By</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-400">
                    No dispensing transactions recorded
                  </td>
                </tr>
              ) : (
                filteredHistory.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-medium text-slate-900">
                      {item.id}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {item.date} {item.time || '10:30 AM'}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{item.patientName}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{item.patientId}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">{item.medicineName}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        Batch: {item.batchNumber || 'BT-2026-001'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-slate-800">
                      {item.quantity}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#087E80]">
                      ₹{Number(item.total).toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {item.dispensedBy || 'Staff Pharmacist'}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle className="w-3 h-3 text-emerald-500" />
                        Completed
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setSelectedRecord(item)}
                        className="p-1.5 text-slate-400 hover:text-[#087E80] hover:bg-teal-50 rounded-lg transition-colors border border-slate-200"
                        title="View Receipt Breakdown"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receipt Breakdown Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
              onClick={() => setSelectedRecord(null)}
            />
            <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm p-6 border border-slate-200">
              <div className="flex justify-between items-start pb-4 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Pharmacy Dispense Receipt</h3>
                  <p className="text-xs text-slate-400 font-mono">{selectedRecord.id}</p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Paid
                </span>
              </div>

              <div className="py-4 space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Patient:</span>
                  <span className="font-semibold text-slate-800">{selectedRecord.patientName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">UHID:</span>
                  <span className="font-mono text-slate-700">{selectedRecord.patientId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date & Time:</span>
                  <span className="text-slate-700">{selectedRecord.date} {selectedRecord.time || '10:30 AM'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Medicine:</span>
                  <span className="font-medium text-slate-800">{selectedRecord.medicineName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Batch:</span>
                  <span className="font-mono text-slate-700">{selectedRecord.batchNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Qty × Rate:</span>
                  <span>{selectedRecord.quantity} × ₹{Number(selectedRecord.unitPrice).toFixed(2)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold">
                  <span>Total Amount:</span>
                  <span className="text-[#087E80]">₹{Number(selectedRecord.total).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Dispensed By:</span>
                  <span>{selectedRecord.dispensedBy}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  onClick={() => setSelectedRecord(null)}
                  className="px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg border border-slate-200"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
