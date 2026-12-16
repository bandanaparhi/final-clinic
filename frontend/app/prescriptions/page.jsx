'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import {
  Pill,
  Search,
  User,
  Calendar,
  Clock,
  Printer,
  ChevronDown,
  ChevronUp,
  FileText,
  Activity,
  History,
  Phone,
  CheckCircle2,
  AlertCircle,
  Plus,
  RefreshCw,
  ExternalLink,
  Filter,
  UserCheck,
  Stethoscope,
  Sparkles,
  ArrowRight,
} from 'lucide-react';

import { useAuth } from '@/context/AppContext';
import {
  getConsultations,
  getDoctors,
  getPatients,
} from '@/services/api';
import dynamic from 'next/dynamic';
import { formatAge } from '@/services/age';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const PrescriptionPrintModal = dynamic(() => import('@/components/consultation/PrescriptionPrintModal'), { ssr: false, loading: () => null });


export default function PrescriptionsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPatientSearch = searchParams?.get('search') || searchParams?.get('patient') || '';

  const { user: currentUser } = useAuth();

  // Primary State
  const [consultations, setConsultations] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');

  // Filter State
  const [searchQuery, setSearchQuery] = useState(initialPatientSearch);
  const [selectedPatientFilter, setSelectedPatientFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('list'); // Default to single-row table directory
  const [expandedPatients, setExpandedPatients] = useState({});

  // Active Prescription for Print Modal
  const [printModalData, setPrintModalData] = useState(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  // Detail Modal
  const [selectedCnsDetails, setSelectedCnsDetails] = useState(null);

  const isDoctorRole =
    (currentUser?.role || '').toLowerCase() === 'doctor' ||
    (currentUser?.role_name || '').toLowerCase() === 'doctor' ||
    Boolean(currentUser?.doctor_id);

  // Load Data
  const loadPrescriptionsData = useCallback(async (docId = null) => {
    setIsLoading(true);
    try {
      const [cnsData, ptsData, docsData] = await Promise.all([
        getConsultations(docId ? { doctor_id: docId } : {}),
        getPatients(),
        getDoctors(),
      ]);

      setPatients(ptsData || []);
      setDoctors(docsData || []);

      // Filter only consultations that have prescriptions
      const rxConsultations = (cnsData || []).filter(
        (c) => Array.isArray(c.prescriptions) && c.prescriptions.length > 0
      );
      setConsultations(rxConsultations);

      // Auto-expand all patient cards by default
      const initialExpanded = {};
      rxConsultations.forEach((c) => {
        const key = c.patient_id || c.patient_name;
        initialExpanded[key] = true;
      });
      setExpandedPatients(initialExpanded);
    } catch (err) {
      console.error('Failed to load prescriptions data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let targetDocId = null;
    if (isDoctorRole) {
      targetDocId = currentUser?.doctor_id;
    }
    if (targetDocId) {
      setSelectedDoctorId(targetDocId);
    }
    loadPrescriptionsData(targetDocId);
  }, [currentUser, isDoctorRole, loadPrescriptionsData]);

  // Doctor Change for Admin
  const handleDoctorFilterChange = async (docId) => {
    setSelectedDoctorId(docId);
    if (docId === 'ALL') {
      await loadPrescriptionsData(null);
    } else {
      await loadPrescriptionsData(docId);
    }
  };

  // Toggle patient card expansion
  const togglePatientExpand = (patientKey) => {
    setExpandedPatients((prev) => ({
      ...prev,
      [patientKey]: !prev[patientKey],
    }));
  };

  // Expand / Collapse all
  const expandAllPatients = () => {
    const next = {};
    consultations.forEach((c) => {
      next[c.patient_id || c.patient_name] = true;
    });
    setExpandedPatients(next);
  };

  const collapseAllPatients = () => {
    setExpandedPatients({});
  };

  // Open Print Modal for a specific prescription
  const handleOpenPrint = (cns) => {
    setPrintModalData(cns);
    setIsPrintModalOpen(true);
  };

  // Filtered consultations
  const filteredConsultations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return consultations.filter((c) => {
      // Patient Filter
      if (selectedPatientFilter !== 'ALL') {
        const pKey = c.patient_id || c.patient_name;
        if (pKey !== selectedPatientFilter) return false;
      }

      // Search Filter
      if (!q) return true;

      const pName = (c.patient_name || '').toLowerCase();
      const pUhid = (c.patient_uhid || c.patient_id || '').toLowerCase();
      const pPhone = (c.patient_phone || '').toLowerCase();
      const cId = (c.id || '').toLowerCase();
      const diag = (c.diagnosis?.primary || '').toLowerCase();

      // Check medicine names
      const hasMed = (c.prescriptions || []).some((m) =>
        (m.medicine_name || '').toLowerCase().includes(q)
      );

      return (
        pName.includes(q) ||
        pUhid.includes(q) ||
        pPhone.includes(q) ||
        cId.includes(q) ||
        diag.includes(q) ||
        hasMed
      );
    });
  }, [consultations, searchQuery, selectedPatientFilter]);

  // Group filtered consultations by Patient Name
  const groupedByPatient = useMemo(() => {
    const map = new Map();

    filteredConsultations.forEach((cns) => {
      const pId = cns.patient_id || cns.patient_uhid || 'UHID-UNKNOWN';
      const pName = cns.patient_name || 'Unnamed Patient';
      const key = `${pName}___${pId}`;

      if (!map.has(key)) {
        // Find full patient details if available
        const ptObj = patients.find(
          (p) => p.id === pId || p.name?.toLowerCase() === pName.toLowerCase()
        );

        map.set(key, {
          patientKey: pId || pName,
          patientId: pId,
          patientName: pName,
          patientAge: cns.patient_age ?? ptObj?.age ?? '—',
          patientAgeMonths: cns.patient_age != null ? cns.patient_age_months : ptObj?.ageMonths,
          patientGender: cns.patient_gender || ptObj?.gender || '—',
          patientPhone: cns.patient_phone || ptObj?.mobile || '—',
          patientBlood: ptObj?.blood_group || '—',
          allergies: ptObj?.allergies || 'Not recorded',
          prescriptions: [],
        });
      }

      map.get(key).prescriptions.push(cns);
    });

    // Sort prescriptions within each patient descending by date (newest first, then older prescriptions)
    map.forEach((item) => {
      item.prescriptions.sort(
        (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
      );
    });

    // Return as array sorted by patient name
    return Array.from(map.values()).sort((a, b) =>
      a.patientName.localeCompare(b.patientName)
    );
  }, [filteredConsultations, patients]);

  // Unique patients for dropdown filter
  const uniquePatientsList = useMemo(() => {
    const set = new Set();
    const list = [];
    consultations.forEach((c) => {
      const key = c.patient_id || c.patient_name;
      if (!set.has(key)) {
        set.add(key);
        list.push({
          id: key,
          name: c.patient_name,
          uhid: c.patient_uhid || c.patient_id,
        });
      }
    });
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [consultations]);

  // Total summary metrics
  const totalPrescriptionsCount = filteredConsultations.length;
  const uniquePatientsCount = groupedByPatient.length;
  const totalMedicinesDispensed = useMemo(() => {
    return filteredConsultations.reduce(
      (sum, c) => sum + (c.prescriptions?.length || 0),
      0
    );
  }, [filteredConsultations]);

  const activeDoctorName = useMemo(() => {
    if (selectedDoctorId && selectedDoctorId !== 'ALL') {
      const doc = doctors.find((d) => d.id === selectedDoctorId);
      return doc?.name || currentUser?.full_name || 'Dr. Rajesh Sharma';
    }
    return currentUser?.full_name || 'Dr. Rajesh Sharma';
  }, [selectedDoctorId, doctors, currentUser]);

  return (
    <DashboardLayout
      title="Clinical Prescriptions & Rx History"
      subtitle="Search, review, and reprint digital prescriptions issued by doctor, categorized by patient."
      backUrl="/dashboard"
    >
      <div className="space-y-4 pb-20">
        {/* ========================================================================= */}
        {/* SECTION 1: DOCTOR CONTEXT & HIGH-CONTRAST METRIC CARDS                    */}
        {/* ========================================================================= */}
        <div className="bg-white rounded-2xl border border-slate-300 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-100 border border-teal-300 flex items-center justify-center text-[#087E80] shrink-0 shadow-2xs">
                <Pill className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-black text-black">
                    Doctor Prescriptions Directory
                  </h2>
                  <span className="text-xs font-black bg-teal-50 text-teal-900 border border-teal-200 px-2.5 py-0.5 rounded-full">
                    {activeDoctorName}
                  </span>
                </div>
                <p className="text-xs font-bold text-slate-800 mt-0.5">
                  Showing electronic prescriptions and historical medication regimens issued by doctor.
                </p>
              </div>
            </div>

            {/* Doctor Switcher for Admins & Quick Refresh */}
            <div className="flex items-center gap-2 self-start lg:self-auto flex-wrap max-w-full">
              {!isDoctorRole && doctors.length > 0 && (
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 max-w-full min-w-0">
                  <span className="text-[11px] font-black text-slate-700">Doctor:</span>
                  <select
                    value={selectedDoctorId || 'ALL'}
                    onChange={(e) => handleDoctorFilterChange(e.target.value)}
                    className="min-w-0 max-w-full text-xs font-bold bg-transparent text-black border-none focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">All Clinic Doctors</option>
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.specialization})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={() => loadPrescriptionsData(selectedDoctorId !== 'ALL' ? selectedDoctorId : null)}
                disabled={isLoading}
                className="p-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black transition-colors cursor-pointer disabled:opacity-50"
                title="Refresh Prescriptions"
              >
                <RefreshCw className={`w-4 h-4 stroke-[2.5] ${isLoading ? 'animate-spin text-[#087E80]' : ''}`} />
              </button>

              <Link
                href="/consultation"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#087E80] hover:bg-teal-700 text-white text-xs font-black transition cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                <span>New Consultation &amp; Rx</span>
              </Link>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-300 rounded-xl">
              <span className="text-[11px] font-bold text-slate-700 block">Total Prescriptions</span>
              <span className="text-xl sm:text-2xl font-black text-black">{totalPrescriptionsCount}</span>
            </div>
            <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl">
              <span className="text-[11px] font-bold text-teal-800 block">Unique Patients</span>
              <span className="text-xl sm:text-2xl font-black text-teal-950">{uniquePatientsCount}</span>
            </div>
            <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl">
              <span className="text-[11px] font-bold text-indigo-800 block">Medicines Prescribed</span>
              <span className="text-xl sm:text-2xl font-black text-indigo-950">{totalMedicinesDispensed}</span>
            </div>
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
              <span className="text-[11px] font-bold text-amber-900 block">Follow-ups Active</span>
              <span className="text-xl sm:text-2xl font-black text-amber-950">
                {filteredConsultations.filter((c) => c.follow_up && c.follow_up.enabled).length}
              </span>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* SECTION 2: LIVE SEARCH BY PATIENT NAME & VIEW TOGGLES                     */}
        {/* ========================================================================= */}
        <div className="bg-white rounded-2xl border border-slate-300 p-4 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Search Bar */}
            <div className="relative flex-1 max-w-xl">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-600 stroke-[2.5]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Patient Name, Phone (+91), UHID, or Medicine name..."
                className="w-full pl-10 pr-9 py-2 text-xs sm:text-sm font-bold text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-2.5 text-xs text-slate-600 hover:text-black font-bold cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Patient Filter & View Mode Toggles */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Filter by Patient Dropdown */}
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5">
                <Filter className="w-3.5 h-3.5 text-slate-700 stroke-[2.5]" />
                <span className="text-[11px] font-black text-slate-700">Patient:</span>
                <select
                  value={selectedPatientFilter}
                  onChange={(e) => setSelectedPatientFilter(e.target.value)}
                  className="text-xs font-bold bg-transparent text-black border-none focus:outline-none cursor-pointer max-w-[140px] truncate"
                >
                  <option value="ALL">All Patients ({uniquePatientsList.length})</option>
                  {uniquePatientsList.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* View Mode Switcher */}
              <div className="flex items-center rounded-xl border border-slate-300 p-0.5 bg-slate-100">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-white text-black shadow-xs'
                      : 'text-slate-700 hover:text-black'
                  }`}
                >
                  Prescriptions Directory
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grouped')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                    viewMode === 'grouped'
                      ? 'bg-white text-black shadow-xs'
                      : 'text-slate-700 hover:text-black'
                  }`}
                >
                  Group by Patient
                </button>
              </div>

              {viewMode === 'grouped' && (
                <div className="hidden sm:flex items-center gap-1 text-xs">
                  <button
                    type="button"
                    onClick={expandAllPatients}
                    className="px-2 py-1 text-slate-700 hover:text-black font-bold cursor-pointer"
                  >
                    Expand All
                  </button>
                  <span className="text-slate-400">|</span>
                  <button
                    type="button"
                    onClick={collapseAllPatients}
                    className="px-2 py-1 text-slate-700 hover:text-black font-bold cursor-pointer"
                  >
                    Collapse
                  </button>
                </div>
              )}
            </div>
          </div>

          {searchQuery && (
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <span>
                Matching results for &quot;<strong className="text-black">{searchQuery}</strong>&quot;:
              </span>
              <span className="bg-teal-100 text-teal-950 px-2 py-0.5 rounded-md font-black">
                {filteredConsultations.length} Prescriptions across {groupedByPatient.length} Patients
              </span>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* SECTION 3: PRESCRIPTIONS LIST / GROUPED PATIENT DOSSIERS                  */}
        {/* ========================================================================= */}
        {isLoading ? (
          <div className="py-24 text-center flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-3 border-[#087E80] border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-black text-black">Loading doctor prescriptions and patient Rx history...</p>
          </div>
        ) : groupedByPatient.length === 0 ? (
          <div className="py-16 px-4 bg-white border border-slate-300 rounded-2xl text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <Pill className="w-6 h-6 stroke-[2]" />
            </div>
            <div>
              <h3 className="text-base font-black text-black">No Prescriptions Found</h3>
              <p className="text-xs font-bold text-slate-700 mt-1 max-w-md mx-auto">
                {searchQuery
                  ? `No prescriptions matched "${searchQuery}". Please check the spelling or search by UHID / phone.`
                  : 'No electronic prescriptions have been recorded yet. Launch a digital consultation to prescribe medications.'}
              </p>
            </div>
            <Link
              href="/consultation"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#087E80] hover:bg-teal-700 text-white text-xs font-black transition cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Start Digital Consultation</span>
            </Link>
          </div>
        ) : viewMode === 'grouped' ? (
          /* ========================================================================= */
          /* VIEW MODE A: GROUPED BY PATIENT WITH CHRONOLOGICAL OLD PRESCRIPTIONS      */
          /* ========================================================================= */
          <div className="space-y-4">
            {groupedByPatient.map((group) => {
              const isExpanded = expandedPatients[group.patientKey] !== false;
              const hasMultipleRx = group.prescriptions.length > 1;

              return (
                <div
                  key={group.patientKey}
                  className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden transition-all"
                >
                  {/* Patient Dossier Header */}
                  <div
                    onClick={() => togglePatientExpand(group.patientKey)}
                    className="p-4 sm:p-5 bg-slate-50 hover:bg-slate-100/80 border-b border-slate-200 transition-colors cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-2xl bg-teal-100 border border-teal-300 text-[#087E80] font-black text-base flex items-center justify-center shrink-0 shadow-2xs">
                        {group.patientName.slice(0, 2).toUpperCase()}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-base font-black text-black leading-tight">
                            {group.patientName}
                          </h3>
                          <span className="font-mono text-xs font-black bg-slate-200 text-black px-2 py-0.5 rounded border border-slate-300">
                            {group.patientId}
                          </span>
                          <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-900 border border-teal-200">
                            {group.prescriptions.length} Prescription{group.prescriptions.length > 1 ? 's' : ''}
                          </span>
                          {hasMultipleRx && (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300">
                              Past Rx Available
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 text-xs font-bold text-slate-800 mt-1 flex-wrap">
                          <span>
                            {group.patientAgeMonths != null ? formatAge(group.patientAge, group.patientAgeMonths) : group.patientAge ? `${group.patientAge} Yrs` : '—'} · {group.patientGender || '—'}
                          </span>
                          <span>·</span>
                          <span className="flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-slate-600 inline" />
                            <span>{group.patientPhone || '—'}</span>
                          </span>
                          <span>·</span>
                          <span>
                            Latest: <strong className="text-black">{new Date(group.prescriptions[0]?.created_at || Date.now()).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions & Expand Chevron */}
                    <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
                      <Link
                        href={`/consultation?patient_id=${encodeURIComponent(group.patientId)}`}
                        onClick={(e) => e.stopPropagation()}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs font-black flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
                        title="Start new consultation for this patient"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#087E80] stroke-[2.5]" />
                        <span>New Consultation</span>
                      </Link>

                      <button
                        type="button"
                        aria-label="Toggle patient prescriptions accordion"
                        className="p-1.5 text-slate-600 hover:text-black rounded-lg transition-colors cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-5 h-5 stroke-[2.5]" />
                        ) : (
                          <ChevronDown className="w-5 h-5 stroke-[2.5]" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Prescriptions Table for this Patient (Compact Single-Row Design) */}
                  {isExpanded && (
                    <div className="overflow-x-auto border-t border-slate-200">
                      <table className="w-full min-w-[720px] text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-100/80 border-b border-slate-200 text-black font-black">
                            <th className="py-2.5 px-3.5 text-[11px] uppercase tracking-wider">Rx ID</th>
                            <th className="py-2.5 px-3.5 text-[11px] uppercase tracking-wider">Date &amp; Time</th>
                            <th className="py-2.5 px-3.5 text-[11px] uppercase tracking-wider">Doctor</th>
                            <th className="py-2.5 px-3.5 text-[11px] uppercase tracking-wider">Diagnosis</th>
                            <th className="py-2.5 px-3.5 text-[11px] uppercase tracking-wider text-center">Medicines</th>
                            <th className="py-2.5 px-3.5 text-[11px] uppercase tracking-wider text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {group.prescriptions.map((rx, rxIdx) => {
                            const isLatest = rxIdx === 0;
                            const rxDate = new Date(rx.created_at || Date.now());
                            const formattedDate = rxDate.toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            });
                            const formattedTime = rxDate.toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            });

                            return (
                              <tr key={rx.id} className="hover:bg-slate-50 transition-colors">
                                <td className="py-2.5 px-3.5 whitespace-nowrap">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-mono font-black text-slate-900 bg-slate-100 border border-slate-300 px-2 py-0.5 rounded text-[11px]">
                                      #{rx.id}
                                    </span>
                                    {isLatest && (
                                      <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-950 border border-emerald-300">
                                        Latest
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3.5 whitespace-nowrap text-slate-700 font-semibold text-xs">
                                  <span>{formattedDate}</span>
                                  <span className="text-slate-400 mx-1">·</span>
                                  <span className="text-slate-500 font-mono text-[11px]">{formattedTime}</span>
                                </td>
                                <td className="py-2.5 px-3.5 whitespace-nowrap">
                                  <span
                                    className="text-slate-800 font-bold text-xs truncate max-w-[140px] block"
                                    title={rx.doctor_name || activeDoctorName}
                                  >
                                    {rx.doctor_name || activeDoctorName}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3.5 whitespace-nowrap">
                                  <span
                                    className="text-slate-900 font-bold text-xs truncate max-w-[220px] block"
                                    title={rx.diagnosis?.primary || 'General Consultation'}
                                  >
                                    {rx.diagnosis?.primary || 'General Consultation'}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3.5 whitespace-nowrap text-center">
                                  <span className="inline-flex items-center gap-1 font-black text-[#087E80] bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full text-[11px]">
                                    <Pill className="w-3 h-3 stroke-[2.5]" />
                                    <span>{rx.prescriptions?.length || 0} Meds</span>
                                  </span>
                                </td>
                                <td className="py-2.5 px-3.5 whitespace-nowrap text-right">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleOpenPrint(rx)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#087E80] hover:bg-teal-700 text-white font-black text-xs transition cursor-pointer shadow-2xs"
                                      title="Print official prescription"
                                    >
                                      <Printer className="w-3 h-3 stroke-[2.5]" />
                                      <span>Print Rx</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setSelectedCnsDetails(rx)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-xs transition cursor-pointer"
                                      title="View details"
                                    >
                                      <FileText className="w-3 h-3 stroke-[2]" />
                                      <span>Details</span>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* ========================================================================= */
          /* VIEW MODE B: ALL PRESCRIPTIONS DIRECTORY TABLE VIEW (COMPACT SINGLE ROW)  */
          /* ========================================================================= */
          <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-black font-black">
                    <th className="py-3 px-3.5 uppercase tracking-wider text-[11px]">Rx ID</th>
                    <th className="py-3 px-3.5 uppercase tracking-wider text-[11px]">Date &amp; Time</th>
                    <th className="py-3 px-3.5 uppercase tracking-wider text-[11px]">Patient</th>
                    <th className="py-3 px-3.5 uppercase tracking-wider text-[11px]">Doctor</th>
                    <th className="py-3 px-3.5 uppercase tracking-wider text-[11px]">Diagnosis</th>
                    <th className="py-3 px-3.5 uppercase tracking-wider text-[11px] text-center">Medicines</th>
                    <th className="py-3 px-3.5 uppercase tracking-wider text-[11px] text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredConsultations.map((rx) => {
                    const rxDate = new Date(rx.created_at || Date.now());
                    const formattedDate = rxDate.toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    });
                    const formattedTime = rxDate.toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    return (
                      <tr key={rx.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <span className="font-mono font-black text-slate-900 bg-slate-100 border border-slate-300 px-2 py-0.5 rounded text-[11px]">
                            #{rx.id}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap text-slate-700 font-semibold text-xs">
                          <span>{formattedDate}</span>
                          <span className="text-slate-400 mx-1">·</span>
                          <span className="text-slate-500 font-mono text-[11px]">{formattedTime}</span>
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-black text-slate-950 text-xs">
                              {rx.patient_name}
                            </span>
                            <span className="text-[10px] font-mono font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded">
                              {rx.patient_uhid || rx.patient_id}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <span
                            className="text-slate-800 font-bold text-xs truncate max-w-[140px] block"
                            title={rx.doctor_name || activeDoctorName}
                          >
                            {rx.doctor_name || activeDoctorName}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <span
                            className="text-slate-900 font-bold text-xs truncate max-w-[200px] block"
                            title={rx.diagnosis?.primary || 'General Consultation'}
                          >
                            {rx.diagnosis?.primary || 'General Consultation'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap text-center">
                          <span className="inline-flex items-center gap-1 font-black text-[#087E80] bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full text-[11px]">
                            <Pill className="w-3 h-3 stroke-[2.5]" />
                            <span>{rx.prescriptions?.length || 0} Meds</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenPrint(rx)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#087E80] hover:bg-teal-700 text-white font-black text-xs transition cursor-pointer shadow-2xs"
                              title="Print official prescription"
                            >
                              <Printer className="w-3 h-3 stroke-[2.5]" />
                              <span>Print Rx</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedCnsDetails(rx)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-xs transition cursor-pointer"
                              title="View details"
                            >
                              <FileText className="w-3 h-3 stroke-[2]" />
                              <span>Details</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: OFFICIAL PRINT PRESCRIPTION MODAL                                */}
      {/* ========================================================================= */}
      {isPrintModalOpen && printModalData && (
        <PrescriptionPrintModal
          isOpen={isPrintModalOpen}
          onClose={() => {
            setIsPrintModalOpen(false);
            setPrintModalData(null);
          }}
          consultation={printModalData}
          patient={{
            id: printModalData.patient_uhid || printModalData.patient_id,
            name: printModalData.patient_name,
            mobile: printModalData.patient_phone,
            age: printModalData.patient_age,
            ageMonths: printModalData.patient_age_months,
            gender: printModalData.patient_gender,
          }}
          doctor={{
            id: printModalData.doctor_id,
            name: printModalData.doctor_name || activeDoctorName,
          }}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: FULL CLINICAL CONSULTATION DETAILS DIALOG                         */}
      {/* ========================================================================= */}
      {selectedCnsDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-black text-black">
                  Clinical Consultation #{selectedCnsDetails.id}
                </h3>
                <p className="text-xs font-bold text-slate-700">
                  Patient: {selectedCnsDetails.patient_name} ({selectedCnsDetails.patient_uhid || selectedCnsDetails.patient_id})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCnsDetails(null)}
                className="p-1.5 text-slate-600 hover:text-black rounded-lg cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="font-black text-slate-700 block mb-0.5">Primary Diagnosis:</span>
                <p className="font-extrabold text-black text-sm">
                  {selectedCnsDetails.diagnosis?.primary || 'General Consultation'}
                </p>
              </div>

              {selectedCnsDetails.chief_complaints && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="font-black text-slate-700 block mb-0.5">Chief Complaints:</span>
                  <p className="text-slate-800 font-bold whitespace-pre-line">
                    {selectedCnsDetails.chief_complaints}
                  </p>
                </div>
              )}

              {selectedCnsDetails.vitals && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="font-black text-slate-700 block mb-1">Vitals Recorded:</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-900 font-bold font-mono">
                    <div>BP: {selectedCnsDetails.vitals.bp || '—'}</div>
                    <div>Pulse: {selectedCnsDetails.vitals.pulse ? `${selectedCnsDetails.vitals.pulse} bpm` : '—'}</div>
                    <div>Temp: {selectedCnsDetails.vitals.temp ? `${selectedCnsDetails.vitals.temp}°F` : '—'}</div>
                    <div>SpO2: {selectedCnsDetails.vitals.spo2 ? `${selectedCnsDetails.vitals.spo2}%` : '—'}</div>
                  </div>
                </div>
              )}

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="font-black text-slate-700 block mb-1">
                  Medications Prescribed:
                </span>
                <div className="space-y-1.5">
                  {(selectedCnsDetails.prescriptions || []).map((m, idx) => (
                    <div key={idx} className="flex items-center justify-between text-slate-900">
                      <span className="font-bold">
                        {idx + 1}. {m.medicine_name} ({m.dosage})
                      </span>
                      <span className="text-slate-700 font-mono">
                        {m.frequency} · {m.duration}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {selectedCnsDetails.advice && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="font-black text-slate-700 block mb-0.5">Advice:</span>
                  <p className="text-slate-800 font-bold">{selectedCnsDetails.advice}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  const cns = selectedCnsDetails;
                  setSelectedCnsDetails(null);
                  handleOpenPrint(cns);
                }}
                className="px-4 py-2 bg-[#087E80] hover:bg-teal-700 text-white text-xs font-black rounded-xl cursor-pointer shadow-xs"
              >
                Print Prescription
              </button>
              <button
                type="button"
                onClick={() => setSelectedCnsDetails(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

