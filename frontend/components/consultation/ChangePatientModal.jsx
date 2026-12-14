'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Search,
  UserCheck,
  AlertTriangle,
  X,
  Check,
  Users,
  Loader2,
  UserPlus,
  UserX,
  Phone,
  Calendar,
  HeartPulse,
  Activity,
  FileText,
} from 'lucide-react';
import { getPatients, createPatient, isAbortError } from '@/services/api';
import { formatAge } from '@/services/age';

export default function ChangePatientModal({
  isOpen,
  onClose,
  currentPatient,
  onConfirmChange,
  onClearPatient,
  isChanging,
  consultingDoctor,
  initialTab = 'search',
}) {
  const [activeTab, setActiveTab] = useState(initialTab); // 'search' | 'add'
  const [search, setSearch] = useState('');
  const [patientsList, setPatientsList] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [confirmStep, setConfirmStep] = useState(false);
  const [reason, setReason] = useState('Re-assigning consultation to patient');

  // New Patient Form State
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAge, setNewAge] = useState('30');
  const [newGender, setNewGender] = useState('Male');
  const [newBloodGroup, setNewBloodGroup] = useState('B+');
  const [newAllergies, setNewAllergies] = useState('None');
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState(null);

  const reqSeqRef = useRef(0);
  const debounceTimerRef = useRef(null);
  const searchAbortRef = useRef(null);

  const loadPatients = useCallback(async (query = '') => {
    const seq = ++reqSeqRef.current;
    // Cancel the previous search's request instead of letting it finish unused.
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;
    setIsLoading(true);
    try {
      const data = await getPatients({ search: query, limit: 100, signal: controller.signal });
      if (seq === reqSeqRef.current) {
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
      if (seq === reqSeqRef.current && !isAbortError(err)) {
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
      setActiveTab(initialTab || 'search');
      setSearch('');
      setSelectedPatient(null);
      setConfirmStep(false);
      setCreateError(null);
      setNewName('');
      setNewPhone('');
      setNewAge('30');
      setNewGender('Male');
      setNewBloodGroup('B+');
      setNewAllergies('None');
      loadPatients('');
    }
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      searchAbortRef.current?.abort();
    };
  }, [isOpen, initialTab, loadPatients]);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearch(val);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    if (!val.trim()) {
      loadPatients('');
    } else {
      debounceTimerRef.current = setTimeout(() => {
        loadPatients(val);
      }, 250);
    }
  };

  const handleCreateNewPatient = async (e) => {
    if (e) e.preventDefault();
    if (!newName.trim()) {
      setCreateError('Patient full name is required to start consultation.');
      return;
    }

    setIsCreating(true);
    setCreateError(null);

    try {
      const cleanPhone = newPhone.trim() || '+91 98000 00000';
      const created = await createPatient({
        name: newName.trim(),
        mobile: cleanPhone,
        age: newAge ? parseInt(newAge, 10) : 30,
        gender: newGender,
        blood_group: newBloodGroup !== 'Unknown' ? newBloodGroup : 'B+',
        allergies: newAllergies.trim() || 'No known allergies',
        doctor: consultingDoctor?.name || 'Dr. Abhishek Anand',
        type: consultingDoctor?.specialization || 'General OPD',
        vitals: {
          bp: '120/80',
          pulse: '76',
          temp: '98.6',
          resp_rate: '16',
          spo2: '99',
          weight: '68',
          height: '172',
          bmi: '23.0',
        },
      });

      if (!created || !created.id) {
        throw new Error('Could not generate patient record');
      }

      // Automatically switch consultation to newly created patient
      if (onConfirmChange) {
        await onConfirmChange(created, 'New walk-in patient registration', true);
      }
      onClose();
    } catch (err) {
      console.error('Failed to create new patient in consultation:', err);
      setCreateError(err.message || 'Failed to create patient. Please try again.');
    } finally {
      setIsCreating(false);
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
            <div className="w-9 h-9 rounded-xl bg-teal-100 border border-teal-300 flex items-center justify-center text-[#087E80]">
              {activeTab === 'add' ? (
                <UserPlus className="w-5 h-5 stroke-[2.5]" />
              ) : (
                <UserCheck className="w-5 h-5 stroke-[2.5]" />
              )}
            </div>
            <div>
              <h3 className="font-black text-black text-base">
                {activeTab === 'add' ? 'Register New Patient to Consult' : 'Select Patient for Consultation'}
              </h3>
              <p className="text-xs font-bold text-slate-700">
                Current:{' '}
                <strong className="text-black">
                  {currentPatient?.name || 'No Patient Selected'}
                </strong>{' '}
                {currentPatient?.id ? `(${currentPatient.id})` : ''}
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

        {/* Tab Controls */}
        <div className="flex items-center gap-2 pt-3 pb-2 border-b border-slate-100">
          <button
            type="button"
            onClick={() => {
              setActiveTab('search');
              setConfirmStep(false);
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'search'
                ? 'bg-[#087E80] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Search className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Search Patient Directory</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('add');
              setConfirmStep(false);
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'add'
                ? 'bg-[#087E80] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>+ Add New Walk-In Patient</span>
          </button>
        </div>

        {/* TAB 1: SEARCH DIRECTORY */}
        {activeTab === 'search' && !confirmStep && (
          <div className="py-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-500 stroke-[2.5]" />
              <input
                type="text"
                value={search}
                onChange={handleSearchChange}
                placeholder="Search patient by Name, Phone (+91) or UHID..."
                className="w-full pl-10 pr-9 py-2.5 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] focus:outline-none"
                autoFocus
              />
              {isLoading && (
                <div className="absolute right-3 top-3">
                  <Loader2 className="w-4 h-4 text-[#087E80] animate-spin stroke-[2.5]" />
                </div>
              )}
            </div>

            {/* Quick-Add Callout banner if patient not in list */}
            <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-2 shadow-2xs">
              <div className="text-xs text-teal-950 font-bold">
                <span className="font-black text-black">New Walk-In Patient?</span>
                <span className="block text-[11px] text-teal-800 font-normal">
                  {search ? `Register "${search}" and consult right now.` : 'Enter their name to consult immediately.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewName(search);
                  setActiveTab('add');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#087E80] text-white text-xs font-black shrink-0 hover:bg-teal-700 transition cursor-pointer flex items-center gap-1"
              >
                <UserPlus className="w-3 h-3 stroke-[3]" />
                <span>+ Register &amp; Consult</span>
              </button>
            </div>

            {search && !isLoading && (
              <div className="text-[11px] font-bold text-teal-800 px-1">
                Found {patientsList.length} patient{patientsList.length === 1 ? '' : 's'} matching &quot;{search}&quot;
              </div>
            )}

            <div className="max-h-56 overflow-y-auto divide-y divide-slate-200 border border-slate-300 rounded-xl scrollbar-thin">
              {isLoading ? (
                <div className="py-8 text-center text-xs font-bold text-slate-600">
                  Searching patient database...
                </div>
              ) : patientsList.length === 0 ? (
                <div className="py-6 text-center space-y-2">
                  <p className="text-xs font-bold text-slate-700">
                    No registered patients found matching &quot;{search}&quot;.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setNewName(search);
                      setActiveTab('add');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black cursor-pointer shadow-xs"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Register &quot;{search || 'New Patient'}&quot; Now</span>
                  </button>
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
                            <span>
                              {pt.ageMonths != null ? formatAge(pt.age, pt.ageMonths) : pt.age ? `${pt.age}y` : ''} {pt.gender || ''}
                            </span>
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

            <div className="flex items-center justify-between pt-3 border-t border-slate-200">
              {currentPatient && onClearPatient ? (
                <button
                  type="button"
                  onClick={onClearPatient}
                  className="px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-xl cursor-pointer flex items-center gap-1.5"
                  title="Clear current patient and return to unselected state"
                >
                  <UserX className="w-3.5 h-3.5" />
                  <span>Unselect Current Patient</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!selectedPatient}
                  onClick={() => setConfirmStep(true)}
                  className="px-4 py-2 bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-black rounded-xl disabled:opacity-40 cursor-pointer shadow-xs transition-colors"
                >
                  Continue →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 1: CONFIRMATION STEP */}
        {activeTab === 'search' && confirmStep && (
          <div className="py-4 space-y-4">
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-950 font-bold space-y-1">
                <p className="font-black text-sm text-black">Confirm Patient Switch</p>
                <p>
                  Switching consultation session from{' '}
                  <strong className="text-black">{currentPatient?.name || 'None'}</strong> to{' '}
                  <strong className="text-black">{selectedPatient?.name}</strong> ({selectedPatient?.id}).
                </p>
                <p className="text-[11px] text-slate-700">
                  All subsequent prescriptions, chief complaints, and vitals will be associated with {selectedPatient?.name}.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-black mb-1">
                Reason / Clinical Notes (Optional):
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. OPD walk-in re-assignment"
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
                onClick={() => onConfirmChange(selectedPatient, reason, false)}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-black rounded-xl disabled:opacity-50 cursor-pointer shadow-xs transition-colors"
              >
                {isChanging ? 'Switching Patient...' : 'Confirm Patient Switch'}
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: REGISTER NEW WALK-IN PATIENT */}
        {activeTab === 'add' && (
          <form onSubmit={handleCreateNewPatient} className="py-4 space-y-3.5">
            {createError && (
              <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            {/* Patient Name (Mandatory) */}
            <div>
              <label className="block text-xs font-black text-black mb-1">
                Patient Full Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Enter patient full name (e.g. Ramesh Kumar)"
                className="w-full px-3.5 py-2.5 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] focus:outline-none"
                autoFocus
              />
            </div>

            {/* Phone & Age */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-black mb-1">
                  Mobile Number <span className="text-slate-500 font-normal">(Optional)</span>
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-3 stroke-[2.5]" />
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+91 98000 00000"
                    className="w-full pl-9 pr-3 py-2 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-1 focus:ring-[#087E80] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1">
                  Age <span className="text-slate-500 font-normal">(Years)</span>
                </label>
                <input
                  type="number"
                  min="0"
                  max="130"
                  value={newAge}
                  onChange={(e) => setNewAge(e.target.value)}
                  placeholder="30"
                  className="w-full px-3 py-2 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-1 focus:ring-[#087E80] focus:outline-none"
                />
              </div>
            </div>

            {/* Gender & Blood Group */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-black mb-1">Gender</label>
                <select
                  value={newGender}
                  onChange={(e) => setNewGender(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-1 focus:ring-[#087E80] focus:outline-none bg-white"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1">Blood Group</label>
                <select
                  value={newBloodGroup}
                  onChange={(e) => setNewBloodGroup(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-1 focus:ring-[#087E80] focus:outline-none bg-white"
                >
                  <option value="B+">B+</option>
                  <option value="O+">O+</option>
                  <option value="A+">A+</option>
                  <option value="AB+">AB+</option>
                  <option value="B-">B-</option>
                  <option value="O-">O-</option>
                  <option value="A-">A-</option>
                  <option value="AB-">AB-</option>
                  <option value="Unknown">Unknown</option>
                </select>
              </div>
            </div>

            {/* Known Allergies */}
            <div>
              <label className="block text-xs font-bold text-black mb-1">
                Known Drug Allergies <span className="text-slate-500 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={newAllergies}
                onChange={(e) => setNewAllergies(e.target.value)}
                placeholder="e.g. None or Penicillin / Sulfa"
                className="w-full px-3 py-2 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-1 focus:ring-[#087E80] focus:outline-none"
              />
            </div>

            {/* Doctor Info Pill */}
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-bold text-slate-700 flex items-center justify-between">
              <span>Doctor: <strong className="text-black">{consultingDoctor?.name || 'Dr. Abhishek Anand'}</strong></span>
              <span>OPD Room: <strong className="text-teal-800">{consultingDoctor?.room || 'Cabin 1'}</strong></span>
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
                type="submit"
                disabled={isCreating || !newName.trim()}
                className="px-4 py-2 bg-[#087E80] hover:bg-teal-700 text-white text-xs font-black rounded-xl disabled:opacity-50 cursor-pointer shadow-xs transition-colors flex items-center gap-1.5"
              >
                {isCreating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Registering Patient...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5 stroke-[3]" />
                    <span>+ Add Patient &amp; Start Consultation</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
