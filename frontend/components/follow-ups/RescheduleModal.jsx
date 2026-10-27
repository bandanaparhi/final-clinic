'use client';

import React, { useState, useEffect } from 'react';
import { X, CalendarClock, Clock, Calendar } from 'lucide-react';

export default function RescheduleModal({
  followUp,
  isOpen,
  onClose,
  onSaveReschedule,
}) {
  const [newDate, setNewDate] = useState('2026-10-28');
  const [newTime, setNewTime] = useState('11:30 AM');
  const [reason, setReason] = useState('Rescheduled upon patient request.');

  useEffect(() => {
    if (followUp) {
      setNewDate(followUp.followUpDate || '2026-10-28');
      setNewTime(followUp.followUpTime || '11:30 AM');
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

  if (!isOpen || !followUp) return null;

  const handleSubmit = (e) => {
    e.preventDefault();

    const d = new Date(newDate);
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const formattedDate = !isNaN(d.getTime())
      ? `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`
      : newDate;

    onSaveReschedule(followUp.id, {
      followUpDate: newDate,
      formattedFollowUpDate: formattedDate,
      followUpTime: newTime,
      status: 'Rescheduled',
      notes: `${followUp.notes || ''} [Rescheduled to ${formattedDate} ${newTime}: ${reason}]`.trim(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-xs">
                Reschedule Follow-up
              </h3>
              <p className="text-[10px] text-slate-500">
                {followUp.patientName} · {followUp.id}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3 text-xs text-slate-800">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              New Follow-up Date
            </label>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              required
            />
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              New Appointment Time
            </label>
            <input
              type="text"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              placeholder="11:30 AM"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              required
            />
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Reason / Remark
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-xs transition-colors"
            >
              Confirm Reschedule
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
