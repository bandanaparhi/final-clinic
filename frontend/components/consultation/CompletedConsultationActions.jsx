'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Save, X, History, Printer, CheckCircle2, Loader2 } from 'lucide-react';
import { getConsultationEditHistory } from '@/services/api';
import EditHistoryList from '@/components/common/EditHistoryList';

/**
 * Bottom-bar actions for a consultation that is already completed.
 * View mode: Edit Consultation, Edit History, Print, Finish.
 * Edit mode: a required reason, Cancel and Save Changes. Saving keeps the consultation
 * completed (PUT /consultations/{id} with edit_reason).
 */
export default function CompletedConsultationActions({
  consultationId,
  isEditing,
  canEdit,
  canViewHistory = true,
  isSaving,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onPrint,
  onFinish,
}) {
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setReason('');
      setReasonError('');
    }
  }, [isEditing]);

  const loadHistory = useCallback(() => getConsultationEditHistory(consultationId), [consultationId]);

  const handleSave = async () => {
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setReasonError('Please give a reason for this correction.');
      return;
    }
    setReasonError('');
    await onSaveEdit(trimmed);
  };

  const buttonBase =
    'flex-1 sm:flex-initial justify-center flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-2xs whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed';

  return (
    <>
      {isEditing ? (
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap w-full sm:w-auto">
          <div className="flex-1 sm:w-80 min-w-0">
            <input
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (reasonError) setReasonError('');
              }}
              placeholder="Reason for correction (required)"
              className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] ${
                reasonError ? 'border-rose-400 ring-1 ring-rose-200' : 'border-slate-300'
              }`}
              title="Saved in the consultation's edit history with your name and the time"
            />
            {reasonError && <p className="text-[10px] text-rose-600 font-bold mt-0.5">{reasonError}</p>}
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancelEdit}
            className={`${buttonBase} border border-slate-300 bg-white hover:bg-slate-100 text-black`}
          >
            <X className="w-4 h-4 stroke-[2.5]" />
            <span>Cancel</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className={`${buttonBase} bg-[#087E80] hover:bg-[#06696B] text-white font-black`}
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 stroke-[2.5]" />}
            <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap sm:flex-nowrap w-full sm:w-auto">
          {canEdit && (
            <button
              type="button"
              onClick={onStartEdit}
              className={`${buttonBase} border border-slate-300 bg-white hover:bg-slate-100 text-black`}
              title="Correct vitals, diagnosis, notes or the prescription. The consultation stays completed."
            >
              <Pencil className="w-4 h-4 stroke-[2.5]" />
              <span>Edit Consultation</span>
            </button>
          )}
          {canViewHistory && (
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className={`${buttonBase} border border-slate-300 bg-white hover:bg-slate-100 text-black`}
            >
              <History className="w-4 h-4 stroke-[2.5]" />
              <span>Edit History</span>
            </button>
          )}
          <button
            type="button"
            onClick={onPrint}
            className={`${buttonBase} border border-teal-300 bg-teal-50 hover:bg-teal-100 text-[#087E80] font-black`}
          >
            <Printer className="w-4 h-4 stroke-[2.5]" />
            <span>Print Rx</span>
          </button>
          <button
            type="button"
            onClick={onFinish}
            className={`${buttonBase} bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-black`}
          >
            <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
            <span>Finish</span>
          </button>
        </div>
      )}

      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          onClick={() => setHistoryOpen(false)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[80vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-xs">Consultation Edit History</h3>
                <p className="text-[10px] text-slate-500">#{consultationId} · corrections made after completion</p>
              </div>
              <button type="button" onClick={() => setHistoryOpen(false)} className="p-1 rounded text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto">
              <EditHistoryList load={loadHistory} emptyText="This consultation has not been edited since it was completed." />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
