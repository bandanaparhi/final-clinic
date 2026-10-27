'use client';

import React, { useState, useEffect } from 'react';
import { X, Edit3, Save } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cleaningServices, jobStatuses, availableTeams } from '@/data/mockJobs';

export default function EditJobModal() {
  const { selectedJobForEdit, setSelectedJobForEdit, updateJob } = useApp();

  const [formData, setFormData] = useState(null);

  useEffect(() => {
    if (selectedJobForEdit) {
      setFormData({ ...selectedJobForEdit });
    }
  }, [selectedJobForEdit]);

  if (!selectedJobForEdit || !formData) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    updateJob(formData);
    setSelectedJobForEdit(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
              <Edit3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Edit Cleaning Job #{formData.id}
              </h3>
              <p className="text-[11px] text-slate-500">
                Update client schedule, assigned team, or job status
              </p>
            </div>
          </div>
          <button
            onClick={() => setSelectedJobForEdit(null)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs overflow-y-auto max-h-[75vh]">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Client Name</label>
              <input
                type="text"
                value={formData.client}
                onChange={(e) => setFormData({ ...formData, client: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                required
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Contact Phone</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Cleaning Service</label>
              <select
                value={formData.service}
                onChange={(e) => setFormData({ ...formData, service: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] bg-white"
              >
                {cleaningServices.filter((s) => s !== 'All services').map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Assigned Team</label>
              <select
                value={formData.team}
                onChange={(e) => setFormData({ ...formData, team: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] bg-white"
              >
                {availableTeams.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Address / Location</label>
            <input
              type="text"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Job Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] bg-white"
              >
                {jobStatuses.filter((s) => s !== 'All statuses').map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Payment Status</label>
              <select
                value={formData.paymentStatus}
                onChange={(e) => setFormData({ ...formData, paymentStatus: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] bg-white"
              >
                <option value="Paid">Paid</option>
                <option value="Unpaid">Unpaid</option>
                <option value="Partially Paid">Partially Paid</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Price (₹)</label>
              <input
                type="text"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Instructions / Notes</label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] resize-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setSelectedJobForEdit(null)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white font-semibold shadow-xs transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Update Job</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
