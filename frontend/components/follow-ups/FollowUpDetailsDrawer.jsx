'use client';

import React, { useEffect } from 'react';
import {
  X,
  Calendar,
  Clock,
  User,
  Phone,
  Stethoscope,
  FileText,
  CheckCircle2,
  CalendarClock,
  Pen,
  Trash2,
  Bell,
  MessageCircle,
} from 'lucide-react';
import FollowUpStatusBadge from './FollowUpStatusBadge';

export default function FollowUpDetailsDrawer({
  followUp,
  onClose,
  onEdit,
  onMarkCompleted,
  onReschedule,
  onCancel,
}) {
  // Escape key and scroll lock
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && followUp) {
        onClose();
      }
    };
    if (followUp) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [followUp, onClose]);

  if (!followUp) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className="w-screen max-w-full sm:max-w-md sm:w-[480px] bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-14 px-5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 text-sm">
                Follow-up Details — {followUp.id}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-800">
            {/* Patient Identity Card */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex items-start gap-3">
              <div
                className={`w-11 h-11 rounded-full ${
                  followUp.avatarBg || 'bg-teal-600'
                } text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0`}
              >
                {followUp.avatar}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-bold text-slate-900 text-sm truncate">
                    {followUp.patientName}
                  </h4>
                  <FollowUpStatusBadge status={followUp.status} />
                </div>
                <div className="text-[11px] text-slate-500 font-mono mt-0.5 flex items-center gap-2">
                  <span>ID: {followUp.patientId}</span>
                  <span>·</span>
                  <span className="font-sans font-medium text-slate-700">
                    {followUp.patientPhone}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Contact & WhatsApp Bar */}
            <div className="grid grid-cols-2 gap-2">
              <a
                href={`tel:${followUp.patientPhone?.replace(/[^0-9]/g, '')}`}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#087E80]" />
                <span>Call Patient</span>
              </a>
              <a
                href={`https://wa.me/${followUp.patientPhone?.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                <span>WhatsApp Message</span>
              </a>
            </div>

            {/* Consultation Information Box */}
            <div className="border border-slate-200/80 rounded-lg p-3.5 space-y-3">
              <h5 className="font-bold text-[11px] text-slate-400 uppercase tracking-wider">
                Consultation Info
              </h5>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 text-[11px] block">Assigned Doctor</span>
                  <span className="font-bold text-slate-800">{followUp.doctorName}</span>
                  <span className="text-[11px] text-slate-500 block">
                    {followUp.specialization}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 text-[11px] block">Follow-up Type</span>
                  <span className="font-semibold text-slate-800 inline-block mt-0.5">
                    {followUp.followUpType}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100">
                <div>
                  <span className="text-slate-400 text-[11px] block">Scheduled Date</span>
                  <span className="font-bold text-[#087E80] flex items-center gap-1 mt-0.5">
                    <Calendar className="w-3 h-3" />
                    <span>{followUp.formattedFollowUpDate}</span>
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 text-[11px] block">Time &amp; Slot</span>
                  <span className="font-mono font-medium text-slate-800 flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3 text-slate-400" />
                    <span>{followUp.followUpTime}</span>
                    {followUp.duration && <span className="text-slate-400 text-[10px]">({followUp.duration})</span>}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100">
                <div>
                  <span className="text-slate-400 text-[11px] block">Last Visit Date</span>
                  <span className="text-slate-700 font-medium">{followUp.lastVisitDate}</span>
                </div>

                <div>
                  <span className="text-slate-400 text-[11px] block">Reminder Channel</span>
                  <span className="text-slate-700 font-medium flex items-center gap-1">
                    <Bell className="w-3 h-3 text-slate-400" />
                    <span>{followUp.reminderPreference || 'WhatsApp'}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Reason for Follow-up */}
            <div className="border border-slate-200/80 rounded-lg p-3.5 space-y-1.5">
              <h5 className="font-bold text-[11px] text-slate-400 uppercase tracking-wider">
                Clinical Reason for Review
              </h5>
              <p className="text-slate-800 leading-relaxed text-xs">
                {followUp.reason}
              </p>
            </div>

            {/* Doctor's Notes */}
            {followUp.notes && (
              <div className="border border-amber-200/80 bg-amber-50/50 rounded-lg p-3.5 space-y-1">
                <h5 className="font-bold text-[11px] text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-3 h-3" />
                  <span>Clinician Notes &amp; Regimen</span>
                </h5>
                <p className="text-slate-700 text-xs leading-relaxed">
                  {followUp.notes}
                </p>
              </div>
            )}
          </div>

          {/* Footer with Quick Action Buttons */}
          <div className="border-t border-slate-100 bg-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition-colors"
              >
                Close
              </button>

              {followUp.status !== 'Completed' && followUp.status !== 'Cancelled' && (
                <button
                  type="button"
                  onClick={() => {
                    onMarkCompleted(followUp.id);
                    onClose();
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 font-semibold text-xs transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Mark Done</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {followUp.status !== 'Completed' && followUp.status !== 'Cancelled' && (
                <button
                  type="button"
                  onClick={() => {
                    onReschedule(followUp);
                    onClose();
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-xs transition-colors"
                >
                  <CalendarClock className="w-3.5 h-3.5 text-blue-600" />
                  <span>Reschedule</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onEdit(followUp);
                  onClose();
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white font-semibold text-xs shadow-xs transition-colors"
              >
                <Pen className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
