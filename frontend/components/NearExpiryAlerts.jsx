'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  CalendarClock,
  AlertTriangle,
  Clock,
  Calendar,
  Plus,
  Pencil,
  X,
  Check,
  Loader2,
  CheckCircle2,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { updateMedicine } from '@/services/api';
import { useAuth, useClinicData } from '@/context/AppContext';

export default function NearExpiryAlerts() {
  // Uses the shared, persisted and auto-synced medicine list from AppContext instead
  // of a separate fetch, so it appears instantly and updates after every change.
  const { user } = useAuth();
  const { medicines: sharedMedicines, refreshDashboardData, dashboardSync } = useClinicData();
  const roleSlug = (user?.role || '').toLowerCase();
  const medicines = Array.isArray(sharedMedicines) ? sharedMedicines : [];
  const isLoading =
    medicines.length === 0 && (!dashboardSync || ['idle', 'syncing'].includes(dashboardSync.status));
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedMed, setSelectedMed] = useState(null);
  const [formBatchNo, setFormBatchNo] = useState('');
  const [formExpiryDate, setFormExpiryDate] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Compute days until expiry and categorize
  const processedMedicines = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return medicines
      .map((med) => {
        const expStr = med.expiryDate || med.expiry_date || '';
        let daysLeft = 9999;
        let isExpired = false;

        if (expStr) {
          const expDate = new Date(expStr);
          if (!isNaN(expDate.getTime())) {
            const diffTime = expDate.getTime() - today.getTime();
            daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            if (daysLeft < 0) isExpired = true;
          }
        }

        return {
          ...med,
          daysLeft,
          isExpired,
          rawExpiry: expStr,
        };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [medicines]);

  // Focus on medicines with nearest expiry
  const nearExpiryList = useMemo(() => {
    return processedMedicines.slice(0, 8);
  }, [processedMedicines]);

  // Expired or expiring within 90 days (same threshold the rows use for highlighting).
  const nearExpiryCount = useMemo(
    () => processedMedicines.filter((m) => m.daysLeft <= 90).length,
    [processedMedicines]
  );

  const handleOpenEdit = (med) => {
    setSelectedMed(med);
    setFormBatchNo(med.batchNumber || med.batch_no || 'BAT-001');
    setFormExpiryDate(med.expiryDate || med.expiry_date || new Date().toISOString().slice(0, 10));
    setIsModalOpen(true);
  };

  const handleOpenNewExpiry = () => {
    if (medicines.length > 0) {
      setSelectedMed(medicines[0]);
      setFormBatchNo('BAT-' + new Date().getFullYear() + '-' + Math.floor(100 + Math.random() * 900));
      // Default to 60 days ahead as near-expiry test
      const d = new Date();
      d.setDate(d.getDate() + 45);
      setFormExpiryDate(d.toISOString().slice(0, 10));
    }
    setIsModalOpen(true);
  };

  const handleSaveExpiry = async (e) => {
    e.preventDefault();
    if (!selectedMed || !formExpiryDate) return;

    setIsSaving(true);
    try {
      await updateMedicine(selectedMed.id, {
        expiryDate: formExpiryDate,
        expiry_date: formExpiryDate,
        batchNumber: formBatchNo,
        batch_no: formBatchNo,
      });

      showToast(`Updated expiry for ${selectedMed.name} to ${formExpiryDate}`);
      setIsModalOpen(false);
      if (typeof refreshDashboardData === 'function') refreshDashboardData(true);
    } catch (err) {
      console.error('Failed to update expiry date:', err);
      alert(`Could not save expiry date: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  // After all hooks: returning before them would break React's rules of hooks.
  if (roleSlug === 'receptionist') return null;

  return (
    <div className="bg-white rounded-xl border border-slate-300 p-3 sm:p-3.5 shadow-sm flex flex-col justify-between h-full group/card hover:border-amber-500/60 transition-all relative">
      {/* Toast */}
      {toastMessage && (
        <div className="absolute top-2 right-2 z-20 bg-slate-900 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header & Items */}
      <div>
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-200 mb-2">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-900 shrink-0">
              <CalendarClock className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-black text-black leading-tight">
                Near Expiry Dates
              </h2>
              <p className="text-xs font-bold text-slate-800 mt-0.5 leading-tight">
                Batch shelf-life &amp; rotation alerts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/inventory"
              className="text-xs font-black uppercase tracking-wider text-amber-950 bg-amber-100 hover:bg-amber-200/80 px-2 py-0.5 rounded border border-amber-300 transition-colors leading-none"
              title="View in Inventory"
            >
              {nearExpiryCount} {nearExpiryCount === 1 ? 'ITEM' : 'ITEMS'}
            </Link>

            <button
              type="button"
              onClick={handleOpenNewExpiry}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#087E80] hover:text-[#066567] bg-teal-50 border border-teal-300 hover:bg-teal-100 px-2 py-0.5 rounded transition-colors shadow-2xs cursor-pointer"
              title="Create or manage new expiry date for a drug"
            >
              <Plus className="w-3 h-3" />
              <span>Update Batch</span>
            </button>
          </div>
        </div>

        {/* Expiry Items List with internal scroll */}
        {isLoading ? (
          <div className="py-4 flex items-center justify-center gap-2 text-slate-700 font-bold text-xs">
            <Loader2 className="w-4 h-4 animate-spin text-[#087E80]" />
            <span>Tracking expiration dates...</span>
          </div>
        ) : nearExpiryList.length === 0 ? (
          <div className="py-4 text-center text-xs font-bold text-slate-700">
            No medicines recorded in database.
          </div>
        ) : (
          <div className="overflow-y-auto max-h-[220px] space-y-2 pt-0.5 divide-y divide-slate-200 scrollbar-thin">
          {nearExpiryList.map((item) => {
            const isNearExpiry = item.daysLeft <= 90 && item.daysLeft >= 0;
            const isExpired = item.isExpired;

            return (
              <div
                key={item.id}
                className="pt-2 first:pt-0 flex items-start justify-between gap-2 text-xs group"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-extrabold text-black text-xs sm:text-sm truncate group-hover:text-[#087E80] transition-colors">
                      {item.name}
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-800">
                      ({item.batchNumber || item.batch_no || 'BAT-001'})
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mt-1 text-xs text-slate-800 flex-wrap">
                    <span className="flex items-center gap-1 font-mono font-bold text-black">
                      <Calendar className="w-3 h-3 text-slate-600" />
                      <span>{item.rawExpiry || 'No date'}</span>
                    </span>
                    <span className="text-slate-400 font-bold">•</span>
                    <span className="text-slate-900 font-bold">
                      {item.stockQuantity ?? item.stock_qty ?? 0} in stock
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-1">
                  {isExpired ? (
                    <span className="px-2 py-0.5 rounded text-xs font-black bg-rose-100 text-rose-950 border border-rose-300 leading-none">
                      Expired
                    </span>
                  ) : isNearExpiry ? (
                    <span className="px-2 py-0.5 rounded text-xs font-black bg-amber-100 text-amber-950 border border-amber-300 leading-none">
                      {item.daysLeft}d left
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-xs font-black bg-emerald-100 text-emerald-950 border border-emerald-300 leading-none">
                      Safe
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleOpenEdit(item)}
                    className="p-1 rounded text-slate-500 hover:text-black hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Change expiry date or batch"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>

      {/* Footer Navigation */}
      <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-bold mt-2">
        <Link
          href="/inventory"
          className="text-[#087E80] hover:underline font-extrabold flex items-center gap-1"
        >
          <span>Manage in Inventory</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
        <span className="text-black font-extrabold">
          Auto-synced
        </span>
      </div>

      {/* Modal to Set / Update Expiry Date */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-4 py-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-amber-800" />
                <h3 className="text-sm font-black text-black">
                  Update Batch &amp; Expiry Date
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-md text-slate-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveExpiry} className="p-4 space-y-3.5 text-xs">
              <div>
                <label className="block text-xs font-bold text-black mb-1">
                  Select Medicine
                </label>
                <select
                  value={selectedMed?.id || ''}
                  onChange={(e) => {
                    const found = medicines.find((m) => m.id === e.target.value);
                    if (found) {
                      setSelectedMed(found);
                      setFormBatchNo(found.batchNumber || found.batch_no || 'BAT-001');
                      setFormExpiryDate(found.expiryDate || found.expiry_date || '');
                    }
                  }}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold text-black focus:outline-none focus:border-[#087E80]"
                >
                  {medicines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.strength || m.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1">
                  Batch Number
                </label>
                <input
                  type="text"
                  value={formBatchNo}
                  onChange={(e) => setFormBatchNo(e.target.value)}
                  placeholder="e.g. BAT-2026-09"
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 font-mono font-bold text-black focus:outline-none focus:border-[#087E80]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1">
                  Expiry Date
                </label>
                <input
                  type="date"
                  value={formExpiryDate}
                  onChange={(e) => setFormExpiryDate(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 font-mono font-bold text-black focus:outline-none focus:border-[#087E80]"
                  required
                />
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSaving}
                  className="px-3 py-1.5 rounded-lg text-black hover:bg-slate-100 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-3 py-1.5 rounded-lg bg-[#087E80] text-white hover:bg-[#066567] font-bold shadow-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Save Expiry</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
