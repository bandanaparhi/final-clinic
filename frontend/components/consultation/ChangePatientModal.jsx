'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Search, UserCheck, AlertTriangle, X, Check, Users, Loader2 } from 'lucide-react';
import { getPatients } from '@/services/api';

export default function ChangePatientModal({
  isOpen,
  onClose,
  currentPatient,
  onConfirmChange,
  isChanging,
}) {
  const [search, setSearch] = useState('');
  const [patientsList, setPatientsList] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [confirmStep, setConfirmStep] = useState(false);
  const [reason, setReason] = useState('Re-assigning consultation to patient');
  const reqSeqRef = useRef(0);
  const debounceTimerRef = useRef(null);

  const loadPatients = useCallback(async (query = '') => {
    const seq = ++reqSeqRef.current;
    setIsLoading(true);
    try {
      // Query database with search keyword and limit 100
      const data = await getPatients({ search: query, limit: 100 });
      if (seq === reqSeqRef.current) {
        // Strictly prevent any duplicate patients from appearing in the list
        const unique = [];
        const seen = new Set();
        for (const p of data || []) {
          const cleanPhone = (p.mobile || p.formatted_mobile || '').replace(/\D/g, '').slice(-10);
          const normKey = `${(p.name || '').trim().toLowerCase()}_${cleanPhone}`;
          if (!seen.has(normKey) && !seen.has(p.id)) {
            seen.add(normKey);
            seen.add(p.id);
            unique.push(p);
          }
        }
        setPatientsList(unique);
      }
    } catch (err) {
      if (seq === reqSeqRef.current) {
        console.error('Failed to load patients for selection:', err);
      }
    } finally {
      if (seq === reqSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setSelectedPatient(null);
      setConfirmStep(false);
      loadPatients('');
    }
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [isOpen, loadPatients]);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearch(val);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    // Instant search if empty, otherwise 200ms debounce
    if (!val.trim()) {
      loadPatients('');
    } else {
      debounceTimerRef.current = setTimeout(() => {
        loadPatients(val);
      }, 200);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-lg p-4 sm:p-6 overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-800">
              <UserCheck className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-black text-black text-base">
                Switch Patient for this Consultation
              </h3>
              <p className="text-xs font-bold text-slate-800">
                Currently associated with: <strong className="text-black">{currentPatient?.name || 'No Patient Selected'}</strong> {currentPatient?.id ? `(${currentPatient.id})` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-black hover:bg-slate-100 cursor-pointer font-bold"
          >
            ✕
          </button>
        </div>

        {/* Search & List */}
        {!confirmStep ? (
          <div className="py-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-500 stroke-[2.5]" />
              <input
                type="text"
                value={search}
                onChange={handleSearchChange}
                placeholder="Search all patients in database by Name, Phone (+91) or UHID..."
                className="w-full pl-10 pr-9 py-2.5 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] focus:outline-none"
                autoFocus
              />
              {isLoading && (
                <div className="absolute right-3 top-3">
                  <Loader2 className="w-4 h-4 text-[#087E80] animate-spin stroke-[2.5]" />
                </div>
              )}
            </div>

            {search && !isLoading && (
              <div className="text-[11px] font-bold text-teal-800 px-1">
                Found {patientsList.length} patient{patientsList.length === 1 ? '' : 's'} in database matching &quot;{search}&quot;
              </div>
            )}

            <div className="max-h-60 overflow-y-auto divide-y divide-slate-200 border border-slate-300 rounded-xl scrollbar-thin">
              {isLoading ? (
                <div className="py-8 text-center text-xs font-bold text-slate-600">
                  Searching patient database...
                </div>
              ) : patientsList.length === 0 ? (
                <div className="py-8 text-center text-xs font-bold text-slate-600">
                  No registered patients found matching &quot;{search}&quot;.
                </div>
              ) : (
                patientsList.map((pt) => {
                  const isCurrent = pt.id === currentPatient?.id;
                  const isSelected = selectedPatient?.id === pt.id;

                  return (
                    <div
                      key={pt.id}
                      onClick={() => !isCurrent && setSelectedPatient(pt)}
                      className={`p-3 flex items-center justify-between transition-colors ${
                        isCurrent
                          ? 'bg-slate-100 cursor-not-allowed opacity-60'
                          : isSelected
                          ? 'bg-teal-50 border-l-4 border-[#087E80] cursor-pointer'
                          : 'hover:bg-slate-50 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-slate-200 text-black border border-slate-300 flex items-center justify-center font-black text-xs shrink-0">
                          {(pt.name || 'PT').slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-black text-black text-xs sm:text-sm truncate">
                            {pt.name}
                            {isCurrent && (
                              <span className="ml-2 text-[10px] bg-slate-200 px-1.5 py-0.2 rounded font-bold text-slate-700">
                                Current
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-700 font-medium">
                            <span className="font-mono font-bold text-black">{pt.id}</span>
                            <span className="mx-1.5">·</span>
                            <span>{pt.age ? `${pt.age}y` : ''} {pt.gender || ''}</span>
                            <span className="mx-1.5">·</span>
                            <span>{pt.mobile || pt.formatted_mobile}</span>
                          </div>
                        </div>
                      </div>

                      {isSelected && (
                        <div className="w-5 h-5 rounded-full bg-[#087E80] text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedPatient}
                onClick={() => setConfirmStep(true)}
                className="px-4 py-2 bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-black rounded-xl disabled:opacity-40 cursor-pointer shadow-xs transition-colors"
              >
                Continue to Confirm →
              </button>
            </div>
          </div>
        ) : (
          /* Confirmation Step */
          <div className="py-4 space-y-4">
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-950 font-bold space-y-1">
                <p className="font-black text-sm text-black">Confirm Patient Switch</p>
                <p>
                  You are about to re-assign this digital consultation session from{' '}
                  <strong className="text-black">{currentPatient?.name}</strong> to{' '}
                  <strong className="text-black">{selectedPatient?.name}</strong> ({selectedPatient?.id}).
                </p>
                <p className="text-[11px] text-slate-700">
                  This action is audited and will link all clinical findings, diagnoses, and e-prescriptions to {selectedPatient?.name}.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-black mb-1">
                Reason for Re-assignment (Optional):
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Patient identity mismatch or walk-in re-triage"
                className="w-full px-3.5 py-2 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-1 focus:ring-[#087E80] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setConfirmStep(false)}
                className="px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                ← Back
              </button>
              <button
                type="button"
                disabled={isChanging}
                onClick={() => onConfirmChange(selectedPatient, reason)}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-black rounded-xl disabled:opacity-50 cursor-pointer shadow-xs transition-colors"
              >
                {isChanging ? 'Switching Patient...' : 'Confirm Patient Switch'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

