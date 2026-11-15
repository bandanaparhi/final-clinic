'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  Clock,
  User,
  Phone,
  Stethoscope,
  FileText,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Pill,
  Sparkles,
  Percent,
  Receipt,
  CreditCard,
  Building,
  QrCode,
  Banknote,
  Tag,
  ShieldCheck,
  Check,
  Search,
  X,
  RotateCcw,
  Lock,
  ChevronDown,
  CalendarClock,
  FlaskConical,
} from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { useApp } from '@/context/AppContext';
import {
  getPatients,
  getDoctors,
  getInvoices,
  getMedicines,
  getLabTests,
  getClinicalServices,
  createInvoice,
  createPatient,
  createAppointment,
  getLocalTodayDate,
} from '@/services/api';
import SelectMedicineModal from '@/components/billing/SelectMedicineModal';
import SelectServiceModal from '@/components/billing/SelectServiceModal';
import MedicineDiscountModal from '@/components/billing/MedicineDiscountModal';
import CountryCodePhoneInput from '@/components/common/CountryCodePhoneInput';
import { handleEnterKeyNavigation } from '@/services/formNavigation';

// Helper to auto-assign invoice number format: INV-YYYY-MMDD (e.g. INV-2026-1026 for 2026-10-26)
export const generateDateInvoiceNo = (selectedDate, existingInvs = []) => {
  const targetDate = selectedDate || new Date().toISOString().split('T')[0];
  const parts = targetDate.split('-');
  const yyyy = parts[0] || '2026';
  const mm = (parts[1] || '10').padStart(2, '0');
  const dd = (parts[2] || '26').padStart(2, '0');
  const baseNumber = `INV-${yyyy}-${mm}${dd}`;

  const existingNumbers = new Set(
    (existingInvs || []).map((inv) =>
      (inv.invoiceNumber || inv.invoice_number || inv.id || '').toString().trim().toUpperCase()
    )
  );

  // If base number doesn't exist yet, return directly (e.g. INV-2026-1026)
  if (!existingNumbers.has(baseNumber.toUpperCase())) {
    return baseNumber;
  }

  // If already exists, find next sequential suffix: -01, -02, etc.
  let seq = 1;
  while (
    existingNumbers.has(`${baseNumber}-${String(seq).padStart(2, '0')}`.toUpperCase()) ||
    existingNumbers.has(`${baseNumber}-${seq}`.toUpperCase())
  ) {
    seq++;
  }
  return `${baseNumber}-${String(seq).padStart(2, '0')}`;
};

function NewInvoiceForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user: currentUser, refreshDashboardData } = useApp() || {};
  const isPharmacist = (currentUser?.role || '').toLowerCase() === 'pharmacist';

  const queryPatientId = searchParams?.get('patientId') || searchParams?.get('patient');
  const queryPatientName = searchParams?.get('patientName') || searchParams?.get('name');
  const queryPatientPhone = searchParams?.get('patientPhone') || searchParams?.get('phone') || searchParams?.get('mobile');
  const queryDoctorId = searchParams?.get('doctorId') || searchParams?.get('doctor');
  const queryDoctorName = searchParams?.get('doctorName');
  const queryDoctorSpecialty = searchParams?.get('doctorSpecialty') || searchParams?.get('specialization');
  const queryAppointmentId = searchParams?.get('appointmentId');
  const queryType = searchParams?.get('type') || 'Consultation';
  const queryFee = searchParams?.get('fee');
  const isPendingAppointment = searchParams?.get('pendingAppointment') === 'true';

  const [pendingAppointmentData, setPendingAppointmentData] = useState(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem('pending_appointment_booking');
        if (raw) {
          const parsed = JSON.parse(raw);
          setPendingAppointmentData(parsed);

          if (parsed.date) {
            setDate(parsed.date);
          }
          if (parsed.startTime || parsed.start_time) {
            setTime(parsed.startTime || parsed.start_time);
          }
          if (parsed.patientName) {
            setPatientName(parsed.patientName);
            setPatientSearch(parsed.patientName);
          }
          if (parsed.patientPhone) {
            setPatientPhone(parsed.patientPhone);
          }
          if (parsed.patientId) {
            setPatientId(parsed.patientId);
          }
          if (parsed.doctorId) {
            setDoctorId(parsed.doctorId);
            setIsDoctorFixed(true);
          }
          if (parsed.doctorName) {
            setDoctorName(parsed.doctorName);
          }
          if (parsed.specialization) {
            setDoctorSpecialty(parsed.specialization);
          }

          const fee = queryFee || parsed.consultationFee;
          if (fee) {
            const numFee = parseInt(String(fee).replace(/[^\d]/g, ''), 10) || 500;
            setItems([
              {
                id: 1,
                description: `${parsed.doctorName || queryDoctorName || 'Doctor'} - Consultation Fee`,
                category: 'Consultation',
                quantity: 1,
                unitPrice: numFee,
                discount: 0,
                discountPercent: 0,
                total: numFee,
              },
            ]);
          }
        }
      } catch (err) {
        console.warn('Could not read pending appointment:', err);
      }
    }
  }, [queryFee, queryDoctorName]);

  const isFromAppointment = Boolean(queryAppointmentId || queryDoctorId || queryPatientId || isPendingAppointment);
  const isReceptionist = currentUser?.role === 'receptionist';
  const shouldReturnToDashboard = isFromAppointment || isReceptionist;

  // Live database data
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Modals state
  const [isMedicineModalOpen, setIsMedicineModalOpen] = useState(false);
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);

  // Default Real-Time Autocomplete Search State (Connected to Medicine Inventory & Lab Tests)
  const [medicinesDb, setMedicinesDb] = useState([]);
  const [labTestsDb, setLabTestsDb] = useState([]);
  const [servicesDb, setServicesDb] = useState([]);
  const [quickSearchQuery, setQuickSearchQuery] = useState('');
  const [quickSearchFilter, setQuickSearchFilter] = useState('ALL'); // 'ALL' | 'MED' | 'LAB' | 'SERVICE'
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
  const quickSearchRef = useRef(null);

  // Close quick search autocomplete dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (quickSearchRef.current && !quickSearchRef.current.contains(e.target)) {
        setIsQuickSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Form State
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [isManualInvoiceNumber, setIsManualInvoiceNumber] = useState(false);
  const [existingInvoices, setExistingInvoices] = useState([]);
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('');

  useEffect(() => {
    const now = new Date();
    setTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }));
  }, []);
  const [invoiceType, setInvoiceType] = useState(() => (isPharmacist ? 'Pharmacy' : 'Consultation'));

  // Patient & Doctor State
  const [patientId, setPatientId] = useState(() => queryPatientId || '');
  const [patientName, setPatientName] = useState(() => queryPatientName || '');
  const [patientPhone, setPatientPhone] = useState(() => queryPatientPhone || '');
  const [patientSearch, setPatientSearch] = useState(() => queryPatientName || '');
  const [isPatientDropdownOpen, setIsPatientDropdownOpen] = useState(false);
  const [isNewPatient, setIsNewPatient] = useState(false);
  const patientDropdownRef = useRef(null);

  const [doctorId, setDoctorId] = useState(() => queryDoctorId || '');
  const [doctorName, setDoctorName] = useState(() => queryDoctorName || '');
  const [doctorSpecialty, setDoctorSpecialty] = useState(() => queryDoctorSpecialty || '');
  const [isDoctorFixed, setIsDoctorFixed] = useState(() => {
    return Boolean(queryDoctorId || queryDoctorName || queryAppointmentId);
  });
  const [isDoctorDropdownOpen, setIsDoctorDropdownOpen] = useState(false);
  const [isCustomDoctor, setIsCustomDoctor] = useState(false);
  const doctorDropdownRef = useRef(null);

  // Close patient & doctor suggestions on click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (patientDropdownRef.current && !patientDropdownRef.current.contains(event.target)) {
        setIsPatientDropdownOpen(false);
      }
      if (doctorDropdownRef.current && !doctorDropdownRef.current.contains(event.target)) {
        setIsDoctorDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Line items
  const [items, setItems] = useState(() =>
    isPharmacist
      ? []
      : [
          {
            id: 1,
            description: 'General Consultation (OPD)',
            category: 'Consultation',
            quantity: 1,
            unitPrice: 500,
            discount: 0,
            discountPercent: 0,
            total: 500,
          },
        ]
  );

  // Dynamic Medicine / Bill Discount (User-defined, not predefined)
  const [dynamicDiscountVal, setDynamicDiscountVal] = useState('');
  const [dynamicDiscountMode, setDynamicDiscountMode] = useState('percent'); // 'percent' | 'flat'

  // Tax & Totals
  const [taxPercentage, setTaxPercentage] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [transactionReference, setTransactionReference] = useState('');
  const [notes, setNotes] = useState('');

  // Optional Follow-up Scheduling during Billing
  const [hasFollowUp, setHasFollowUp] = useState(false);
  const [followUpDate, setFollowUpDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [followUpTime, setFollowUpTime] = useState('10:30 AM');
  const [followUpType, setFollowUpType] = useState('Follow-up Review');
  const [followUpNotes, setFollowUpNotes] = useState('');

  const setFollowUpDaysOffset = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    setFollowUpDate(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    );
  };

  const [errors, setErrors] = useState({});

  // Helper to dynamically set consultation fee based on doctor's consultation fee
  const updateFeeForDoctor = (doc) => {
    if (!doc) return;
    const feeStr = String(doc.consultationFee || doc.consultation_fee || '500');
    const feeNum = parseInt(feeStr.replace(/[^\d]/g, ''), 10) || 500;
    setItems((prevItems) => {
      if (prevItems.length === 1 && prevItems[0].category === 'Consultation') {
        return [
          {
            ...prevItems[0],
            description: `${doc.name} - ${doc.specialization || 'Clinical'} Consultation Fees`,
            unitPrice: feeNum,
            total: feeNum * (prevItems[0].quantity || 1),
          },
        ];
      }
      return prevItems;
    });
  };

  // Helper to auto-lookup and assign attending doctor from patient's clinical record
  const syncDoctorFromPatient = (patientObj, doctorList) => {
    if (!patientObj || !doctorList || doctorList.length === 0) return;
    if (isDoctorFixed || queryDoctorId || queryDoctorName || queryAppointmentId) return;

    const patientDoctorName = (patientObj.doctor || '').toLowerCase().trim();
    let matchedDoc = null;

    if (patientDoctorName) {
      matchedDoc = doctorList.find(
        (d) =>
          d.name.toLowerCase().trim() === patientDoctorName ||
          d.name.toLowerCase().includes(patientDoctorName) ||
          patientDoctorName.includes(d.name.toLowerCase().trim())
      );
    }

    if (matchedDoc) {
      setDoctorId(matchedDoc.id);
      setDoctorName(matchedDoc.name);
      setDoctorSpecialty(matchedDoc.specialization || 'Dermatology');
      updateFeeForDoctor(matchedDoc);
    } else if (patientObj.doctor) {
      setDoctorName(patientObj.doctor);
      setDoctorSpecialty(patientObj.type || 'Dermatology');
      const foundByName = doctorList.find((d) => d.name.toLowerCase().includes(patientObj.doctor.toLowerCase()));
      if (foundByName) updateFeeForDoctor(foundByName);
    } else {
      const dermDoc =
        doctorList.find((d) => (d.specialization || '').toLowerCase().includes('dermatology')) ||
        doctorList[0];
      setDoctorId(dermDoc.id);
      setDoctorName(dermDoc.name);
      setDoctorSpecialty(dermDoc.specialization || 'Dermatology');
      updateFeeForDoctor(dermDoc);
    }
  };

  // Load live patients, doctors, medicines, lab tests, and clinical services from database
  useEffect(() => {
    let isMounted = true;
    Promise.all([
      getPatients().catch((err) => { console.warn('Failed getPatients:', err); return []; }),
      getDoctors().catch((err) => { console.warn('Failed getDoctors:', err); return []; }),
      getInvoices().catch((err) => { console.warn('Failed getInvoices:', err); return []; }),
      getMedicines().catch((err) => { console.warn('Failed getMedicines:', err); return []; }),
      getLabTests({ status: 'active' }).catch((err) => { console.warn('Failed getLabTests:', err); return []; }),
      getClinicalServices().catch((err) => { console.warn('Failed getClinicalServices:', err); return []; }),
    ])
      .then(([pts, docs, invs, meds, labs, srvs]) => {
        if (!isMounted) return;

        const ptsList = Array.isArray(pts) ? pts : [];
        const docsList = Array.isArray(docs) ? docs : [];
        const invsList = Array.isArray(invs) ? invs : [];

        setPatients(ptsList);
        setDoctors(docsList);
        setExistingInvoices(invsList);
        setMedicinesDb(Array.isArray(meds) ? meds : []);
        setLabTestsDb(Array.isArray(labs) ? labs : []);
        setServicesDb(Array.isArray(srvs) ? srvs : []);

        // Auto-assign invoice number in format INV-YYYY-MMDD (e.g. INV-2026-1026)
        const autoInvoiceNo = generateDateInvoiceNo(date, invsList);
        setInvoiceNumber(autoInvoiceNo);

        // Preselect patient: if query params exist, try to match in ptsList or retain query details
        let selectedPt = null;
        if (queryPatientId) {
          selectedPt = ptsList.find((p) => p.id === queryPatientId || p.uhid === queryPatientId);
        }
        if (!selectedPt && queryPatientName) {
          const qName = queryPatientName.trim().toLowerCase();
          selectedPt = ptsList.find((p) => (p.name || '').trim().toLowerCase() === qName);
        }
        if (!selectedPt && queryPatientPhone) {
          const cleanQPhone = queryPatientPhone.replace(/\D/g, '').slice(-10);
          if (cleanQPhone) {
            selectedPt = ptsList.find((p) => (p.phone || p.mobile || '').replace(/\D/g, '').includes(cleanQPhone));
          }
        }

        if (selectedPt) {
          setPatientId(selectedPt.id || selectedPt.uhid || queryPatientId);
          setPatientName(selectedPt.name || queryPatientName);
          setPatientPhone(selectedPt.phone || selectedPt.mobile || queryPatientPhone || '');
          setPatientSearch(selectedPt.name || queryPatientName);

          // Only sync doctor from patient if no specific doctor was passed in URL query
          if (!queryDoctorId && !queryDoctorName) {
            syncDoctorFromPatient(selectedPt, docsList);
          }
        } else if (queryPatientName || queryPatientId) {
          // Patient details passed via URL (e.g. from receptionist appointment booking)
          // Keep the exact patient details entered on the appointment form - NEVER fallback to ptsList[0]!
          if (queryPatientId) setPatientId(queryPatientId);
          if (queryPatientName) {
            setPatientName(queryPatientName);
            setPatientSearch(queryPatientName);
          }
          if (queryPatientPhone) setPatientPhone(queryPatientPhone);
        } else if (ptsList.length > 0) {
          // Only fallback to first patient when NO query parameter was passed at all
          const firstPt = ptsList[0];
          setPatientId(firstPt.id);
          setPatientName(firstPt.name);
          setPatientPhone(firstPt.phone || firstPt.mobile || '');
          setPatientSearch(firstPt.name);
          if (!queryDoctorId && !queryDoctorName) {
            syncDoctorFromPatient(firstPt, docsList);
          }
        }

        // Doctor selection: If doctor passed in query params, match and preselect
        if ((queryDoctorId || queryDoctorName) && docsList.length > 0) {
          const matchedDoc = docsList.find(
            (d) =>
              (queryDoctorId && (d.id === queryDoctorId || String(d.id).toLowerCase() === String(queryDoctorId).toLowerCase())) ||
              (queryDoctorName && d.name && d.name.toLowerCase().includes(queryDoctorName.toLowerCase())) ||
              (queryDoctorId && d.name && d.name.toLowerCase().includes(queryDoctorId.toLowerCase()))
          );
          if (matchedDoc) {
            setDoctorId(matchedDoc.id);
            setDoctorName(matchedDoc.name);
            setDoctorSpecialty(matchedDoc.specialization || queryDoctorSpecialty || 'General OPD');
            updateFeeForDoctor(matchedDoc);
            setIsDoctorFixed(true);
          } else {
            if (queryDoctorId) setDoctorId(queryDoctorId);
            if (queryDoctorName) setDoctorName(queryDoctorName);
            if (queryDoctorSpecialty) setDoctorSpecialty(queryDoctorSpecialty);
            setIsDoctorFixed(true);
          }
        } else if (!doctorId && docsList.length > 0) {
          const defaultDoc =
            docsList.find((d) => (d.specialization || '').toLowerCase().includes('dermatology')) ||
            docsList[0];
          setDoctorId(defaultDoc.id);
          setDoctorName(defaultDoc.name);
          setDoctorSpecialty(defaultDoc.specialization || 'General OPD');
          updateFeeForDoctor(defaultDoc);
          setIsDoctorFixed(true);
        }

        // If queryType was pharmacy or role is pharmacist, keep items empty for fresh entry
        if (queryType === 'Pharmacy' || isPharmacist) {
          setItems([]);
          setInvoiceType('Pharmacy');
          if (!queryDoctorId && !queryDoctorName) {
            setDoctorId('PHARM-STAFF');
            setDoctorName('Staff Pharmacist / OTC');
            setDoctorSpecialty('Pharmacy & Dispensary');
          }
        }
      })
      .catch((err) => {
        console.error('Failed to load clinic billing dependencies:', err);
        setErrorMessage('Failed to connect to database for patients and doctors.');
      })
      .finally(() => {
        if (isMounted) setIsLoadingData(false);
      });

    return () => {
      isMounted = false;
    };
  }, [queryPatientId, queryPatientName, queryPatientPhone, queryDoctorId, queryDoctorName, queryDoctorSpecialty, queryType, date]);

  // Real-time patient search filter: shows recent patients or filters as user types
  const filteredPatients = useMemo(() => {
    if (!patientSearch.trim()) return patients.slice(0, 8);
    const q = patientSearch.toLowerCase().trim();
    return patients.filter(
      (p) =>
        p.name?.toLowerCase().includes(q) ||
        p.id?.toLowerCase().includes(q) ||
        p.mobile?.toLowerCase().includes(q) ||
        p.phone?.toLowerCase().includes(q)
    );
  }, [patients, patientSearch]);

  // Handle Patient Selection: Automatically sets patient and fetches doctor
  const handleSelectPatient = (patient) => {
    if (!patient) return;
    setPatientId(patient.id);
    setPatientName(patient.name);
    setPatientPhone(patient.mobile || patient.phone || '');
    setPatientSearch(patient.name);
    setIsNewPatient(false);
    setIsPatientDropdownOpen(false);

    // Automatically fetch Attending / Prescribing Doctor and Specialization (Dermatology)
    syncDoctorFromPatient(patient, doctors);
  };

  // Selected doctor helper
  const selectedDoctor = useMemo(() => {
    return (
      doctors.find((d) => d.id === doctorId) ||
      doctors.find((d) => d.name?.toLowerCase() === doctorName?.toLowerCase()) ||
      null
    );
  }, [doctors, doctorId, doctorName]);

  // Handle Doctor Pick from Custom Dropdown
  const handleSelectDoctor = (doc) => {
    if (!doc) return;
    setDoctorId(doc.id);
    setDoctorName(doc.name);
    setDoctorSpecialty(doc.specialization || 'General OPD');
    updateFeeForDoctor(doc);
    setIsDoctorDropdownOpen(false);
    setIsCustomDoctor(false);
    setIsDoctorFixed(true); // Fixed once selected
  };

  // Handle Manual Doctor Change
  const handleDoctorSelect = (e) => {
    const dId = e.target.value;
    setDoctorId(dId);
    const doc = doctors.find((d) => d.id === dId);
    if (doc) {
      setDoctorName(doc.name);
      setDoctorSpecialty(doc.specialization || 'General OPD');
      updateFeeForDoctor(doc);
      setIsDoctorFixed(true); // Fixed once selected
    }
  };

  // Line Item Handlers
  const handleAddItem = () => {
    const newItem = {
      id: Date.now(),
      description: 'Clinical Service / Procedure',
      category: 'Consultation',
      quantity: 1,
      unitPrice: 500,
      discount: 0,
      discountPercent: 0,
      total: 500,
    };
    setItems((prev) => [...prev, newItem]);
  };

  const handleAddMedicineItem = (medicineItem) => {
    const isStrip = medicineItem.unit_type === 'strip' || (medicineItem.pack_size && Number(medicineItem.pack_size) > 1);
    const ps = Number(medicineItem.pack_size || 10);
    const qty = Number(medicineItem.quantity || 1);
    const itemWithUnits = {
      ...medicineItem,
      unit_type: isStrip ? 'strip' : 'unit',
      pack_size: ps,
      units_to_deduct: isStrip ? Math.round(qty * ps) : qty,
    };
    setItems((prev) => [...prev, itemWithUnits]);
  };

  const handleAddServiceItem = (serviceItem) => {
    setItems((prev) => [...prev, serviceItem]);
  };

  const handleRemoveItem = (id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  // Real-time Autocomplete Matching across Medicine Inventory & Lab Tests
  const filteredQuickResults = useMemo(() => {
    const q = quickSearchQuery.trim().toLowerCase();
    if (!q) return [];

    let medMatches = [];
    if (quickSearchFilter === 'ALL' || quickSearchFilter === 'MED') {
      medMatches = (medicinesDb || [])
        .filter((m) => {
          const name = (m.name || m.brandName || '').toLowerCase();
          const generic = (m.genericName || m.generic_name || '').toLowerCase();
          const category = (m.category || '').toLowerCase();
          const sku = (m.sku || m.id || '').toLowerCase();
          const batchMatch = (m.batches || []).some((b) => (b.batch_number || '').toLowerCase().includes(q));
          return name.includes(q) || generic.includes(q) || category.includes(q) || sku.includes(q) || batchMatch;
        })
        .slice(0, 10)
        .map((m) => ({ ...m, _itemType: 'medicine' }));
    }

    let labMatches = [];
    if (quickSearchFilter === 'ALL' || quickSearchFilter === 'LAB') {
      labMatches = (labTestsDb || [])
        .filter((t) => {
          const name = (t.test_name || '').toLowerCase();
          const code = (t.test_code || '').toLowerCase();
          const cat = (t.category || '').toLowerCase();
          return name.includes(q) || code.includes(q) || cat.includes(q);
        })
        .slice(0, 10)
        .map((t) => ({ ...t, _itemType: 'lab_test' }));
    }

    let serviceMatches = [];
    if (quickSearchFilter === 'ALL' || quickSearchFilter === 'SERVICE') {
      serviceMatches = (servicesDb || [])
        .filter((s) => {
          const name = (s.name || '').toLowerCase();
          const cat = (s.category || '').toLowerCase();
          const spec = (s.specialty || s.department || '').toLowerCase();
          return name.includes(q) || cat.includes(q) || spec.includes(q);
        })
        .slice(0, 6)
        .map((s) => ({ ...s, _itemType: 'service' }));
    }

    return [...medMatches, ...labMatches, ...serviceMatches];
  }, [quickSearchQuery, quickSearchFilter, medicinesDb, labTestsDb, servicesDb]);

  const handleQuickAddMedicine = (med) => {
    const isStrip = (med.pack_size && Number(med.pack_size) > 1) || String(med.packaging_breakdown || '').toLowerCase().includes('strip');
    const ps = Number(med.pack_size || 10);
    const activeBatch = (med.batches && med.batches.length > 0) ? med.batches[0] : null;
    const batchNum = activeBatch?.batch_number || activeBatch?.batchNumber || med.batch_no || med.batchNumber || 'BAT-001';
    const batchId = activeBatch?.id || null;
    const stripPrice = Number(activeBatch?.selling_price || med.selling_price || med.sellingPrice || 150);

    const descDetail = isStrip
      ? `${med.name} [Batch: ${batchNum} • ${ps} Tab/Strip]`
      : `${med.name} [Batch: ${batchNum}]`;

    const newItem = {
      id: Date.now() + Math.random(),
      description: descDetail,
      category: 'Medicines',
      quantity: 1,
      unit_type: isStrip ? 'strip' : 'unit',
      pack_size: ps,
      units_to_deduct: isStrip ? ps : 1,
      unitPrice: stripPrice,
      stripPrice: stripPrice,
      discountPercent: 0,
      discount: 0,
      total: stripPrice,
      medicineId: med.id,
      medicine_id: med.id,
      batch_number: batchNum,
      batch_no: batchNum,
      batch_id: batchId,
      sku: med.sku || '',
    };

    setItems((prev) => [...prev, newItem]);
    setQuickSearchQuery('');
    setIsQuickSearchOpen(false);
  };

  const handleQuickAddLabTest = (test) => {
    const price = Number(test.price ?? test.cost ?? 350);
    const newItem = {
      id: Date.now() + Math.random(),
      description: `${test.test_name}${test.test_code ? ` [Code: ${test.test_code}]` : ''}`,
      category: 'Laboratory Tests',
      quantity: 1,
      unitPrice: price,
      discountPercent: 0,
      discount: 0,
      total: price,
      specialty: test.category || 'Diagnostics / Lab',
      lab_test_id: test.id,
      test_code: test.test_code,
    };

    setItems((prev) => [...prev, newItem]);
    setQuickSearchQuery('');
    setIsQuickSearchOpen(false);
  };

  const handleQuickAddService = (service) => {
    const price = Number(service.price ?? service.standard_fee ?? 500);
    const newItem = {
      id: Date.now() + Math.random(),
      description: `${service.name}${service.code ? ` (${service.code})` : ''}`,
      category: service.category || 'Clinical Services',
      quantity: 1,
      unitPrice: price,
      discountPercent: 0,
      discount: 0,
      total: price,
      specialty: service.department || service.specialty || 'OPD',
      service_id: service.id,
    };

    setItems((prev) => [...prev, newItem]);
    setQuickSearchQuery('');
    setIsQuickSearchOpen(false);
  };

  const handleQuickAddCustom = (customName) => {
    if (!customName.trim()) return;
    const newItem = {
      id: Date.now() + Math.random(),
      description: customName.trim(),
      category: isPharmacist ? 'Medicines' : 'Consultation',
      quantity: 1,
      unitPrice: 100,
      discountPercent: 0,
      discount: 0,
      total: 100,
    };
    setItems((prev) => [...prev, newItem]);
    setQuickSearchQuery('');
    setIsQuickSearchOpen(false);
  };

  const handleItemChange = (id, field, value) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const updated = { ...item, [field]: value };
          const qty = Number(field === 'quantity' ? value : updated.quantity) || 0;
          const price = Number(field === 'unitPrice' ? value : updated.unitPrice) || 0;
          let disc = Number(field === 'discount' ? value : updated.discount) || 0;

          // Dynamic strip vs unit inventory deduction:
          // If strip medicine: 1 strip (pack_size units) is deducted per quantity
          // If not strip: 1 unit is deducted per quantity
          const isStrip = updated.unit_type === 'strip' || (updated.pack_size && Number(updated.pack_size) > 1);
          const ps = Number(updated.pack_size || 10);
          updated.units_to_deduct = isStrip ? Math.round(qty * ps) : qty;

          if (field === 'discountPercent') {
            const pct = Math.max(0, Math.min(100, Number(value) || 0));
            disc = Math.round((qty * price * pct) / 100);
            updated.discountPercent = pct;
            updated.discount = disc;
          } else if (field === 'discount') {
            updated.discount = disc;
            updated.discountPercent = qty * price > 0 ? Math.round((disc / (qty * price)) * 100) : 0;
          } else if (updated.discountPercent !== undefined && updated.discountPercent > 0) {
            disc = Math.round((qty * price * Number(updated.discountPercent)) / 100);
            updated.discount = disc;
          }

          updated.total = Math.max(0, qty * price - disc);
          return updated;
        }
        return item;
      })
    );
  };

  const handleApplyMedicineDiscount = (percent, targetScope) => {
    setItems((prev) =>
      prev.map((item) => {
        const isMed = item.category === 'Medicines' || item.category === 'Pharmacy';
        if (isMed && (targetScope === 'ALL' || item.id === targetScope)) {
          const qty = Number(item.quantity) || 0;
          const price = Number(item.unitPrice) || 0;
          const pct = Math.max(0, Math.min(100, Number(percent) || 0));
          const discountAmt = Math.round((qty * price * pct) / 100);
          return {
            ...item,
            discountPercent: pct,
            discount: discountAmt,
            total: Math.max(0, qty * price - discountAmt),
          };
        }
        return item;
      })
    );
  };

  const handleApplyFlatDiscount = (flatAmount) => {
    const numFlat = Math.max(0, Number(flatAmount) || 0);
    setItems((prev) => {
      const medItems = prev.filter((it) => it.category === 'Medicines' || it.category === 'Pharmacy');
      const targetItems = medItems.length > 0 ? medItems : prev;
      const targetSub = targetItems.reduce((acc, it) => acc + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0);
      if (targetSub <= 0) return prev;
      return prev.map((it) => {
        const isTarget = targetItems.some((t) => t.id === it.id);
        if (!isTarget) return it;
        const lineRaw = (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0);
        const lineShare = Math.round((lineRaw / targetSub) * numFlat * 100) / 100;
        const lineDisc = Math.min(lineRaw, lineShare);
        const linePct = lineRaw > 0 ? Math.round((lineDisc / lineRaw) * 100) : 0;
        return {
          ...it,
          discount: lineDisc,
          discountPercent: linePct,
          total: Math.max(0, lineRaw - lineDisc),
        };
      });
    });
  };

  // Quick preset medicines
  const quickPrescribeMedicine = (name, strength, form, price) => {
    const isStrip = form.toLowerCase().includes('tab') || form.toLowerCase().includes('cap') || form.toLowerCase().includes('strip');
    const ps = 10;
    const newItem = {
      id: Date.now(),
      description: `${name} ${strength} (${form}) · 1 Strip`,
      category: 'Medicines',
      quantity: 1,
      unit_type: isStrip ? 'strip' : 'unit',
      pack_size: ps,
      units_to_deduct: isStrip ? ps : 1,
      unitPrice: price,
      stripPrice: price,
      discount: 0,
      discountPercent: 0,
      total: price,
      dosageInstructions: 'As directed by physician',
    };
    handleAddMedicineItem(newItem);
  };

  // Financial Calculations
  const subtotal = useMemo(() => {
    return items.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0), 0);
  }, [items]);

  const totalDiscount = useMemo(() => {
    return items.reduce((sum, item) => sum + (Number(item.discount) || 0), 0);
  }, [items]);

  const taxAmount = useMemo(() => {
    const taxable = Math.max(0, subtotal - totalDiscount);
    return Math.round((taxable * (Number(taxPercentage) || 0)) / 100);
  }, [subtotal, totalDiscount, taxPercentage]);

  const grandTotal = useMemo(() => {
    return Math.max(0, subtotal - totalDiscount + taxAmount);
  }, [subtotal, totalDiscount, taxAmount]);

  // Validation: Only patient name is mandatory for new patients
  const validate = () => {
    const newErrors = {};
    if (!patientName.trim()) newErrors.patientName = 'Patient full name is required';
    if (!invoiceNumber.trim()) newErrors.invoiceNumber = 'Invoice number is required';
    if (items.length === 0) newErrors.items = 'At least one line item is required';

    for (const item of items) {
      if (!item.description.trim()) {
        newErrors.items = 'Every line item must have a description';
        break;
      }
      if (Number(item.quantity) <= 0) {
        newErrors.items = 'Item quantity must be greater than 0';
        break;
      }
      if (Number(item.unitPrice) < 0) {
        newErrors.items = 'Item unit price cannot be negative';
        break;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Submit Handler: Saves permanently in PostgreSQL database
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!validate()) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsSubmitting(true);

    const firstItem = items[0];
    const summaryService = firstItem ? firstItem.description : 'Clinical Services';
    const otherItemCount = items.length - 1;
    const summaryItems = otherItemCount > 0 ? `${otherItemCount} additional item${otherItemCount > 1 ? 's' : ''}` : '';

    const cleanInvoiceNumber = invoiceNumber.trim();
    const payload = {
      id: cleanInvoiceNumber,
      invoiceNumber: cleanInvoiceNumber,
      invoice_number: cleanInvoiceNumber,
      patientId: patientId || undefined,
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim() || undefined,
      doctorId: doctorId || undefined,
      doctorName: doctorName.trim() || 'Dr. jiyu',
      doctorSpecialty: doctorSpecialty || 'General OPD',
      date: date,
      time: time || '10:30 AM',
      dueDate: date,
      due_date: date,
      invoiceType: isPharmacist ? 'Pharmacy' : (invoiceType || 'Consultation'),
      invoice_type: isPharmacist ? 'Pharmacy' : (invoiceType || 'Consultation'),
      created_by_role: isPharmacist ? 'pharmacist' : 'receptionist',
      created_by_name: currentUser?.full_name || (isPharmacist ? 'Suresh Verma' : 'Kavita Sen'),
      received_by: `${currentUser?.full_name || (isPharmacist ? 'Suresh Verma' : 'Kavita Sen')} (${isPharmacist ? 'Pharmacist' : 'Receptionist'})`,
      items: items,
      summaryService,
      summaryItems,
      subtotal: subtotal,
      discount: totalDiscount,
      taxPercentage: Number(taxPercentage) || 0,
      tax: taxAmount,
      total: grandTotal,
      amountPaid: grandTotal,
      balanceDue: 0,
      status: 'Paid',
      paymentMethod: paymentMethod,
      transactionReference: transactionReference.trim() || undefined,
      notes: notes.trim() || undefined,
    };

    try {
      // 1. If completing a pending appointment booking: save appointment to DB ONLY AFTER payment is recorded
      let createdAppointment = null;
      if (pendingAppointmentData || isPendingAppointment) {
        try {
          const appointmentPayload = {
            ...(pendingAppointmentData || {}),
            patient_id: payload.patientId || pendingAppointmentData?.patientId || undefined,
            patientId: payload.patientId || pendingAppointmentData?.patientId || undefined,
            patient_name: payload.patientName || pendingAppointmentData?.patientName,
            patientName: payload.patientName || pendingAppointmentData?.patientName,
            patient_phone: payload.patientPhone || pendingAppointmentData?.patientPhone,
            patientPhone: payload.patientPhone || pendingAppointmentData?.patientPhone,
            doctor_id: payload.doctorId || pendingAppointmentData?.doctorId,
            doctorId: payload.doctorId || pendingAppointmentData?.doctorId,
            doctor_name: payload.doctorName || pendingAppointmentData?.doctorName,
            doctorName: payload.doctorName || pendingAppointmentData?.doctorName,
            specialization: payload.doctorSpecialty || pendingAppointmentData?.specialization || 'General OPD',
            date: pendingAppointmentData?.date || payload.date,
            start_time: pendingAppointmentData?.startTime || pendingAppointmentData?.start_time || payload.time || '10:00 AM',
            startTime: pendingAppointmentData?.startTime || pendingAppointmentData?.start_time || payload.time || '10:00 AM',
            preferred_time_slot: pendingAppointmentData?.startTime || pendingAppointmentData?.start_time || payload.time || '10:00 AM',
            appointment_type: pendingAppointmentData?.appointmentType || pendingAppointmentData?.appointment_type || 'General Consultation',
            appointmentType: pendingAppointmentData?.appointmentType || pendingAppointmentData?.appointment_type || 'General Consultation',
            status: 'Scheduled',
            notes: pendingAppointmentData?.notes || `Booked via invoice ${cleanInvoiceNumber}`,
            vitals: pendingAppointmentData?.vitals || {},
            examination: pendingAppointmentData?.examination || {},
            chief_complaint: pendingAppointmentData?.chief_complaint || pendingAppointmentData?.chiefComplaint || pendingAppointmentData?.notes,
            recorded_by: pendingAppointmentData?.recorded_by || pendingAppointmentData?.recordedBy,
            payment_status: 'Paid',
            paymentStatus: 'Paid',
            payment_method: paymentMethod,
            paymentMethod: paymentMethod,
            invoice_id: cleanInvoiceNumber,
            invoiceId: cleanInvoiceNumber,
            fee_paid: grandTotal,
          };

          createdAppointment = await createAppointment(appointmentPayload);
          if (createdAppointment) {
            payload.appointmentId = createdAppointment.id;
            payload.appointment_id = createdAppointment.id;
            const assignedPatId = createdAppointment.patientId || createdAppointment.patient_id;
            if (assignedPatId) {
              payload.patientId = assignedPatId;
            }
          }
        } catch (aptErr) {
          console.error('Failed to create appointment after payment:', aptErr);
          throw new Error(`Payment could not complete appointment booking: ${aptErr.message || 'Database error'}`);
        }
      } else if ((isNewPatient || !patientId) && patientName.trim()) {
        try {
          const newPat = await createPatient({
            name: patientName.trim(),
            mobile: patientPhone.trim() || undefined,
            doctor: doctorName.trim() || undefined,
            type: doctorSpecialty || 'General OPD',
          });
          if (newPat && newPat.id) {
            payload.patientId = newPat.id;
            setPatients((prev) => [newPat, ...prev]);
          }
        } catch (patErr) {
          console.warn('Could not register new patient record in PostgreSQL:', patErr);
        }
      }

      const created = await createInvoice(payload);
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('pending_appointment_booking');
      }
      if (typeof refreshDashboardData === 'function') {
        try {
          await refreshDashboardData();
        } catch (_) {}
      }

      // Schedule Optional Follow-up Appointment if enabled
      let followUpMsg = '';
      if (hasFollowUp && followUpDate) {
        try {
          const today = getLocalTodayDate();
          if (followUpDate >= today) {
            const folApt = await createAppointment({
              patient_name: payload.patientName,
              patient_phone: payload.patientPhone || undefined,
              patient_id: payload.patientId || created.patientId || created.patient_id || undefined,
              doctor_id: payload.doctorId || undefined,
              doctor_name: payload.doctorName || undefined,
              specialization: payload.doctorSpecialty || 'General OPD',
              date: followUpDate,
              start_time: followUpTime || '10:30 AM',
              preferred_time_slot: followUpTime || '10:30 AM',
              appointment_type: followUpType || 'Follow-up Review',
              notes: followUpNotes || `Follow-up review booked during billing for Invoice ${cleanInvoiceNumber}.`,
            });
            if (folApt) {
              followUpMsg = ` & Follow-up review scheduled for ${followUpDate}`;
              try {
                const existingF = JSON.parse(localStorage.getItem('clinic_follow_ups') || '[]');
                existingF.unshift({
                  id: `FOL-${Date.now()}`,
                  patientName: payload.patientName,
                  patientId: payload.patientId || folApt.patientId || folApt.patient_id || created.patientId || '',
                  patientPhone: payload.patientPhone || '',
                  doctorName: payload.doctorName,
                  specialization: payload.doctorSpecialty,
                  followUpType: followUpType || 'Follow-up Review',
                  followUpDate: followUpDate,
                  followUpTime: followUpTime || '10:30 AM',
                  status: 'Scheduled',
                  reason: followUpNotes || 'Scheduled during billing',
                });
                localStorage.setItem('clinic_follow_ups', JSON.stringify(existingF));
              } catch (_) {}
            }
          }
        } catch (fErr) {
          console.warn('Could not schedule follow-up appointment:', fErr);
        }
      }

      const assignedUhid = createdAppointment?.patientId || createdAppointment?.patient_id || created.patientId || created.patient_id || payload.patientId || '';
      const tokenMsg = createdAppointment?.token ? ` · Daily Queue Token: ${createdAppointment.token}` : '';
      setSuccessMessage(
        shouldReturnToDashboard
          ? `Payment of ₹${grandTotal} recorded via ${paymentMethod}! Appointment for "${created.patientName || patientName}" (${assignedUhid}) officially booked in database${tokenMsg}. Returning to dashboard...`
          : `Invoice ${created.invoiceNumber || created.id} generated!${tokenMsg}${followUpMsg} Patient "${created.patientName || patientName}" (${assignedUhid}) booked successfully in database.`
      );
      setTimeout(() => {
        const dest = shouldReturnToDashboard
          ? `/dashboard?booked=true&patientName=${encodeURIComponent(created.patientName || patientName)}`
          : `/billing?tab=receipts&receiptId=${encodeURIComponent(created.id || created.invoiceNumber || '')}`;
        try {
          router.push(dest);
        } catch (_) {
          if (typeof window !== 'undefined') {
            window.location.assign(dest);
          }
        }
      }, 700);
    } catch (err) {
      console.error('Failed to create invoice in database:', err);
      setErrorMessage(err.message || 'Failed to save invoice to database.');
      setIsSubmitting(false);
    }
  };

  const paymentMethodOptions = [
    { label: 'UPI / QR Code', value: 'UPI', icon: QrCode },
    { label: 'Cash', value: 'Cash', icon: Banknote },
  ];

  return (
    <DashboardLayout
      title="Create New Invoice"
      subtitle="Generate itemized clinical OPD bills, prescribe medicines, and record payment collections in PostgreSQL."
      searchPlaceholder="Search patients by name, mobile or UHID..."
      backUrl={shouldReturnToDashboard ? '/dashboard' : '/billing'}
      actionButton={
        <Link
          href={shouldReturnToDashboard ? '/dashboard' : '/billing'}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#087E80] hover:bg-[#066567] text-white text-xs font-semibold rounded-lg transition-colors shadow-2xs shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{shouldReturnToDashboard ? 'Back to Dashboard' : 'Back to Invoices'}</span>
        </Link>
      }
    >
      <div className="w-full min-w-0 space-y-5">
        {/* Top Header Navigation & Back Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <Link
              href={shouldReturnToDashboard ? '/dashboard' : '/billing'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 text-xs font-semibold shadow-2xs transition-colors"
            >
              <ArrowLeft className="w-4 h-4 text-slate-500" />
              <span>{shouldReturnToDashboard ? 'Back to Dashboard' : 'Back to Billing'}</span>
            </Link>
            <span className="text-slate-300">/</span>
            <span className="font-semibold text-slate-800">Create New Invoice</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-[#087E80] border border-teal-200">
              <span className="w-1.5 h-1.5 rounded-full bg-[#087E80] animate-pulse" />
              Direct PostgreSQL Sync
            </span>
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2.5 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <p className="font-medium">{errorMessage}</p>
          </div>
        )}

        {/* Success Alert */}
        {successMessage && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2.5 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <p className="font-medium">{successMessage}</p>
          </div>
        )}

        {/* Appointment Checkout & Direct Payment Step */}
        {(isPendingAppointment || pendingAppointmentData) && (
          <div className="p-4 sm:p-5 bg-gradient-to-r from-teal-50 via-emerald-50/40 to-teal-50 border-2 border-[#087E80]/40 rounded-2xl shadow-sm space-y-3.5 animate-in fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#087E80] text-white flex items-center justify-center font-bold shrink-0 shadow-sm">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                    <span>Appointment for {patientName || pendingAppointmentData?.patientName}</span>
                    <span className="text-[10px] font-semibold bg-teal-100 text-[#087E80] px-2 py-0.5 rounded-full">
                      New Appointment
                    </span>
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Doctor: <strong className="text-slate-800">{doctorName || pendingAppointmentData?.doctorName}</strong> · Date: <strong className="text-slate-800">{pendingAppointmentData?.date || date}</strong> ({pendingAppointmentData?.startTime || time || 'OPD'}) · Total: <strong className="text-[#087E80] font-mono">₹{grandTotal}</strong>
                  </p>
                </div>
              </div>

              {/* Step 2 & 3: Select Payment Method & The Complete Button Appears */}
              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                <span className="text-xs font-bold text-slate-700">Receive via:</span>
                <div className="inline-flex p-1 bg-white rounded-xl border border-slate-300 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Cash')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      paymentMethod === 'Cash'
                        ? 'bg-[#087E80] text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    <span>Cash</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('UPI')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      paymentMethod === 'UPI'
                        ? 'bg-[#087E80] text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>UPI</span>
                  </button>
                </div>

                {/* Complete Button */}
                {paymentMethod && (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer shrink-0 animate-in fade-in"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Scheduling Appointment...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Complete Appointment ({paymentMethod} ₹{grandTotal})</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          onKeyDown={handleEnterKeyNavigation}
          className="space-y-6"
        >
          {/* Compact Invoice Metadata Bar */}
          <div className="bg-white rounded-xl border border-slate-200/80 px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Invoice Number */}
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0">
                <Receipt className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider leading-none mb-1">
                  Invoice Number
                </span>
                <span className="font-mono font-bold text-slate-900 text-xs sm:text-sm">
                  {invoiceNumber}
                </span>
              </div>
            </div>

            <div className="hidden sm:block h-7 w-px bg-slate-200/80" />

            {/* Invoice Date */}
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider leading-none mb-1">
                  Invoice Date
                </span>
                <span className="font-semibold text-slate-800 text-xs" suppressHydrationWarning>
                  {date}
                </span>
              </div>
            </div>

            <div className="hidden sm:block h-7 w-px bg-slate-200/80" />

            {/* Invoice Time */}
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider leading-none mb-1">
                  Invoice Time
                </span>
                <span className="font-semibold text-slate-800 text-xs" suppressHydrationWarning>
                  {time || '--:--'}
                </span>
              </div>
            </div>

            <div className="hidden md:block h-7 w-px bg-slate-200/80" />

            {/* System Generated Badge */}
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#087E80] bg-teal-50 border border-teal-200/80 px-2.5 py-1 rounded-lg">
              <span className="w-1.5 h-1.5 rounded-full bg-[#087E80]" />
              <span>Default Set • System Generated</span>
            </div>
          </div>

          {/* Card 2: Patient & Doctor Assignment */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                  <User className="w-4 h-4" />
                </div>
                <span>Patient &amp; Attending Doctor Details</span>
              </div>
              <span className="text-[11px] text-slate-400">
                Linked directly to hospital UHID &amp; staff registry
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Patient Selection: Search Bar with Live Suggestions + New Patient Option */}
              <div className="space-y-3 p-4 rounded-xl bg-slate-50/60 border border-slate-200/70 relative">
                {/* Header with Mode Toggle */}
                <div className="flex items-center justify-between pb-1 border-b border-slate-200/60">
                  <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#087E80]" />
                    <span>Patient Details</span>
                    <span className="text-rose-500">*</span>
                  </label>

                  <div className="flex items-center gap-1.5 text-[11px]">
                    {!isNewPatient ? (
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewPatient(true);
                          setPatientId('');
                          setPatientName(patientSearch.trim());
                          setPatientPhone('');
                          setIsPatientDropdownOpen(false);
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-[#087E80] hover:text-[#066567] hover:underline"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add New Patient</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewPatient(false);
                          setPatientName('');
                          setPatientPhone('');
                          setPatientSearch('');
                        }}
                        className="font-medium text-slate-500 hover:text-slate-800 hover:underline"
                      >
                        ← Search Existing
                      </button>
                    )}
                  </div>
                </div>

                {!isNewPatient ? (
                  /* Existing Patient Search with Suggestions */
                  <div className="space-y-2.5">
                    {patientId || patientName ? (
                      /* Selected Patient Confirmed Box */
                      <div className="p-3 bg-teal-50/80 border border-teal-200 rounded-xl flex items-center justify-between">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-[#087E80] text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {(patientName || 'P').charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 text-xs flex items-center gap-2 truncate">
                              <span>{patientName}</span>
                              {patientId ? (
                                <span className="text-[10px] font-mono font-semibold text-[#087E80] bg-white border border-teal-200 px-1.5 py-0.5 rounded">
                                  {patientId}
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold text-[#087E80] bg-white border border-teal-200 px-1.5 py-0.5 rounded">
                                  New Patient
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {patientPhone ? `Mobile: ${patientPhone}` : 'No mobile registered'}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPatientId('');
                            setPatientName('');
                            setPatientPhone('');
                            setPatientSearch('');
                          }}
                          className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 shadow-2xs transition-colors shrink-0 ml-2"
                        >
                          Change
                        </button>
                      </div>
                    ) : (
                      /* Search Bar Input & Dropdown Suggestions */
                      <div ref={patientDropdownRef} className="relative">
                        <div className="relative">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                          <input
                            type="text"
                            value={patientSearch}
                            onChange={(e) => {
                              setPatientSearch(e.target.value);
                              setIsPatientDropdownOpen(true);
                            }}
                            onFocus={() => setIsPatientDropdownOpen(true)}
                            placeholder="Type patient name to search (e.g. Ramesh, Priya)..."
                            className="w-full text-xs pl-9 pr-8 py-2.5 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] text-slate-800 placeholder:text-slate-400 font-medium"
                          />
                          {patientSearch && (
                            <button
                              type="button"
                              onClick={() => {
                                setPatientSearch('');
                                setIsPatientDropdownOpen(false);
                              }}
                              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {errors.patientName && (
                          <p className="text-[11px] text-rose-500 font-medium mt-1">
                            {errors.patientName}
                          </p>
                        )}

                        {/* Suggestions Dropdown */}
                        {isPatientDropdownOpen && (
                          <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-60 overflow-y-auto divide-y divide-slate-100">
                            {filteredPatients.length > 0 ? (
                              <>
                                <div className="px-3 py-1.5 bg-slate-50 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                                  {patientSearch.trim()
                                    ? `Matching Patients (${filteredPatients.length})`
                                    : `Hospital Patients (${filteredPatients.length})`}
                                </div>
                                {filteredPatients.map((p) => (
                                  <div
                                    key={p.id}
                                    onClick={() => handleSelectPatient(p)}
                                    className="p-2.5 hover:bg-teal-50/70 cursor-pointer transition-colors flex items-center justify-between"
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div className="w-6 h-6 rounded-full bg-teal-100 text-[#087E80] font-bold text-[11px] flex items-center justify-center shrink-0">
                                        {p.name.charAt(0).toUpperCase()}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs font-semibold text-slate-900 truncate">
                                          {p.name}
                                        </div>
                                        <div className="text-[11px] text-slate-400 font-mono">
                                          {p.id} {p.mobile && `• ${p.mobile}`}
                                        </div>
                                      </div>
                                    </div>
                                    <span className="text-[10px] text-[#087E80] bg-teal-50 border border-teal-200 px-2 py-0.5 rounded font-semibold shrink-0">
                                      Select
                                    </span>
                                  </div>
                                ))}

                                {patientSearch.trim() && (
                                  <div className="p-2 bg-slate-50/80 border-t border-slate-100">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setIsNewPatient(true);
                                        setPatientName(patientSearch.trim());
                                        setPatientPhone('');
                                        setPatientId('');
                                        setIsPatientDropdownOpen(false);
                                      }}
                                      className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-teal-50 hover:bg-teal-100/80 text-[#087E80] text-xs font-semibold border border-teal-200 transition-colors"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>
                                        Add "{patientSearch}" as New Patient (Enter Mobile No.)
                                      </span>
                                    </button>
                                  </div>
                                )}
                              </>
                            ) : (
                              <div className="p-4 text-center text-xs space-y-2">
                                <p className="text-slate-500">
                                  No patient found matching "{patientSearch}".
                                </p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsNewPatient(true);
                                    setPatientName(patientSearch.trim());
                                    setPatientPhone('');
                                    setPatientId('');
                                    setIsPatientDropdownOpen(false);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#087E80] text-white text-xs font-semibold hover:bg-[#066567] shadow-2xs transition-colors"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Add "{patientSearch}" as New Patient</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1">
                          <span>Type name to see suggestions</span>
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewPatient(true);
                              setPatientName(patientSearch.trim());
                              setPatientPhone('');
                              setPatientId('');
                              setIsPatientDropdownOpen(false);
                            }}
                            className="font-semibold text-[#087E80] hover:underline"
                          >
                            + Not found? Add new patient
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* New Patient Entry Form (Name & Mobile No) */
                  <div className="space-y-3 p-3 bg-teal-50/50 border border-teal-200/80 rounded-xl">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#087E80] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>New Patient Entry (Saved when bill is created)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewPatient(false);
                          setPatientName('');
                          setPatientPhone('');
                          setPatientSearch('');
                        }}
                        className="text-[11px] text-slate-500 hover:text-slate-800 underline font-medium"
                      >
                        ← Search existing patients
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Patient Full Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={patientName}
                          onChange={(e) => {
                            setPatientName(e.target.value);
                            if (errors.patientName) setErrors((prev) => ({ ...prev, patientName: null }));
                          }}
                          placeholder="e.g. Ramesh Chandra"
                          className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] text-slate-800"
                          required
                          autoFocus
                        />
                        {errors.patientName && (
                          <p className="text-[10px] text-rose-500 font-medium mt-1">
                            {errors.patientName}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Mobile Number <span className="text-rose-500">*</span>
                        </label>
                        <CountryCodePhoneInput
                          value={patientPhone}
                          onChange={(cleanNumber, details) => {
                            setPatientPhone(details.fullNumber);
                            if (errors.patientPhone) setErrors((prev) => ({ ...prev, patientPhone: null }));
                          }}
                          error={errors.patientPhone}
                          placeholder="98765 43210"
                        />
                        {errors.patientPhone && (
                          <p className="text-[10px] text-rose-500 font-medium mt-1">
                            {errors.patientPhone}
                          </p>
                        )}
                      </div>
                    </div>
                    <p className="text-[11px] text-teal-800/80">
                      When this bill is created, this patient will be automatically added to the clinic database with an auto-assigned UHID.
                    </p>
                  </div>
                )}
              </div>

              {/* Doctor Selection (Automatically fetched from Patient) */}
              <div className="space-y-3 p-4 rounded-xl bg-slate-50/60 border border-slate-200/70 relative">
                <div className="flex items-center justify-between pb-1 border-b border-slate-200/60">
                  <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <Stethoscope className="w-3.5 h-3.5 text-[#087E80]" />
                    <span>Attending / Prescribing Doctor</span>
                    <span className="text-rose-500">*</span>
                  </label>
                  {doctorSpecialty && !isCustomDoctor && (
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>{doctorSpecialty}</span>
                    </span>
                  )}
                  {isCustomDoctor && (
                    <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                      Visiting Doctor
                    </span>
                  )}
                </div>

                {isLoadingData ? (
                  <div className="flex items-center gap-2 text-xs text-slate-400 py-3">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#087E80]" />
                    <span>Loading consulting doctors...</span>
                  </div>
                ) : isDoctorFixed ? (
                  /* Fixed / Locked Doctor Card (No changes permitted in invoice section) */
                  <div className="space-y-1.5">
                    <div
                      className="w-full p-3 rounded-xl border border-slate-200/90 bg-slate-50/80 flex items-center justify-between cursor-default shadow-2xs"
                      title="Doctor is fixed from appointment booking and cannot be changed in the invoice section."
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-teal-100/70 border border-teal-200 text-[#087E80] font-bold text-xs flex items-center justify-center shrink-0">
                          {selectedDoctor?.avatar || doctorName?.charAt(0) || 'D'}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate flex items-center gap-2">
                            <span>{doctorName || 'Assigned Consulting Doctor'}</span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-700 bg-slate-200/80 border border-slate-300 px-2 py-0.5 rounded-md">
                              <Lock className="w-3 h-3 text-slate-500 stroke-[2.5]" />
                              Fixed Doctor
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                            {doctorSpecialty || 'General OPD'}
                            {selectedDoctor?.room ? ` • Room ${selectedDoctor.room}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0 ml-2">
                        {(selectedDoctor?.consultationFee || selectedDoctor?.consultation_fee) && (
                          <span className="text-[11px] font-semibold text-[#087E80] bg-white border border-teal-200 px-2 py-0.5 rounded-md shadow-2xs">
                            {selectedDoctor.consultationFee || selectedDoctor.consultation_fee}
                          </span>
                        )}
                        <div
                          className="w-7 h-7 rounded-lg bg-slate-200/70 flex items-center justify-center text-slate-400"
                          title="Doctor is locked and cannot be changed in invoice section"
                        >
                          <Lock className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 pt-0.5 text-[11px] text-slate-500 font-medium">
                      <Lock className="w-3 h-3 text-amber-600 shrink-0 stroke-[2.5]" />
                      <span>Doctor is fixed from appointment booking. Modifications are not allowed in the invoice section.</span>
                    </div>
                  </div>
                ) : !isCustomDoctor ? (
                  <div ref={doctorDropdownRef} className="relative space-y-2">
                    {/* Selected Doctor Display Card / Custom Dropdown Trigger */}
                    <button
                      type="button"
                      onClick={() => setIsDoctorDropdownOpen(!isDoctorDropdownOpen)}
                      className={`w-full p-3 rounded-xl border bg-white text-left transition-all flex items-center justify-between group hover:border-[#087E80]/70 ${
                        isDoctorDropdownOpen
                          ? 'border-[#087E80] ring-1 ring-[#087E80] shadow-sm'
                          : 'border-slate-200 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 text-[#087E80] font-bold text-xs flex items-center justify-center shrink-0">
                          {selectedDoctor?.avatar || doctorName?.charAt(0) || 'D'}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate flex items-center gap-2">
                            <span>{doctorName || 'Select Consulting Doctor'}</span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Active OPD
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                            {doctorSpecialty || 'General OPD'}
                            {selectedDoctor?.room ? ` • Room ${selectedDoctor.room}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0 ml-2">
                        {(selectedDoctor?.consultationFee || selectedDoctor?.consultation_fee) && (
                          <span className="text-[11px] font-semibold text-[#087E80] bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md">
                            {selectedDoctor.consultationFee || selectedDoctor.consultation_fee}
                          </span>
                        )}
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 group-hover:text-slate-600 transition-transform ${
                            isDoctorDropdownOpen ? 'rotate-180 text-[#087E80]' : ''
                          }`}
                        />
                      </div>
                    </button>

                    {/* Custom Doctor Dropdown Popover */}
                    {isDoctorDropdownOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-50 divide-y divide-slate-100 overflow-hidden animate-in fade-in zoom-in-95">
                        <div className="px-3 py-1.5 bg-slate-50 text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                          <span>Clinic Consulting Doctors ({doctors.length})</span>
                          <span className="text-[10px] text-slate-400">Click to assign</span>
                        </div>

                        <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                          {doctors.map((d) => {
                            const isSelected = d.id === doctorId || d.name === doctorName;
                            return (
                              <div
                                key={d.id}
                                onClick={() => handleSelectDoctor(d)}
                                className={`p-2.5 cursor-pointer transition-colors flex items-center justify-between ${
                                  isSelected
                                    ? 'bg-teal-50/70 border-l-2 border-[#087E80]'
                                    : 'hover:bg-slate-50'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div
                                    className={`w-7 h-7 rounded-lg font-bold text-[11px] flex items-center justify-center shrink-0 ${
                                      isSelected
                                        ? 'bg-[#087E80] text-white'
                                        : 'bg-slate-100 text-slate-700'
                                    }`}
                                  >
                                    {d.avatar || d.name.charAt(0)}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-slate-900 truncate flex items-center gap-1.5">
                                      <span>{d.name}</span>
                                      {isSelected && (
                                        <Check className="w-3.5 h-3.5 text-[#087E80] shrink-0" />
                                      )}
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                      {d.specialization || 'General OPD'}
                                      {d.room ? ` • ${d.room}` : ''}
                                    </div>
                                  </div>
                                </div>

                                <div className="text-right shrink-0 ml-2">
                                  <span className="text-[11px] font-semibold text-slate-700">
                                    {d.consultationFee || d.consultation_fee || '₹700'}
                                  </span>
                                  <div className="text-[10px] text-emerald-600 font-medium">Available</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="p-2 bg-slate-50/80">
                          <button
                            type="button"
                            onClick={() => {
                              setIsCustomDoctor(true);
                              setIsDoctorDropdownOpen(false);
                            }}
                            className="w-full text-center text-xs text-[#087E80] hover:text-[#066567] font-semibold py-1 hover:underline flex items-center justify-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Other / Visiting Doctor (Type Manually)</span>
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-0.5 text-[11px] text-slate-400">
                      <span>Click to switch doctor</span>
                      <button
                        type="button"
                        onClick={() => setIsCustomDoctor(true)}
                        className="font-medium text-[#087E80] hover:underline"
                      >
                        + Enter custom doctor
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Custom / Visiting Doctor Inputs */
                  <div className="space-y-3 p-3 bg-teal-50/50 border border-teal-200/80 rounded-xl">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#087E80] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Visiting / External Doctor</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsCustomDoctor(false);
                          if (doctors.length > 0) {
                            handleSelectDoctor(doctors[0]);
                          }
                        }}
                        className="text-[11px] text-slate-500 hover:text-slate-800 underline font-medium"
                      >
                        ← Choose clinic doctor
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Doctor Full Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={doctorName}
                          onChange={(e) => setDoctorName(e.target.value)}
                          placeholder="e.g. Dr. A. K. Sharma"
                          className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] text-slate-800 font-medium"
                          required
                          autoFocus
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Specialization
                        </label>
                        <input
                          type="text"
                          value={doctorSpecialty}
                          onChange={(e) => setDoctorSpecialty(e.target.value)}
                          placeholder="e.g. Dermatology / General OPD"
                          className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] text-slate-800"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Card 3: Itemized Line Items Table */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                  <FileText className="w-4 h-4" />
                </div>
                <span>Itemized Clinical Services &amp; Medicines</span>
                <span className="text-xs text-slate-400 font-normal">
                  ({items.length} item{items.length === 1 ? '' : 's'})
                </span>
              </div>

              {/* Action Buttons: Add Service, Add Medicine, Apply Discount */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsServiceModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-[#087E80] border border-teal-200 rounded-lg text-xs font-semibold transition-colors"
                >
                  <Stethoscope className="w-3.5 h-3.5" />
                  <span>+ Add Clinical Service</span>
                </button>

                {!isReceptionist && (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsMedicineModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors"
                    >
                      <Pill className="w-3.5 h-3.5" />
                      <span>+ Add Pharmacy Medicine</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsDiscountModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-xs font-semibold transition-colors"
                    >
                      <Percent className="w-3.5 h-3.5" />
                      <span>% Medicine Discount</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleAddItem}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Custom Item</span>
                </button>
              </div>
            </div>

            {/* By Default: Live Autocomplete Search Input Connected to Medicine Inventory & Lab Tests */}
            <div ref={quickSearchRef} className="relative space-y-2 pt-1">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-[#087E80] absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={quickSearchQuery}
                  onChange={(e) => {
                    setQuickSearchQuery(e.target.value);
                    setIsQuickSearchOpen(true);
                  }}
                  onFocus={() => {
                    if (quickSearchQuery.trim().length > 0) setIsQuickSearchOpen(true);
                  }}
                  placeholder="🔍 Type medicine (e.g. Irolix, Otinax, Paracetamol) or lab test (e.g. CBC, Vitamin D, Lipid) to search & click to add..."
                  className="w-full pl-10 pr-10 py-2.5 text-xs bg-slate-50/90 hover:bg-slate-50 focus:bg-white border-2 border-slate-200 focus:border-[#087E80] rounded-xl text-slate-900 placeholder:text-slate-400 font-medium transition-all focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 shadow-2xs"
                />
                {quickSearchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuickSearchQuery('');
                      setIsQuickSearchOpen(false);
                    }}
                    className="absolute right-3 p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Quick filter chips & catalog counters */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 overflow-x-auto text-[11px]">
                  <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Search Scope:</span>
                  <button
                    type="button"
                    onClick={() => setQuickSearchFilter('ALL')}
                    className={`px-2 py-0.5 rounded-md font-bold transition-colors cursor-pointer ${
                      quickSearchFilter === 'ALL'
                        ? 'bg-slate-800 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    All Items
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickSearchFilter('MED')}
                    className={`px-2 py-0.5 rounded-md font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                      quickSearchFilter === 'MED'
                        ? 'bg-teal-700 text-white shadow-2xs'
                        : 'bg-teal-50 text-teal-800 hover:bg-teal-100 border border-teal-200/60'
                    }`}
                  >
                    <Pill className="w-3 h-3" />
                    Medicines ({medicinesDb.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickSearchFilter('LAB')}
                    className={`px-2 py-0.5 rounded-md font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                      quickSearchFilter === 'LAB'
                        ? 'bg-blue-700 text-white shadow-2xs'
                        : 'bg-blue-50 text-blue-800 hover:bg-blue-100 border border-blue-200/60'
                    }`}
                  >
                    <FlaskConical className="w-3 h-3" />
                    Lab Tests ({labTestsDb.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickSearchFilter('SERVICE')}
                    className={`px-2 py-0.5 rounded-md font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                      quickSearchFilter === 'SERVICE'
                        ? 'bg-purple-700 text-white shadow-2xs'
                        : 'bg-purple-50 text-purple-800 hover:bg-purple-100 border border-purple-200/60'
                    }`}
                  >
                    <Stethoscope className="w-3 h-3" />
                    Services ({servicesDb.length})
                  </button>
                </div>

                <div className="text-[11px] text-slate-500 font-medium">
                  {items.length > 0 ? (
                    <span className="text-[#087E80] font-bold">
                      ✓ {items.length} item{items.length !== 1 ? 's' : ''} added to bill
                    </span>
                  ) : (
                    <span>Type above to search &amp; add multiple items</span>
                  )}
                </div>
              </div>

              {/* Autocomplete Dropdown List */}
              {isQuickSearchOpen && quickSearchQuery.trim().length > 0 && (
                <div className="absolute z-40 left-0 right-0 mt-1 bg-white border border-slate-300 rounded-xl shadow-2xl max-h-80 overflow-y-auto divide-y divide-slate-100 animate-in fade-in zoom-in-95">
                  <div className="px-3.5 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] font-bold text-slate-600">
                    <span>
                      Matching Inventory &amp; Lab Tests ({filteredQuickResults.length})
                    </span>
                    <span className="text-[10px] font-normal text-slate-500">
                      Click any item to add immediately · Multiple can be selected
                    </span>
                  </div>

                  {filteredQuickResults.length === 0 ? (
                    <div className="p-4 text-center space-y-2">
                      <p className="text-xs font-bold text-slate-600">
                        No medicine or lab test found matching &quot;<span className="text-slate-900">{quickSearchQuery}</span>&quot;
                      </p>
                      <button
                        type="button"
                        onClick={() => handleQuickAddCustom(quickSearchQuery)}
                        className="px-3 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#066567] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add as Custom Item: &quot;{quickSearchQuery}&quot;</span>
                      </button>
                    </div>
                  ) : (
                    filteredQuickResults.map((result) => {
                      if (result._itemType === 'medicine') {
                        const med = result;
                        const isStrip = (med.pack_size && Number(med.pack_size) > 1) || String(med.packaging_breakdown || '').toLowerCase().includes('strip');
                        const ps = Number(med.pack_size || 10);
                        const batch = (med.batches && med.batches.length > 0) ? med.batches[0] : null;
                        const batchNum = batch?.batch_number || med.batch_no || med.batchNumber || 'BAT-001';
                        const stripPrice = Number(batch?.selling_price || med.selling_price || med.sellingPrice || 150);
                        const stock = Number(med.stock_quantity ?? med.stockQuantity ?? 0);

                        return (
                          <div
                            key={`med-${med.id}`}
                            onClick={() => handleQuickAddMedicine(med)}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors hover:bg-teal-50/70 group"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-100 text-teal-800 border border-teal-200">
                                  <Pill className="w-2.5 h-2.5" />
                                  Medicine
                                </span>
                                <span className="text-xs font-bold text-slate-900 group-hover:text-[#087E80] transition-colors">
                                  {med.name}
                                </span>
                                {med.strength && (
                                  <span className="text-[11px] text-slate-500 font-mono">
                                    ({med.strength})
                                  </span>
                                )}
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 text-slate-600 border border-slate-200">
                                  Batch: {batchNum}
                                </span>
                                {isStrip && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    💊 {ps} Tab/Strip
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
                                <span className={stock > 0 ? "text-emerald-700 font-medium" : "text-rose-600 font-bold"}>
                                  {stock > 0 ? `In Stock: ${stock} units ${isStrip ? `(${(stock / ps).toFixed(1)} strips)` : ''}` : 'Out of stock'}
                                </span>
                                <span>•</span>
                                <span className="font-mono text-slate-700 font-bold">
                                  ₹{stripPrice.toFixed(2)} {isStrip ? '/ strip' : '/ unit'}
                                </span>
                                {med.category && (
                                  <>
                                    <span>•</span>
                                    <span>{med.category}</span>
                                  </>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="px-3 py-1 rounded-lg text-xs font-bold text-white bg-[#087E80] group-hover:bg-[#066567] transition-all shrink-0 shadow-2xs flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3 stroke-[3]" />
                              <span>Add</span>
                            </button>
                          </div>
                        );
                      }

                      if (result._itemType === 'lab_test') {
                        const test = result;
                        const price = Number(test.price ?? test.cost ?? 350);

                        return (
                          <div
                            key={`lab-${test.id}`}
                            onClick={() => handleQuickAddLabTest(test)}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors hover:bg-blue-50/70 group"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                                  <FlaskConical className="w-2.5 h-2.5" />
                                  Lab Test
                                </span>
                                <span className="text-xs font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                                  {test.test_name}
                                </span>
                                {test.test_code && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 text-slate-600 border border-slate-200">
                                    {test.test_code}
                                  </span>
                                )}
                                {test.category && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                                    {test.category}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
                                <span className="font-mono text-blue-700 font-bold">
                                  ₹{price.toFixed(2)}
                                </span>
                                {test.sample_type && (
                                  <>
                                    <span>•</span>
                                    <span>Sample: {test.sample_type}</span>
                                  </>
                                )}
                                {test.tat && (
                                  <>
                                    <span>•</span>
                                    <span>TAT: {test.tat}</span>
                                  </>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="px-3 py-1 rounded-lg text-xs font-bold text-white bg-blue-600 group-hover:bg-blue-700 transition-all shrink-0 shadow-2xs flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3 stroke-[3]" />
                              <span>Add</span>
                            </button>
                          </div>
                        );
                      }

                      if (result._itemType === 'service') {
                        const srv = result;
                        const price = Number(srv.price ?? srv.standard_fee ?? 500);

                        return (
                          <div
                            key={`srv-${srv.id}`}
                            onClick={() => handleQuickAddService(srv)}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors hover:bg-purple-50/70 group"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                                  <Stethoscope className="w-2.5 h-2.5" />
                                  Service
                                </span>
                                <span className="text-xs font-bold text-slate-900 group-hover:text-purple-700 transition-colors">
                                  {srv.name}
                                </span>
                                {srv.category && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-purple-50 text-purple-700 border border-purple-200">
                                    {srv.category}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
                                <span className="font-mono text-purple-700 font-bold">
                                  ₹{price.toFixed(2)}
                                </span>
                                {srv.department && (
                                  <>
                                    <span>•</span>
                                    <span>Dept: {srv.department}</span>
                                  </>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="px-3 py-1 rounded-lg text-xs font-bold text-white bg-purple-600 group-hover:bg-purple-700 transition-all shrink-0 shadow-2xs flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3 stroke-[3]" />
                              <span>Add</span>
                            </button>
                          </div>
                        );
                      }

                      return null;
                    })
                  )}
                </div>
              )}
            </div>

            {/* Quick Prescription Presets */}
            {!isReceptionist && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-500">
                <span className="font-medium text-slate-700 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-500" />
                  Quick Presets:
                </span>
                <button
                  type="button"
                  onClick={() => quickPrescribeMedicine('Paracetamol', '500mg', 'Tablet', 30)}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-md text-[11px] font-medium text-slate-700 transition-colors"
                >
                  + Paracetamol 500mg (₹30)
                </button>
                <button
                  type="button"
                  onClick={() => quickPrescribeMedicine('Cetirizine', '10mg', 'Tablet', 45)}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-md text-[11px] font-medium text-slate-700 transition-colors"
                >
                  + Cetirizine 10mg (₹45)
                </button>
                <button
                  type="button"
                  onClick={() => quickPrescribeMedicine('Amoxicillin', '500mg', 'Capsule', 120)}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-md text-[11px] font-medium text-slate-700 transition-colors"
                >
                  + Amoxicillin 500mg (₹120)
                </button>
                <button
                  type="button"
                  onClick={() => quickPrescribeMedicine('Vitamin C + Zinc', '500mg', 'Chewable', 85)}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-md text-[11px] font-medium text-slate-700 transition-colors"
                >
                  + Vit C + Zinc (₹85)
                </button>
              </div>
            )}

            {errors.items && (
              <p className="text-xs text-rose-600 font-medium">{errors.items}</p>
            )}

            {/* Line Items Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full min-w-[700px] text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
                    <th className="py-2.5 px-3 w-10 text-center">#</th>
                    <th className="py-2.5 px-3">Description &amp; Details</th>
                    <th className="py-2.5 px-3 w-32">Category</th>
                    <th className="py-2.5 px-3 w-20 text-center">Qty</th>
                    <th className="py-2.5 px-3 w-28 text-right">Unit Price (₹)</th>
                    <th className="py-2.5 px-3 w-24 text-right">Disc (%)</th>
                    <th className="py-2.5 px-3 w-28 text-right">Line Total (₹)</th>
                    <th className="py-2.5 px-3 w-12 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center bg-slate-50/50">
                        <div className="max-w-xs mx-auto space-y-2">
                          <div className="w-10 h-10 rounded-full bg-teal-50 border border-teal-200 text-[#087E80] flex items-center justify-center mx-auto">
                            <Pill className="w-5 h-5" />
                          </div>
                          <p className="font-bold text-slate-800 text-xs">No invoice items added yet</p>
                          <p className="text-[11px] text-slate-500">
                            Click <strong>&quot;+ Add Pharmacy Medicine&quot;</strong> or <strong>&quot;+ Add Service&quot;</strong> above to add billable items.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : items.map((item, idx) => (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3 text-center text-slate-400 font-mono">
                        {idx + 1}
                      </td>

                      {/* Description */}
                      <td className="py-3 px-3">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                          placeholder="e.g. Skin Biopsy / Paracetamol 500mg"
                          className="w-full text-xs px-2.5 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                          required
                        />
                        {item.dosageInstructions && (
                          <div className="text-[10px] text-slate-400 mt-1 pl-1">
                            Dosage: {item.dosageInstructions}
                          </div>
                        )}
                      </td>

                      {/* Category */}
                      <td className="py-3 px-3">
                        <select
                          value={item.category || 'Consultation'}
                          onChange={(e) => handleItemChange(item.id, 'category', e.target.value)}
                          className="w-full text-xs px-2 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:border-[#087E80]"
                        >
                          <option value="Consultation">Consultation</option>
                          <option value="Medicines">Medicines</option>
                          <option value="Procedures">Procedures</option>
                          <option value="Diagnostics">Diagnostics</option>
                          <option value="Laboratory Tests">Laboratory Tests</option>
                          <option value="Consumables">Consumables</option>
                        </select>
                      </td>

                      {/* Quantity */}
                      <td className="py-3 px-3 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <input
                            type="number"
                            min="1"
                            max="999"
                            value={item.quantity}
                            onChange={(e) => handleItemChange(item.id, 'quantity', e.target.value)}
                            className="w-16 text-center text-xs px-2 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:border-[#087E80]"
                            required
                          />
                          {item.unit_type === 'strip' ? (
                            <span
                              className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 inline-flex items-center gap-0.5 whitespace-nowrap"
                              title={`${Number(item.quantity) * Number(item.pack_size || 10)} tablets will be deducted from inventory`}
                            >
                              💊 {Number(item.quantity)} Strip{Number(item.quantity) > 1 ? 's' : ''} ({Number(item.quantity) * Number(item.pack_size || 10)} tabs)
                            </span>
                          ) : item.category === 'Medicines' || item.category === 'Pharmacy' ? (
                            <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 whitespace-nowrap">
                              📦 {Number(item.quantity)} Unit{Number(item.quantity) > 1 ? 's' : ''}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      {/* Unit Price */}
                      <td className="py-3 px-3 text-right">
                        <div className="flex flex-col items-end gap-0.5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.unitPrice}
                            onChange={(e) => handleItemChange(item.id, 'unitPrice', e.target.value)}
                            className="w-24 text-right text-xs px-2 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:border-[#087E80]"
                            required
                          />
                          {item.unit_type === 'strip' && (
                            <span className="text-[10px] text-emerald-700 font-semibold font-mono">
                              per strip
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Discount % */}
                      <td className="py-3 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={item.discountPercent !== undefined ? item.discountPercent : 0}
                          onChange={(e) => handleItemChange(item.id, 'discountPercent', e.target.value)}
                          placeholder="0"
                          className="w-16 text-right text-xs px-2 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:border-[#087E80]"
                        />
                      </td>

                      {/* Total */}
                      <td className="py-3 px-3 text-right font-bold text-slate-800 font-mono">
                        ₹{(item.total || 0).toLocaleString('en-IN')}
                      </td>

                      {/* Delete */}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors rounded-md cursor-pointer inline-flex items-center justify-center group"
                          title="Delete item"
                        >
                          <Trash2 className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Card 4: Billing Summary & Payment Ledger */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left side: Notes & Payment Method Details */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-card space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <CreditCard className="w-4 h-4 text-[#087E80]" />
                  <span>Payment Method &amp; Settlement</span>
                </div>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Full Settlement · No Due
                </span>
              </div>

              {/* Payment Mode (UPI or Cash only) */}
              <div className="space-y-3 pt-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Select Payment Method <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {paymentMethodOptions.map((opt) => {
                    const IconComp = opt.icon;
                    const isSelected = paymentMethod === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setPaymentMethod(opt.value)}
                        className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[#087E80] bg-teal-50 text-[#087E80] ring-1 ring-[#087E80] shadow-2xs font-bold'
                            : 'border-slate-200 hover:bg-slate-50 text-slate-700 bg-white'
                        }`}
                      >
                        <IconComp className="w-4 h-4 shrink-0" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Complete Button when payment method is selected */}
                {paymentMethod && (
                  <div className="pt-1 animate-in fade-in">
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={isSubmitting}
                      className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs sm:text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Scheduling Appointment &amp; Generating Invoice...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Complete Appointment ({paymentMethod} ₹{grandTotal})</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Transaction Reference / UTR */}
                <div className="pt-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Transaction Reference / UPI UTR / Cash Remark (Optional)
                  </label>
                  <input
                    type="text"
                    value={transactionReference}
                    onChange={(e) => setTransactionReference(e.target.value)}
                    placeholder={paymentMethod === 'UPI' ? 'e.g. UPI Reference / UTR Number' : 'e.g. Cash collected at clinic counter'}
                    className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80]"
                  />
                </div>
              </div>

              {/* Notes */}
              <div className="pt-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Clinical / Billing Instructions (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Follow-up review scheduled in 10 days. Take medication after food."
                  className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              {/* Optional Follow-up Scheduling Section */}
              <div className="pt-2">
                <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 text-[#087E80] flex items-center justify-center shrink-0">
                        <CalendarClock className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-xs font-bold text-slate-900">
                            Schedule Follow-up Visit
                          </h4>
                          <span className="text-[10px] font-semibold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                            Optional
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {hasFollowUp
                            ? 'Follow-up review will be automatically booked in calendar'
                            : 'Enable if patient needs a scheduled follow-up consultation'}
                        </p>
                      </div>
                    </div>

                    {/* Toggle Switch */}
                    <button
                      type="button"
                      onClick={() => setHasFollowUp(!hasFollowUp)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        hasFollowUp ? 'bg-[#087E80]' : 'bg-slate-200'
                      }`}
                      title={hasFollowUp ? 'Disable follow-up booking' : 'Enable optional follow-up booking'}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                          hasFollowUp ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {hasFollowUp && (
                    <div className="pt-3 border-t border-slate-100 space-y-3 animate-in fade-in duration-150">
                      {/* Quick days offset pills */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] text-slate-500 font-medium">Quick Date:</span>
                        {[
                          { label: '+3 Days', days: 3 },
                          { label: '+7 Days', days: 7 },
                          { label: '+14 Days', days: 14 },
                          { label: '+1 Month', days: 30 },
                        ].map((q) => (
                          <button
                            key={q.label}
                            type="button"
                            onClick={() => setFollowUpDaysOffset(q.days)}
                            className="px-2 py-0.5 rounded text-[10px] font-semibold bg-teal-50 text-[#087E80] hover:bg-teal-100 border border-teal-200 transition-colors cursor-pointer"
                          >
                            {q.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Follow-up Date */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Follow-up Date <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="date"
                            min={getLocalTodayDate()}
                            value={followUpDate}
                            onChange={(e) => {
                              const val = e.target.value;
                              const today = getLocalTodayDate();
                              setFollowUpDate(val < today ? today : val);
                            }}
                            className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                          />
                        </div>

                        {/* Follow-up Time */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Follow-up Time Slot
                          </label>
                          <select
                            value={followUpTime}
                            onChange={(e) => setFollowUpTime(e.target.value)}
                            className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                          >
                            <option value="09:30 AM">09:30 AM (Morning OPD)</option>
                            <option value="10:30 AM">10:30 AM (Morning OPD)</option>
                            <option value="11:30 AM">11:30 AM (Morning OPD)</option>
                            <option value="12:30 PM">12:30 PM (Midday)</option>
                            <option value="04:30 PM">04:30 PM (Evening OPD)</option>
                            <option value="05:30 PM">05:30 PM (Evening OPD)</option>
                            <option value="06:30 PM">06:30 PM (Evening OPD)</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Consultation Type */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Review Consultation Type
                          </label>
                          <select
                            value={followUpType}
                            onChange={(e) => setFollowUpType(e.target.value)}
                            className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                          >
                            <option value="Follow-up Review">Follow-up Review</option>
                            <option value="Routine Checkup">Routine Checkup</option>
                            <option value="Post-Procedure Review">Post-Procedure Review</option>
                            <option value="Chronic Condition Check">Chronic Condition Check</option>
                            <option value="Report Evaluation">Report Evaluation</option>
                          </select>
                        </div>

                        {/* Assigned Doctor Display */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Consulting Doctor
                          </label>
                          <div className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 font-medium truncate">
                            {doctorName || 'Assigned OPD Doctor'} ({doctorSpecialty || 'General OPD'})
                          </div>
                        </div>
                      </div>

                      {/* Reason / Notes */}
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Follow-up Reason / Clinical Notes
                        </label>
                        <input
                          type="text"
                          value={followUpNotes}
                          onChange={(e) => setFollowUpNotes(e.target.value)}
                          placeholder="e.g. Check wound healing, review skin response to topical medication"
                          className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right side: Calculation Breakdown Card */}
            <div className="lg:col-span-5 bg-gradient-to-br from-slate-50 to-teal-50/20 rounded-xl border border-teal-200/60 p-5 sm:p-6 shadow-card space-y-4">
              <div className="text-sm font-bold text-slate-900 pb-3 border-b border-slate-200/60 flex items-center justify-between">
                <span>Summary Breakdown</span>
                <span className="text-xs font-mono font-normal text-slate-500">
                  INR (₹)
                </span>
              </div>

              <div className="space-y-3 text-xs">
                {/* Subtotal */}
                <div className="flex items-center justify-between text-slate-600">
                  <span>Gross Subtotal:</span>
                  <span className="font-semibold text-slate-800 font-mono">
                    ₹{subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                {/* Dynamic Medicine Discount (Shown Above GST) */}
                <div className="pt-2.5 pb-2.5 border-t border-slate-200/60 space-y-2 bg-emerald-50/40 p-2.5 rounded-lg border border-emerald-100">
                  <div className="flex items-center justify-between text-slate-700">
                    <div className="flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="font-bold text-xs text-slate-800">Medicine Discount:</span>
                    </div>
                    <span className="font-mono font-bold text-emerald-700 text-xs">
                      {totalDiscount > 0 ? `-₹${totalDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '₹0.00'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={dynamicDiscountVal}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDynamicDiscountVal(val);
                          if (dynamicDiscountMode === 'percent') {
                            handleApplyMedicineDiscount(val, 'ALL');
                          } else {
                            handleApplyFlatDiscount(val);
                          }
                        }}
                        placeholder={dynamicDiscountMode === 'percent' ? "Type dynamic % discount (e.g. 10)..." : "Type dynamic ₹ discount (e.g. 50)..."}
                        className="w-full text-xs px-2.5 py-1.5 rounded-md border border-slate-300 bg-white font-mono focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                      />
                    </div>
                    <div className="flex items-center border border-slate-300 rounded-md overflow-hidden bg-white shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setDynamicDiscountMode('percent');
                          if (dynamicDiscountVal) handleApplyMedicineDiscount(dynamicDiscountVal, 'ALL');
                        }}
                        className={`px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                          dynamicDiscountMode === 'percent'
                            ? 'bg-[#087E80] text-white'
                            : 'bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        %
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDynamicDiscountMode('flat');
                          if (dynamicDiscountVal) handleApplyFlatDiscount(dynamicDiscountVal);
                        }}
                        className={`px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                          dynamicDiscountMode === 'flat'
                            ? 'bg-[#087E80] text-white'
                            : 'bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        ₹
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-600 pt-0.5">
                    <span>Taxable Amount (After Discount):</span>
                    <span className="font-mono font-bold text-slate-800">
                      ₹{(Math.max(0, subtotal - totalDiscount)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                {/* Tax / GST Selection (Shown Right Below Discount) */}
                <div className="pt-2 pb-2 border-b border-slate-200/60 space-y-2">
                  <div className="flex items-center justify-between text-slate-700">
                    <span className="font-medium">GST / Applicable Tax:</span>
                    <span className="font-semibold font-mono text-slate-800">
                      ₹{taxAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {[0, 5, 12, 18].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setTaxPercentage(pct)}
                        className={`flex-1 py-1 text-center rounded text-[11px] font-semibold border transition-all ${
                          taxPercentage === pct
                            ? 'bg-[#087E80] text-white border-[#087E80]'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Total Amount (No Due) */}
                <div className="pt-3 border-t border-slate-200/60">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-sm font-bold text-slate-900 block">Total Amount:</span>
                      <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        No Due (Settled in full)
                      </span>
                    </div>
                    <span className="text-2xl font-extrabold text-[#087E80] font-mono">
                      ₹{grandTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Form Action Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200">
            <Link
              href={shouldReturnToDashboard ? '/dashboard' : '/billing'}
              className="px-4 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
            >
              Cancel &amp; Return
            </Link>

            <button
              type="submit"
              disabled={isSubmitting || isLoadingData}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Scheduling Appointment...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {(pendingAppointmentData || isPendingAppointment)
                      ? `Complete Appointment (${paymentMethod} ₹${grandTotal})`
                      : 'Save & Generate Invoice'}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Select Clinical Service Modal */}
      <SelectServiceModal
        isOpen={isServiceModalOpen}
        onClose={() => setIsServiceModalOpen(false)}
        onAddService={handleAddServiceItem}
      />

      {/* Select Pharmacy Medicine Modal */}
      <SelectMedicineModal
        isOpen={isMedicineModalOpen}
        onClose={() => setIsMedicineModalOpen(false)}
        onAddMedicine={handleAddMedicineItem}
      />

      {/* Medicine Discount Modal */}
      <MedicineDiscountModal
        isOpen={isDiscountModalOpen}
        onClose={() => setIsDiscountModalOpen(false)}
        medicineItems={items.filter(
          (it) => it.category === 'Medicines' || it.category === 'Pharmacy'
        )}
        onApplyDiscount={handleApplyMedicineDiscount}
      />
    </DashboardLayout>
  );
}

export default function NewInvoicePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 text-[#087E80] animate-spin" />
            <p className="text-xs text-slate-500 font-medium">Loading Clinical Invoice Billing...</p>
          </div>
        </div>
      }
    >
      <NewInvoiceForm />
    </Suspense>
  );
}
