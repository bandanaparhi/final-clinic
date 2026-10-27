'use client';

import React from 'react';
import { X, MapPin, Phone, Calendar, Clock, Users, DollarSign, CheckSquare, FileText, Check } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import JobStatusBadge from './JobStatusBadge';

export default function JobDetailsModal() {
  const { selectedJobForDetails, setSelectedJobForDetails, updateJob } = useApp();

  if (!selectedJobForDetails) return null;

  const job = selectedJobForDetails;

  const toggleChecklistItem = (idx) => {
    const updatedChecklist = job.checklist.map((item, i) =>
      i === idx ? { ...item, done: !item.done } : item
    );
    const updated = { ...job, checklist: updatedChecklist };
    updateJob(updated);
    setSelectedJobForDetails(updated);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-full ${job.avatarBg} text-white flex items-center justify-center text-xs font-bold shrink-0`}>
              {job.avatar}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">{job.client}</h3>
                <span className="text-[10px] bg-slate-200/70 text-slate-600 px-1.5 py-0.5 rounded font-medium">
                  {job.clientAgeGender}
                </span>
                <span className="text-xs font-mono font-bold text-slate-500">
                  {job.token}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                Job ID: {job.id}
              </p>
            </div>
          </div>
          <button
            onClick={() => setSelectedJobForDetails(null)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 text-xs overflow-y-auto max-h-[75vh]">
          {/* Status & Service Banner */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">
                Cleaning Service
              </span>
              <span className="font-bold text-slate-900 text-sm">
                {job.service}
              </span>
            </div>
            <div className="text-right">
              <JobStatusBadge status={job.status} />
              <div className="text-[10px] text-slate-500 mt-1 font-semibold">
                Billing: <span className={job.paymentStatus === 'Paid' ? 'text-emerald-600' : 'text-rose-600'}>{job.paymentStatus}</span>
              </div>
            </div>
          </div>

          {/* Quick Info Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex items-start gap-2 text-slate-700">
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-[10px] text-slate-400 block font-medium">Scheduled Time</span>
                <span className="font-semibold">{job.formattedDateTime}</span>
              </div>
            </div>

            <div className="flex items-start gap-2 text-slate-700">
              <Users className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-[10px] text-slate-400 block font-medium">Assigned Crew</span>
                <span className="font-semibold">{job.team}</span>
              </div>
            </div>

            <div className="flex items-start gap-2 text-slate-700">
              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-[10px] text-slate-400 block font-medium">Contact Phone</span>
                <span className="font-semibold font-mono">{job.phone}</span>
              </div>
            </div>

            <div className="flex items-start gap-2 text-slate-700">
              <DollarSign className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-[10px] text-slate-400 block font-medium">Job Price</span>
                <span className="font-bold text-slate-900">{job.price}</span>
              </div>
            </div>
          </div>

          {/* Location */}
          <div className="flex items-start gap-2 text-slate-700 bg-slate-50/60 p-2.5 rounded-lg border border-slate-200/60">
            <MapPin className="w-4 h-4 text-[#087E80] shrink-0 mt-0.5" />
            <div>
              <span className="text-[10px] text-slate-400 block font-medium">Site Address</span>
              <span className="font-medium text-slate-800">{job.location}</span>
            </div>
          </div>

          {/* Interactive Cleaning Checklist */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                <CheckSquare className="w-3.5 h-3.5 text-[#087E80]" />
                <span>On-Site Cleaning Checklist</span>
              </h4>
              <span className="text-[10px] text-slate-400 font-medium">
                Click tasks to toggle completed state
              </span>
            </div>

            <div className="space-y-1.5">
              {job.checklist && job.checklist.map((item, idx) => (
                <div
                  key={idx}
                  onClick={() => toggleChecklistItem(idx)}
                  className={`flex items-center gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                    item.done
                      ? 'bg-emerald-50/50 border-emerald-200/80 text-emerald-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                      item.done
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300'
                    }`}
                  >
                    {item.done && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                  <span className={item.done ? 'line-through text-slate-500' : 'font-medium'}>
                    {item.task}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Job Notes */}
          {job.notes && (
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Special Instructions
              </span>
              <p className="bg-amber-50/50 border border-amber-200/60 rounded-lg p-2.5 text-slate-700 text-xs leading-relaxed">
                {job.notes}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-end bg-slate-50/40">
          <button
            onClick={() => setSelectedJobForDetails(null)}
            className="px-4 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-semibold text-xs transition-colors"
          >
            Close Details
          </button>
        </div>
      </div>
    </div>
  );
}
