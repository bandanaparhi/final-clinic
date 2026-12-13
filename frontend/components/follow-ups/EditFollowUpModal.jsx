'use client';

import React, { useState, useEffect } from 'react';
import { X, Pen, Save, Calendar, Clock, Stethoscope } from 'lucide-react';
import { followUpTypesList, followUpStatusesList } from '@/data/options';
import { useClinicData } from '@/context/AppContext';

export default function EditFollowUpModal({
  followUp,
  isOpen,
  onClose,
  onSave,
}) {
  // Real doctors from the clinic database (no sample doctors).
  const { doctors: doctorOptions = [] } = useClinicData();
  const [formData, setFormData] = useState(null);

  useEffect(() => {
    if (followUp) {
      setFormData({
        ...followUp,
        followUpDate: followUp.followUpDate || '2026-10-26',
        followUpTime: followUp.followUpTime || '10:00 AM',
        status: followUp.status || 'Scheduled',
        followUpType: followUp.followUpType || 'Routine Review',
        reason: followUp.reason || '',
        notes: followUp.notes || '',
      });
    }
  }, [followUp]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !formData) return null;

  const handleDoctorChange = (e) => {
    const docId = e.target.value;
    const doc = doctorOptions.find((d) => d.id === docId);
    if (doc) {
      setFormData((prev) => ({
        ...prev,
        doctorId: doc.id,
        doctorName: doc.name,
        specialization: doc.specialization,
      }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const d = new Date(formData.followUpDate);
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const formattedDate = !isNaN(d.getTime())
      ? `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`
      : formData.followUpDate;

    onSave({
      ...formData,
      formattedFollowUpDate: formattedDate,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
              <Pen className="w-3.5 h-3.5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Edit Follow-up — {formData.id}
              </h3>
              <p className="text-[11px] text-slate-500">
                Patient: {formData.patientName} ({formData.patientId})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form
          id="edit-followup-form"
          onSubmit={handleSubmit}
          className="p-5 space-y-3.5 text-xs text-slate-800 max-h-[75vh] overflow-y-auto"
        >
          {/* Doctor */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Assigned Doctor
            </label>
            <select
              value={formData.doctorId}
              onChange={handleDoctorChange}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
            >
              {doctorOptions.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name} ({doc.specialization})
                </option>
              ))}
            </select>
          </div>

          {/* Follow-up Type & Status */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Follow-up Type
              </label>
              <select
                value={formData.followUpType}
                onChange={(e) =>
                  setFormData({ ...formData, followUpType: e.target.value })
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              >
                {followUpTypesList.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Status
              </label>
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData({ ...formData, status: e.target.value })
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              >
                {followUpStatusesList.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Scheduled Date
              </label>
              <input
                type="date"
                value={formData.followUpDate}
                onChange={(e) =>
                  setFormData({ ...formData, followUpDate: e.target.value })
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Time
              </label>
              <input
                type="text"
                value={formData.followUpTime}
                onChange={(e) =>
                  setFormData({ ...formData, followUpTime: e.target.value })
                }
                placeholder="10:30 AM"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
          </div>

          {/* Reason */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Reason for Follow-up
            </label>
            <input
              type="text"
              value={formData.reason}
              onChange={(e) =>
                setFormData({ ...formData, reason: e.target.value })
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Doctor&apos;s Notes
            </label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={(e) =>
                setFormData({ ...formData, notes: e.target.value })
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] resize-none"
            />
          </div>
        </form>

        {/* Footer */}
        <div className="border-t border-slate-100 bg-white px-5 py-3 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="edit-followup-form"
            className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-4 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Update Follow-up</span>
          </button>
        </div>
      </div>
    </div>
  );
}
