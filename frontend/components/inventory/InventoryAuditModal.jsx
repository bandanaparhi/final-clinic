'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  History,
  Clock,
  User,
  ArrowRight,
  Loader2,
  FileText,
  Boxes,
  Tag,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import { getMedicineAuditTrail } from '@/services/api';

export default function InventoryAuditModal({
  isOpen,
  onClose,
  medicine,
}) {
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (medicine && isOpen) {
      setIsLoading(true);
      setError(null);
      getMedicineAuditTrail(medicine.id)
        .then((data) => {
          setLogs(data || []);
        })
        .catch((err) => {
          console.error('Audit trail load error:', err);
          setError('Failed to load audit history from PostgreSQL.');
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
  }, [medicine, isOpen]);

  if (!isOpen || !medicine) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden my-auto animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                Audit History &amp; Change Tracking
              </h3>
              <p className="text-[11px] text-slate-500 font-mono truncate">
                {medicine.name} • ID: {medicine.id}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 text-xs">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-[#087E80]" />
              <span className="text-xs font-medium">Loading audit history...</span>
            </div>
          ) : error ? (
            <div className="py-8 text-center text-rose-600 text-xs">
              {error}
            </div>
          ) : logs.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs space-y-1">
              <Clock className="w-8 h-8 mx-auto text-slate-300" />
              <p className="font-semibold text-slate-600">No modification events recorded yet</p>
              <p className="text-[11px]">Any future stock adjustments or edit operations will be recorded here.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {logs.map((entry, idx) => {
                const dateStr = entry.timestamp
                  ? new Date(entry.timestamp).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'N/A';

                const isStockAction = entry.action?.toLowerCase().includes('stock') || entry.action?.toLowerCase().includes('adjust') || entry.quantity_change != null;
                const isPriceAction = entry.action?.toLowerCase().includes('price');

                return (
                  <div
                    key={entry.id || idx}
                    className="p-3.5 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50/60 transition-colors shadow-2xs space-y-2"
                  >
                    {/* Top Row: Action Pill & Timestamp */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            isStockAction
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : isPriceAction
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {entry.action}
                        </span>
                        {entry.batch_number && (
                          <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                            Batch: {entry.batch_number}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        <span>{dateStr}</span>
                      </span>
                    </div>

                    {/* Stock Change Info if present */}
                    {(entry.previous_stock != null || entry.new_stock != null || entry.quantity_change != null) && (
                      <div className="flex items-center gap-2 text-xs font-mono bg-slate-50 p-2 rounded-lg border border-slate-100">
                        <Boxes className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>Previous: <strong>{entry.previous_stock ?? '—'}</strong></span>
                        <ArrowRight className="w-3 h-3 text-slate-400" />
                        <span>Updated: <strong className="text-[#087E80]">{entry.new_stock ?? '—'}</strong></span>
                        {entry.quantity_change != null && (
                          <span className={`font-bold ml-auto ${entry.quantity_change >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                            ({entry.quantity_change >= 0 ? `+${entry.quantity_change}` : entry.quantity_change} units)
                          </span>
                        )}
                      </div>
                    )}

                    {/* Changed Fields breakdown if present */}
                    {entry.previous_values && typeof entry.previous_values === 'object' && Object.keys(entry.previous_values).length > 0 && (
                      <div className="pt-1 text-[11px] space-y-1">
                        <span className="font-semibold text-slate-500 block text-[10px] uppercase">Changed Parameters:</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {Object.entries(entry.previous_values).map(([field, delta]) => {
                            if (delta && typeof delta === 'object' && 'previous' in delta) {
                              return (
                                <div key={field} className="p-1.5 bg-slate-50 rounded border border-slate-100 flex items-center justify-between">
                                  <span className="text-slate-500 capitalize">{field.replace('_', ' ')}:</span>
                                  <span className="font-mono text-slate-800">
                                    {String(delta.previous)} &rarr; <strong className="text-[#087E80]">{String(delta.updated)}</strong>
                                  </span>
                                </div>
                              );
                            }
                            return null;
                          })}
                        </div>
                      </div>
                    )}

                    {/* Footer Row: Performed By & Reason */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                      <span className="flex items-center gap-1 font-medium text-slate-700">
                        <User className="w-3 h-3 text-[#087E80]" />
                        <span>Modified By: {entry.user_name || 'Super Admin'}</span>
                      </span>
                      {entry.reason && (
                        <span className="italic text-slate-500 truncate max-w-xs">
                          Note: &ldquo;{entry.reason}&rdquo;
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
