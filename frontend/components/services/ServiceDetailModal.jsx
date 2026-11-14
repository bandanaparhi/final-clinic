'use client';

import React, { useState } from 'react';
import {
  X,
  Stethoscope,
  Edit3,
  Trash2,
  Power,
  RotateCcw,
  Clock,
  Tag,
  Building,
  CheckCircle2,
  AlertCircle,
  FileText,
  Calendar,
  ShieldCheck,
  DollarSign,
  History,
  Info,
  Loader2,
} from 'lucide-react';
import {
  toggleClinicalServiceActive,
  archiveClinicalService,
  restoreClinicalService,
  deleteClinicalService,
} from '@/services/api';

export default function ServiceDetailModal({
  isOpen,
  onClose,
  service,
  onEdit,
  onServiceUpdated,
  isSuperAdmin = true,
}) {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview', 'clinical', 'audit'
  const [isProcessing, setIsProcessing] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState(null);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  if (!isOpen || !service) return null;

  const handleToggleStatus = async () => {
    setIsProcessing(true);
    setFeedbackMsg(null);
    try {
      const updated = await toggleClinicalServiceActive(service.id);
      setFeedbackMsg({
        type: 'success',
        text: `Service marked as ${updated.is_active ? 'Active' : 'Inactive'}.`,
      });
      if (onServiceUpdated) onServiceUpdated(updated, 'updated');
    } catch (err) {
      setFeedbackMsg({
        type: 'error',
        text: err.message || 'Failed to update service status.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleArchive = async () => {
    setIsProcessing(true);
    setFeedbackMsg(null);
    try {
      const updated = await archiveClinicalService(service.id);
      setFeedbackMsg({
        type: 'success',
        text: 'Service archived safely. It is now hidden from billing and appointment booking.',
      });
      if (onServiceUpdated) onServiceUpdated(updated, 'archived');
      setShowConfirmDelete(false);
    } catch (err) {
      setFeedbackMsg({
        type: 'error',
        text: err.message || 'Failed to archive service.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRestore = async () => {
    setIsProcessing(true);
    setFeedbackMsg(null);
    try {
      const updated = await restoreClinicalService(service.id);
      setFeedbackMsg({
        type: 'success',
        text: 'Service restored successfully to active catalogue!',
      });
      if (onServiceUpdated) onServiceUpdated(updated, 'restored');
    } catch (err) {
      setFeedbackMsg({
        type: 'error',
        text: err.message || 'Failed to restore service.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDelete = async () => {
    setIsProcessing(true);
    setFeedbackMsg(null);
    try {
      const res = await deleteClinicalService(service.id);
      if (res.status === 'archived') {
        setFeedbackMsg({
          type: 'info',
          text: res.message || 'Service was archived to preserve past patient invoice history.',
        });
        if (onServiceUpdated) onServiceUpdated(res.service, 'archived');
      } else {
        setFeedbackMsg({
          type: 'success',
          text: res.message || 'Service deleted permanently.',
        });
        if (onServiceUpdated) onServiceUpdated(service, 'deleted');
        setTimeout(() => onClose(), 800);
      }
      setShowConfirmDelete(false);
    } catch (err) {
      setFeedbackMsg({
        type: 'error',
        text: err.message || 'Failed to delete service.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const isArchived = !!service.is_archived;
  const isActive = !!service.is_active && !isArchived;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between bg-gradient-to-r from-teal-50/60 via-white to-slate-50 shrink-0">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0 mt-0.5">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-slate-900 text-base leading-snug">{service.name}</h3>
                <span className="text-[11px] font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                  {service.service_code || service.code || service.id}
                </span>
                {isArchived ? (
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                    Archived
                  </span>
                ) : isActive ? (
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Active
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                    Inactive
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {service.category} &bull; {service.department || service.specialty || 'General'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Feedback message */}
        {feedbackMsg && (
          <div
            className={`px-5 py-2.5 text-xs flex items-center gap-2 border-b shrink-0 ${
              feedbackMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : feedbackMsg.type === 'info'
                ? 'bg-blue-50 text-blue-800 border-blue-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            {feedbackMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{feedbackMsg.text}</span>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex items-center border-b border-slate-200 bg-slate-50/70 px-5 text-xs font-semibold shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`py-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'overview'
                ? 'border-[#087E80] text-[#087E80] bg-white font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Overview &amp; Pricing</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('clinical')}
            className={`py-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'clinical'
                ? 'border-[#087E80] text-[#087E80] bg-white font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Clinical SOP &amp; Rules</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`py-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'audit'
                ? 'border-[#087E80] text-[#087E80] bg-white font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Audit History ({service.audit_logs?.length || 0})</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* TAB 1: OVERVIEW & PRICING */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {/* Financial Summary Banner */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider block">
                    Base Procedure Fee
                  </span>
                  <span className="text-base font-bold text-slate-900 mt-0.5 block">
                    ₹{Number(service.price || 0).toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider block">
                    Additional Charges
                  </span>
                  <span className="text-base font-bold text-slate-700 mt-0.5 block">
                    ₹{Number(service.additional_charges || 0).toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider block">
                    GST Slab Rate
                  </span>
                  <span className="text-base font-bold text-slate-700 mt-0.5 block">
                    {service.tax_percent ?? 18}%
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-teal-600 font-bold uppercase tracking-wider block">
                    Final Price (inc. GST)
                  </span>
                  <span className="text-base font-extrabold text-[#087E80] mt-0.5 block">
                    ₹{Number(service.final_price || service.price || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Service Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-white p-3 rounded-lg border border-slate-100 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 block">Category</span>
                  <span className="text-slate-800 font-medium">{service.category}</span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-100 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 block">Department / Specialty</span>
                  <span className="text-slate-800 font-medium">{service.department || service.specialty || 'General'}</span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-100 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 block">Estimated Duration</span>
                  <span className="text-slate-800 font-medium">{service.duration_minutes || 30} Minutes</span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-100 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 block">Weekly Availability</span>
                  <span className="text-slate-800 font-medium">{service.availability || 'All Working Days'}</span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-100 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 block">OPD Appointment Booking</span>
                  <span className="text-slate-800 font-medium">
                    {service.booking_available !== false ? 'Enabled for Scheduling' : 'Disabled / Walk-in Only'}
                  </span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-100 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 block">Applicable Patient Type</span>
                  <span className="text-slate-800 font-medium">{service.applicable_patient_type || 'All Patients'}</span>
                </div>
              </div>

              {/* Summary Description */}
              <div className="bg-white p-3 rounded-lg border border-slate-100 space-y-1 text-xs">
                <span className="text-[11px] font-semibold text-slate-400 block">Summary Description</span>
                <p className="text-slate-700 leading-relaxed">
                  {service.description || `${service.department || service.category} clinical procedure and consultation.`}
                </p>
              </div>

              {/* Detailed Description */}
              {service.detailed_description && (
                <div className="bg-white p-3 rounded-lg border border-slate-100 space-y-1 text-xs">
                  <span className="text-[11px] font-semibold text-slate-400 block">Detailed Clinical Scope</span>
                  <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                    {service.detailed_description}
                  </p>
                </div>
              )}

              {/* Metadata */}
              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
                <span>Created By: {service.created_by || 'Super Admin'}</span>
                <span>Last Updated: {service.updated_at ? new Date(service.updated_at).toLocaleString('en-IN') : 'N/A'}</span>
              </div>
            </div>
          )}

          {/* TAB 2: CLINICAL SOP & PROTOCOLS */}
          {activeTab === 'clinical' && (
            <div className="space-y-3.5 text-xs">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-1.5">
                <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-teal-600" />
                  Pre-Procedure Preparation Instructions
                </span>
                <p className="text-slate-600 leading-relaxed">
                  {service.preparation_instructions || 'Standard OPD consultation guidelines apply. No special fasting or pre-procedure preparation mandated.'}
                </p>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-1.5">
                <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                  Post-Procedure Instructions &amp; Home Care
                </span>
                <p className="text-slate-600 leading-relaxed">
                  {service.post_procedure_instructions || 'Resume normal activity. Contact clinic helpline immediately if adverse reactions or discomfort occur.'}
                </p>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-1.5">
                <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                  Clinical Precautions &amp; Notes
                </span>
                <p className="text-slate-600 leading-relaxed">
                  {service.clinical_notes || 'Verify patient vitals, existing drug allergies, and past procedural history prior to initiating treatment.'}
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: AUDIT HISTORY */}
          {activeTab === 'audit' && (
            <div className="space-y-2.5 text-xs">
              {!service.audit_logs || service.audit_logs.length === 0 ? (
                <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <History className="w-6 h-6 mx-auto mb-1.5 text-slate-300" />
                  <span>No modification audit logs recorded yet for this service.</span>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                  {service.audit_logs.map((log) => (
                    <div key={log.id} className="p-3 hover:bg-slate-50/60 transition-colors">
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            log.action === 'CREATE'
                              ? 'bg-emerald-50 text-emerald-700'
                              : log.action === 'UPDATE'
                              ? 'bg-blue-50 text-blue-700'
                              : log.action === 'ACTIVATE'
                              ? 'bg-teal-50 text-teal-700'
                              : log.action === 'DEACTIVATE'
                              ? 'bg-rose-50 text-rose-700'
                              : log.action === 'ARCHIVE'
                              ? 'bg-amber-50 text-amber-700'
                              : log.action === 'RESTORE'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {log.action}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(log.timestamp).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-slate-700 text-xs font-medium">{log.details}</p>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Changed by: {log.changed_by || 'Super Admin'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Delete Confirmation Box */}
        {showConfirmDelete && (
          <div className="p-4 bg-rose-50 border-t border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shrink-0 animate-in fade-in">
            <div className="flex items-start gap-2 text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">Are you sure you want to remove this service?</span>
                <span className="text-[11px] text-rose-600 block">
                  If this service has historical patient bills, it will be safely archived to preserve clinical records.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowConfirmDelete(false)}
                className="px-3 py-1.5 bg-white border border-rose-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleArchive}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-xs"
              >
                Archive Only
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shadow-xs"
              >
                Delete / Safe Archive
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="px-5 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60 shrink-0">
          <div className="flex items-center gap-2">
            {isSuperAdmin && (
              <>
                {isArchived ? (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleRestore}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                    <span>Restore Service</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={handleToggleStatus}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                        isActive
                          ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      {isProcessing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Power className="w-3.5 h-3.5" />
                      )}
                      <span>{isActive ? 'Deactivate Service' : 'Activate Service'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => setShowConfirmDelete(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg text-xs font-semibold transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete / Archive</span>
                    </button>
                  </>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
            >
              Close
            </button>
            {isSuperAdmin && !isArchived && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onEdit) onEdit(service);
                }}
                className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-4 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Service</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
