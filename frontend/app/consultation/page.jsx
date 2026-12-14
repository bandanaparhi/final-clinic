'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import {
  Stethoscope,
  User,
  Calendar,
  Clock,
  Phone,
  AlertTriangle,
  History,
  UserCheck,
  Plus,
  Trash2,
  Printer,
  Save,
  CheckCircle2,
  ArrowLeft,
  Search,
  Pill,
  HeartPulse,
  Activity,
  FileText,
  CalendarPlus,
  CalendarClock,
  AlertCircle,
  HelpCircle,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Users,
  ChevronRight,
  ChevronLeft,
  Check,
  Sparkles,
  Settings,
  FlaskConical,
  X,
  UserPlus,
  UserX,
} from 'lucide-react';

import { useAuth, useUI, useClinicData } from '@/context/AppContext';
import {
  getAppointments,
  getPatients,
  getDoctors,
  getDoctorById,
  getMedicines,
  getLabTests,
  createConsultation,
  updateConsultation,
  getConsultations,
  getPatientConsultationHistory,
  changeConsultationPatient,
  updateAppointment,
  createAppointment,
  calculateDaysLeft,
} from '@/services/api';


import { onClinicDataChange } from '@/services/realtime';
import { dosageError } from '@/services/dosage';
import dynamic from 'next/dynamic';
import { formatAge } from '@/services/age';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const PrescriptionPrintModal = dynamic(() => import('@/components/consultation/PrescriptionPrintModal'), { ssr: false, loading: () => null });
const ConsultationHistoryDrawer = dynamic(() => import('@/components/consultation/ConsultationHistoryDrawer'), { ssr: false, loading: () => null });
const CompletedConsultationActions = dynamic(() => import('@/components/consultation/CompletedConsultationActions'), { ssr: false, loading: () => null });
const ChangePatientModal = dynamic(() => import('@/components/consultation/ChangePatientModal'), { ssr: false, loading: () => null });
// Common quick complaint suggestions for OPD speed
const COMMON_COMPLAINTS = [
  'Fever with chills (3 days)',
  'Dry cough & throat irritation',
  'Headache & generalized body ache',
  'Acute cold, rhinitis & sneezing',
  'Abdominal pain & indigestion',
  'Skin rash & localized itching',
  'Nausea & vomiting',
  'Loose stools & dehydration',
  'Fatigue, generalized weakness',
  'Joint stiffness & muscle pain',
];

// Common quick advice templates
const COMMON_ADVICE = [
  'Drink 2.5–3 liters of warm water daily and take adequate bed rest.',
  'Soft, light, non-spicy diet. Avoid deep-fried, oily, and cold foods.',
  'Steam inhalation twice daily for 5–10 minutes.',
  'Warm saline gargles 3 times daily after meals.',
  'Monitor oral temperature twice daily. Review if fever exceeds 101°F.',
  'Avoid heavy physical exertion and maintain personal hand hygiene.',
];

// Frequencies
const FREQUENCIES = [
  'Twice daily (1-0-1)',
  'Once daily (1-0-0)',
  'Thrice daily (1-1-1)',
  'Once at bedtime (0-0-1)',
  'SOS (Only when needed)',
  'Four times daily (1-1-1-1)',
];

// Durations
const DURATIONS = ['3 days', '5 days', '7 days', '10 days', '14 days', '1 month', 'Continue as advised'];

// Administration Timings
const INSTRUCTIONS_OPTIONS = [
  'After food (PC)',
  'Before food (AC)',
  'With milk / water',
  'On empty stomach',
  'At bedtime (HS)',
];

export default function ConsultationPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout
          title="Digital OPD Consultation"
          subtitle="Complete clinical triage, electronic prescription and follow-up from a single screen."
          backUrl="/dashboard"
        >
          <div className="py-24 text-center flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-3 border-[#087E80] border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-bold text-black">Loading consultation console...</p>
          </div>
        </DashboardLayout>
      }
    >
      <ConsultationContent />
    </Suspense>
  );
}

function ConsultationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const appointmentIdParam = searchParams?.get('appointment_id') || searchParams?.get('apt');
  const patientIdParam = searchParams?.get('patient_id') || searchParams?.get('patient');
  const consultationIdParam = searchParams?.get('id');

  const { user: currentUser, hasPermission } = useAuth();
  const { scheduleFollowUp, latestFollowUp } = useUI();
  const { refreshDashboardData } = useClinicData();

  // Primary State
  const [appointment, setAppointment] = useState(null);
  const [patient, setPatient] = useState(null);
  const [consultingDoctor, setConsultingDoctor] = useState(null);
  const lastCompletedRef = useRef(false);
  const [allDoctors, setAllDoctors] = useState([]);
  const [patientsDb, setPatientsDb] = useState([]);
  const [medicinesDb, setMedicinesDb] = useState([]);
  const [historyList, setHistoryList] = useState([]);

  const isDoctorUser =
    (currentUser?.role || '').toLowerCase() === 'doctor' ||
    (currentUser?.role_name || '').toLowerCase() === 'doctor' ||
    Boolean(currentUser?.doctor_id);

  // Top Level View Mode: 'table' (Consultation Table) vs 'console' (Clinical Console)
  const [viewMode, setViewMode] = useState(
    appointmentIdParam || patientIdParam || isDoctorUser ? 'console' : 'table'
  );

  useEffect(() => {
    if (currentUser) {
      const isDoc =
        (currentUser.role || '').toLowerCase() === 'doctor' ||
        Boolean(currentUser.doctor_id);
      if (isDoc && !appointmentIdParam && !patientIdParam) {
        setViewMode('console');
      }
    }
  }, [currentUser, appointmentIdParam, patientIdParam]);
  const [allAppointments, setAllAppointments] = useState([]);
  const [allConsultationsDb, setAllConsultationsDb] = useState([]);
  const [tableDoctorFilter, setTableDoctorFilter] = useState('ALL');
  const [tableStatusFilter, setTableStatusFilter] = useState('ALL');
  const [tableSearch, setTableSearch] = useState('');

  // Queue & Doctor State
  const [todayQueue, setTodayQueue] = useState([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');

  // Loading & Toast State
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState(null);

  // Modals State
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [tablePrintConsultation, setTablePrintConsultation] = useState(null);
  const [tablePrintDoctor, setTablePrintDoctor] = useState(null);
  const [tablePrintPatient, setTablePrintPatient] = useState(null);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [isChangePatientModalOpen, setIsChangePatientModalOpen] = useState(false);
  const [modalInitialTab, setModalInitialTab] = useState('search');
  const [isChangingPatient, setIsChangingPatient] = useState(false);

  // Consultation Form Fields
  const [consultationId, setConsultationId] = useState(null);
  const [consultationStatus, setConsultationStatus] = useState('draft'); // 'draft' | 'completed'
  // A completed consultation is read-only until the doctor chooses Edit Consultation.
  const [isEditingCompleted, setIsEditingCompleted] = useState(false);
  const isCompletedConsultation = consultationStatus === 'completed' && Boolean(consultationId);
  const clinicalLocked = isCompletedConsultation && !isEditingCompleted;

  // B. Chief Complaints
  const [complaints, setComplaints] = useState('');

  // C. Vitals & Examination
  const [vitals, setVitals] = useState({
    bp: '120/80',
    pulse: '76',
    temp: '98.6',
    resp_rate: '16',
    spo2: '99',
    weight: '68',
    height: '172',
    bmi: '23.0',
  });
  const [examination, setExamination] = useState({
    general: '',
    systemic: '',
    clinical_findings: '',
  });

  // D. Investigation (Optional & Collapsible) & Lab Tests Autocomplete
  const [investigations, setInvestigations] = useState('');
  const [showInvestigations, setShowInvestigations] = useState(false);
  const [labTestsDb, setLabTestsDb] = useState([]);
  const [selectedLabTests, setSelectedLabTests] = useState([]);
  const [labSearchQuery, setLabSearchQuery] = useState('');
  const [isLabDropdownOpen, setIsLabDropdownOpen] = useState(false);
  const [investigationNotes, setInvestigationNotes] = useState('');
  const labSearchRef = useRef(null);

  // Close lab test dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (labSearchRef.current && !labSearchRef.current.contains(e.target)) {
        setIsLabDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // E. Diagnosis
  const [diagnosisPrimary, setDiagnosisPrimary] = useState('');
  const [diagnosisSecondary, setDiagnosisSecondary] = useState('');
  const [diagnosisNotes, setDiagnosisNotes] = useState('');

  // F. Treatment & E-Prescription
  const [prescriptions, setPrescriptions] = useState([]);
  // Doses already saved on the open record; like the server, only new or changed ones are checked.
  const savedDosagesRef = useRef(new Set());
  useEffect(() => {
    savedDosagesRef.current = new Set(prescriptions.map((p) => String(p.dosage)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consultationId]);
  const doseProblem = (med) => (savedDosagesRef.current.has(String(med.dosage)) ? null : dosageError(med.dosage));
  const reportDoseProblem = () => {
    const bad = prescriptions.find((p) => doseProblem(p));
    if (bad) showToast(`Dosage "${bad.dosage}" for ${bad.medicine_name}: ${doseProblem(bad)}.`, 'error');
    return Boolean(bad);
  };

  // Medicine Autocomplete / Search
  const [medSearchQuery, setMedSearchQuery] = useState('');
  const [isMedDropdownOpen, setIsMedDropdownOpen] = useState(false);

  // G. Doctor's Advice
  const [advice, setAdvice] = useState('');

  // H. Follow-up
  const [followUpEnabled, setFollowUpEnabled] = useState(false);
  const [followUpDays, setFollowUpDays] = useState(7);
  const [followUpDate, setFollowUpDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [followUpNotes, setFollowUpNotes] = useState('Review with fresh blood count if symptoms persist.');

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Auto-calculate BMI when weight or height changes
  const calculateBMI = useCallback((w, h) => {
    const weightNum = parseFloat(w);
    const heightNum = parseFloat(h);
    if (!weightNum || !heightNum || heightNum <= 0) return '';
    const heightM = heightNum / 100;
    const bmiVal = (weightNum / (heightM * heightM)).toFixed(1);
    return bmiVal;
  }, []);

  const handleVitalChange = (field, value) => {
    setVitals((prev) => {
      const updated = { ...prev, [field]: value };
      if (field === 'weight' || field === 'height') {
        const bmi = calculateBMI(
          field === 'weight' ? value : updated.weight,
          field === 'height' ? value : updated.height
        );
        updated.bmi = bmi;
      }
      return updated;
    });
  };

  // Trigger synchronized follow-up scheduling across navbar and application
  const triggerFollowUpSchedule = useCallback(
    (enabled, days, date, notes) => {
      const isEn = enabled !== undefined ? enabled : followUpEnabled;
      const targetDate = date !== undefined ? date : followUpDate;
      const targetDays = days !== undefined ? days : followUpDays;
      const targetNotes = notes !== undefined ? notes : followUpNotes;
      const patientName = patient?.name || appointment?.patient_name || 'Patient';

      if (isEn && targetDate && scheduleFollowUp) {
        scheduleFollowUp({
          patientName,
          patientId: patient?.id || appointment?.patient_id || '',
          patientPhone: patient?.mobile || appointment?.patient_phone || '',
          doctorName: consultingDoctor?.name || currentUser?.full_name || 'Dr. Abhishek Anand',
          specialization: consultingDoctor?.specialization || 'Pediatric Surgery',
          followUpType: 'Follow-up Review',
          followUpDate: targetDate,
          followUpTime: '10:30 AM',
          status: 'Scheduled',
          reason: targetNotes || 'Post-consultation follow-up review',
        });
      }
    },
    [
      followUpEnabled,
      followUpDate,
      followUpDays,
      followUpNotes,
      patient,
      appointment,
      consultingDoctor,
      currentUser,
      scheduleFollowUp,
    ]
  );

  // Recalculate follow-up date when days change
  const handleFollowUpDaysChange = (days) => {
    setFollowUpDays(days);
    const d = new Date();
    d.setDate(d.getDate() + Number(days));
    const nextDate = d.toISOString().slice(0, 10);
    setFollowUpDate(nextDate);
    if (followUpEnabled) {
      triggerFollowUpSchedule(true, days, nextDate, followUpNotes);
    }
  };

  const getTodayDateStr = useCallback(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  const loadTodayQueueForDoctor = useCallback(async (docId, forceRefresh = false) => {
    if (!forceRefresh) {
      setQueueLoading(true);
    }
    try {
      const today = getTodayDateStr();
      const params = { date: today };
      if (docId && docId !== 'ALL') {
        params.doctor_id = docId;
      }
      if (forceRefresh) {
        params.bypassCache = true;
      }
      const data = await getAppointments(params, { bypassCache: forceRefresh });
      const sorted = (data || []).sort((a, b) => {
        const tA = parseInt(String(a.serial_no || a.token || '').replace(/\D/g, '')) || 0;
        const tB = parseInt(String(b.serial_no || b.token || '').replace(/\D/g, '')) || 0;
        if (tA !== tB) return tA - tB;
        return (a.start_minutes || 0) - (b.start_minutes || 0);
      });
      setTodayQueue(sorted);
      return sorted;
    } catch (err) {
      console.warn('Failed to load today appointments queue:', err);
      return [];
    } finally {
      if (!forceRefresh) {
        setQueueLoading(false);
      }
    }
  }, [getTodayDateStr]);

  const selectAppointmentFromQueue = useCallback(async (targetApt, ptsList = null) => {
    if (!targetApt) return;
    setAppointment(targetApt);

    const sourcePatients = ptsList || patientsDb;
    let targetPt = (sourcePatients || []).find(
      (p) =>
        p.id === targetApt.patient_id ||
        (targetApt.patient_id && p.id?.toLowerCase() === targetApt.patient_id.toLowerCase()) ||
        p.name?.toLowerCase() === String(targetApt.patient_name || '').toLowerCase()
    );

    if (!targetPt) {
      targetPt = {
        id: targetApt.patient_id || 'UHID-2026-XXXX',
        name: targetApt.patient_name || 'Patient',
        mobile: targetApt.patient_phone || '',
        age: targetApt.patient_age ?? '',
        ageMonths: targetApt.patient_age_months ?? null,
        gender: targetApt.patient_gender || '',
        blood_group: targetApt.patient_blood_group || '',
        allergies: targetApt.patient_allergies || 'No known allergies',
      };
    }

    setPatient(targetPt);

    const aptVitals =
      targetApt.vitals && typeof targetApt.vitals === 'object' && Object.keys(targetApt.vitals).length > 0
        ? targetApt.vitals
        : null;
    const ptVitals =
      targetPt.vitals && typeof targetPt.vitals === 'object' && Object.keys(targetPt.vitals).length > 0
        ? targetPt.vitals
        : null;
    const resolvedVitals = aptVitals || ptVitals;

    if (resolvedVitals) {
      setVitals((prev) => ({ ...prev, ...resolvedVitals }));
    } else {
      setVitals({
        bp: '120/80',
        pulse: '76',
        temp: '98.6',
        resp_rate: '16',
        spo2: '99',
        weight: '68',
        height: '172',
        bmi: '23.0',
      });
    }

    if (targetApt.examination && typeof targetApt.examination === 'object' && Object.keys(targetApt.examination).length > 0) {
      setExamination((prev) => ({ ...prev, ...targetApt.examination }));
    }

    setConsultationId(null);
    setIsEditingCompleted(false);
    setConsultationStatus(targetApt.status === 'Completed' ? 'completed' : 'draft');
    const rawComplaint = targetApt.chief_complaint || targetApt.notes || '';
    const isInvoiceMetadata = (
      rawComplaint.toLowerCase().includes('booked via invoice') ||
      rawComplaint.toLowerCase().startsWith('booked via') ||
      rawComplaint.toLowerCase().includes('invoice inv-')
    );
    setComplaints(isInvoiceMetadata ? '' : rawComplaint);
    setPrescriptions([]);
    setDiagnosisPrimary(targetPt.diagnosis || '');
    setDiagnosisSecondary('');
    setDiagnosisNotes('');
    setAdvice('');
    setShowInvestigations(false);
    setInvestigations('');
    setSelectedLabTests([]);
    setInvestigationNotes('');
    setLabSearchQuery('');
    setIsLabDropdownOpen(false);

    if (targetApt.id) {
      try {
        const existingList = await getConsultations({ appointment_id: targetApt.id });
        if (existingList && existingList.length > 0) {
          const existing = existingList[0];
          setConsultationId(existing.id);
          setConsultationStatus(existing.status);
          if (existing.chief_complaints) {
            const rawEx = existing.chief_complaints;
            const isExInvoice = (
              rawEx.toLowerCase().includes('booked via invoice') ||
              rawEx.toLowerCase().startsWith('booked via') ||
              rawEx.toLowerCase().includes('invoice inv-')
            );
            setComplaints(isExInvoice ? '' : rawEx);
          }
          if (existing.vitals && Object.keys(existing.vitals).length > 0) setVitals(existing.vitals);
          if (existing.examination) setExamination(existing.examination);
          if (existing.investigations) {
            setInvestigations(existing.investigations);
            setShowInvestigations(true);

            // Separate bulleted lab tests from freeform notes
            const lines = existing.investigations.split('\n');
            const parsedTests = [];
            const notesLines = [];

            lines.forEach((line) => {
              const trimmed = line.trim();
              if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                const content = trimmed.replace(/^[•\-\*]\s*/, '').trim();
                const codeMatch = content.match(/\[([A-Z0-9_\-]+)\]/);
                const testCode = codeMatch ? codeMatch[1] : null;

                const priceMatch = content.match(/·\s*₹?\s*([0-9.]+)/);
                const price = priceMatch ? Number(priceMatch[1]) : 0;

                let testName = content.split(/\[|\(|·/)[0].trim();
                if (!testName) testName = content;

                parsedTests.push({
                  id: `loaded_${testCode || testName}_${Date.now()}_${Math.random()}`,
                  test_code: testCode || 'CUSTOM',
                  test_name: testName,
                  sample_type: 'As Advised',
                  price: price,
                });
              } else if (trimmed) {
                notesLines.push(trimmed);
              }
            });

            if (parsedTests.length > 0) {
              setSelectedLabTests(parsedTests);
              setInvestigationNotes(notesLines.join('\n'));
            } else {
              setInvestigationNotes(existing.investigations);
            }
          }
          if (existing.diagnosis) {
            setDiagnosisPrimary(existing.diagnosis.primary || '');
            if (existing.diagnosis.secondary) {
              setDiagnosisSecondary(
                Array.isArray(existing.diagnosis.secondary)
                  ? existing.diagnosis.secondary.join(', ')
                  : String(existing.diagnosis.secondary || '')
              );
            }
            setDiagnosisNotes(existing.diagnosis.notes || '');
          }
          if (existing.prescriptions && Array.isArray(existing.prescriptions) && existing.prescriptions.length > 0) {
            setPrescriptions(existing.prescriptions);
          } else {
            setPrescriptions([]);
          }
          if (existing.advice) setAdvice(existing.advice);
          if (existing.follow_up && existing.follow_up.enabled) {
            setFollowUpEnabled(true);
            setFollowUpDays(existing.follow_up.period_days || 7);
            setFollowUpDate(existing.follow_up.date || '');
            setFollowUpNotes(existing.follow_up.instructions || '');
          }
        }
      } catch (cnsErr) {
        console.warn('No existing consultation draft found:', cnsErr);
      }
    }

    if (targetPt.id) {
      try {
        const history = await getPatientConsultationHistory(targetPt.id);
        setHistoryList(history || []);
      } catch (histErr) {
        console.warn('Failed to load consultation history:', histErr);
      }
    }
  }, [patientsDb]);

  const currentQueueIndex = useMemo(() => {
    if (!appointment || !todayQueue.length) return -1;
    return todayQueue.findIndex((a) => a.id === appointment.id);
  }, [appointment, todayQueue]);

  const hasPrevToken = currentQueueIndex > 0;
  const hasNextToken = currentQueueIndex >= 0 && currentQueueIndex < todayQueue.length - 1;

  const goToPrevToken = () => {
    if (hasPrevToken) {
      selectAppointmentFromQueue(todayQueue[currentQueueIndex - 1]);
    }
  };

  const goToNextToken = () => {
    if (hasNextToken) {
      selectAppointmentFromQueue(todayQueue[currentQueueIndex + 1]);
    }
  };

  const handleStartConsultation = async (targetApt = null) => {
    const aptToStart = targetApt || appointment;
    if (!aptToStart?.id) return;
    try {
      await updateAppointment(aptToStart.id, { status: 'In Consultation' });
      setAppointment((prev) => (prev && prev.id === aptToStart.id ? { ...prev, status: 'In Consultation' } : prev));
      if (consultingDoctor?.id) {
        await loadTodayQueueForDoctor(consultingDoctor.id);
      }
      showToast(`Token ${aptToStart.token || ('#' + aptToStart.serial_no)} called in. Status set to 'In Consultation'.`, 'success');
    } catch (err) {
      console.error('Failed to start consultation:', err);
      showToast('Failed to update appointment status.', 'error');
    }
  };

  const handleDoctorChange = async (newDocId) => {
    setSelectedDoctorId(newDocId);
    let docObj = (allDoctors || []).find((d) => d.id === newDocId);
    try {
      const freshDoc = await getDoctorById(newDocId);
      if (freshDoc) docObj = freshDoc;
    } catch (e) {}
    if (docObj) {
      setConsultingDoctor(docObj);
    }
    const apts = await loadTodayQueueForDoctor(newDocId);
    if (apts && apts.length > 0) {
      const firstApt =
        apts.find((a) => a.status === 'In Consultation') ||
        apts.find((a) => a.status === 'Scheduled') ||
        apts[0];
      selectAppointmentFromQueue(firstApt);
    }
  };

  // Refresh all consultations and appointments across doctors
  const refreshAllConsultations = useCallback(async (forceRefresh = false) => {
    try {
      const aptOpts = forceRefresh ? { bypassCache: true } : {};
      const [apts, docs, cns] = await Promise.all([
        getAppointments(aptOpts, aptOpts),
        getDoctors({ bypassCache: forceRefresh }),
        getConsultations({ doctor_id: 'ALL' }).catch(() => []),
      ]);
      setAllAppointments(apts || []);
      setAllDoctors(docs || []);
      setAllConsultationsDb(cns || []);
      if (consultingDoctor?.id) {
        const freshInDocs = (docs || []).find((d) => d.id === consultingDoctor.id);
        if (freshInDocs) {
          setConsultingDoctor(freshInDocs);
        }
        await loadTodayQueueForDoctor(consultingDoctor.id, forceRefresh);
      }
    } catch (e) {
      console.warn('Failed to refresh consultations data', e);
    }
  }, [consultingDoctor?.id, loadTodayQueueForDoctor]);

  // Load Initial Data (Appointment, Patient, Doctor, Medicines)
  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      setIsLoading(true);
      try {
        const [aptsData, ptsData, docsData, medsData, cnsData, labsData] = await Promise.all([
          getAppointments(),
          getPatients(),
          getDoctors({ bypassCache: true }),
          getMedicines(),
          getConsultations({ doctor_id: 'ALL' }).catch(() => []),
          getLabTests({ status: 'active' }).catch(() => []),
        ]);

        if (!isMounted) return;

        setAllAppointments(aptsData || []);
        setAllConsultationsDb(cnsData || []);
        setMedicinesDb(medsData || []);
        setPatientsDb(ptsData || []);
        setAllDoctors(docsData || []);
        setLabTestsDb(Array.isArray(labsData) ? labsData : []);

        // 1. Resolve Doctor
        const isDocRole =
          (currentUser?.role || '').toLowerCase() === 'doctor' ||
          (currentUser?.role_name || '').toLowerCase() === 'doctor' ||
          Boolean(currentUser?.doctor_id);

        let targetDoctor = null;
        if (isDocRole) {
          const userEmail = (currentUser?.email || '').toLowerCase().trim();
          const userName = (currentUser?.full_name || '')
            .toLowerCase()
            .replace('dr. ', '')
            .replace('dr.', '')
            .trim();

          targetDoctor =
            (docsData || []).find((d) => {
              if (currentUser?.doctor_id && d.id === currentUser.doctor_id) return true;
              if (userEmail && (d.email || '').toLowerCase().trim() === userEmail) return true;
              if (userName) {
                const docClean = (d.name || '').toLowerCase().replace('dr. ', '').replace('dr.', '').trim();
                return docClean.includes(userName) || userName.includes(docClean);
              }
              return false;
            }) || docsData?.[0];
        } else {
          // If appointmentIdParam was supplied, check doctor in that appointment
          const paramApt = (aptsData || []).find((a) => a.id === appointmentIdParam);
          if (paramApt?.doctor_id) {
            targetDoctor = (docsData || []).find((d) => d.id === paramApt.doctor_id);
          }
          if (!targetDoctor) {
            // Check if Super Admin name matches any doctor (e.g. Dr. Abhisek Anand matches Dr. Abhishek Anand DOC-108)
            const adminName = (currentUser?.full_name || '')
              .toLowerCase()
              .replace('dr. ', '')
              .replace('dr.', '')
              .trim();
            if (adminName) {
              targetDoctor = (docsData || []).find((d) => {
                const docClean = (d.name || '').toLowerCase().replace('dr. ', '').replace('dr.', '').trim();
                return docClean.includes('abhis') || adminName.includes(docClean) || docClean.includes(adminName);
              });
            }
            if (!targetDoctor) {
              targetDoctor = docsData?.[0];
            }
          }
        }

        if (targetDoctor?.id) {
          try {
            const freshDoc = await getDoctorById(targetDoctor.id);
            if (freshDoc) {
              targetDoctor = freshDoc;
            }
          } catch (docErr) {
            console.warn('Failed to fetch fresh doctor record:', docErr);
          }
          setConsultingDoctor(targetDoctor);
          setSelectedDoctorId(targetDoctor.id);
        }

        // 2. Fetch Today's Queue for this Doctor (sorted by registered token number)
        const today = getTodayDateStr();
        let doctorTodayApts = [];
        if (targetDoctor?.id) {
          try {
            const rawQueue = await getAppointments({ date: today, doctor_id: targetDoctor.id });
            doctorTodayApts = (rawQueue || []).sort((a, b) => {
              const tA = parseInt(String(a.serial_no || a.token || '').replace(/\D/g, '')) || 0;
              const tB = parseInt(String(b.serial_no || b.token || '').replace(/\D/g, '')) || 0;
              if (tA !== tB) return tA - tB;
              return (a.start_minutes || 0) - (b.start_minutes || 0);
            });
            setTodayQueue(doctorTodayApts);
          } catch (qErr) {
            console.warn('Failed to load today queue:', qErr);
          }
        }

        // 3. Resolve Target Appointment
        let targetApt = null;
        if (appointmentIdParam) {
          targetApt =
            doctorTodayApts.find((a) => a.id === appointmentIdParam) ||
            (aptsData || []).find((a) => a.id === appointmentIdParam);
        } else if (doctorTodayApts.length > 0) {
          // Prioritize today's appointments in registered token order:
          // In Consultation > First Scheduled > First Token
          targetApt =
            doctorTodayApts.find((a) => a.status === 'In Consultation') ||
            doctorTodayApts.find((a) => a.status === 'Scheduled') ||
            doctorTodayApts[0];
        } else if (aptsData && aptsData.length > 0) {
          if (isDocRole) {
            targetApt = (aptsData || []).find((a) => a.doctor_id === targetDoctor?.id);
          } else {
            targetApt =
              aptsData.find((a) => a.status === 'In Consultation') ||
              aptsData.find((a) => a.status === 'Scheduled') ||
              aptsData[0];
          }
        }

        if (targetApt) {
          await selectAppointmentFromQueue(targetApt, ptsData);
        } else if (ptsData && ptsData.length > 0) {
          const firstPt = ptsData[0];
          setPatient(firstPt);
          setAppointment(null);
          setConsultationId(null);
          setIsEditingCompleted(false);
          setConsultationStatus('draft');
          setComplaints('');
          setDiagnosisPrimary(firstPt.diagnosis || '');
          setDiagnosisSecondary('');
          setDiagnosisNotes('');
          setAdvice('');
          setPrescriptions([]);
          setInvestigations('');
          setSelectedLabTests([]);
          setInvestigationNotes('');
          if (firstPt.vitals && typeof firstPt.vitals === 'object') {
            setVitals((prev) => ({ ...prev, ...firstPt.vitals }));
          }
          if (firstPt.diagnosis) {
            setDiagnosisPrimary(firstPt.diagnosis);
          }
          try {
            const history = await getPatientConsultationHistory(firstPt.id);
            setHistoryList(history || []);
          } catch (e) {}
        }
      } catch (err) {
        console.error('Failed to load consultation data:', err);
        showToast('Error loading consultation details. Please refresh.', 'error');
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, [appointmentIdParam, patientIdParam, currentUser, getTodayDateStr, selectAppointmentFromQueue]);

  // Realtime Sync for Doctor OPD Queue & Appointments
  useEffect(() => {
    let isSubscribed = true;

    const handleDoctorUpdated = (e) => {
      if (!isSubscribed) return;
      const updatedDoc = e.detail;
      if (!updatedDoc) return;
      setAllDoctors((prev) => prev.map((d) => (d.id === updatedDoc.id ? updatedDoc : d)));
      if (consultingDoctor?.id === updatedDoc.id) {
        setConsultingDoctor(updatedDoc);
      }
    };

    // Reload the queue on any change anywhere (debounced; replaces 30s polling).
    const unsubscribeChanges = onClinicDataChange(() => {
      if (!isSubscribed) return;
      const targetDocId = consultingDoctor?.id || selectedDoctorId;
      if (targetDocId) loadTodayQueueForDoctor(targetDocId, true);
      refreshAllConsultations(true);
    });

    // New-patient toast for this doctor (data reload is handled above).
    const handleRealtimeUpdate = (e) => {
      if (!isSubscribed) return;
      const detail = e.detail || {};
      const targetDocId = consultingDoctor?.id || selectedDoctorId;

      const isForDoctor =
        !detail?.doctor_id ||
        !targetDocId ||
        targetDocId === 'ALL' ||
        detail.doctor_id === targetDocId;

      if (isForDoctor) {
        if (e.type === 'clinic:appointment_created') {
          const ptName = detail?.patient_name || 'Patient';
          const tok = detail?.token || '#' + (detail?.serial_no || '');
          showToast(`🔔 New patient in queue: ${ptName} (${tok})`, 'info');
        }
      }
    };

    window.addEventListener('clinic:doctor_updated', handleDoctorUpdated);
    window.addEventListener('clinic:appointment_created', handleRealtimeUpdate);

    // Immediate sync on tab focus or visibility change
    const handleVisibilityOrFocus = async () => {
      if (!isSubscribed || document.visibilityState !== 'visible') return;
      const targetDocId = consultingDoctor?.id || selectedDoctorId;
      if (targetDocId) {
        try {
          const freshDoc = await getDoctorById(targetDocId);
          if (freshDoc && isSubscribed) {
            setConsultingDoctor(freshDoc);
          }
        } catch (_) {}
        loadTodayQueueForDoctor(targetDocId);
      }
      refreshAllConsultations();
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      isSubscribed = false;
      unsubscribeChanges();
      window.removeEventListener('clinic:doctor_updated', handleDoctorUpdated);
      window.removeEventListener('clinic:appointment_created', handleRealtimeUpdate);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [consultingDoctor?.id, selectedDoctorId, loadTodayQueueForDoctor, refreshAllConsultations]);

  // Filtered Medicines for Autocomplete Search
  const filteredMedicines = useMemo(() => {
    if (!medSearchQuery.trim()) return (medicinesDb || []).slice(0, 10);
    const q = medSearchQuery.toLowerCase();
    return (medicinesDb || [])
      .filter(
        (m) =>
          (m.name && m.name.toLowerCase().includes(q)) ||
          (m.genericName && m.genericName.toLowerCase().includes(q)) ||
          (m.category && m.category.toLowerCase().includes(q))
      )
      .slice(0, 15);
  }, [medicinesDb, medSearchQuery]);

  // Only types with an obvious unit get a starting dose; the doctor types the rest.
  const defaultDose = (form) => {
    const type = String(form || 'Tablet').toLowerCase();
    if (type.includes('tablet')) return '1 tablet';
    if (type.includes('capsule')) return '1 capsule';
    if (type.includes('syrup') || type.includes('liquid')) return '5 ml';
    return '';
  };

  // Add Medicine Line Item
  const handleAddMedicineFromDb = (med) => {
    const medName = `${med.name} ${med.strength || ''} ${med.dosageForm || 'Tab'}`.trim();
    setPrescriptions((prev) => [
      ...prev,
      {
        medicine_id: med.id,
        medicine_name: medName,
        dosage: defaultDose(med.dosageForm),
        frequency: 'Twice daily (1-0-1)',
        duration: '5 days',
        quantity: 10,
        instructions: 'After food (PC)',
        special_instructions: '',
      },
    ]);
    setMedSearchQuery('');
    setIsMedDropdownOpen(false);
  };

  const handleAddNewCustomMedicine = () => {
    setPrescriptions((prev) => [
      ...prev,
      {
        medicine_id: '',
        medicine_name: medSearchQuery || 'New Medicine',
        dosage: '1 tablet',
        frequency: 'Twice daily (1-0-1)',
        duration: '5 days',
        quantity: 10,
        instructions: 'After food (PC)',
        special_instructions: '',
      },
    ]);
    setMedSearchQuery('');
    setIsMedDropdownOpen(false);
  };

  const handleUpdateMedicine = (index, field, value) => {
    setPrescriptions((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleRemoveMedicine = (index) => {
    setPrescriptions((prev) => prev.filter((_, i) => i !== index));
  };

  // Dynamic Quick Select Presets customized per Consulting Doctor
  const activeQuickComplaints = useMemo(() => {
    const raw = consultingDoctor?.quick_complaints;
    const arr = Array.isArray(raw)
      ? raw
      : typeof raw === 'string'
      ? (() => { try { return JSON.parse(raw); } catch (e) { return []; } })()
      : [];
    if (arr.length > 0) {
      return arr.filter(Boolean);
    }
    return COMMON_COMPLAINTS;
  }, [consultingDoctor?.quick_complaints]);

  const activeQuickAdvice = useMemo(() => {
    const raw = consultingDoctor?.quick_advice;
    const arr = Array.isArray(raw)
      ? raw
      : typeof raw === 'string'
      ? (() => { try { return JSON.parse(raw); } catch (e) { return []; } })()
      : [];
    if (arr.length > 0) {
      return arr.filter(Boolean);
    }
    return COMMON_ADVICE;
  }, [consultingDoctor?.quick_advice]);

  // Synchronize structured tests and free-form notes into investigations string
  const syncInvestigationsText = useCallback((tests, notes) => {
    const testLines = (tests || []).map((t) => {
      const parts = [`• ${t.test_name}`];
      if (t.test_code && t.test_code !== 'CUSTOM') parts.push(`[${t.test_code}]`);
      if (t.sample_type && t.sample_type !== 'As Advised') parts.push(`(${t.sample_type})`);
      if (t.price && Number(t.price) > 0) parts.push(`· ₹${t.price}`);
      return parts.join(' ');
    });

    const parts = [];
    if (testLines.length > 0) {
      parts.push(testLines.join('\n'));
    }
    if (notes && notes.trim()) {
      parts.push(notes.trim());
    }
    setInvestigations(parts.join('\n\n'));
  }, []);

  const handleAddLabTest = useCallback((test) => {
    if (!test) return;
    const isAlreadySelected = selectedLabTests.some(
      (t) => (t.id && t.id === test.id) || (t.test_code && t.test_code === test.test_code) || t.test_name?.toLowerCase() === test.test_name?.toLowerCase()
    );
    if (isAlreadySelected) {
      showToast(`"${test.test_name}" is already in the selected investigations.`, 'info');
      setLabSearchQuery('');
      setIsLabDropdownOpen(false);
      return;
    }

    const newSelection = [...selectedLabTests, test];
    setSelectedLabTests(newSelection);
    setLabSearchQuery('');
    setIsLabDropdownOpen(false);
    setShowInvestigations(true);
    syncInvestigationsText(newSelection, investigationNotes);
    showToast(`Added ${test.test_name} to investigations.`, 'success');
  }, [selectedLabTests, investigationNotes, syncInvestigationsText]);

  const handleRemoveLabTest = useCallback((idxToRemove) => {
    const newSelection = selectedLabTests.filter((_, idx) => idx !== idxToRemove);
    setSelectedLabTests(newSelection);
    syncInvestigationsText(newSelection, investigationNotes);
  }, [selectedLabTests, investigationNotes, syncInvestigationsText]);

  const handleAddCustomLabTest = useCallback((customName) => {
    const trimmed = (customName || labSearchQuery).trim();
    if (!trimmed) return;
    const customTest = {
      id: `custom_${Date.now()}`,
      test_code: 'CUSTOM',
      test_name: trimmed,
      category: 'Diagnostic Investigation',
      sample_type: 'As Advised',
      price: 0,
      fasting_required: false,
    };
    handleAddLabTest(customTest);
  }, [labSearchQuery, handleAddLabTest]);

  const handleNotesChange = useCallback((val) => {
    setInvestigationNotes(val);
    syncInvestigationsText(selectedLabTests, val);
  }, [selectedLabTests, syncInvestigationsText]);

  // Filtered Lab Tests for Live Autocomplete Search as Each Letter is Typed
  const filteredLabTests = useMemo(() => {
    const q = labSearchQuery.trim().toLowerCase();
    if (!q) return [];

    return (labTestsDb || [])
      .filter((test) => {
        const name = (test.test_name || '').toLowerCase();
        const code = (test.test_code || '').toLowerCase();
        const cat = (test.category || '').toLowerCase();
        const sample = (test.sample_type || '').toLowerCase();
        return (
          name.includes(q) ||
          code.includes(q) ||
          cat.includes(q) ||
          sample.includes(q)
        );
      })
      .sort((a, b) => {
        const aCode = (a.test_code || '').toLowerCase();
        const bCode = (b.test_code || '').toLowerCase();
        const aName = (a.test_name || '').toLowerCase();
        const bName = (b.test_name || '').toLowerCase();

        const aCodeStarts = aCode.startsWith(q);
        const bCodeStarts = bCode.startsWith(q);
        if (aCodeStarts && !bCodeStarts) return -1;
        if (!aCodeStarts && bCodeStarts) return 1;

        const aNameStarts = aName.startsWith(q);
        const bNameStarts = bName.startsWith(q);
        if (aNameStarts && !bNameStarts) return -1;
        if (!aNameStarts && bNameStarts) return 1;

        return aName.localeCompare(bName);
      })
      .slice(0, 15);
  }, [labTestsDb, labSearchQuery]);

  // Popular tests chips for quick 1-click selection
  const popularLabTests = useMemo(() => {
    if (!labTestsDb || labTestsDb.length === 0) return [];
    const popularKeywords = ['cbc', 'thyroid', 'lipid', 'fasting blood sugar', 'vitamin d', 'vitamin b12', 'urine', 'lft', 'kft', 'hba1c'];
    const matched = [];
    for (const kw of popularKeywords) {
      const found = labTestsDb.find((t) => t.test_name?.toLowerCase().includes(kw) || t.test_code?.toLowerCase().includes(kw));
      if (found && !matched.some((m) => m.id === found.id)) {
        matched.push(found);
      }
      if (matched.length >= 8) break;
    }
    return matched.length > 0 ? matched : labTestsDb.slice(0, 8);
  }, [labTestsDb]);

  // Add quick complaint chip
  const handleAddComplaintChip = (chip) => {
    setComplaints((prev) => {
      if (!prev.trim()) return chip;
      if (prev.includes(chip)) return prev;
      return `${prev}\n• ${chip}`;
    });
  };

  // Add quick advice template
  const handleAddAdviceTemplate = (text) => {
    setAdvice((prev) => {
      if (!prev.trim()) return text;
      if (prev.includes(text)) return prev;
      return `${prev}\n• ${text}`;
    });
  };

  // Save Consultation (Draft or Complete)
  const handleSaveConsultation = async (statusToSet = 'draft') => {
    if (!patient) {
      showToast('Cannot save consultation: No patient is selected.', 'error');
      return;
    }
    if (reportDoseProblem()) return;

    setIsSaving(true);
    try {
      const secondaryList = (typeof diagnosisSecondary === 'string'
        ? diagnosisSecondary.split(',')
        : Array.isArray(diagnosisSecondary)
        ? diagnosisSecondary
        : []
      )
        .map((s) => String(s).trim())
        .filter(Boolean);

      const payload = {
        appointment_id: appointment?.id || null,
        patient_id: patient.id,
        patient_name: patient.name,
        patient_uhid: patient.id,
        patient_age: patient.age ?? null,
        patient_gender: patient.gender || null,
        patient_phone: patient.mobile || null,
        doctor_id: consultingDoctor?.id || currentUser?.doctor_id || currentUser?.id || 'DOC-101',
        doctor_name: consultingDoctor?.name || currentUser?.full_name || 'Dr. Rajesh Sharma',
        status: statusToSet,
        chief_complaints: complaints,
        vitals: vitals,
        examination: examination,
        investigations: investigations,
        diagnosis: {
          primary: diagnosisPrimary || 'Clinical Diagnosis',
          secondary: secondaryList,
          notes: diagnosisNotes,
        },
        prescriptions: prescriptions,
        advice: advice,
        follow_up: {
          enabled: followUpEnabled,
          period_days: Number(followUpDays),
          date: followUpEnabled ? followUpDate : null,
          instructions: followUpNotes,
        },
      };

      const saved = await createConsultation(payload);
      setConsultationId(saved.id);
      setConsultationStatus(saved.status);

      // Synchronize follow-up visit to navbar, storage and appointments DB
      if (followUpEnabled && followUpDate) {
        triggerFollowUpSchedule(true, followUpDays, followUpDate, followUpNotes);
        try {
          await createAppointment({
            patient_id: patient.id,
            patient_name: patient.name,
            patient_phone: patient.mobile || '',
            patient_age: patient.age ?? null,
            patient_age_months: patient.ageMonths ?? null,
            patient_gender: patient.gender || null,
            doctor_id: consultingDoctor?.id || currentUser?.doctor_id || 'DOC-108',
            doctor_name: consultingDoctor?.name || currentUser?.full_name || 'Dr. Abhishek Anand',
            date: followUpDate,
            start_time: '10:30 AM',
            status: 'Scheduled',
            appointment_type: 'Follow-up Review',
            notes: followUpNotes || `Follow-up consultation after #${saved.id}`,
          });
        } catch (aptErr) {
          console.warn('Auto follow-up appointment sync note:', aptErr);
        }
      }

      if (statusToSet === 'completed') {
        if (appointment?.id) {
          try {
            await updateAppointment(appointment.id, { status: 'Completed' });
            setAppointment((prev) => (prev ? { ...prev, status: 'Completed' } : prev));
            if (consultingDoctor?.id) {
              loadTodayQueueForDoctor(consultingDoctor.id);
            }
          } catch (appErr) {
            console.warn('Failed to update appointment status to completed:', appErr);
          }
        }
        showToast(`Consultation #${saved.id} completed and finalized successfully!`, 'success');
        // Refresh patient history list
        getPatientConsultationHistory(patient.id)
          .then((hist) => setHistoryList(hist || []))
          .catch(() => {});
      } else {
        showToast(`Consultation draft #${saved.id} saved safely.`, 'success');
      }

      return saved;
    } catch (err) {
      console.error('Error saving consultation:', err);
      showToast(err.message || 'Failed to save consultation.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Complete & Print flow
  const handleCompleteAndPrint = async () => {
    const saved = await handleSaveConsultation('completed');
    if (saved) {
      lastCompletedRef.current = true;
      setIsPrintModalOpen(true);
    }
  };

  // Doctors may edit only their own completed consultations; admins any (the server enforces both).
  const canEditCompletedConsultation = useMemo(() => {
    if (!hasPermission || !hasPermission('consultations:edit')) return false;
    const isDoctorUser =
      (currentUser?.role || '').toLowerCase() === 'doctor' ||
      (currentUser?.role_name || '').toLowerCase() === 'doctor';
    if (!isDoctorUser || currentUser?.is_super_admin) return true;
    // The consultation belongs to its appointment's doctor (kept in sync on every edit),
    // not to whoever's console is open.
    const ownerDoctorId = appointment?.doctor_id || appointment?.doctorId || consultingDoctor?.id;
    return !currentUser?.doctor_id || !ownerDoctorId || currentUser.doctor_id === ownerDoctorId;
  }, [hasPermission, currentUser, appointment, consultingDoctor]);

  // Correct a completed consultation without reopening it. Only the clinical fields are sent;
  // the server keeps it completed and records each changed field with the reason.
  // Invoices, payments, dispensed stock and booked follow-up appointments are not touched.
  const handleSaveCompletedEdit = async (reason) => {
    if (!consultationId || reportDoseProblem()) return false;
    setIsSaving(true);
    try {
      const secondaryList = (typeof diagnosisSecondary === 'string'
        ? diagnosisSecondary.split(',')
        : Array.isArray(diagnosisSecondary)
        ? diagnosisSecondary
        : []
      )
        .map((s) => String(s).trim())
        .filter(Boolean);
      const saved = await updateConsultation(consultationId, {
        chief_complaints: complaints,
        vitals,
        examination,
        investigations,
        diagnosis: { primary: diagnosisPrimary, secondary: secondaryList, notes: diagnosisNotes },
        prescriptions,
        advice,
        follow_up: {
          enabled: followUpEnabled,
          period_days: Number(followUpDays),
          date: followUpEnabled ? followUpDate : null,
          instructions: followUpNotes,
        },
        edit_reason: reason,
      });
      setIsEditingCompleted(false);
      setConsultationStatus(saved?.status || 'completed');
      showToast(`Consultation #${consultationId} updated. The change is saved in its edit history.`, 'success');
      if (patient?.id) {
        getPatientConsultationHistory(patient.id)
          .then((hist) => setHistoryList(hist || []))
          .catch(() => {});
      }
      refreshAllConsultations(true);
      return true;
    } catch (err) {
      showToast(err.message || 'Failed to save the changes.', 'error');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  // Discard unsaved corrections by reloading the saved consultation.
  const handleCancelCompletedEdit = async () => {
    setIsEditingCompleted(false);
    if (appointment?.id) {
      await selectAppointmentFromQueue(appointment);
    }
  };

  // Close Prescription Print Modal & Finish/Close Consultation
  const handleClosePrintModal = async () => {
    setIsPrintModalOpen(false);
    setTablePrintConsultation(null);
    setTablePrintDoctor(null);
    setTablePrintPatient(null);

    // If already in table view (e.g. previewing Rx from the table list), just close modal
    if (viewMode === 'table') {
      return;
    }

    // If the consultation was completed (via Complete & Generate Rx or completed status)
    const isCompleted =
      consultationStatus?.toLowerCase() === 'completed' || lastCompletedRef.current;

    if (isCompleted) {
      lastCompletedRef.current = false;
      const completedPatientName = patient?.name || 'Patient';
      const completedAptId = appointment?.id;

      // 1. Ensure appointment status is marked Completed in database
      if (completedAptId) {
        try {
          await updateAppointment(completedAptId, { status: 'Completed' });
          setAppointment((prev) => (prev ? { ...prev, status: 'Completed' } : prev));
        } catch (e) {
          console.warn('Could not mark appointment completed:', e);
        }
      }

      // 2. Refresh doctor's queue, consultations, and global dashboard
      let freshQueue = [];
      if (consultingDoctor?.id) {
        freshQueue = await loadTodayQueueForDoctor(consultingDoctor.id);
      }
      await refreshAllConsultations();
      if (typeof refreshDashboardData === 'function') {
        try {
          refreshDashboardData();
        } catch (_) {}
      }

      // 3. Find next waiting / scheduled patient in today's queue
      const queueToSearch = (freshQueue && freshQueue.length > 0) ? freshQueue : todayQueue;
      const nextApt = queueToSearch.find(
        (a) => a.id !== completedAptId && a.status !== 'Completed' && a.status !== 'Cancelled'
      );

      if (nextApt) {
        // Advance to next patient in queue
        await selectAppointmentFromQueue(nextApt);
        showToast(
          `Consultation for ${completedPatientName} finished! Now attending next patient: ${nextApt.patient_name} (${nextApt.token || '#' + (nextApt.serial_no || '')}).`,
          'success'
        );
      } else {
        // All queue patients completed, return to Consultation Table view
        setViewMode('table');
        setAppointment(null);
        setPatient(null);
        setConsultationId(null);
        setIsEditingCompleted(false);
        setConsultationStatus('draft');
        setComplaints('');
        setDiagnosisPrimary('');
        setDiagnosisSecondary('');
        setDiagnosisNotes('');
        setPrescriptions([]);
        setAdvice('');
        setInvestigations('');
        setSelectedLabTests([]);
        setInvestigationNotes('');
        setLabSearchQuery('');
        setShowInvestigations(false);
        showToast(
          `Consultation for ${completedPatientName} finished! All consultations for today are completed.`,
          'success'
        );
      }
    }
  };

  // Change / Add Patient Handler
  const handleConfirmChangePatient = async (newPatient, reasonNote, isNewWalkIn = false) => {
    setIsChangingPatient(true);
    try {
      if (consultationId) {
        await changeConsultationPatient(consultationId, newPatient.id, reasonNote);
      }

      // If new walk-in or no appointment exists currently, create a walk-in appointment for today
      if (isNewWalkIn || !appointment?.id) {
        try {
          const todayStr = getTodayDateStr();
          const docId = consultingDoctor?.id || 'dr.abhishek';
          const docName = consultingDoctor?.name || 'Dr. Abhisek Anand';
          const createdApt = await createAppointment({
            patient_name: newPatient.name,
            patient_phone: newPatient.mobile || newPatient.formatted_mobile || '+91 98000 00000',
            patient_id: newPatient.id,
            patient_gender: newPatient.gender || 'Male',
            patient_age: newPatient.age ?? 30,
            patient_age_months: newPatient.ageMonths ?? null,
            doctor_id: docId,
            doctor_name: docName,
            date: todayStr,
            start_time: '10:00 AM',
            end_time: '10:30 AM',
            service: 'Walk-in Consultation',
            status: 'In Consultation',
            payment_status: 'Paid',
            payment_method: 'Cash',
          });
          if (createdApt) {
            setAppointment(createdApt);
          }
        } catch (aptErr) {
          console.warn('Could not auto-create walk-in appointment, proceeding with direct consultation:', aptErr);
        }
      } else if (appointment?.id) {
        try {
          await updateAppointment(appointment.id, {
            patient_id: newPatient.id,
            patient_name: newPatient.name,
            patient_phone: newPatient.mobile || newPatient.formatted_mobile,
            patient_gender: newPatient.gender,
            patient_age: newPatient.age,
            patient_age_months: newPatient.ageMonths ?? null,
          });
          setAppointment((prev) =>
            prev
              ? {
                  ...prev,
                  patient_id: newPatient.id,
                  patient_name: newPatient.name,
                  patient_phone: newPatient.mobile || newPatient.formatted_mobile,
                  patient_gender: newPatient.gender,
                  patient_age: newPatient.age,
                  patient_age_months: newPatient.ageMonths ?? null,
                }
              : prev
          );
        } catch (aptErr) {
          console.warn('Failed to re-link appointment patient:', aptErr);
        }
      }

      setPatient(newPatient);

      // Reset clinical forms for new patient session
      setComplaints('');
      setDiagnosisPrimary(newPatient.diagnosis || '');
      setDiagnosisSecondary('');
      setDiagnosisNotes('');
      setPrescriptions([]);
      setAdvice('');
      setInvestigations('');
      setSelectedLabTests([]);
      setInvestigationNotes('');
      setConsultationId(null);
      setIsEditingCompleted(false);
      setConsultationStatus('draft');

      // Sync vitals from new patient if available, else standard baseline
      if (newPatient.vitals && typeof newPatient.vitals === 'object' && Object.keys(newPatient.vitals).length > 0) {
        setVitals((prev) => ({ ...prev, ...newPatient.vitals }));
      } else {
        setVitals({
          bp: '120/80',
          pulse: '76',
          temp: '98.6',
          resp_rate: '16',
          spo2: '99',
          weight: newPatient.weight ? String(newPatient.weight).replace(/[^\d.]/g, '') : '68',
          height: '172',
          bmi: '23.0',
        });
      }

      // Reload history for new patient
      try {
        const hist = await getPatientConsultationHistory(newPatient.id);
        setHistoryList(hist || []);
      } catch (histErr) {
        setHistoryList([]);
      }

      setIsChangePatientModalOpen(false);
      showToast(`Active patient set to ${newPatient.name} (${newPatient.id}). Consultation ready.`, 'success');

      if (consultingDoctor?.id) {
        loadTodayQueueForDoctor(consultingDoctor.id, true);
      }
    } catch (err) {
      console.error('Failed to change patient:', err);
      showToast(err.message || 'Failed to switch patient.', 'error');
    } finally {
      setIsChangingPatient(false);
    }
  };

  // Clear / Unselect Patient Handler
  const handleClearPatient = () => {
    setPatient(null);
    setAppointment(null);
    setConsultationId(null);
    setIsEditingCompleted(false);
    setConsultationStatus('draft');
    setComplaints('');
    setDiagnosisPrimary('');
    setDiagnosisSecondary('');
    setDiagnosisNotes('');
    setPrescriptions([]);
    setAdvice('');
    setInvestigations('');
    setSelectedLabTests([]);
    setInvestigationNotes('');
    setHistoryList([]);
    setIsChangePatientModalOpen(false);
    showToast('Patient selection cleared. You can now select or register a new patient to consult.', 'info');
  };

  const consultationObjectForPrint = useMemo(() => {
    return {
      id: consultationId || 'CNS-DRAFT',
      created_at: new Date().toISOString(),
      patient_name: patient?.name,
      patient_uhid: patient?.id,
      patient_age: patient?.age,
      patient_age_months: patient?.ageMonths ?? null,
      patient_gender: patient?.gender,
      patient_phone: patient?.mobile,
      doctor_id: consultingDoctor?.id || appointment?.doctor_id || appointment?.doctorId || null,
      doctor_name: consultingDoctor?.name || appointment?.doctor_name || appointment?.doctorName || '',
      chief_complaints: complaints,
      vitals,
      examination,
      investigations,
      diagnosis: {
        primary: diagnosisPrimary,
        secondary: (typeof diagnosisSecondary === 'string'
          ? diagnosisSecondary.split(',')
          : Array.isArray(diagnosisSecondary)
          ? diagnosisSecondary
          : []
        )
          .map((s) => String(s).trim())
          .filter(Boolean),
        notes: diagnosisNotes,
      },
      prescriptions,
      advice,
      follow_up: {
        enabled: followUpEnabled,
        period_days: followUpDays,
        date: followUpDate,
        instructions: followUpNotes,
      },
    };
  }, [
    consultationId,
    patient,
    consultingDoctor,
    appointment,
    complaints,
    vitals,
    examination,
    investigations,
    diagnosisPrimary,
    diagnosisSecondary,
    diagnosisNotes,
    prescriptions,
    advice,
    followUpEnabled,
    followUpDays,
    followUpDate,
    followUpNotes,
  ]);

  // Combine Appointments and Consultations from DB into unified Consultation Table
  const allConsultationsCombined = useMemo(() => {
    const map = new Map();

    (allAppointments || []).forEach((apt) => {
      const pId = apt.patient_id || apt.patientId || '';
      const doc = (allDoctors || []).find((d) => d.id === (apt.doctor_id || apt.doctorId)) || {};
      map.set(apt.id, {
        id: apt.id,
        appointmentId: apt.id,
        token: apt.token || (apt.serial_no ? `#${apt.serial_no}` : '#1'),
        patientId: pId,
        patientName: apt.patient_name || apt.patientName || 'Patient',
        patientPhone: apt.patient_phone || apt.patientPhone || '',
        patientAge: apt.patient_age || apt.patientAge || '',
        patientAgeMonths: apt.patient_age_months ?? null,
        patientGender: apt.patient_gender || apt.patientGender || '',
        doctorId: apt.doctor_id || apt.doctorId || doc.id || '',
        doctorName: apt.doctor_name || apt.doctorName || doc.name || 'Doctor',
        doctorSpecialty: apt.specialization || doc.specialization || 'General OPD',
        doctorRoom: doc.room || 'OPD Cabin',
        date: apt.date || '',
        time: apt.start_time || apt.time || '10:00 AM',
        status: apt.status || 'Scheduled',
        complaints: apt.notes || apt.appointment_type || 'OPD Consultation',
        diagnosis: '',
        prescriptionsCount: 0,
        appointmentObj: apt,
        consultationObj: null,
      });
    });

    (allConsultationsDb || []).forEach((cns) => {
      const key = cns.appointment_id || cns.id;
      const existing = map.get(key);
      const doc = (allDoctors || []).find((d) => d.id === cns.doctor_id) || {};
      const rxCount = Array.isArray(cns.prescriptions) ? cns.prescriptions.length : 0;
      const primaryDiag = cns.diagnosis?.primary || '';

      if (existing) {
        existing.consultationId = cns.id;
        existing.diagnosis = primaryDiag;
        existing.prescriptionsCount = rxCount;
        existing.consultationObj = cns;
        if (cns.status === 'completed') {
          existing.status = 'Completed';
        }
      } else {
        map.set(cns.id, {
          id: cns.id,
          consultationId: cns.id,
          appointmentId: cns.appointment_id || null,
          token: '#—',
          patientId: cns.patient_id || cns.patient_uhid || '',
          patientName: cns.patient_name || 'Patient',
          patientPhone: cns.patient_phone || '',
          patientAge: cns.patient_age || '',
          patientAgeMonths: cns.patient_age_months ?? null,
          patientGender: cns.patient_gender || '',
          doctorId: cns.doctor_id || doc.id || '',
          doctorName: cns.doctor_name || doc.name || 'Doctor',
          doctorSpecialty: doc.specialization || 'General OPD',
          doctorRoom: doc.room || 'OPD Cabin',
          date: cns.created_at ? (() => { try { return new Date(cns.created_at).toISOString().slice(0, 10); } catch { return ''; } })() : '',
          time: cns.created_at ? (() => { try { return new Date(cns.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }); } catch { return 'OPD'; } })() : 'OPD',
          status: cns.status === 'completed' ? 'Completed' : 'Draft',
          complaints: cns.chief_complaints || 'OPD Consultation',
          diagnosis: primaryDiag,
          prescriptionsCount: rxCount,
          appointmentObj: null,
          consultationObj: cns,
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '');
      const tA = parseInt(String(a.token || '').replace(/\D/g, '')) || 0;
      const tB = parseInt(String(b.token || '').replace(/\D/g, '')) || 0;
      return tA - tB;
    });
  }, [allAppointments, allConsultationsDb, allDoctors]);

  const filteredConsultationsTable = useMemo(() => {
    return allConsultationsCombined.filter((item) => {
      if (
        tableDoctorFilter !== 'ALL' &&
        item.doctorId !== tableDoctorFilter &&
        !(item.doctorName || '').toLowerCase().includes((tableDoctorFilter || '').toLowerCase())
      ) {
        return false;
      }
      if (tableStatusFilter !== 'ALL') {
        if (tableStatusFilter === 'Scheduled' && item.status !== 'Scheduled') return false;
        if (tableStatusFilter === 'In Consultation' && item.status !== 'In Consultation') return false;
        if (tableStatusFilter === 'Completed' && item.status !== 'Completed') return false;
      }
      if (tableSearch.trim()) {
        const q = tableSearch.trim().toLowerCase();
        const pName = (item.patientName || '').toLowerCase();
        const pId = (item.patientId || '').toLowerCase();
        const dName = (item.doctorName || '').toLowerCase();
        const tok = (item.token || '').toLowerCase();
        const phone = (item.patientPhone || '').toLowerCase();
        const diag = (item.diagnosis || '').toLowerCase();
        if (
          !pName.includes(q) &&
          !pId.includes(q) &&
          !dName.includes(q) &&
          !tok.includes(q) &&
          !phone.includes(q) &&
          !diag.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [allConsultationsCombined, tableDoctorFilter, tableStatusFilter, tableSearch]);

  const handleOpenConsultationFromTable = async (row) => {
    let targetApt = row.appointmentObj;
    if (!targetApt) {
      targetApt = (allAppointments || []).find((a) => a.id === row.appointmentId || a.id === row.id) || {
        id: row.id,
        patient_id: row.patientId,
        patient_name: row.patientName,
        patient_phone: row.patientPhone,
        doctor_id: row.doctorId,
        doctor_name: row.doctorName,
        status: row.status,
        token: row.token,
      };
    }
    await selectAppointmentFromQueue(targetApt);
    const isDoc =
      (currentUser?.role || '').toLowerCase() === 'doctor' ||
      (currentUser?.role_name || '').toLowerCase() === 'doctor' ||
      Boolean(currentUser?.doctor_id);

    if (!isDoc && row.doctorId) {
      let doc = (allDoctors || []).find((d) => d.id === row.doctorId);
      try {
        const freshDoc = await getDoctorById(row.doctorId);
        if (freshDoc) doc = freshDoc;
      } catch (_) {}
      if (doc) {
        setConsultingDoctor(doc);
        setSelectedDoctorId(doc.id);
      }
    }
    setViewMode('console');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrintFromTable = (row) => {
    if (row.consultationObj) {
      setConsultationId(row.consultationObj.id);
      setTablePrintConsultation(row.consultationObj);
      const matchedDoc = (allDoctors || []).find((d) => d.id === row.doctorId || d.name === row.doctorName);
      // The print dialog reads the doctor (letterhead, qualifications) by the record's doctor_id itself.
      setTablePrintDoctor(matchedDoc || { id: row.doctorId, name: row.doctorName });
      const matchedPt = (patientsDb || []).find((p) => p.id === row.patientId || p.name === row.patientName);
      setTablePrintPatient(matchedPt || { id: row.patientId, name: row.patientName, mobile: row.patientPhone });
      setIsPrintModalOpen(true);
    } else {
      showToast('No prescription finalized for this consultation.', 'error');
    }
  };

  const handleHistoryFromTable = async (row) => {
    if (row.patientId) {
      try {
        const hist = await getPatientConsultationHistory(row.patientId);
        setHistoryList(hist || []);
      } catch (e) {
        console.warn('Failed to load history:', e);
      }
      setPatient({ id: row.patientId, name: row.patientName });
      setIsHistoryDrawerOpen(true);
    }
  };

  return (
    <DashboardLayout
      title="Digital OPD Consultation"
      subtitle="Complete clinical triage, electronic prescription and follow-up from a single screen."
      backUrl="/dashboard"
    >
      {/* Toast Alert */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 p-4 rounded-xl shadow-xl border text-xs font-bold flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 duration-200 ${
            toast.type === 'error'
              ? 'bg-rose-50 text-rose-900 border-rose-300'
              : 'bg-emerald-50 text-emerald-900 border-emerald-300'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 stroke-[2.5]" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 stroke-[2.5]" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {isLoading && !patient && !appointment ? (
        <div className="py-24 text-center flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 border-3 border-[#087E80] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-bold text-black">Loading patient consultation console...</p>
        </div>
      ) : (
        <div className="space-y-4 pb-28 sm:pb-24">
          {/* Top Bar: View Mode Switcher (Consultation Table vs Clinical Console) */}
          <div className="bg-white rounded-2xl border border-slate-300 p-3 sm:p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="w-full md:w-auto overflow-x-auto no-scrollbar">
              <div className="inline-flex min-w-max p-1 bg-slate-100 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-black transition-all cursor-pointer whitespace-nowrap ${
                    viewMode === 'table'
                      ? 'bg-white text-[#087E80] shadow-xs'
                      : 'text-slate-600 hover:text-black'
                  }`}
                >
                  <Users className="w-4 h-4 stroke-[2.5]" />
                  <span>Consultation Table (All Doctors)</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-teal-100 text-[#087E80]">
                    {allConsultationsCombined.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('console')}
                  className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-black transition-all cursor-pointer whitespace-nowrap ${
                    viewMode === 'console'
                      ? 'bg-white text-[#087E80] shadow-xs'
                      : 'text-slate-600 hover:text-black'
                  }`}
                >
                  <Stethoscope className="w-4 h-4 stroke-[2.5]" />
                  <span>Clinical Examination Console</span>
                  {patient && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-800 truncate max-w-[140px]">
                      {patient.name}
                    </span>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end md:self-auto">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const [apts, docs, cns] = await Promise.all([
                      getAppointments(),
                      getDoctors(),
                      getConsultations({ doctor_id: 'ALL' }).catch(() => []),
                    ]);
                    setAllAppointments(apts || []);
                    setAllDoctors(docs || []);
                    setAllConsultationsDb(cns || []);
                    if (consultingDoctor?.id) {
                      await loadTodayQueueForDoctor(consultingDoctor.id);
                    }
                    showToast('Consultations refreshed', 'success');
                  } catch (e) {
                    showToast('Failed to refresh data', 'error');
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer transition-all shadow-2xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* VIEW 1: CONSULTATION TABLE (ALL DOCTORS) */}
          {viewMode === 'table' && (
            <div className="space-y-4">
              {/* Summary KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white rounded-2xl border border-slate-300 p-4 shadow-sm flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-700">Total Consultations</div>
                    <div className="text-2xl font-black text-black mt-1">{allConsultationsCombined.length}</div>
                    <div className="text-[11px] text-slate-700 font-medium mt-0.5">Across all doctors</div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                    <Users className="w-5 h-5 stroke-[2.5]" />
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-300 p-4 shadow-sm flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-700">Waiting / Scheduled</div>
                    <div className="text-2xl font-black text-amber-600 mt-1">
                      {allConsultationsCombined.filter((c) => c.status === 'Scheduled').length}
                    </div>
                    <div className="text-[11px] text-slate-700 font-medium mt-0.5">In OPD queue</div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                    <Clock className="w-5 h-5 stroke-[2.5]" />
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-300 p-4 shadow-sm flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-700">In Consultation</div>
                    <div className="text-2xl font-black text-sky-600 mt-1">
                      {allConsultationsCombined.filter((c) => c.status === 'In Consultation').length}
                    </div>
                    <div className="text-[11px] text-slate-700 font-medium mt-0.5">Currently inside cabin</div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
                    <Activity className="w-5 h-5 stroke-[2.5]" />
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-300 p-4 shadow-sm flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-700">Completed</div>
                    <div className="text-2xl font-black text-emerald-600 mt-1">
                      {allConsultationsCombined.filter((c) => c.status === 'Completed').length}
                    </div>
                    <div className="text-[11px] text-slate-700 font-medium mt-0.5">Rx generated</div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                    <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                  </div>
                </div>
              </div>

              {/* Toolbar: Doctor Filter, Status Pills, Search Bar */}
              <div className="bg-white rounded-2xl border border-slate-300 p-4 shadow-sm space-y-3">
                <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                  {/* Doctor Selector */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-xl px-3 py-2">
                      <Stethoscope className="w-4 h-4 text-[#087E80] shrink-0" />
                      <span className="text-xs font-black text-slate-700">Doctor:</span>
                      <select
                        value={tableDoctorFilter}
                        onChange={(e) => setTableDoctorFilter(e.target.value)}
                        className="text-xs font-bold bg-transparent text-black border-none focus:outline-none cursor-pointer"
                      >
                        <option value="ALL">All Doctors ({allConsultationsCombined.length})</option>
                        {allDoctors.map((doc) => {
                          const count = allConsultationsCombined.filter(
                            (c) => c.doctorId === doc.id || (c.doctorName || '').toLowerCase().includes((doc.name || '').toLowerCase())
                          ).length;
                          return (
                            <option key={doc.id} value={doc.id}>
                              {doc.name} ({count})
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    {/* Status Filter Buttons */}
                    <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200">
                      {[
                        { key: 'ALL', label: 'All Status' },
                        { key: 'Scheduled', label: 'Waiting' },
                        { key: 'In Consultation', label: 'In Progress' },
                        { key: 'Completed', label: 'Completed' },
                      ].map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setTableStatusFilter(tab.key)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            tableStatusFilter === tab.key
                              ? 'bg-white text-black font-black shadow-2xs'
                              : 'text-slate-600 hover:text-black'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Search Filter */}
                  <div className="relative min-w-[260px] max-w-md">
                    <Search className="w-4 h-4 text-slate-700 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search patient, UHID, phone, doctor, token..."
                      value={tableSearch}
                      onChange={(e) => setTableSearch(e.target.value)}
                      className="w-full pl-9 pr-8 py-2 text-xs font-bold rounded-xl border border-slate-300 focus:outline-none focus:border-[#087E80] bg-slate-50 focus:bg-white transition-all text-black placeholder:text-slate-700"
                    />
                    {tableSearch && (
                      <button
                        type="button"
                        onClick={() => setTableSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-700 hover:text-black text-xs font-black cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Consultation Table */}
              <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-black">
                      Doctor Consultations Table
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-xs font-black bg-teal-100 text-[#087E80]">
                      {filteredConsultationsTable.length} consultations
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-700">
                    Showing all registered doctor consultations
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/50 text-[11px] font-black uppercase tracking-wider text-slate-700">
                        <th className="py-3 px-4">Token / Time</th>
                        <th className="py-3 px-4">Patient Information</th>
                        <th className="py-3 px-4">Consulting Doctor</th>
                        <th className="py-3 px-4">Chief Complaint / OPD</th>
                        <th className="py-3 px-4">Clinical Diagnosis & Rx</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredConsultationsTable.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-slate-700">
                            <FileText className="w-10 h-10 mx-auto text-slate-400 stroke-1 mb-2" />
                            <p className="font-black text-sm text-black">No doctor consultations found</p>
                            <p className="text-xs text-slate-700 mt-1">
                              {tableSearch || tableDoctorFilter !== 'ALL' || tableStatusFilter !== 'ALL'
                                ? 'Try clearing your search or changing the filter options.'
                                : 'No consultations have been booked yet.'}
                            </p>
                            {(tableSearch || tableDoctorFilter !== 'ALL' || tableStatusFilter !== 'ALL') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setTableDoctorFilter('ALL');
                                  setTableStatusFilter('ALL');
                                  setTableSearch('');
                                }}
                                className="mt-3 inline-block px-3 py-1.5 rounded-lg bg-teal-50 text-[#087E80] text-xs font-black border border-teal-200 cursor-pointer hover:bg-teal-100 transition-all"
                              >
                                Reset all filters
                              </button>
                            )}
                          </td>
                        </tr>
                      ) : (
                        filteredConsultationsTable.map((item) => {
                          const isDone = item.status === 'Completed';
                          const isInProgress = item.status === 'In Consultation';
                          const isWaiting = item.status === 'Scheduled';

                          return (
                            <tr
                              key={item.id}
                              className="hover:bg-slate-50/80 transition-colors"
                            >
                              {/* Token & Time */}
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-black bg-teal-50 text-[#087E80] border border-teal-200">
                                    {item.token}
                                  </span>
                                  <div>
                                    <div className="font-black text-slate-900">{item.time || '10:00 AM'}</div>
                                    <div className="text-[11px] text-slate-700 font-bold">{item.date || 'Today'}</div>
                                  </div>
                                </div>
                              </td>

                              {/* Patient Information */}
                              <td className="py-3.5 px-4">
                                <div className="font-black text-sm text-black">{item.patientName}</div>
                                <div className="flex items-center gap-1.5 text-xs text-slate-700 font-mono mt-0.5">
                                  <span className="bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 font-bold">
                                    {item.patientId || 'UHID-NA'}
                                  </span>
                                  {(item.patientGender || item.patientAge || item.patientAgeMonths != null) && (
                                    <>
                                      <span>·</span>
                                      <span className="font-sans font-medium">
                                        {item.patientGender} {item.patientAgeMonths != null ? `/ ${formatAge(item.patientAge, item.patientAgeMonths)}` : item.patientAge ? `/ ${item.patientAge}y` : ''}
                                      </span>
                                    </>
                                  )}
                                </div>
                                {item.patientPhone && (
                                  <div className="text-[11px] text-slate-700 font-bold mt-0.5 flex items-center gap-1">
                                    <Phone className="w-3 h-3 text-slate-600" />
                                    <span>{item.patientPhone}</span>
                                  </div>
                                )}
                              </td>

                              {/* Consulting Doctor */}
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-2">
                                  <div className="w-7 h-7 rounded-lg bg-teal-100 text-[#087E80] flex items-center justify-center text-xs font-black shrink-0">
                                    <Stethoscope className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <div className="font-black text-slate-900">{item.doctorName}</div>
                                    <div className="text-[11px] text-slate-700 font-medium">
                                      {item.doctorSpecialty} · <span className="font-mono text-slate-800 font-bold">{item.doctorRoom}</span>
                                    </div>
                                  </div>
                                </div>
                              </td>

                              {/* Chief Complaint */}
                              <td className="py-3.5 px-4 max-w-[200px]">
                                <div className="font-bold text-slate-900 text-xs line-clamp-2">
                                  {item.complaints || 'General OPD Examination'}
                                </div>
                              </td>

                              {/* Diagnosis & Rx */}
                              <td className="py-3.5 px-4 max-w-[220px]">
                                {item.diagnosis ? (
                                  <div className="inline-block px-2 py-0.5 rounded bg-teal-50 border border-teal-200 text-[#087E80] text-xs font-black truncate max-w-[200px]">
                                    {item.diagnosis}
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-slate-700 italic">No diagnosis recorded</span>
                                )}
                                {item.prescriptionsCount > 0 && (
                                  <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-800 mt-1">
                                    <Pill className="w-3 h-3 text-emerald-600 shrink-0" />
                                    <span>{item.prescriptionsCount} medicines prescribed</span>
                                  </div>
                                )}
                              </td>

                              {/* Status Badge */}
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                {isDone && (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black bg-emerald-50 text-emerald-800 border border-emerald-300">
                                    <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
                                    <span>Completed</span>
                                  </span>
                                )}
                                {isInProgress && (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black bg-sky-50 text-sky-800 border border-sky-300">
                                    <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
                                    <span>In Consultation</span>
                                  </span>
                                )}
                                {isWaiting && (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black bg-amber-50 text-amber-900 border border-amber-300">
                                    <Clock className="w-3.5 h-3.5 stroke-[2.5]" />
                                    <span>Waiting</span>
                                  </span>
                                )}
                                {!isDone && !isInProgress && !isWaiting && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-slate-100 text-slate-800 border border-slate-300">
                                    <span>{item.status || 'Active'}</span>
                                  </span>
                                )}
                              </td>

                              {/* Actions */}
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5 justify-end">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenConsultationFromTable(item)}
                                    className="px-3 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white text-xs font-black flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                                    title="Open consultation console"
                                  >
                                    <Stethoscope className="w-3.5 h-3.5 stroke-[2.5]" />
                                    <span>Consult</span>
                                  </button>

                                  {isDone && (
                                    <button
                                      type="button"
                                      onClick={() => handlePrintFromTable(item)}
                                      className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 transition-all cursor-pointer"
                                      title="Print prescription"
                                    >
                                      <Printer className="w-4 h-4 stroke-[2]" />
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => handleHistoryFromTable(item)}
                                    className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 transition-all cursor-pointer"
                                    title="View patient history"
                                  >
                                    <History className="w-4 h-4 stroke-[2]" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2: CLINICAL EXAMINATION CONSOLE */}
          {viewMode === 'console' && (
            <div className="space-y-4">
              {/* Clinical Console Back Banner */}
              <div className="bg-teal-50 border border-teal-200 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-teal-300 text-[#087E80] text-xs font-black hover:bg-teal-100/50 transition-all cursor-pointer shadow-2xs"
                >
                  <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
                  <span>Back to Consultation Table</span>
                </button>
                <div className="flex items-center gap-2 text-xs font-bold text-teal-950 flex-wrap">
                  <span>Current Patient:</span>
                  <span className="font-black bg-white px-2.5 py-1 rounded-lg border border-teal-200 text-black">
                    {patient?.name || 'No Patient Selected'}
                  </span>
                  <span className="font-mono text-xs bg-teal-100 text-[#087E80] px-2 py-0.5 rounded font-black">
                    {patient?.id || appointment?.patient_id || 'UHID-NA'}
                  </span>
                </div>
              </div>

              {/* ========================================================================= */}
              {/* SECTION 0 – TODAY'S PATIENT QUEUE (ORDERED BY REGISTERED TOKEN NUMBER)   */}
              {/* ========================================================================= */}
              <div className="bg-white rounded-2xl border border-slate-300 p-4 sm:p-5 shadow-sm space-y-3.5">
            {/* Top Bar: Doctor Title, Live Roster, Date & Queue Stats */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-teal-100 border border-teal-300 flex items-center justify-center text-[#087E80] shrink-0 shadow-2xs">
                  <Activity className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base sm:text-lg font-black text-black">
                      Today&apos;s OPD Consultation Queue
                    </h2>
                    <span className="text-xs font-black bg-teal-50 text-teal-900 border border-teal-200 px-2.5 py-0.5 rounded-full">
                      {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800 mt-0.5 flex-wrap">
                    <span>
                      Consulting: <strong className="text-black font-black">{consultingDoctor?.name || 'Dr. Clinician'}</strong>
                    </span>
                    <span>·</span>
                    <span className="bg-slate-100 text-slate-900 px-2 py-0.5 rounded font-mono text-[11px] font-extrabold border border-slate-200">
                      {consultingDoctor?.room || 'OPD Cabin'}
                    </span>
                    <span>·</span>
                    <span className="text-slate-700">
                      {consultingDoctor?.specialization || 'General Medicine'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Doctor switcher (for admin) & Quick Actions */}
              <div className="flex items-center gap-2 flex-wrap self-start md:self-auto shrink-0">
                {/* Doctor Switcher for Admins */}
                {allDoctors.length > 1 && (currentUser?.is_super_admin || (currentUser?.role || '').toLowerCase() === 'super_admin' || (currentUser?.role || '').toLowerCase() === 'clinic_admin') && (
                  <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5">
                    <span className="text-[11px] font-black text-slate-700">Doctor:</span>
                    <select
                      value={selectedDoctorId || ''}
                      onChange={(e) => handleDoctorChange(e.target.value)}
                      className="text-xs font-bold bg-transparent text-black border-none focus:outline-none cursor-pointer"
                    >
                      {allDoctors.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {doc.name} ({doc.room || doc.specialization})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Queue Summary Badges */}
                <div className="hidden lg:flex items-center gap-2 text-xs font-bold">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-900 border border-slate-200">
                    Total: <strong className="text-black font-black">{todayQueue.length}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-950 border border-amber-300">
                    Waiting: <strong className="text-amber-900 font-black">{todayQueue.filter((a) => a.status === 'Scheduled').length}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-950 border border-emerald-300">
                    Done: <strong className="text-emerald-900 font-black">{todayQueue.filter((a) => a.status === 'Completed').length}</strong>
                  </span>
                </div>

                {/* Refresh Queue Button */}
                <button
                  type="button"
                  onClick={() => consultingDoctor?.id && loadTodayQueueForDoctor(consultingDoctor.id)}
                  disabled={queueLoading}
                  className="p-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black transition-colors cursor-pointer disabled:opacity-50"
                  title="Refresh Today's Queue"
                >
                  <RefreshCw className={`w-4 h-4 stroke-[2.5] ${queueLoading ? 'animate-spin text-[#087E80]' : ''}`} />
                </button>

                {/* Change or Add Patient Action */}
                <button
                  type="button"
                  onClick={() => {
                    setModalInitialTab(patient ? 'search' : 'add');
                    setIsChangePatientModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                  title="Search or add a patient for consultation"
                >
                  {patient ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Change Patient</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5 stroke-[2.5] text-[#087E80]" />
                      <span>+ Add / Select Patient</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Tokens Queue Grid / Row */}
            {queueLoading ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs font-bold text-slate-800">
                <div className="w-5 h-5 border-2 border-[#087E80] border-t-transparent rounded-full animate-spin" />
                <span>Refreshing today&apos;s token queue...</span>
              </div>
            ) : todayQueue.length === 0 ? (
              <div className="py-6 px-4 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center space-y-2">
                <p className="text-xs font-bold text-slate-800">
                  No appointments registered for today for {consultingDoctor?.name || 'this doctor'}.
                </p>
                <p className="text-[11px] text-slate-600">
                  You can consult walk-in patients or search the full patient directory using the buttons below.
                </p>
                <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setModalInitialTab('add');
                      setIsChangePatientModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#087E80] hover:bg-teal-700 text-white text-xs font-black transition cursor-pointer shadow-xs"
                  >
                    <UserPlus className="w-3.5 h-3.5 stroke-[3]" />
                    <span>+ Add &amp; Consult New Patient</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModalInitialTab('search');
                      setIsChangePatientModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs font-black transition cursor-pointer shadow-2xs"
                  >
                    <Search className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Search Patient Directory</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                  <span className="flex items-center gap-1.5 font-black text-black">
                    <span>Registered Tokens for Today ({todayQueue.length})</span>
                    <span className="text-[11px] text-slate-600 font-normal">
                      · Click any token card to switch consultation to that patient
                    </span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!hasPrevToken}
                      onClick={goToPrevToken}
                      className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-black hover:bg-slate-100 text-xs font-extrabold disabled:opacity-40 cursor-pointer flex items-center gap-1"
                      title="Previous Token in Queue"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      disabled={!hasNextToken}
                      onClick={goToNextToken}
                      className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-black hover:bg-slate-100 text-xs font-extrabold disabled:opacity-40 cursor-pointer flex items-center gap-1"
                      title="Next Token in Queue"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
                    </button>
                  </div>
                </div>

                {/* Horizontal Token Cards Scrollable List */}
                <div className="flex items-stretch gap-3 overflow-x-auto pb-2 pt-1 scrollbar-thin">
                  {todayQueue.map((aptItem, idx) => {
                    const isSelected = appointment?.id === aptItem.id;
                    const tokenLabel = aptItem.token?.startsWith('#')
                      ? aptItem.token
                      : `#${aptItem.serial_no || idx + 1}`;
                    const isCompleted = aptItem.status === 'Completed';
                    const isInConsultation = aptItem.status === 'In Consultation';

                    return (
                      <div
                        key={aptItem.id}
                        onClick={() => selectAppointmentFromQueue(aptItem)}
                        className={`min-w-[210px] sm:min-w-[230px] rounded-xl border p-3 transition-all cursor-pointer flex flex-col justify-between shrink-0 ${
                          isSelected
                            ? 'bg-teal-50/90 border-[#087E80] ring-2 ring-[#087E80] shadow-sm'
                            : isCompleted
                            ? 'bg-slate-50 border-slate-200 hover:border-slate-300 opacity-80'
                            : isInConsultation
                            ? 'bg-emerald-50/80 border-emerald-400 hover:border-emerald-500'
                            : 'bg-white border-slate-300 hover:border-slate-400 hover:shadow-xs'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1.5 mb-1.5">
                            <span
                              className={`text-xs font-black px-2 py-0.5 rounded-md font-mono ${
                                isSelected
                                  ? 'bg-[#087E80] text-white shadow-2xs'
                                  : isInConsultation
                                  ? 'bg-emerald-600 text-white animate-pulse'
                                  : isCompleted
                                  ? 'bg-slate-300 text-slate-800'
                                  : 'bg-slate-900 text-white'
                              }`}
                            >
                              Token {tokenLabel}
                            </span>

                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                                isCompleted
                                  ? 'bg-slate-200 text-slate-800 border-slate-300'
                                  : isInConsultation
                                  ? 'bg-emerald-100 text-emerald-950 border-emerald-300'
                                  : 'bg-amber-100 text-amber-950 border-amber-300'
                              }`}
                            >
                              {isCompleted ? '✓ Done' : isInConsultation ? 'Active' : 'Waiting'}
                            </span>
                          </div>

                          <div className="font-black text-black text-sm truncate leading-tight mt-1" title={aptItem.patient_name}>
                            {aptItem.patient_name}
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-slate-700 font-bold mt-1">
                            <span className="font-mono text-slate-900">{aptItem.patient_id || 'UHID'}</span>
                            <span>·</span>
                            <span className="flex items-center gap-0.5">
                              <Clock className="w-3 h-3 text-slate-500" />
                              <span>{aptItem.start_time || aptItem.time || 'OPD'}</span>
                            </span>
                          </div>
                        </div>

                        <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex items-center justify-between text-[11px]">
                          {isSelected ? (
                            <span className="text-[#087E80] font-black flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-[#087E80] animate-ping" />
                              <span>Active</span>
                            </span>
                          ) : (
                            <span className="text-slate-500 font-bold hover:text-black">
                              Click to switch
                            </span>
                          )}

                          {aptItem.status === 'Scheduled' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                selectAppointmentFromQueue(aptItem);
                                handleStartConsultation(aptItem);
                              }}
                              className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black transition cursor-pointer"
                              title="Call in patient and start consultation"
                            >
                              Call In
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* ========================================================================= */}
          {/* SECTION A – STICKY PATIENT INFORMATION HEADER                             */}
          {/* ========================================================================= */}
          <div className="sticky top-16 z-20 bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
            {!patient ? (
              <div className="bg-amber-50/90 border-2 border-dashed border-amber-300 rounded-xl p-4 flex flex-col md:flex-row items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-800 font-bold shrink-0">
                    <UserPlus className="w-5 h-5 stroke-[2.5]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm sm:text-base font-black text-black">
                        No Patient Selected for Consultation
                      </h3>
                      <span className="text-[10px] font-black bg-amber-200 text-amber-900 px-2 py-0.5 rounded border border-amber-300">
                        Awaiting Patient
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 font-medium mt-0.5">
                      Select an existing patient from the directory, or enter a new walk-in patient&apos;s name to begin clinical consultation.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setModalInitialTab('add');
                      setIsChangePatientModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                    title="Register a new walk-in patient and consult immediately"
                  >
                    <UserPlus className="w-3.5 h-3.5 stroke-[3]" />
                    <span>+ Add &amp; Consult New Patient</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModalInitialTab('search');
                      setIsChangePatientModalOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
                    title="Search existing patient directory"
                  >
                    <UserCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Search Patient</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* Patient Basic Identity */}
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-300 text-[#087E80] font-black text-base flex items-center justify-center shrink-0 shadow-2xs">
                    {(patient?.name || 'PT').slice(0, 2).toUpperCase()}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base sm:text-lg font-black text-black leading-tight truncate">
                        {patient?.name || 'Patient Name'}
                      </h2>
                      <span className="font-mono text-xs font-black bg-slate-200 text-black px-2 py-0.5 rounded border border-slate-300">
                        {patient?.id || 'UHID-2026-XXXX'}
                      </span>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded border ${
                          consultationStatus === 'completed'
                            ? 'bg-emerald-100 text-emerald-950 border-emerald-300'
                            : 'bg-amber-100 text-amber-950 border-amber-300'
                        }`}
                      >
                        {consultationStatus === 'completed' ? 'Finalized Consultation' : 'In Progress Draft'}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs font-bold text-slate-800 mt-1 flex-wrap">
                      <span>
                        {patient?.age || patient?.ageMonths != null ? formatAge(patient.age, patient.ageMonths, 'Yrs') : '—'} · {patient?.gender || '—'}
                      </span>
                      <span>·</span>
                      <span className="flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-slate-600 inline" />
                        <span>{patient?.mobile || patient?.formatted_mobile || '—'}</span>
                      </span>
                      {patient?.id?.startsWith('UHID-') && (
                        <Link href={`/clients/${encodeURIComponent(patient.id)}`} className="text-[#087E80] underline">
                          Full record
                        </Link>
                      )}
                      <span>·</span>
                      <span className="text-[#087E80] font-extrabold">
                        Token {appointment?.token || (appointment?.serial_no ? '#' + appointment.serial_no : '#1')}
                      </span>
                      <span>·</span>
                      <span>Dr. {consultingDoctor?.name?.replace('Dr. ', '') || 'Clinician'}</span>
                    </div>
                  </div>
                </div>

                {/* Patient Medical Alerts & Quick Actions */}
                <div className="flex items-center gap-2.5 self-start lg:self-auto shrink-0 flex-wrap">
                  {/* Known Allergies Pill */}
                  <div
                    className={`px-3 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1.5 ${
                      patient?.allergies && patient.allergies.toLowerCase() !== 'none'
                        ? 'bg-rose-100 text-rose-950 border-rose-300 animate-pulse'
                        : 'bg-emerald-50 text-emerald-950 border-emerald-300'
                    }`}
                    title={patient?.allergies || 'No known drug allergies reported'}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
                    <span>
                      Allergies: {patient?.allergies && patient.allergies.toLowerCase() !== 'none' ? patient.allergies : 'No Known Allergies'}
                    </span>
                  </div>

                  {/* Call In / Start Consultation Button for Scheduled Patient */}
                  {appointment?.status === 'Scheduled' && (
                    <button
                      type="button"
                      onClick={() => handleStartConsultation(appointment)}
                      className="px-3 py-1.5 rounded-xl border border-emerald-400 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                      title="Call in patient and set status to In Consultation"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Call Patient In</span>
                    </button>
                  )}

                  {/* Change Patient Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setModalInitialTab('search');
                      setIsChangePatientModalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                    title="Switch patient association for this consultation"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-black stroke-[2.5]" />
                    <span>Change Patient</span>
                  </button>

                  {/* Unselect / Clear Patient Button */}
                  <button
                    type="button"
                    onClick={handleClearPatient}
                    className="px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                    title="Unselect current patient"
                  >
                    <UserX className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Unselect</span>
                  </button>

                  {/* Previous History Button */}
                  <button
                    type="button"
                    onClick={() => setIsHistoryDrawerOpen(true)}
                    className="px-3 py-1.5 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-950 text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                    title="View past consultation notes and previous prescriptions"
                  >
                    <History className="w-3.5 h-3.5 text-indigo-700 stroke-[2.5]" />
                    <span>History ({historyList.length})</span>
                  </button>

                  {/* Print Prescription Button */}
                  <button
                    type="button"
                    onClick={() => setIsPrintModalOpen(true)}
                    className="px-3 py-1.5 rounded-xl border border-teal-300 bg-teal-50 hover:bg-teal-100 text-[#087E80] text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                    title="Preview or print official prescription"
                  >
                    <Printer className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span className="hidden sm:inline">Print Prescription</span>
                    <span className="sm:hidden">Print</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {isCompletedConsultation && (
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs font-bold flex items-center gap-2 ${
                isEditingCompleted
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-950'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {isEditingCompleted ? (
                <span>
                  Editing a completed consultation. It stays completed; invoices, payments, dispensed stock and
                  already-booked follow-up appointments are not changed. Give a reason and press Save Changes.
                </span>
              ) : (
                <span>
                  This consultation is finalized and read-only.
                  {canEditCompletedConsultation ? ' Use Edit Consultation to correct it.' : ''}
                </span>
              )}
            </div>
          )}

          {/* Clinical sections: read-only while a completed consultation is not being edited. */}
          <fieldset disabled={clinicalLocked} className="space-y-4 min-w-0 m-0 p-0 border-0">
          {/* ========================================================================= */}
          {/* SECTION B – PATIENT COMPLAINTS                                            */}
          {/* ========================================================================= */}
          <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                  <Activity className="w-4 h-4 stroke-[2.5]" />
                </div>
                <h3 className="text-sm font-black text-black">
                  1. Chief Complaints &amp; Patient Symptoms
                </h3>
              </div>
              <span className="text-[11px] font-bold text-slate-600">
                Symptoms, duration, &amp; patient concerns
              </span>
            </div>

            {/* Quick Symptom Chips */}
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-[11px] font-black text-slate-700 mr-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#087E80]" />
                Quick Select:
              </span>
              {activeQuickComplaints.map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleAddComplaintChip(chip)}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-teal-50 hover:border-teal-300 hover:text-[#087E80] transition-colors cursor-pointer text-slate-800"
                >
                  + {chip}
                </button>
              ))}
              <Link
                href="/profile?tab=quick_select"
                className="text-[10px] font-black text-[#087E80] hover:underline px-2 py-1 ml-1 inline-flex items-center gap-1 bg-teal-50/60 rounded-md border border-teal-200/60"
                title="Customize your personal quick select presets in Doctor Profile"
              >
                <Settings className="w-3 h-3 stroke-[2.2]" />
                Customize
              </Link>
            </div>

            <textarea
              rows={3}
              value={complaints}
              onChange={(e) => setComplaints(e.target.value)}
              placeholder="Enter patient chief complaints, onset, duration, severity, and any associated clinical symptoms..."
              className="w-full px-3.5 py-2.5 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] focus:outline-none placeholder-slate-400"
            />
          </div>

          {/* ========================================================================= */}
          {/* SECTION C – EXAMINATION & CLINICAL FINDINGS (VITALS + SYSTEMIC)           */}
          {/* ========================================================================= */}
          <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
                  <HeartPulse className="w-4 h-4 stroke-[2.5]" />
                </div>
                <h3 className="text-sm font-black text-black">
                  2. Examination, Vitals &amp; Clinical Findings
                </h3>
              </div>
              {appointment?.recorded_by ? (
                <span className="text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-md flex items-center gap-1 self-start sm:self-auto">
                  ✓ Recorded at check-in by: <strong className="text-black font-black">{appointment.recorded_by}</strong>
                </span>
              ) : (
                <span className="text-[11px] font-bold text-slate-600">
                  Key physiological telemetry &amp; physical signs
                </span>
              )}
            </div>

            {/* Vitals Matrix Inputs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  BP (mmHg)
                </label>
                <input
                  type="text"
                  value={vitals.bp || ''}
                  onChange={(e) => handleVitalChange('bp', e.target.value)}
                  placeholder="120/80"
                  className="w-full px-2.5 py-1.5 text-xs font-black text-black border border-slate-300 rounded-lg text-center focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Pulse (bpm)
                </label>
                <input
                  type="text"
                  value={vitals.pulse || ''}
                  onChange={(e) => handleVitalChange('pulse', e.target.value)}
                  placeholder="76"
                  className="w-full px-2.5 py-1.5 text-xs font-black text-black border border-slate-300 rounded-lg text-center focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Temp (°F)
                </label>
                <input
                  type="text"
                  value={vitals.temp || ''}
                  onChange={(e) => handleVitalChange('temp', e.target.value)}
                  placeholder="98.6"
                  className="w-full px-2.5 py-1.5 text-xs font-black text-black border border-slate-300 rounded-lg text-center focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  SpO2 (%)
                </label>
                <input
                  type="text"
                  value={vitals.spo2 || ''}
                  onChange={(e) => handleVitalChange('spo2', e.target.value)}
                  placeholder="99"
                  className="w-full px-2.5 py-1.5 text-xs font-black text-black border border-slate-300 rounded-lg text-center focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Resp (/min)
                </label>
                <input
                  type="text"
                  value={vitals.resp_rate || ''}
                  onChange={(e) => handleVitalChange('resp_rate', e.target.value)}
                  placeholder="16"
                  className="w-full px-2.5 py-1.5 text-xs font-black text-black border border-slate-300 rounded-lg text-center focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Weight (kg)
                </label>
                <input
                  type="text"
                  value={vitals.weight || ''}
                  onChange={(e) => handleVitalChange('weight', e.target.value)}
                  placeholder="68"
                  className="w-full px-2.5 py-1.5 text-xs font-black text-black border border-slate-300 rounded-lg text-center focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Height (cm)
                </label>
                <input
                  type="text"
                  value={vitals.height || ''}
                  onChange={(e) => handleVitalChange('height', e.target.value)}
                  placeholder="172"
                  className="w-full px-2.5 py-1.5 text-xs font-black text-black border border-slate-300 rounded-lg text-center focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  BMI (kg/m²)
                </label>
                <input
                  type="text"
                  readOnly
                  value={vitals.bmi || '—'}
                  placeholder="23.0"
                  className="w-full px-2.5 py-1.5 text-xs font-black text-[#087E80] bg-teal-50 border border-teal-200 rounded-lg text-center cursor-default"
                />
              </div>
            </div>

            {/* General & Systemic Examination */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-black text-black mb-1">
                  General Physical Examination:
                </label>
                <input
                  type="text"
                  value={examination.general || ''}
                  onChange={(e) => setExamination({ ...examination, general: e.target.value })}
                  placeholder="e.g. Conscious, oriented, no pallor, icterus, cyanosis, or pedal edema"
                  className="w-full px-3 py-2 text-xs font-bold text-black border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-black mb-1">
                  Systemic Examination (CVS, RS, P/A, CNS):
                </label>
                <input
                  type="text"
                  value={examination.systemic || ''}
                  onChange={(e) => setExamination({ ...examination, systemic: e.target.value })}
                  placeholder="e.g. RS: Clear vesicular breath sounds. CVS: S1 S2 heard, no murmurs"
                  className="w-full px-3 py-2 text-xs font-bold text-black border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* SECTION D – 3. INVESTIGATION & LABORATORY REPORTS (AUTOCOMPLETE & MULTI-SELECT) */}
          {/* ========================================================================= */}
          <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm space-y-3">
            <div
              className="flex items-center justify-between cursor-pointer select-none"
              onClick={() => setShowInvestigations(!showInvestigations)}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shrink-0">
                  <FlaskConical className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-black">
                      3. Investigation &amp; Laboratory Reports
                    </h3>
                    {selectedLabTests.length > 0 && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                        {selectedLabTests.length} {selectedLabTests.length === 1 ? 'Test' : 'Tests'} Selected
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-bold text-slate-600 block">
                    Type to search &amp; select multiple laboratory tests from the clinic catalog, or enter clinical imaging notes.
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="text-xs font-bold text-[#087E80] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>{showInvestigations ? 'Hide' : selectedLabTests.length > 0 ? `View Tests (${selectedLabTests.length})` : 'Add Investigation'}</span>
                {showInvestigations ? (
                  <ChevronUp className="w-4 h-4 stroke-[2.5]" />
                ) : (
                  <ChevronDown className="w-4 h-4 stroke-[2.5]" />
                )}
              </button>
            </div>

            {showInvestigations && (
              <div className="pt-2 space-y-3 border-t border-slate-200/80 animate-in fade-in duration-150">
                {/* Quick 1-Click Popular Tests Chips */}
                {popularLabTests.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-black text-slate-700 mr-1 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                      Quick Tests:
                    </span>
                    {popularLabTests.map((test) => {
                      const isAdded = selectedLabTests.some(
                        (t) => (t.id && t.id === test.id) || (t.test_code && t.test_code === test.test_code)
                      );
                      return (
                        <button
                          key={test.id}
                          type="button"
                          onClick={() => {
                            if (isAdded) {
                              const idx = selectedLabTests.findIndex(
                                (t) => (t.id && t.id === test.id) || (t.test_code && t.test_code === test.test_code)
                              );
                              if (idx !== -1) handleRemoveLabTest(idx);
                            } else {
                              handleAddLabTest(test);
                            }
                          }}
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                            isAdded
                              ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
                              : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700'
                          }`}
                          title={`${test.test_name} · ₹${test.price}`}
                        >
                          {isAdded ? <Check className="w-3 h-3 stroke-[3]" /> : <Plus className="w-3 h-3 stroke-[2.5]" />}
                          <span>{test.test_name.length > 26 ? test.test_name.slice(0, 26) + '...' : test.test_name}</span>
                          {test.price > 0 && <span className="opacity-75 font-mono text-[10px]">₹{test.price}</span>}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Live Autocomplete Typeahead Search Input */}
                <div className="relative" ref={labSearchRef}>
                  <div className="relative flex items-center">
                    <Search className="w-4 h-4 absolute left-3.5 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      value={labSearchQuery}
                      onChange={(e) => {
                        setLabSearchQuery(e.target.value);
                        setIsLabDropdownOpen(true);
                      }}
                      onFocus={() => setIsLabDropdownOpen(true)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (filteredLabTests.length > 0) {
                            handleAddLabTest(filteredLabTests[0]);
                          } else if (labSearchQuery.trim()) {
                            handleAddCustomLabTest(labSearchQuery);
                          }
                        } else if (e.key === 'Escape') {
                          setIsLabDropdownOpen(false);
                        }
                      }}
                      placeholder="Type test name or code (e.g., CBC, Thyroid, Lipid, Vitamin D, HbA1c, LFT)..."
                      className="w-full pl-10 pr-9 py-2.5 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 focus:outline-none placeholder-slate-400 bg-white shadow-2xs"
                    />
                    {labSearchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setLabSearchQuery('');
                          setIsLabDropdownOpen(false);
                        }}
                        className="absolute right-3 p-1 rounded-full text-slate-400 hover:text-black hover:bg-slate-100 cursor-pointer"
                        title="Clear search"
                      >
                        <X className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                    )}
                  </div>

                  {/* Autocomplete Dropdown List */}
                  {isLabDropdownOpen && labSearchQuery.trim().length > 0 && (
                    <div className="absolute z-30 left-0 right-0 mt-1.5 bg-white border border-slate-300 rounded-xl shadow-xl max-h-72 overflow-y-auto divide-y divide-slate-100">
                      <div className="px-3.5 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] font-black text-slate-600">
                        <span>Matching Diagnostic Tests ({filteredLabTests.length})</span>
                        <span className="text-[10px] font-normal text-slate-500">Click test to add · Multiple can be selected</span>
                      </div>

                      {filteredLabTests.length === 0 ? (
                        <div className="p-4 text-center space-y-2">
                          <p className="text-xs font-bold text-slate-600">
                            No catalogue tests found matching &quot;<span className="text-black">{labSearchQuery}</span>&quot;
                          </p>
                          <button
                            type="button"
                            onClick={() => handleAddCustomLabTest(labSearchQuery)}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                          >
                            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>Add as Custom Investigation: &quot;{labSearchQuery}&quot;</span>
                          </button>
                        </div>
                      ) : (
                        filteredLabTests.map((test) => {
                          const isSelected = selectedLabTests.some(
                            (t) => (t.id && t.id === test.id) || (t.test_code && t.test_code === test.test_code) || t.test_name?.toLowerCase() === test.test_name?.toLowerCase()
                          );
                          return (
                            <div
                              key={test.id}
                              onClick={() => handleAddLabTest(test)}
                              className={`px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                                isSelected ? 'bg-blue-50/70 hover:bg-blue-100/60' : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-black text-black">
                                    {test.test_name}
                                  </span>
                                  {test.test_code && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                      {test.test_code}
                                    </span>
                                  )}
                                  {test.category && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                      {test.category}
                                    </span>
                                  )}
                                  {test.fasting_required && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
                                      Fasting Req.
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-bold text-slate-500 mt-0.5 flex items-center gap-2">
                                  {test.sample_type && <span>Sample: {test.sample_type}</span>}
                                  {test.turnaround_time && <span>· TAT: {test.turnaround_time}</span>}
                                </div>
                              </div>

                              <div className="flex items-center gap-2.5 shrink-0">
                                {test.price > 0 && (
                                  <div className="text-right">
                                    <span className="text-xs font-black text-emerald-800 block">
                                      ₹{test.price}
                                    </span>
                                    {test.mrp > test.price && (
                                      <span className="text-[10px] text-slate-400 line-through block font-mono">
                                        ₹{test.mrp}
                                      </span>
                                    )}
                                  </div>
                                )}

                                <button
                                  type="button"
                                  className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 transition cursor-pointer ${
                                    isSelected
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-600 hover:text-white'
                                  }`}
                                >
                                  {isSelected ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                      <span>Added</span>
                                    </>
                                  ) : (
                                    <>
                                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                                      <span>Add</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {/* Selected Tests Display (Interactive Chips/Badges) */}
                {selectedLabTests.length > 0 && (
                  <div className="p-3 bg-gradient-to-br from-blue-50/50 to-slate-50 border border-blue-200/90 rounded-xl space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-black text-black flex items-center gap-1.5">
                        <FlaskConical className="w-3.5 h-3.5 text-blue-700" />
                        <span>Selected Tests for Investigation ({selectedLabTests.length}):</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-emerald-800 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                          Total Est: ₹{selectedLabTests.reduce((acc, t) => acc + (Number(t.price) || 0), 0)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedLabTests([]);
                            syncInvestigationsText([], investigationNotes);
                          }}
                          className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                        >
                          Clear All
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {selectedLabTests.map((t, idx) => (
                        <div
                          key={t.id || idx}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-blue-300 text-xs font-bold text-black shadow-2xs group hover:border-blue-400 transition"
                        >
                          {t.test_code && t.test_code !== 'CUSTOM' && (
                            <span className="text-[10px] font-mono font-black text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                              {t.test_code}
                            </span>
                          )}
                          <span>{t.test_name}</span>
                          {t.price > 0 && (
                            <span className="text-[10px] font-extrabold text-emerald-700 font-mono">
                              ₹{t.price}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveLabTest(idx)}
                            className="w-4 h-4 rounded-full hover:bg-red-50 text-slate-400 hover:text-red-700 inline-flex items-center justify-center cursor-pointer transition text-xs font-black ml-0.5"
                            title="Remove test"
                          >
                            <X className="w-3 h-3 stroke-[2.5]" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Additional Clinical Notes / Radiology */}
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-700 block">
                    Additional Clinical Notes / Radiology (X-Ray, Ultrasound, ECG, CT/MRI):
                  </label>
                  <textarea
                    rows={2}
                    value={investigationNotes}
                    onChange={(e) => handleNotesChange(e.target.value)}
                    placeholder="Enter imaging notes, ultrasound report, X-Ray chest findings, or special patient instructions..."
                    className="w-full px-3.5 py-2 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 focus:outline-none placeholder-slate-400 bg-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* ========================================================================= */}
          {/* SECTION E – DIAGNOSIS                                                      */}
          {/* ========================================================================= */}
          <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
                  <Stethoscope className="w-4 h-4 stroke-[2.5]" />
                </div>
                <h3 className="text-sm font-black text-black">
                  4. Clinical Diagnosis
                </h3>
              </div>
              <span className="text-[11px] font-bold text-slate-600">
                Primary clinical condition
              </span>
            </div>

            <div>
              <label className="block text-xs font-black text-black mb-1">
                Clinical Diagnosis <span className="text-rose-600">*</span>:
              </label>
              <input
                type="text"
                value={diagnosisPrimary}
                onChange={(e) => setDiagnosisPrimary(e.target.value)}
                placeholder="e.g. Acute Viral Upper Respiratory Infection, Allergic Bronchitis"
                className="w-full px-3.5 py-2 text-xs font-black text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] focus:outline-none"
              />
            </div>
          </div>

          {/* ========================================================================= */}
          {/* SECTION F – TREATMENT & E-PRESCRIPTION (MEDICINES TABLE)                   */}
          {/* ========================================================================= */}
          <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                  <Pill className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-black flex items-center gap-2">
                    <span>5. Treatment &amp; E-Prescription</span>
                    <span className="text-xs font-serif font-black text-[#087E80] px-1.5 py-0.2 bg-teal-50 rounded border border-teal-200">
                      ℞
                    </span>
                  </h3>
                  <span className="text-[11px] font-bold text-slate-600">
                    Select drugs from pharmacy catalog with dosage, frequency, and duration
                  </span>
                </div>
              </div>

              <div className="text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-300 px-2.5 py-1 rounded-lg">
                ℹ Prescriptions queue to Pharmacy POS. Stock is deducted only when dispensed.
              </div>
            </div>

            {/* Medicine Quick Search & Autocomplete Bar */}
            <div className="relative">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-slate-500 stroke-[2.5]" />
                  <input
                    type="text"
                    value={medSearchQuery}
                    onChange={(e) => {
                      setMedSearchQuery(e.target.value);
                      setIsMedDropdownOpen(true);
                    }}
                    onFocus={() => setIsMedDropdownOpen(true)}
                    placeholder="Search medicine database by brand name (e.g. Paracetamol, Amoxicillin, Cetirizine)..."
                    className="w-full pl-10 pr-4 py-2 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleAddNewCustomMedicine}
                  className="px-3.5 py-2 bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-black rounded-xl shadow-2xs flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>+ Add Custom Drug</span>
                </button>
              </div>

              {/* Autocomplete Dropdown */}
              {isMedDropdownOpen && medSearchQuery.trim() && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-300 rounded-xl shadow-xl z-30 max-h-56 overflow-y-auto divide-y divide-slate-100 scrollbar-thin">
                  {filteredMedicines.length === 0 ? (
                    <div className="p-3 text-center text-xs text-slate-600 font-bold flex items-center justify-between">
                      <span>No matching medicines found in catalog.</span>
                      <button
                        type="button"
                        onClick={handleAddNewCustomMedicine}
                        className="text-[#087E80] font-black underline hover:text-[#06696B] cursor-pointer"
                      >
                        Add &quot;{medSearchQuery}&quot; as custom prescription
                      </button>
                    </div>
                  ) : (
                    filteredMedicines.map((med) => (
                      <div
                        key={med.id}
                        onClick={() => handleAddMedicineFromDb(med)}
                        className="p-2.5 hover:bg-teal-50 transition-colors cursor-pointer flex items-center justify-between"
                      >
                        <div>
                          <div className="text-xs font-black text-black">
                            {med.name} <span className="text-slate-600 font-bold">{med.strength}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium">
                            {med.genericName || med.generic_name || med.category} · Form: {med.dosageForm || 'Tablet'}
                          </div>
                        </div>

                        <span className="text-xs font-black text-[#087E80] bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                          + Prescribe
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Prescribed Medicines Table */}
            <div className="overflow-x-auto border border-slate-300 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-black font-black uppercase text-[10px] tracking-wider">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3 min-w-[200px]">Medicine Name &amp; Strength</th>
                    <th className="py-2.5 px-3 min-w-[120px]">Dosage</th>
                    <th className="py-2.5 px-3 min-w-[170px]">Frequency</th>
                    <th className="py-2.5 px-3 min-w-[120px]">Duration</th>
                    <th className="py-2.5 px-3 min-w-[80px]">Qty</th>
                    <th className="py-2.5 px-3 min-w-[160px]">Instructions</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {prescriptions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 font-bold">
                        No medicines added yet. Use the search bar above to prescribe drugs.
                      </td>
                    </tr>
                  ) : (
                    prescriptions.map((med, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-600">
                          {idx + 1}
                        </td>

                        {/* Medicine Name */}
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            value={med.medicine_name}
                            onChange={(e) => handleUpdateMedicine(idx, 'medicine_name', e.target.value)}
                            className="w-full px-2 py-1 text-xs font-black text-black border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                          />
                        </td>

                        {/* Dosage */}
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            value={med.dosage}
                            onChange={(e) => handleUpdateMedicine(idx, 'dosage', e.target.value)}
                            placeholder="e.g. 0.5 tablet"
                            aria-invalid={Boolean(doseProblem(med))}
                            className={`w-full px-2 py-1 text-xs font-bold text-black border rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] ${
                              doseProblem(med) ? 'border-rose-500' : 'border-slate-300'
                            }`}
                          />
                          {doseProblem(med) && (
                            <p className="text-[10px] font-bold text-rose-600 mt-0.5">{doseProblem(med)}</p>
                          )}
                        </td>

                        {/* Frequency */}
                        <td className="py-2.5 px-3">
                          <select
                            value={med.frequency}
                            onChange={(e) => handleUpdateMedicine(idx, 'frequency', e.target.value)}
                            className="w-full px-2 py-1 text-xs font-bold text-black border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                          >
                            {FREQUENCIES.map((f, fIdx) => (
                              <option key={fIdx} value={f}>
                                {f}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Duration */}
                        <td className="py-2.5 px-3">
                          <select
                            value={med.duration}
                            onChange={(e) => handleUpdateMedicine(idx, 'duration', e.target.value)}
                            className="w-full px-2 py-1 text-xs font-bold text-black border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                          >
                            {DURATIONS.map((d, dIdx) => (
                              <option key={dIdx} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Quantity */}
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min={1}
                            value={med.quantity || 10}
                            onChange={(e) => handleUpdateMedicine(idx, 'quantity', Number(e.target.value))}
                            className="w-16 px-2 py-1 text-xs font-bold text-black border border-slate-300 rounded-lg text-center focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                          />
                        </td>

                        {/* Instructions */}
                        <td className="py-2.5 px-3">
                          <select
                            value={med.instructions}
                            onChange={(e) => handleUpdateMedicine(idx, 'instructions', e.target.value)}
                            className="w-full px-2 py-1 text-xs font-bold text-black border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                          >
                            {INSTRUCTIONS_OPTIONS.map((inst, iIdx) => (
                              <option key={iIdx} value={inst}>
                                {inst}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Action */}
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveMedicine(idx)}
                            className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Remove drug"
                          >
                            <Trash2 className="w-4 h-4 stroke-[2.5]" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* SECTION G – DOCTOR'S ADVICE                                               */}
          {/* ========================================================================= */}
          <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                  <ShieldCheck className="w-4 h-4 stroke-[2.5]" />
                </div>
                <h3 className="text-sm font-black text-black">
                  6. Advice &amp; Lifestyle Instructions to Patient
                </h3>
              </div>
              <span className="text-[11px] font-bold text-slate-600">
                Dietary, rest, precautions, &amp; home care recommendations
              </span>
            </div>

            {/* Quick Advice Templates */}
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-[11px] font-black text-slate-700 mr-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                Quick Advice:
              </span>
              {activeQuickAdvice.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleAddAdviceTemplate(item)}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-900 transition-colors cursor-pointer text-slate-800"
                  title={item}
                >
                  + {item.length > 35 ? item.slice(0, 35) + '...' : item}
                </button>
              ))}
              <Link
                href="/profile?tab=quick_select"
                className="text-[10px] font-black text-emerald-700 hover:underline px-2 py-1 ml-1 inline-flex items-center gap-1 bg-emerald-50/60 rounded-md border border-emerald-200/60"
                title="Customize your personal quick advice presets in Doctor Profile"
              >
                <Settings className="w-3 h-3 stroke-[2.2]" />
                Customize
              </Link>
            </div>

            <textarea
              rows={3}
              value={advice}
              onChange={(e) => setAdvice(e.target.value)}
              placeholder="Enter patient instructions, dietary advice, hydration recommendations, rest warnings, or signs requiring emergency review..."
              className="w-full px-3.5 py-2.5 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] focus:outline-none placeholder-slate-400"
            />
          </div>

          {/* ========================================================================= */}
          {/* SECTION H – FOLLOW-UP APPOINTMENT                                         */}
          {/* ========================================================================= */}
          <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
                  <CalendarPlus className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-black">
                    7. Follow-Up Consultation
                  </h3>
                  <span className="text-[11px] font-bold text-slate-600 block">
                    Automatically queues into the clinic Follow-Ups and Appointments modules
                  </span>
                </div>
              </div>

              {/* Enable Toggle */}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={followUpEnabled}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setFollowUpEnabled(checked);
                    if (checked) {
                      triggerFollowUpSchedule(true, followUpDays, followUpDate, followUpNotes);
                    }
                  }}
                  className="w-4 h-4 text-[#087E80] rounded border-slate-300 focus:ring-[#087E80]"
                />
                <span className="text-xs font-black text-black">
                  Schedule Follow-up Visit
                </span>
              </label>
            </div>

            {followUpEnabled && (
              <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 animate-in fade-in duration-150">
                {/* Period Selector */}
                <div>
                  <label className="block text-xs font-black text-black mb-1">
                    Review In (Days):
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[3, 5, 7, 10, 14, 30].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handleFollowUpDaysChange(d)}
                        className={`px-2.5 py-1 text-xs font-black rounded-lg border transition-all cursor-pointer ${
                          followUpDays === d
                            ? 'bg-[#087E80] text-white border-[#087E80]'
                            : 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        {d} days
                      </button>
                    ))}
                  </div>
                </div>

                {/* Date Picker */}
                <div>
                  <label className="block text-xs font-black text-black mb-1">
                    Exact Follow-up Date:
                  </label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFollowUpDate(val);
                      if (followUpEnabled) {
                        triggerFollowUpSchedule(true, followUpDays, val, followUpNotes);
                      }
                    }}
                    className="w-full px-3 py-1.5 text-xs font-bold text-black border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                {/* Follow-up Notes */}
                <div>
                  <label className="block text-xs font-black text-black mb-1">
                    Follow-up Instructions / Goal:
                  </label>
                  <input
                    type="text"
                    value={followUpNotes}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFollowUpNotes(val);
                      if (followUpEnabled) {
                        triggerFollowUpSchedule(true, followUpDays, followUpDate, val);
                      }
                    }}
                    placeholder="e.g. Suture removal or response to antibiotics"
                    className="w-full px-3 py-1.5 text-xs font-bold text-black border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                {/* Live Scheduled Status Card */}
                <div className="sm:col-span-3 mt-1 p-3 bg-teal-50 border border-teal-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-[#087E80] text-white flex items-center justify-center shrink-0 shadow-2xs">
                      <CalendarClock className="w-4 h-4 stroke-[2.5]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-black flex items-center gap-2 flex-wrap">
                        <span>
                          Follow-up Scheduled for:{' '}
                          <strong className="text-teal-950 font-black">
                            {patient?.name || appointment?.patient_name || 'Patient'}
                          </strong>
                        </span>
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full border shadow-2xs ${
                            calculateDaysLeft(followUpDate).badgeColor
                          }`}
                        >
                          {calculateDaysLeft(followUpDate).text}
                        </span>
                      </div>
                      <div className="text-[11px] font-bold text-teal-800 flex items-center gap-2 mt-0.5">
                        <span>
                          Exact Follow-up Date:{' '}
                          <strong className="font-mono text-black">{followUpDate}</strong>
                        </span>
                        <span>·</span>
                        <span>Doctor: {consultingDoctor?.name || 'Dr. Abhishek Anand'}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerFollowUpSchedule(true, followUpDays, followUpDate, followUpNotes);
                      showToast(
                        `Follow-up confirmed for ${
                          patient?.name || 'Patient'
                        } on ${followUpDate}!`,
                        'success'
                      );
                    }}
                    className="px-3.5 py-2 bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-black rounded-xl cursor-pointer flex items-center justify-center gap-1.5 shadow-xs transition-all shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Confirm Follow-Up</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          </fieldset>

          {/* ========================================================================= */}
          {/* BOTTOM ACTIONS BAR (STICKY FOOTER)                                        */}
          {/* ========================================================================= */}
          <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-xs border-t border-slate-300 py-2.5 sm:py-3.5 px-3 sm:px-6 shadow-xl">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center justify-between sm:justify-start gap-2">
                <Link
                  href="/dashboard"
                  className="px-3 py-1.5 sm:py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
                  <span>Exit</span>
                </Link>

                <span className="text-xs font-bold text-slate-700">
                  Status: <strong className="text-black capitalize">{consultationStatus}</strong>
                </span>
              </div>

              {isCompletedConsultation ? (
                <CompletedConsultationActions
                  consultationId={consultationId}
                  isEditing={isEditingCompleted}
                  canEdit={canEditCompletedConsultation}
                  canViewHistory={Boolean(hasPermission && hasPermission('consultations:view'))}
                  isSaving={isSaving}
                  onStartEdit={() => setIsEditingCompleted(true)}
                  onCancelEdit={handleCancelCompletedEdit}
                  onSaveEdit={handleSaveCompletedEdit}
                  onPrint={() => setIsPrintModalOpen(true)}
                  onFinish={handleClosePrintModal}
                />
              ) : (
                <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap sm:flex-nowrap w-full sm:w-auto">
                  {/* Save Draft */}
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSaveConsultation('draft')}
                    className="flex-1 sm:flex-initial justify-center flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs font-bold transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
                  >
                    <Save className="w-4 h-4 stroke-[2.5]" />
                    <span>{isSaving ? 'Saving...' : 'Save Draft'}</span>
                  </button>

                  {/* Print E-Prescription */}
                  <button
                    type="button"
                    onClick={() => setIsPrintModalOpen(true)}
                    className="flex-1 sm:flex-initial justify-center flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl border border-teal-300 bg-teal-50 hover:bg-teal-100 text-[#087E80] text-xs font-black transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
                    title="Print prescription"
                  >
                    <Printer className="w-4 h-4 stroke-[2.5]" />
                    <span className="hidden xs:inline">Print Prescription</span>
                    <span className="xs:hidden">Print Rx</span>
                  </button>

                  {/* Complete Consultation */}
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleCompleteAndPrint}
                    className="flex-1 sm:flex-initial justify-center flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 rounded-xl bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white text-xs sm:text-sm font-black shadow-sm transition-all cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                    <span className="hidden xs:inline">{isSaving ? 'Finalizing...' : 'Complete & Generate Rx'}</span>
                    <span className="xs:hidden">{isSaving ? 'Saving...' : 'Complete Rx'}</span>
                  </button>

                  {/* Finish Consultation Button if already completed */}
                  {consultationStatus === 'completed' && (
                    <button
                      type="button"
                      onClick={handleClosePrintModal}
                      className="flex-1 sm:flex-initial justify-center flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-black shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                      <span>Finish</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
            </div>
          )}
        </div>
      )}

      {/* Modals & Drawers */}
      <PrescriptionPrintModal
        isOpen={isPrintModalOpen}
        onClose={handleClosePrintModal}
        consultation={tablePrintConsultation || consultationObjectForPrint}
        // A completed consultation in the console prints its saved record, so saved edits show and
        // unsaved ones don't. Drafts print what is on screen.
        savedConsultationId={!tablePrintConsultation && isCompletedConsultation ? consultationId : null}
        notice={
          !tablePrintConsultation && isCompletedConsultation && isEditingCompleted
            ? 'Printing the saved consultation. Unsaved edits are not included until you save them.'
            : ''
        }
        patient={tablePrintPatient || patient}
        doctor={tablePrintDoctor || consultingDoctor}
      />

      <ConsultationHistoryDrawer
        isOpen={isHistoryDrawerOpen}
        onClose={() => setIsHistoryDrawerOpen(false)}
        history={historyList}
        patient={patient}
        onPrintPrescription={(record) => {
          setTablePrintConsultation(record);
          // The record's own doctor, never the console's: the print dialog loads its letterhead
          // and qualifications with getDoctorById(record.doctor_id).
          const matchedDoc = (allDoctors || []).find((d) => d.id === record.doctor_id);
          setTablePrintDoctor(matchedDoc || { id: record.doctor_id, name: record.doctor_name });
          setTablePrintPatient(patient);
          setIsHistoryDrawerOpen(false);
          setIsPrintModalOpen(true);
        }}
      />

      <ChangePatientModal
        isOpen={isChangePatientModalOpen}
        onClose={() => setIsChangePatientModalOpen(false)}
        currentPatient={patient}
        onConfirmChange={handleConfirmChangePatient}
        onClearPatient={handleClearPatient}
        isChanging={isChangingPatient}
        consultingDoctor={consultingDoctor}
        initialTab={modalInitialTab}
      />
    </DashboardLayout>
  );
}

