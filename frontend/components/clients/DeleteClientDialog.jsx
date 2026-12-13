'use client';

import React, { useState, useEffect } from 'react';
import { AlertTriangle, AlertCircle } from 'lucide-react';
import { useUI, useClinicData } from '@/context/AppContext';

export default function DeleteClientDialog() {
  const { selectedClientForDelete, setSelectedClientForDelete } = useUI();
  const { deleteClient } = useClinicData();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    setIsDeleting(false);
  }, [selectedClientForDelete]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && selectedClientForDelete && !isDeleting) {
        setSelectedClientForDelete(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedClientForDelete, setSelectedClientForDelete, isDeleting]);

  if (!selectedClientForDelete) return null;

  const handleConfirm = async () => {
    setIsDeleting(true);
    setError('');
    try {
      await deleteClient(selectedClientForDelete.id);
      setSelectedClientForDelete(null);
    } catch (err) {
      console.error('Delete error in dialog:', err);
      setError(err.message || 'Failed to delete patient from database. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={() => {
        if (!isDeleting) setSelectedClientForDelete(null);
      }}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3 border border-rose-200 shadow-2xs">
            <AlertTriangle className="w-6 h-6 stroke-[2.5]" />
          </div>
          <h3 className="text-base font-black text-slate-950">
            Delete Patient Record?
          </h3>
          <p className="text-xs font-bold text-slate-600 mt-1.5 leading-relaxed">
            Are you sure you want to permanently delete{' '}
            <strong className="text-slate-950 font-black">{selectedClientForDelete.name}</strong> ({selectedClientForDelete.id})? All linked appointments and medical logs will be deleted from the database.
          </p>

          {error && (
            <div className="mt-3 p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex items-center gap-2 text-left">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-5 flex items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setSelectedClientForDelete(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-black text-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleConfirm}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-black text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-2"
            >
              {isDeleting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Deleting from DB...</span>
                </>
              ) : (
                <span>Confirm Delete</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
