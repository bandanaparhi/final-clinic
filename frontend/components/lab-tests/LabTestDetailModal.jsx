'use client';

import React from 'react';
import {
  X,
  Edit3,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FlaskConical,
  Clock,
  Droplet,
  Tag,
  ShieldCheck,
  Calendar,
  Sparkles,
  Percent,
  FileText,
  Building,
  Info,
} from 'lucide-react';

export default function LabTestDetailModal({
  isOpen,
  onClose,
  test,
  onEdit,
  onToggleStatus,
  onDelete,
  isSuperAdmin = true,
}) {
  if (!isOpen || !test) return null;

  const mrp = Number(test.mrp || 0);
  const price = Number(test.price || 0);
  const savings = mrp > price ? mrp - price : 0;
  const discountPercent = mrp > 0 && mrp > price ? Math.round(((mrp - price) / mrp) * 10000) / 100 : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-3xl rounded-2xl border border-slate-300 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0">
              <FlaskConical className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-teal-100 text-[#087E80] border border-teal-200">
                  {test.test_code}
                </span>
                <span
                  className={`text-[11px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 ${
                    test.is_active
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      test.is_active ? 'bg-emerald-600' : 'bg-rose-600'
                    }`}
                  />
                  {test.is_active ? 'Active in Catalogue' : 'Inactive / Hidden'}
                </span>
                <span className="text-xs font-bold text-slate-500">·</span>
                <span className="text-xs font-extrabold text-slate-700">
                  {test.category || 'General Pathology'}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-black text-black truncate mt-0.5">
                {test.test_name}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl border border-slate-200 hover:bg-slate-200/60 flex items-center justify-center text-slate-500 hover:text-black transition cursor-pointer shrink-0 ml-2"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-800">
          {/* Pricing Highlight Card */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-teal-50/80 via-emerald-50/50 to-teal-50/30 border border-teal-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-black text-slate-600 uppercase tracking-wider block">
                Clinic Billing Rate
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl sm:text-3xl font-black text-[#087E80]">
                  ₹{price.toFixed(2)}
                </span>
                {mrp > price && (
                  <span className="text-sm font-bold text-slate-400 line-through">
                    ₹{mrp.toFixed(2)} MRP
                  </span>
                )}
              </div>
            </div>

            {mrp > price && (
              <div className="flex items-center gap-2">
                <div className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 font-extrabold text-xs flex items-center gap-1.5 border border-emerald-200">
                  <Percent className="w-3.5 h-3.5" />
                  <span>{discountPercent}% Clinic Discount</span>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-teal-100 text-[#087E80] font-extrabold text-xs border border-teal-200">
                  Save ₹{savings.toFixed(2)}
                </div>
              </div>
            )}
          </div>

          {/* Core Diagnostic Attributes Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1">
              <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Droplet className="w-3.5 h-3.5 text-teal-600" />
                Specimen / Sample
              </span>
              <p className="text-xs font-black text-slate-900">
                {test.sample_type || 'Blood / Serum'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1">
              <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                Turnaround Time (TAT)
              </span>
              <p className="text-xs font-black text-slate-900">
                {test.turnaround_time || 'Same Day (4-6 Hours)'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1">
              <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                Fasting Required
              </span>
              <p className="text-xs font-black text-slate-900">
                {test.fasting_required ? (
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    Yes (10-12 hrs)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    No Fasting Required
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Details / Instructions Sections */}
          <div className="space-y-4">
            {test.description && (
              <div className="space-y-1">
                <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#087E80]" />
                  Clinical Indication &amp; Description
                </h4>
                <p className="text-xs font-bold text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {test.description}
                </p>
              </div>
            )}

            {test.preparation_instructions && (
              <div className="space-y-1">
                <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Patient Preparation Instructions
                </h4>
                <p className="text-xs font-bold text-slate-700 leading-relaxed bg-emerald-50/40 p-3 rounded-xl border border-emerald-200">
                  {test.preparation_instructions}
                </p>
              </div>
            )}

            {test.reference_range && (
              <div className="space-y-1">
                <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-blue-600" />
                  Reference Range &amp; Clinical Parameters
                </h4>
                <p className="text-xs font-mono font-bold text-slate-800 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {test.reference_range}
                </p>
              </div>
            )}

            {test.clinical_notes && (
              <div className="space-y-1">
                <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-purple-600" />
                  Internal Laboratory &amp; Doctor Notes
                </h4>
                <p className="text-xs font-bold text-slate-700 leading-relaxed bg-purple-50/40 p-3 rounded-xl border border-purple-200">
                  {test.clinical_notes}
                </p>
              </div>
            )}
          </div>

          {/* Audit History & Metadata */}
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between text-[11px] font-bold text-slate-500 gap-2">
            <span>
              Created: <strong className="text-slate-800">{test.created_by || 'Admin'}</strong> on{' '}
              {test.created_at ? new Date(test.created_at).toLocaleDateString() : 'N/A'}
            </span>
            <span>
              Last Updated: <strong className="text-slate-800">{test.updated_by || 'Admin'}</strong>{' '}
              {test.updated_at ? `(${new Date(test.updated_at).toLocaleDateString()})` : ''}
            </span>
          </div>

          {/* Audit Trail Logs if available */}
          {Array.isArray(test.audit_logs) && test.audit_logs.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <h4 className="text-xs font-black text-slate-900">Recent Modifications Log</h4>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {test.audit_logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] flex items-center justify-between"
                  >
                    <div>
                      <span className="font-bold text-slate-800">{log.action}: </span>
                      <span className="text-slate-600">{log.details}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono shrink-0 ml-2">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/80 flex items-center justify-between flex-wrap gap-2 shrink-0">
          <div className="flex items-center gap-2">
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => onToggleStatus(test)}
                className={`px-3 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                  test.is_active
                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                {test.is_active ? 'Deactivate Test' : 'Activate Test'}
              </button>
            )}

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => onDelete(test)}
                className="px-3 py-2 rounded-xl text-xs font-black border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-black hover:bg-slate-100 transition cursor-pointer"
            >
              Close
            </button>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => onEdit(test)}
                className="px-4 py-2 rounded-xl bg-[#087E80] text-white text-xs font-black hover:bg-teal-700 transition cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Test</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

