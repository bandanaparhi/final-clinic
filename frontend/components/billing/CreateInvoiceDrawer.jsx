'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Plus,
  Trash2,
  FileText,
  User,
  Calculator,
  Save,
  AlertCircle,
  Pill,
  Stethoscope,
  Sparkles,
  FlaskConical,
  Percent,
  Tag,
  ArrowLeft,
  CalendarClock,
  Lock,
  Search,
  Check,
  CheckCircle2,
} from 'lucide-react';
import { invoiceCategories } from '@/data/mockInvoices';
import {
  getPatients,
  getDoctors,
  getMedicines,
  getLabTests,
  getClinicalServices,
  createAppointment,
  getLocalTodayDate,
} from '@/services/api';
import { useApp } from '@/context/AppContext';
import SelectMedicineModal from './SelectMedicineModal';
import SelectServiceModal from './SelectServiceModal';
import MedicineDiscountModal from './MedicineDiscountModal';

export default function CreateInvoiceDrawer({
  isOpen,
  onClose,
  onSaveInvoice,
  initialData = null, // object for edit, null for create
}) {
  const { user } = useApp() || {};
  const isPharmacist = (user?.role || '').toLowerCase() === 'pharmacist';
  const isReceptionist = (user?.role || '').toLowerCase() === 'receptionist';
  const isEdit = Boolean(initialData);
  const [isNewPatient, setIsNewPatient] = useState(false);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [isMedicineModalOpen, setIsMedicineModalOpen] = useState(false);
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);
  const [dynamicDiscountMode, setDynamicDiscountMode] = useState('percent');
  const [dynamicDiscountVal, setDynamicDiscountVal] = useState('');

  // Default live autocomplete search states connected to Medicine Inventory & Lab Tests
  const [medicinesDb, setMedicinesDb] = useState([]);
  const [labTestsDb, setLabTestsDb] = useState([]);
  const [servicesDb, setServicesDb] = useState([]);
  const [quickSearchQuery, setQuickSearchQuery] = useState('');
  const [quickSearchFilter, setQuickSearchFilter] = useState('ALL'); // ALL | MED | LAB | SERVICE
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
  const quickSearchRef = useRef(null);

  const [formData, setFormData] = useState({
    invoiceNumber: '',
    patientId: '',
    patientName: '',
    patientPhone: '',
    doctorId: '',
    doctorName: '',
    doctorSpecialty: '',
    date: getLocalTodayDate(),
    time: '11:00 AM',
    dueDate: getLocalTodayDate(),
    invoiceType: isPharmacist ? 'Pharmacy' : 'Consultation',
    items: isPharmacist
      ? []
      : [
          {
            id: 1,
            description: 'Consultation (Dermatology)',
            category: 'Consultation',
            quantity: 1,
            unitPrice: 750,
            discount: 0,
            total: 750,
          },
        ],
    taxPercentage: 0,
    amountPaid: isPharmacist ? 0 : 750,
    paymentStatus: 'Pending',
    paymentMethod: '',
    transactionReference: '',
    notes: '',
  });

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

  // Click-outside listener for live search autocomplete dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (quickSearchRef.current && !quickSearchRef.current.contains(e.target)) {
        setIsQuickSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    let isMounted = true;
    if (isOpen) {
      Promise.all([
        getPatients().catch(() => []),
        getDoctors().catch(() => []),
        getMedicines().catch(() => []),
        getLabTests({ status: 'active' }).catch(() => []),
        getClinicalServices().catch(() => []),
      ]).then(([pts, docs, meds, labs, srvs]) => {
        if (!isMounted) return;
        setPatients(pts || []);
        setDoctors(docs || []);
        setMedicinesDb(meds || []);
        setLabTestsDb(labs || []);
        setServicesDb(srvs || []);

        if (initialData) {
          setFormData({
            invoiceNumber: initialData.invoiceNumber || initialData.id,
            patientId: initialData.patientId || pts[0]?.id || '',
            patientName: initialData.patientName || pts[0]?.name || 'Patient',
            patientPhone: initialData.patientPhone || pts[0]?.phone || '',
            doctorId: initialData.doctorId || docs[0]?.id || '',
            doctorName: initialData.doctorName || docs[0]?.name || '',
            doctorSpecialty: initialData.doctorSpecialty || docs[0]?.specialization || 'General OPD',
            date: initialData.date || new Date().toISOString().split('T')[0],
            time: initialData.time || '11:00 AM',
            dueDate: initialData.dueDate || initialData.date || new Date().toISOString().split('T')[0],
            invoiceType: initialData.invoiceType || 'Consultation',
            items: initialData.items && initialData.items.length > 0 ? initialData.items : [
              { id: 1, description: 'Consultation', category: 'Consultation', quantity: 1, unitPrice: initialData.total, discount: 0, total: initialData.total },
            ],
            taxPercentage: initialData.taxPercentage || 0,
            amountPaid: initialData.amountPaid !== undefined ? initialData.amountPaid : initialData.total,
            paymentStatus: initialData.status || 'Paid',
            paymentMethod: initialData.paymentMethod || 'UPI',
            transactionReference: initialData.transactionReference || '',
            notes: initialData.notes || '',
          });
        } else {
          const firstPatient = pts[0] || null;
          const firstDoctor = docs[0] || null;
          const randomSuffix = Math.floor(1000 + Math.random() * 9000);
          const today = new Date().toISOString().split('T')[0];

          setFormData({
            invoiceNumber: `INV-2026-${randomSuffix}`,
            patientId: firstPatient ? firstPatient.id : '',
            patientName: firstPatient ? firstPatient.name : '',
            patientPhone: firstPatient ? firstPatient.phone : '',
            doctorId: isPharmacist ? 'PHARM-STAFF' : (firstDoctor ? firstDoctor.id : ''),
            doctorName: isPharmacist ? 'Staff Pharmacist / OTC' : (firstDoctor ? firstDoctor.name : ''),
            doctorSpecialty: isPharmacist ? 'Pharmacy & Dispensary' : (firstDoctor ? (firstDoctor.specialization || 'General OPD') : ''),
            date: today,
            time: '11:00 AM',
            dueDate: today,
            invoiceType: isPharmacist ? 'Pharmacy' : 'Consultation',
            items: isPharmacist
              ? []
              : [
                  {
                    id: 1,
                    description: 'Consultation (OPD)',
                    category: 'Consultation',
                    quantity: 1,
                    unitPrice: 750,
                    discount: 0,
                    total: 750,
                  },
                ],
            taxPercentage: 0,
            amountPaid: 750,
            paymentStatus: 'Paid',
            paymentMethod: 'UPI',
            transactionReference: '',
            notes: '',
          });
        }
      }).catch((err) => {
        console.error('Failed to load data in invoice drawer:', err);
      });
    }

    return () => {
      isMounted = false;
    };
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  // Patient Selection Handler
  const handlePatientSelect = (e) => {
    const selectedId = e.target.value;
    const client = patients.find((c) => c.id === selectedId);
    if (client) {
      setFormData((prev) => ({
        ...prev,
        patientId: client.id,
        patientName: client.name,
        patientPhone: client.phone || '',
      }));
    }
  };

  // Doctor Selection Handler
  const handleDoctorSelect = (e) => {
    const docId = e.target.value;
    const doc = doctors.find((d) => d.id === docId);
    if (doc) {
      setFormData((prev) => ({
        ...prev,
        doctorId: doc.id,
        doctorName: doc.name,
        doctorSpecialty: doc.specialization || 'General OPD',
      }));
    }
  };

  // Line Item Handlers
  const handleAddItem = () => {
    const newItem = {
      id: Date.now(),
      description: 'Clinical Service',
      category: 'Consultation',
      quantity: 1,
      unitPrice: 500,
      discount: 0,
      total: 500,
    };
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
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
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, itemWithUnits],
    }));
  };

  const handleAddServiceItem = (serviceItem) => {
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, serviceItem],
    }));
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
      total: price,
      dosageInstructions: 'As directed by physician',
    };
    handleAddMedicineItem(newItem);
  };

  const handleRemoveItem = (id) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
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
          const cat = (m.category || '').toLowerCase();
          const sku = (m.sku || m.code || m.product_code || '').toLowerCase();
          const batches = Array.isArray(m.batches) ? m.batches : [];
          const batchMatch = batches.some((b) => (b.batch_number || '').toLowerCase().includes(q));
          return name.includes(q) || generic.includes(q) || cat.includes(q) || sku.includes(q) || batchMatch;
        })
        .slice(0, 15)
        .map((m) => ({ ...m, _itemType: 'medicine' }));
    }

    let labMatches = [];
    if (quickSearchFilter === 'ALL' || quickSearchFilter === 'LAB') {
      labMatches = (labTestsDb || [])
        .filter((l) => {
          const name = (l.name || l.test_name || '').toLowerCase();
          const code = (l.code || l.test_code || '').toLowerCase();
          const cat = (l.category || '').toLowerCase();
          const dept = (l.department || '').toLowerCase();
          return name.includes(q) || code.includes(q) || cat.includes(q) || dept.includes(q);
        })
        .slice(0, 15)
        .map((l) => ({ ...l, _itemType: 'lab_test' }));
    }

    let serviceMatches = [];
    if (quickSearchFilter === 'ALL' || quickSearchFilter === 'SERVICE') {
      serviceMatches = (servicesDb || [])
        .filter((s) => {
          const name = (s.name || s.service_name || '').toLowerCase();
          const cat = (s.category || '').toLowerCase();
          const spec = (s.specialty || s.department || '').toLowerCase();
          return name.includes(q) || cat.includes(q) || spec.includes(q);
        })
        .slice(0, 8)
        .map((s) => ({ ...s, _itemType: 'service' }));
    }

    return [...medMatches, ...labMatches, ...serviceMatches].slice(0, 25);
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

    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
    setQuickSearchQuery('');
    setIsQuickSearchOpen(false);
  };

  const handleQuickAddLabTest = (test) => {
    const price = Number(test.price ?? test.cost ?? 350);
    const testName = test.test_name || test.name || 'Laboratory Test';
    const testCode = test.test_code || test.code;
    const newItem = {
      id: Date.now() + Math.random(),
      description: `${testName}${testCode ? ` [Code: ${testCode}]` : ''}`,
      category: 'Laboratory Tests',
      quantity: 1,
      unitPrice: price,
      discountPercent: 0,
      discount: 0,
      total: price,
      specialty: test.category || 'Diagnostics / Lab',
      lab_test_id: test.id,
      test_code: testCode,
    };

    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
    setQuickSearchQuery('');
    setIsQuickSearchOpen(false);
  };

  const handleQuickAddService = (service) => {
    const price = Number(service.price ?? service.standard_fee ?? 500);
    const sName = service.name || service.service_name || 'Clinical Service';
    const sCode = service.code || service.service_code;
    const newItem = {
      id: Date.now() + Math.random(),
      description: `${sName}${sCode ? ` (${sCode})` : ''}`,
      category: service.category || 'Consultation',
      quantity: 1,
      unitPrice: price,
      discountPercent: 0,
      discount: 0,
      total: price,
      specialty: service.department || service.specialty || 'OPD',
      service_id: service.id,
    };

    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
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
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
    setQuickSearchQuery('');
    setIsQuickSearchOpen(false);
  };

  const handleApplyFlatDiscount = (flatAmount) => {
    const numFlat = Math.max(0, Number(flatAmount) || 0);
    setFormData((prev) => {
      const medItems = prev.items.filter((it) => it.category === 'Medicines' || it.category === 'Pharmacy');
      const targetItems = medItems.length > 0 ? medItems : prev.items;
      const targetSub = targetItems.reduce((acc, it) => acc + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0);
      if (targetSub <= 0) return prev;
      const updatedItems = prev.items.map((it) => {
        const isTarget = targetItems.some((t) => t.id === it.id);
        if (!isTarget) return it;
        const lineRaw = (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0);
        const lineShare = Math.round((lineRaw / targetSub) * numFlat * 100) / 100;
        const lineDisc = Math.min(lineRaw, lineShare);
        const linePct = lineRaw > 0 ? Math.round((lineDisc / lineRaw) * 100) : 0;
        return {
          ...it,
          discountPercent: linePct,
          discount: lineDisc,
          total: Math.max(0, lineRaw - lineDisc),
        };
      });
      return { ...prev, items: updatedItems };
    });
  };

  const handleItemChange = (id, field, value) => {
    setFormData((prev) => {
      const updatedItems = prev.items.map((item) => {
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
      });
      return { ...prev, items: updatedItems };
    });
  };

  const handleApplyMedicineDiscount = (percent, targetScope) => {
    setFormData((prev) => {
      const updatedItems = prev.items.map((item) => {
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
      });
      return { ...prev, items: updatedItems };
    });
  };

  // Financial Calculations
  const subtotal = Math.round(formData.items.reduce((sum, item) => sum + ((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0)), 0) * 100) / 100;
  const totalItemDiscount = Math.round(formData.items.reduce((sum, item) => sum + (Number(item.discount) || 0), 0) * 100) / 100;
  const taxableAmount = Math.max(0, subtotal - totalItemDiscount);
  const taxAmount = Math.round(((taxableAmount * (Number(formData.taxPercentage) || 0)) / 100) * 100) / 100;
  const grandTotal = Math.max(0, Math.round((taxableAmount + taxAmount) * 100) / 100);
  const amountPaid = Math.round((Number(formData.amountPaid) || 0) * 100) / 100;
  const balanceDue = Math.max(0, Math.round((grandTotal - amountPaid) * 100) / 100);

  const validate = () => {
    const newErrors = {};
    if (!formData.patientName.trim() && !isPharmacist && formData.invoiceType !== 'Pharmacy' && formData.patientId !== 'WALK-IN') {
      newErrors.patientName = 'Patient name is required';
    }
    if (!formData.invoiceNumber.trim()) newErrors.invoiceNumber = 'Invoice number is required';
    if (formData.items.length === 0) newErrors.items = 'At least one line item is required';

    for (const item of formData.items) {
      if (!item.description.trim()) {
        newErrors.items = 'Item description cannot be empty';
        break;
      }
      if (item.quantity <= 0) {
        newErrors.items = 'Item quantity must be greater than 0';
        break;
      }
      if (item.unitPrice < 0) {
        newErrors.items = 'Item price cannot be negative';
        break;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    let finalAmountPaid = isEdit ? (Number(formData.amountPaid) || 0) : 0;
    let finalStatus = isEdit ? (formData.paymentStatus || 'Pending') : 'Pending';
    if (finalAmountPaid >= grandTotal && grandTotal > 0) {
      finalStatus = 'Paid';
    } else if (finalAmountPaid > 0 && finalAmountPaid < grandTotal) {
      finalStatus = 'Partially Paid';
    } else {
      finalStatus = 'Pending';
    }

    const firstItem = formData.items[0];
    const summaryService = firstItem ? firstItem.description : 'Clinical Services';
    const otherItemCount = formData.items.length - 1;
    const summaryItems = otherItemCount > 0 ? `${otherItemCount} additional item${otherItemCount > 1 ? 's' : ''}` : '';

    const newInvoice = {
      id: formData.invoiceNumber,
      invoiceNumber: formData.invoiceNumber,
      patientId: isNewPatient ? '' : (formData.patientId || 'WALK-IN'),
      patientName: formData.patientName.trim() || 'Walk-in Customer',
      patientPhone: formData.patientPhone.trim(),
      patientAvatar: patients.find((c) => c.id === formData.patientId)?.avatar || null,
      doctorId: formData.doctorId,
      doctorName: formData.doctorName,
      doctorSpecialty: formData.doctorSpecialty,
      date: formData.date,
      time: formData.time || '11:00 AM',
      dueDate: formData.dueDate,
      invoiceType: isPharmacist ? 'Pharmacy' : (formData.invoiceType || 'Consultation'),
      invoice_type: isPharmacist ? 'Pharmacy' : (formData.invoiceType || 'Consultation'),
      created_by_role: isPharmacist ? 'pharmacist' : (user?.role || 'receptionist'),
      created_by_name: user?.full_name || (isPharmacist ? 'Suresh Verma' : 'Kavita Sen'),
      received_by: `${user?.full_name || (isPharmacist ? 'Suresh Verma' : 'Kavita Sen')} (${isPharmacist ? 'Pharmacist' : 'Receptionist'})`,
      items: formData.items,
      summaryService,
      summaryItems,
      subtotal,
      discount: totalItemDiscount,
      tax: taxAmount,
      total: grandTotal,
      amountPaid: amountPaid,
      balanceDue: balanceDue,
      status: finalStatus,
      paymentMethod: formData.paymentMethod,
      transactionReference: formData.transactionReference,
      paymentDate: amountPaid > 0 ? formData.date : '',
      notes: formData.notes,
    };

    onSaveInvoice(newInvoice);

    // Schedule Optional Follow-up Appointment if enabled
    if (hasFollowUp && followUpDate) {
      const today = getLocalTodayDate();
      if (followUpDate >= today) {
        createAppointment({
          patient_name: formData.patientName,
          patient_phone: formData.patientPhone || undefined,
          patient_id: formData.patientId || undefined,
          doctor_id: formData.doctorId || undefined,
          doctor_name: formData.doctorName || undefined,
          specialization: formData.doctorSpecialty || 'General OPD',
          date: followUpDate,
          start_time: followUpTime || '10:30 AM',
          preferred_time_slot: followUpTime || '10:30 AM',
          appointment_type: followUpType || 'Follow-up Review',
          notes: followUpNotes || `Follow-up review booked during billing for Invoice ${formData.invoiceNumber}.`,
        }).catch((err) => console.warn('Could not book follow-up appointment:', err));

        try {
          const existingF = JSON.parse(localStorage.getItem('clinic_follow_ups') || '[]');
          existingF.unshift({
            id: `FOL-${Date.now()}`,
            patientName: formData.patientName,
            patientId: formData.patientId || '',
            patientPhone: formData.patientPhone || '',
            doctorName: formData.doctorName,
            specialization: formData.doctorSpecialty,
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

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className="w-screen max-w-full sm:max-w-2xl bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-14 px-4 sm:px-6 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 -ml-1 text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 rounded-lg transition-colors flex items-center gap-1 text-xs font-semibold"
                title="Back to invoices"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Back</span>
              </button>
              <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {isEdit ? 'Edit Invoice' : 'Create Invoice'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {isEdit ? 'Modify clinical bill details and line items' : 'Generate new patient invoice and itemized charges'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form Content */}
          <form
            id="invoice-form"
            onSubmit={handleSubmit}
            className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5"
          >
            {/* Section 1: Patient & Doctor Info */}
            <div className="p-4 bg-slate-50/70 border border-slate-200/80 rounded-xl space-y-3.5">
              <div className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#087E80]" />
                Patient & Clinical Information
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700">
                      {isNewPatient ? 'New Patient Name' : 'Select Patient'} <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewPatient(!isNewPatient);
                        if (!isNewPatient) {
                          setFormData((prev) => ({ ...prev, patientId: '', patientName: '', patientPhone: '' }));
                        } else if (patients.length > 0) {
                          const p = patients[0];
                          setFormData((prev) => ({ ...prev, patientId: p.id, patientName: p.name, patientPhone: p.phone || '' }));
                        }
                      }}
                      className="text-[11px] font-semibold text-[#087E80] hover:underline"
                    >
                      {isNewPatient ? '← Select Existing' : '+ Add New Patient'}
                    </button>
                  </div>
                  {isNewPatient ? (
                    <input
                      type="text"
                      placeholder="e.g. Ramesh Patel"
                      value={formData.patientName}
                      onChange={(e) => setFormData({ ...formData, patientName: e.target.value })}
                      className="w-full text-xs px-3 py-2 border border-teal-300 rounded-lg bg-teal-50/30 focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                      required
                    />
                  ) : (
                    <select
                      value={formData.patientId}
                      onChange={handlePatientSelect}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    >
                      {patients.length === 0 ? (
                        <option value="">No registered patients found</option>
                      ) : (
                        patients.map((client) => (
                          <option key={client.id} value={client.id}>
                            {client.name} ({client.id})
                          </option>
                        ))
                      )}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Patient Phone
                  </label>
                  <input
                    type="text"
                    value={formData.patientPhone}
                    onChange={(e) => setFormData({ ...formData, patientPhone: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700">
                      Assigned Doctor
                    </label>
                    {formData.doctorId && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-700 bg-slate-200/80 border border-slate-300 px-1.5 py-0.2 rounded">
                        <Lock className="w-2.5 h-2.5 text-slate-500 stroke-[2.5]" />
                        Fixed Doctor
                      </span>
                    )}
                  </div>
                  <select
                    value={formData.doctorId}
                    onChange={handleDoctorSelect}
                    disabled={Boolean(formData.doctorId)}
                    className={`w-full text-xs px-3 py-2 border border-slate-200 rounded-lg ${
                      formData.doctorId
                        ? 'bg-slate-100 text-slate-700 font-semibold cursor-not-allowed'
                        : 'bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]'
                    }`}
                    title={formData.doctorId ? 'Doctor is fixed once selected and cannot be changed in the invoice section.' : 'Select consulting doctor'}
                  >
                    {doctors.length === 0 ? (
                      <option value="">No doctors registered</option>
                    ) : (
                      doctors.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {doc.name} — {doc.specialization || 'General OPD'}
                        </option>
                      ))
                    )}
                  </select>
                  {formData.doctorId && (
                    <p className="text-[10px] text-slate-500 font-medium mt-1 flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                      <span>Doctor is fixed for this invoice and cannot be changed.</span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Invoice Type
                  </label>
                  <select
                    value={formData.invoiceType}
                    onChange={(e) => setFormData({ ...formData, invoiceType: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  >
                    {invoiceCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Section 2: Invoice Numbers & Dates */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Invoice Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.invoiceNumber}
                  onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg font-mono bg-slate-50 text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Invoice Date
                </label>
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Due Date
                </label>
                <input
                  type="date"
                  value={formData.dueDate}
                  onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>
            </div>

            {/* Section 3: Itemized Line Items */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-1 border-b border-slate-100 gap-2">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5 text-[#087E80]" />
                  Itemized Clinical Services &amp; Medicines
                </h4>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsServiceModalOpen(true)}
                    className="px-3 py-1 text-xs font-bold text-white bg-[#087E80] hover:bg-[#066567] rounded-lg transition-all flex items-center gap-1.5 shadow-xs"
                    id="btn-add-services-modal"
                  >
                    <Stethoscope className="w-3.5 h-3.5" />
                    <span>+ Add Services</span>
                  </button>
                  {!isReceptionist && (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsMedicineModalOpen(true)}
                        className="px-3 py-1 text-xs font-bold text-[#087E80] hover:text-white bg-teal-50 hover:bg-[#087E80] border border-teal-200 rounded-lg transition-all flex items-center gap-1.5 shadow-2xs"
                      >
                        <Pill className="w-3.5 h-3.5" />
                        <span>+ Add Medicine</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsDiscountModalOpen(true)}
                        className="px-2.5 py-1 text-xs font-bold text-emerald-700 hover:text-white bg-emerald-50 hover:bg-emerald-600 border border-emerald-300 rounded-lg transition-all flex items-center gap-1.5 shadow-2xs"
                        title="Add specific % discount on medicine"
                        id="btn-medicine-discount"
                      >
                        <Percent className="w-3.5 h-3.5" />
                        <span>% Medicine Discount</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors flex items-center gap-1 shadow-2xs"
                    title="Add blank custom line item"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Custom</span>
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
                    placeholder="🔍 Search medicine inventory or lab tests (live search on every letter)..."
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
                    {formData.items.length > 0 ? (
                      <span className="text-[#087E80] font-bold">
                        ✓ {formData.items.length} item{formData.items.length !== 1 ? 's' : ''} added to bill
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
                                    Clinical Service
                                  </span>
                                  <span className="text-xs font-bold text-slate-900 group-hover:text-purple-700 transition-colors">
                                    {srv.name}
                                  </span>
                                  {srv.code && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 text-slate-600 border border-slate-200">
                                      {srv.code}
                                    </span>
                                  )}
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
                                  {(srv.department || srv.specialty) && (
                                    <>
                                      <span>•</span>
                                      <span>Dept: {srv.department || srv.specialty}</span>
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

              {/* Quick Popular Clinical Services Presets */}
              <div className="p-2.5 bg-gradient-to-r from-teal-50/70 to-emerald-50/40 border border-teal-200/80 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-700 font-semibold">
                  <span className="flex items-center gap-1 text-[#087E80]">
                    <Stethoscope className="w-3 h-3" /> Quick Add Popular Clinical Services:
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsServiceModalOpen(true)}
                    className="text-[#087E80] hover:underline text-[10px] font-bold"
                  >
                    Browse All Services ({'>'})
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAddServiceItem({
                      id: Date.now() + 1,
                      description: 'Dermatology Consultation',
                      category: 'Consultation',
                      quantity: 1,
                      unitPrice: 750,
                      discount: 0,
                      total: 750,
                      specialty: 'Dermatology',
                    })}
                    className="px-2 py-0.5 rounded-md text-[10px] bg-white border border-teal-200 hover:border-[#087E80] text-slate-700 hover:text-[#087E80] font-medium transition-colors shadow-2xs"
                  >
                    + Derm. Consultation (₹750)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddServiceItem({
                      id: Date.now() + 2,
                      description: 'Fractional CO2 Laser Resurfacing',
                      category: 'Procedure',
                      quantity: 1,
                      unitPrice: 3500,
                      discount: 0,
                      total: 3500,
                      specialty: 'Cosmetology',
                    })}
                    className="px-2 py-0.5 rounded-md text-[10px] bg-white border border-teal-200 hover:border-[#087E80] text-slate-700 hover:text-[#087E80] font-medium transition-colors shadow-2xs"
                  >
                    + CO2 Laser (₹3,500)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddServiceItem({
                      id: Date.now() + 3,
                      description: 'PRP Hair Restoration Therapy',
                      category: 'Procedure',
                      quantity: 1,
                      unitPrice: 4200,
                      discount: 0,
                      total: 4200,
                      specialty: 'Trichology',
                    })}
                    className="px-2 py-0.5 rounded-md text-[10px] bg-white border border-teal-200 hover:border-[#087E80] text-slate-700 hover:text-[#087E80] font-medium transition-colors shadow-2xs"
                  >
                    + PRP Therapy (₹4,200)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddServiceItem({
                      id: Date.now() + 4,
                      description: 'Complete Blood Count (CBC) with ESR',
                      category: 'Laboratory Tests',
                      quantity: 1,
                      unitPrice: 450,
                      discount: 0,
                      total: 450,
                      specialty: 'Pathology',
                    })}
                    className="px-2 py-0.5 rounded-md text-[10px] bg-white border border-teal-200 hover:border-[#087E80] text-slate-700 hover:text-[#087E80] font-medium transition-colors shadow-2xs"
                  >
                    + CBC + ESR Lab (₹450)
                  </button>
                </div>
              </div>

              {/* Quick Common Medicines Presets */}
              {!isReceptionist && (
                <div className="p-2.5 bg-gradient-to-r from-teal-50/60 to-slate-50 border border-teal-100/80 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-600 font-semibold">
                    <span className="flex items-center gap-1 text-[#087E80]">
                      <Pill className="w-3 h-3" /> Quick Add Common Medicines:
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsMedicineModalOpen(true)}
                      className="text-[#087E80] hover:underline text-[10px] font-bold"
                    >
                      Browse Pharmacy Stock →
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => quickPrescribeMedicine('Crocin (Paracetamol)', '500mg', '15 tabs', 45)}
                      className="px-2 py-0.5 rounded-md text-[10px] bg-white border border-teal-200 hover:border-[#087E80] text-slate-700 hover:text-[#087E80] font-medium transition-colors shadow-2xs"
                    >
                      + Crocin 500mg (₹45)
                    </button>
                    <button
                      type="button"
                      onClick={() => quickPrescribeMedicine('Azithral (Azithromycin)', '500mg', '3 tabs', 180)}
                      className="px-2 py-0.5 rounded-md text-[10px] bg-white border border-teal-200 hover:border-[#087E80] text-slate-700 hover:text-[#087E80] font-medium transition-colors shadow-2xs"
                    >
                      + Azithral 500mg (₹180)
                    </button>
                    <button
                      type="button"
                      onClick={() => quickPrescribeMedicine('Cetzine (Cetirizine)', '10mg', '10 tabs', 65)}
                      className="px-2 py-0.5 rounded-md text-[10px] bg-white border border-teal-200 hover:border-[#087E80] text-slate-700 hover:text-[#087E80] font-medium transition-colors shadow-2xs"
                    >
                      + Cetzine 10mg (₹65)
                    </button>
                    <button
                      type="button"
                      onClick={() => quickPrescribeMedicine('Pantodac (Pantoprazole)', '40mg', '15 tabs', 140)}
                      className="px-2 py-0.5 rounded-md text-[10px] bg-white border border-teal-200 hover:border-[#087E80] text-slate-700 hover:text-[#087E80] font-medium transition-colors shadow-2xs"
                    >
                      + Pantodac 40mg (₹140)
                    </button>
                    <button
                      type="button"
                      onClick={() => quickPrescribeMedicine('Augmentin (Amox-Clav)', '625mg', '10 tabs', 240)}
                      className="px-2 py-0.5 rounded-md text-[10px] bg-white border border-teal-200 hover:border-[#087E80] text-slate-700 hover:text-[#087E80] font-medium transition-colors shadow-2xs"
                    >
                      + Augmentin 625mg (₹240)
                    </button>
                  </div>
                </div>
              )}

              {errors.items && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {errors.items}
                </div>
              )}

              <div className="space-y-2.5">
                {formData.items.length === 0 ? (
                  <div className="p-5 rounded-xl border border-dashed border-teal-300 bg-teal-50/40 text-center space-y-2.5">
                    <div className="w-9 h-9 rounded-full bg-teal-100 text-[#087E80] flex items-center justify-center mx-auto shadow-2xs">
                      <Pill className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-800">No invoice items added yet</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Add medicines from the pharmacy catalogue or select clinical services above.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsMedicineModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#087E80] hover:bg-[#066567] transition-colors shadow-2xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Medicine
                    </button>
                  </div>
                ) : formData.items.map((item, index) => (
                    <div
                      key={item.id}
                      className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-slate-500">
                            Line #{index + 1}
                          </span>
                          {(item.category === 'Medicines' || item.category === 'Pharmacy') && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-[#087E80] border border-teal-200">
                              <Pill className="w-3 h-3" /> Pharmacy Medicine
                            </span>
                          )}
                          {item.specialty && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                              {item.specialty}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          className="px-2 py-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors rounded-md cursor-pointer flex items-center gap-1 text-[11px] font-medium group"
                          title="Delete item"
                        >
                          <Trash2 className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
                          <span className="hidden sm:inline text-[10px] text-slate-400 group-hover:text-rose-600">Delete</span>
                        </button>
                      </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-5">
                        <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                          Description
                        </label>
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                          placeholder="e.g. Consultation, Blood Test"
                          className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                          Category
                        </label>
                        <select
                          value={item.category}
                          onChange={(e) => handleItemChange(item.id, 'category', e.target.value)}
                          className="w-full text-xs px-2 py-1.5 border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                        >
                          {invoiceCategories.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                          {item.unit_type === 'strip' ? 'Qty (Strips)' : 'Qty'}
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(item.id, 'quantity', e.target.value)}
                          className="w-full text-xs px-2 py-1.5 border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] text-center"
                        />
                        {item.unit_type === 'strip' ? (
                          <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-1 py-0.5 rounded border border-emerald-200 block text-center mt-1 whitespace-nowrap">
                            💊 {Number(item.quantity)} Strip{Number(item.quantity) > 1 ? 's' : ''} ({Number(item.quantity) * Number(item.pack_size || 10)} tabs)
                          </span>
                        ) : item.category === 'Medicines' || item.category === 'Pharmacy' ? (
                          <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-1 py-0.5 rounded border border-slate-200 block text-center mt-1 whitespace-nowrap">
                            📦 {Number(item.quantity)} Unit{Number(item.quantity) > 1 ? 's' : ''}
                          </span>
                        ) : null}
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                          Unit Price (₹) {item.unit_type === 'strip' ? '/ Strip' : ''}
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(e) => handleItemChange(item.id, 'unitPrice', e.target.value)}
                          className="w-full text-xs px-2 py-1.5 border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                        />
                      </div>

                      <div className="sm:col-span-1 text-right">
                        <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                          Total
                        </label>
                        <div className="text-xs font-bold text-slate-900 pt-1.5">
                          ₹{item.total}
                        </div>
                      </div>
                    </div>

                    {/* Dedicated % Discount on Medicine Row */}
                    {(item.category === 'Medicines' || item.category === 'Pharmacy') && (
                      <div className="pt-2 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-2 text-xs bg-emerald-50/40 p-2 rounded-lg">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-slate-700 font-semibold text-[11px] flex items-center gap-1">
                            <Tag className="w-3 h-3 text-emerald-600" /> % Discount on Medicine:
                          </span>
                          <div className="flex items-center gap-1">
                            {[0, 5, 10, 15, 20].map((pct) => (
                              <button
                                key={pct}
                                type="button"
                                onClick={() => handleItemChange(item.id, 'discountPercent', pct)}
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all border ${
                                  (Number(item.discountPercent) === pct || (!item.discountPercent && pct === 0 && !item.discount))
                                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700'
                                }`}
                              >
                                {pct === 0 ? '0%' : `${pct}%`}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              placeholder="%"
                              value={item.discountPercent !== undefined && item.discountPercent !== null ? item.discountPercent : ''}
                              onChange={(e) => handleItemChange(item.id, 'discountPercent', e.target.value)}
                              className="w-14 text-[11px] px-1.5 py-0.5 border border-slate-200 rounded bg-white text-center font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                            <span className="text-[10px] text-slate-500 font-bold">% off</span>
                          </div>
                        </div>

                        {item.discount > 0 && (
                          <div className="text-[11px] text-emerald-700 font-bold bg-white px-2 py-0.5 rounded border border-emerald-200 shadow-2xs">
                            Savings: -₹{item.discount.toLocaleString('en-IN')} ({item.discountPercent}% off)
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Section 4: Totals & Tax */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Gross Subtotal</span>
                <span className="font-semibold text-slate-800 font-mono">₹{subtotal.toLocaleString('en-IN')}</span>
              </div>

              {/* Dynamic Medicine Discount (Shown Directly Above GST) */}
              <div className="pt-2 pb-2 border-t border-slate-200/80 space-y-2 bg-emerald-50/50 p-2.5 rounded-lg border border-emerald-100">
                <div className="flex items-center justify-between text-slate-700">
                  <div className="flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="font-bold text-xs text-slate-800">Medicine Discount:</span>
                  </div>
                  <span className="font-mono font-bold text-emerald-700 text-xs">
                    {totalItemDiscount > 0 ? `-₹${totalItemDiscount.toLocaleString('en-IN')}` : '₹0'}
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
                      placeholder={dynamicDiscountMode === 'percent' ? "Custom dynamic % discount..." : "Custom dynamic ₹ discount..."}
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
                    ₹{taxableAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="flex items-center gap-1.5">
                  Tax / GST (%):
                  <input
                    type="number"
                    min="0"
                    max="28"
                    value={formData.taxPercentage}
                    onChange={(e) => setFormData({ ...formData, taxPercentage: e.target.value })}
                    className="w-14 text-xs px-1.5 py-0.5 border border-slate-200 rounded bg-white text-center font-mono"
                  />
                </span>
                <span className="font-semibold text-slate-800 font-mono">₹{taxAmount}</span>
              </div>

              <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Grand Total</span>
                <span className="text-[#087E80] text-base font-mono">₹{grandTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Section 5: Notes & Special Instructions */}
            <div className="p-3.5 bg-slate-50/70 border border-slate-200/80 rounded-xl space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Invoice Notes &amp; Special Instructions (optional)
              </label>
              <textarea
                rows="2"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Optional billing remarks, special discounts, patient instructions or insurance notes..."
                className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
              ></textarea>
            </div>

            {/* Optional Follow-up Scheduling Section */}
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
                        ? 'Follow-up appointment will be automatically scheduled in calendar'
                        : 'Enable if patient requires a scheduled review visit after this consultation'}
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
                        {formData.doctorName || 'Assigned Doctor'} ({formData.doctorSpecialty || 'General OPD'})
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
                      placeholder="e.g. Check wound healing, review response to topical medication"
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                </div>
              )}
            </div>
          </form>

          {/* Footer Actions */}
          <div className="p-3.5 sm:p-4 px-4 sm:px-6 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition-colors border border-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="invoice-form"
              className="px-5 py-2 text-xs font-semibold text-white bg-[#087E80] hover:bg-[#066567] rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              {isEdit ? 'Update Invoice' : 'Save Invoice'}
            </button>
          </div>
        </div>
      </div>

      {/* Select Service Modal */}
      <SelectServiceModal
        isOpen={isServiceModalOpen}
        onClose={() => setIsServiceModalOpen(false)}
        onAddService={handleAddServiceItem}
      />

      {/* Select Medicine Modal */}
      <SelectMedicineModal
        isOpen={isMedicineModalOpen}
        onClose={() => setIsMedicineModalOpen(false)}
        onAddMedicine={handleAddMedicineItem}
      />

      {/* Medicine Discount Modal */}
      <MedicineDiscountModal
        isOpen={isDiscountModalOpen}
        onClose={() => setIsDiscountModalOpen(false)}
        medicineItems={formData.items.filter(
          (it) => it.category === 'Medicines' || it.category === 'Pharmacy'
        )}
        onApplyDiscount={handleApplyMedicineDiscount}
      />
    </div>
  );
}
