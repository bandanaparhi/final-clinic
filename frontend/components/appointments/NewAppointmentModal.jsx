'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  X,
  Calendar,
  Clock,
  User,
  Phone,
  Stethoscope,
  Plus,
  Sun,
  Moon,
  CalendarClock,
  AlertCircle,
  UserPlus,
  Search,
  Sparkles,
  Loader2,
  Check,
  HeartPulse,
  UserCheck,
} from 'lucide-react';
import {
  getDoctorSlotsForDay,
  getDayKeyFromDate,
  isSlotExpiredForDate,
  getAutoSelectedSlotId,
} from '@/data/doctorSlots';
import CountryCodePhoneInput from '@/components/common/CountryCodePhoneInput';
import DoctorSelector from '@/components/appointments/DoctorSelector';
import { handleEnterKeyNavigation } from '@/services/formNavigation';
import { useAuth, useClinicData } from '@/context/AppContext';
import { getLocalTodayDate, getPatients, isAbortError } from '@/services/api';
import { formatAge } from '@/services/age';

export default function NewAppointmentModal({
  isOpen,
  onClose,
  prefilledDoctor,
  prefilledDate,
  prefilledTime,
  nextSerialNo,
  doctors = [],
  onSaveAppointment,
}) {
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientId, setPatientId] = useState('');
  const [isNewPatient, setIsNewPatient] = useState(true);
  const [isPatientDropdownOpen, setIsPatientDropdownOpen] = useState(false);
  const [isSearchingPatients, setIsSearchingPatients] = useState(false);
  const [remotePatients, setRemotePatients] = useState([]);
  const patientDropdownRef = useRef(null);

  const { user: currentUser } = useAuth();
  const { clients } = useClinicData();

  // 2. Examination, Vitals & Clinical Findings State (Entered at Triage / Reception)
  const [vitals, setVitals] = useState({
    bp: '',
    pulse: '',
    temp: '',
    spo2: '',
    resp_rate: '',
    weight: '',
    height: '',
    bmi: '',
  });
  const [examination, setExamination] = useState({
    general: '',
    systemic: '',
  });

  const handleVitalChange = (field, value) => {
    setVitals((prev) => {
      const updated = { ...prev, [field]: value };
      if (field === 'weight' || field === 'height') {
        const w = parseFloat(field === 'weight' ? value : updated.weight);
        const h = parseFloat(field === 'height' ? value : updated.height);
        if (w && h && h > 0) {
          const hM = h / 100;
          updated.bmi = (w / (hM * hM)).toFixed(1);
        } else {
          updated.bmi = '';
        }
      }
      return updated;
    });
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (patientDropdownRef.current && !patientDropdownRef.current.contains(e.target)) {
        setIsPatientDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced search for patients
  useEffect(() => {
    const query = (patientName || '').trim();
    if (!query) {
      setRemotePatients([]);
      return;
    }
    // Typing again cancels both the pending timer and any search still in flight,
    // so an older, slower answer can never replace a newer one.
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        setIsSearchingPatients(true);
        const results = await getPatients({ search: query, limit: 8, signal: controller.signal });
        if (!controller.signal.aborted) setRemotePatients(results || []);
      } catch (err) {
        if (!isAbortError(err)) console.error('Error searching patients:', err);
      } finally {
        if (!controller.signal.aborted) setIsSearchingPatients(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [patientName]);

  const matchedPatients = useMemo(() => {
    const query = (patientName || '').trim().toLowerCase();
    const map = new Map();

    (clients || []).forEach((c) => {
      if (!c) return;
      const cId = c.id || c.patientId || '';
      const cName = (c.name || c.patientName || '').toLowerCase();
      const cPhone = (c.mobile || c.phone || '').replace(/\D/g, '');
      const cleanQ = query.replace(/\D/g, '');

      if (!query) {
        map.set(cId, c);
      } else if (
        cName.includes(query) ||
        cId.toLowerCase().includes(query) ||
        (cleanQ && cleanQ.length >= 3 && cPhone.includes(cleanQ))
      ) {
        map.set(cId, c);
      }
    });

    (remotePatients || []).forEach((p) => {
      if (p && (p.id || p.patientId)) {
        map.set(p.id || p.patientId, p);
      }
    });

    return Array.from(map.values()).slice(0, 6);
  }, [clients, remotePatients, patientName]);

  const handleSelectExistingPatient = (patient) => {
    const pId = patient.id || patient.patientId || '';
    const pName = patient.name || patient.patientName || '';
    const pPhone = patient.mobile || patient.phone || '';

    setPatientId(pId);
    setPatientName(pName);
    setPatientPhone(pPhone);
    if (patient.vitals && typeof patient.vitals === 'object') {
      setVitals((prev) => ({ ...prev, ...patient.vitals }));
    }
    if (patient.weight) {
      const cleanW = String(patient.weight).replace(/[^\d.]/g, '');
      if (cleanW) setVitals((prev) => ({ ...prev, weight: cleanW }));
    }
    setIsNewPatient(false);
    setIsPatientDropdownOpen(false);
    if (errors.name) setErrors({ ...errors, name: undefined });
  };

  const handleChooseNewPatient = (nameOverride) => {
    setPatientId('');
    setIsNewPatient(true);
    setIsPatientDropdownOpen(false);
    if (typeof nameOverride === 'string' && nameOverride.trim()) {
      setPatientName(nameOverride.trim());
    }
    if (errors.name) setErrors({ ...errors, name: undefined });
  };

  const handleClearPatientLink = () => {
    setPatientId('');
    setIsNewPatient(true);
    setIsPatientDropdownOpen(true);
  };

  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(() => {
    const today = getLocalTodayDate();
    if (prefilledDate && prefilledDate >= today) {
      return prefilledDate;
    }
    return today;
  });
  const getActualCurrentTime = () =>
    new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [startTime, setStartTime] = useState(() => getActualCurrentTime());
  const [appointmentType, setAppointmentType] = useState('General Consultation');
  const [status, setStatus] = useState('Scheduled');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});

  // Sync selected doctor strictly with database doctors
  useEffect(() => {
    if (prefilledDoctor?.id) {
      setDoctorId(prefilledDoctor.id);
    } else if (doctors && doctors.length > 0) {
      if (!doctorId || !doctors.some((d) => d.id === doctorId)) {
        setDoctorId(doctors[0].id);
      }
    } else {
      setDoctorId('');
    }
    if (prefilledDate) {
      const today = getLocalTodayDate();
      setDate(prefilledDate >= today ? prefilledDate : today);
    }
  }, [prefilledDoctor, prefilledDate, isOpen, doctors]);

  const currentDoctor =
    doctors && doctors.length > 0
      ? doctors.find((d) => d.id === doctorId) || doctors[0]
      : null;

  // Available slots for this doctor on the selected date's day of the week
  const dayKey = getDayKeyFromDate(date);
  const availableSlots = currentDoctor ? getDoctorSlotsForDay(currentDoctor, date) : [];
  const isDoctorAvailable = availableSlots.length > 0;

  // Keep selected slot synced with available slots for the selected day and current time
  useEffect(() => {
    if (availableSlots.length > 0) {
      const autoId = getAutoSelectedSlotId(availableSlots, date, selectedSlotId);
      setSelectedSlotId(autoId);
      const matched = availableSlots.find((s) => s.id === autoId);
      if (matched && !prefilledTime) {
        setStartTime(matched.startTime);
      }
    } else {
      setSelectedSlotId('');
    }
  }, [availableSlots, date, doctorId]);

  useEffect(() => {
    if (prefilledTime) {
      setStartTime(prefilledTime);
    }
  }, [prefilledTime]);

  const handleSlotSelect = (slot) => {
    if (isSlotExpiredForDate(slot, date)) return;
    setSelectedSlotId(slot.id);
    if (slot.startTime) {
      setStartTime(slot.startTime);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = {};

    const today = getLocalTodayDate();
    if (!date || date < today) {
      newErrors.date = 'Appointments cannot be booked for past dates. Please select today or a future date.';
    }

    if (!patientName.trim()) {
      newErrors.name = 'Patient name is required';
    }

    if (!currentDoctor) {
      newErrors.doctor = 'Please add a doctor first from Doctors & Staff';
    } else if (!isDoctorAvailable || availableSlots.length === 0) {
      newErrors.slot = `${currentDoctor.name} has no available OPD slots on ${dayKey}. Please choose another date or doctor.`;
    } else {
      const activeSlotForValidation = availableSlots.find((s) => s.id === selectedSlotId);
      if (activeSlotForValidation && isSlotExpiredForDate(activeSlotForValidation, date)) {
        newErrors.slot = `The ${activeSlotForValidation.name || 'selected slot'} ended at ${activeSlotForValidation.endTime}. Please select an upcoming slot.`;
      } else if (!selectedSlotId) {
        newErrors.slot = 'All slots for today have concluded or no active slot was selected. Please choose another date.';
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const activeSlotConfig =
      availableSlots.find((s) => s.id === selectedSlotId) ||
      availableSlots[0] || {
        id: 'SLOT_1',
        name: 'OPD Slot',
        startTime: startTime || '09:00 AM',
        endTime: '01:00 PM',
      };

    const bookingTime = startTime || getActualCurrentTime();

    const newAppointment = {
      patientId: isNewPatient ? undefined : (patientId || undefined),
      patient_id: isNewPatient ? undefined : (patientId || undefined),
      isNewPatient: Boolean(isNewPatient || !patientId),
      forceNewUhid: Boolean(isNewPatient || !patientId),
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim() || undefined,
      doctorId: currentDoctor.id,
      doctorName: currentDoctor.name,
      specialization: currentDoctor.specialization,
      date,
      slotId: activeSlotConfig.id,
      slotName: activeSlotConfig.name || 'OPD Slot',
      slotRange: `${activeSlotConfig.startTime} – ${activeSlotConfig.endTime}`,
      startTime: bookingTime,
      preferredTimeSlot: bookingTime,
      preferred_time_slot: bookingTime,
      endTime: activeSlotConfig.endTime,
      status,
      appointmentType,
      notes: notes || 'New clinic consultation booked via calendar.',
      chief_complaint: notes.trim() || undefined,
      chiefComplaint: notes.trim() || undefined,
      vitals: vitals,
      examination: examination,
      recorded_by: `${currentUser?.full_name || 'Staff Member'} (${currentUser?.role ? currentUser.role.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Receptionist'})`,
      recordedBy: `${currentUser?.full_name || 'Staff Member'} (${currentUser?.role ? currentUser.role.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Receptionist'})`,
      bookedAt: new Date().toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    onSaveAppointment(newAppointment);
    setPatientName('');
    setPatientPhone('');
    setPatientId('');
    setIsNewPatient(true);
    setNotes('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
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
              <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
                <Plus className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900 text-sm">
                    New Appointment
                  </h3>
                  {nextSerialNo && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-teal-50 text-[#087E80] border border-teal-200">
                      Token #{nextSerialNo}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Book patient consultation in Doctor&apos;s OPD slot
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form */}
          <form
            id="new-appointment-form"
            onSubmit={handleSubmit}
            onKeyDown={(e) =>
              handleEnterKeyNavigation(e, {
                onBeforeAdvance: () => setIsPatientDropdownOpen(false),
              })
            }
            className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-800"
          >
            {/* Warning if no doctors exist in database */}
            {(!doctors || doctors.length === 0) && (
              <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/70 text-amber-900 flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-xs">No Doctors in Database</div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    There are currently no doctors registered in the clinic database. Please add a doctor in Doctors & Staff before scheduling appointments.
                  </p>
                  <Link
                    href="/staff"
                    onClick={onClose}
                    className="inline-flex items-center gap-1 mt-1 text-[11px] font-bold text-[#087E80] hover:underline"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Go to Doctors & Staff
                  </Link>
                </div>
              </div>
            )}

            {/* Linked Existing Patient vs New Patient Indicator */}
            {patientId && !isNewPatient ? (
              <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-[10px]">
                    {patientName[0]?.toUpperCase() || 'P'}
                  </div>
                  <div>
                    <div className="font-bold text-teal-950 flex items-center gap-1.5">
                      <span>{patientName}</span>
                      <span className="font-mono text-[10px] bg-teal-100 text-teal-800 px-1.5 py-0.2 rounded border border-teal-200">
                        {patientId}
                      </span>
                    </div>
                    {patientPhone && (
                      <div className="text-[10px] text-teal-700">📞 {patientPhone}</div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClearPatientLink}
                  className="text-[10px] font-bold text-teal-700 hover:text-teal-900 bg-white hover:bg-teal-100 border border-teal-300 px-2 py-0.5 rounded cursor-pointer"
                >
                  Change / New ID
                </button>
              </div>
            ) : (
              <div className="p-2.5 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center justify-between text-[11px] text-amber-900">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>
                    <strong className="font-bold">New Patient:</strong> Unique hospital UHID will be assigned on booking.
                  </span>
                </div>
                {matchedPatients.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsPatientDropdownOpen(true)}
                    className="text-[10px] font-bold text-amber-800 hover:underline shrink-0 ml-1 cursor-pointer"
                  >
                    {matchedPatients.length} match{matchedPatients.length > 1 ? 'es' : ''}
                  </button>
                )}
              </div>
            )}

            {/* Patient Name with Live Autocomplete */}
            <div className="relative" ref={patientDropdownRef}>
              <label className="block text-slate-700 font-semibold mb-1 flex items-center justify-between">
                <span>
                  Patient Name <span className="text-rose-500">*</span>
                </span>
                <span className="text-[10px] text-slate-400 font-normal">
                  Live keyword search
                </span>
              </label>
              <div className="relative">
                <div className="absolute left-2.5 top-2.5 text-slate-400 pointer-events-none">
                  {isSearchingPatients ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#087E80]" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                </div>
                <input
                  type="text"
                  autoComplete="off"
                  value={patientName}
                  onFocus={() => setIsPatientDropdownOpen(true)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPatientName(val);
                    setIsNewPatient(true);
                    setPatientId('');
                    setIsPatientDropdownOpen(true);
                    if (errors.name) setErrors({ ...errors, name: undefined });
                  }}
                  placeholder="e.g. Rahul Aryan (or search existing UHID / mobile)"
                  className={`w-full pl-8 pr-20 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 ${
                    errors.name
                      ? 'border-rose-400 focus:ring-rose-400'
                      : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                  }`}
                />

                <div className="absolute right-2 top-1.5 flex items-center">
                  {patientId && !isNewPatient ? (
                    <span className="text-[10px] font-mono font-bold bg-teal-100 text-teal-800 px-1.5 py-0.5 rounded border border-teal-200">
                      {patientId}
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                      New UHID
                    </span>
                  )}
                </div>
              </div>
              {errors.name && (
                <p className="text-[10px] text-rose-500 mt-1">{errors.name}</p>
              )}

              {/* Autocomplete Dropdown */}
              {isPatientDropdownOpen && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden text-xs max-h-64 flex flex-col">
                  {/* Register New Patient Button */}
                  <div className="p-1.5 border-b border-slate-100 bg-slate-50/70">
                    <button
                      type="button"
                      onClick={() => handleChooseNewPatient(patientName)}
                      className="w-full text-left p-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-[#087E80] font-bold flex items-center justify-between transition-colors border border-teal-200 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <UserPlus className="w-3.5 h-3.5 text-[#087E80] shrink-0" />
                        <div>
                          <div>
                            + Register as New Patient {patientName.trim() ? `"${patientName.trim()}"` : ''}
                          </div>
                          <div className="text-[10px] text-teal-700 font-normal">
                            Assigns a new unique hospital UHID
                          </div>
                        </div>
                      </div>
                      <span className="text-[9px] font-mono uppercase bg-[#087E80] text-white px-1.5 py-0.5 rounded font-bold">
                        New UHID
                      </span>
                    </button>
                  </div>

                  {/* Header */}
                  <div className="px-2.5 py-1 bg-slate-100/60 border-b border-slate-100 text-[10px] font-semibold text-slate-500 flex items-center justify-between">
                    <span>
                      {patientName.trim()
                        ? `Existing patients matching "${patientName.trim()}" (${matchedPatients.length})`
                        : `Recently registered patients (${matchedPatients.length})`}
                    </span>
                    {isSearchingPatients && (
                      <span className="text-[10px] text-[#087E80] flex items-center gap-1">
                        <Loader2 className="w-3 h-3 animate-spin" /> Searching...
                      </span>
                    )}
                  </div>

                  {/* List */}
                  <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
                    {matchedPatients.length > 0 ? (
                      matchedPatients.map((p) => {
                        const pId = p.id || p.patientId || '';
                        const pName = p.name || p.patientName || 'Patient';
                        const pPhone = p.mobile || p.phone || '';
                        const isSelected = patientId === pId;

                        return (
                          <button
                            key={pId || pName}
                            type="button"
                            onClick={() => handleSelectExistingPatient(p)}
                            className={`w-full text-left p-2 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isSelected ? 'bg-teal-50 hover:bg-teal-100' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[10px] shrink-0">
                                {pName[0]?.toUpperCase() || 'P'}
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                                  <span className="truncate">{pName}</span>
                                  <span className="font-mono text-[9px] bg-slate-100 text-slate-700 px-1 py-0.2 rounded border border-slate-200 font-semibold shrink-0">
                                    {pId}
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-500 truncate mt-0.5">
                                  {pPhone ? `📞 ${pPhone}` : 'No phone'}
                                  {p.gender ? ` · ${p.gender}` : ''}
                                  {formatAge(p.age, p.ageMonths) ? ` · ${formatAge(p.age, p.ageMonths)}` : ''}
                                  {p.doctor ? ` · Dr. ${p.doctor}` : ''}
                                </div>
                              </div>
                            </div>

                            <span className="text-[10px] font-bold text-[#087E80] shrink-0">
                              Select
                            </span>
                          </button>
                        );
                      })
                    ) : (
                      <div className="p-3 text-center text-slate-500">
                        <p className="text-[11px]">
                          No existing patient found matching &ldquo;{patientName.trim()}&rdquo;
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          Click &ldquo;+ Register as New Patient&rdquo; to generate a new unique UHID.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Phone Number
              </label>
              <CountryCodePhoneInput
                value={patientPhone}
                onChange={(num, obj) => setPatientPhone(obj.fullNumber)}
                placeholder="98450 12345"
              />
            </div>

            {/* Doctor Select with Today's Available Doctors */}
            <DoctorSelector
              doctors={doctors}
              selectedDoctorId={doctorId}
              onSelectDoctor={(newDocId) => setDoctorId(newDocId)}
              date={date}
              error={errors.doctor}
              disabled={!doctors || doctors.length === 0}
              label="Consulting Doctor"
              required
            />

            {/* Date Picker */}
            <div>
              <label className="block text-slate-700 font-semibold mb-1 flex items-center justify-between">
                <span>Appointment Date</span>
                <span className="text-[11px] font-semibold text-[#087E80]">
                  Day: {dayKey}
                </span>
              </label>
              <input
                type="date"
                min={getLocalTodayDate()}
                value={date}
                onChange={(e) => {
                  const val = e.target.value;
                  const today = getLocalTodayDate();
                  if (val && val < today) {
                    setDate(today);
                    setErrors((prev) => ({
                      ...prev,
                      date: 'Past dates are not allowed. Date has been reset to today.',
                    }));
                  } else {
                    setDate(val);
                    setErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.date;
                      return copy;
                    });
                  }
                }}
                className={`w-full px-2.5 py-1.5 rounded-lg border ${
                  errors.date ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
                } text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]`}
              />
              {errors.date && (
                <p className="text-[11px] text-rose-500 font-medium mt-1">{errors.date}</p>
              )}
            </div>

            {/* Doctor Customizable Daily Slots */}
            {currentDoctor && (
              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 flex items-center justify-between">
                  <span>Select Doctor OPD Slot</span>
                  <span className="text-slate-400 font-normal">
                    {isDoctorAvailable
                      ? `(${availableSlots.length} slot${availableSlots.length > 1 ? 's' : ''} on ${dayKey})`
                      : `(Doctor Off on ${dayKey})`}
                  </span>
                </label>

                {!isDoctorAvailable ? (
                  <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/50 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-rose-800">
                        Doctor Not Available on {dayKey}
                      </div>
                      <p className="text-[11px] text-rose-700 mt-0.5">
                        {currentDoctor.name} does not have consultation slots scheduled for {dayKey}s. Please choose a different date.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {availableSlots.length > 0 && availableSlots.every((s) => isSlotExpiredForDate(s, date)) && (
                      <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>All OPD consultation sessions for today have concluded. Please select another date.</span>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {availableSlots.map((slot) => {
                        const isExpired = isSlotExpiredForDate(slot, date);
                        const isSelected = selectedSlotId === slot.id && !isExpired;
                        const isEvening =
                          slot.name.toLowerCase().includes('evening') ||
                          slot.name.toLowerCase().includes('night');
                        return (
                          <div
                            key={slot.id}
                            onClick={() => !isExpired && handleSlotSelect(slot)}
                            className={`p-2.5 rounded-lg border transition-all ${
                              isExpired
                                ? 'bg-slate-100/70 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed select-none'
                                : isSelected
                                ? 'border-[#087E80] bg-teal-50/50 ring-1 ring-[#087E80] cursor-pointer select-none'
                                : 'border-slate-200 bg-white hover:border-slate-300 cursor-pointer select-none'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="flex items-center gap-1.5 font-bold text-[11px]">
                                {isExpired ? (
                                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                                ) : isEvening ? (
                                  <Moon className="w-3.5 h-3.5 text-indigo-500" />
                                ) : (
                                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                                )}
                                <span className={isExpired ? 'text-slate-500' : 'text-slate-900'}>{slot.name}</span>
                              </span>
                              {isExpired ? (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 uppercase">
                                  Ended ({slot.endTime})
                                </span>
                              ) : isSelected ? (
                                <span className="w-2 h-2 rounded-full bg-[#087E80]" />
                              ) : null}
                            </div>
                            <div className={`font-mono font-bold text-xs ${isExpired ? 'text-slate-400' : 'text-[#087E80]'}`}>
                              {slot.startTime} – {slot.endTime}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              Capacity: {slot.maxCapacity || 10} tokens
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                {errors.slot && (
                  <p className="text-[10px] text-rose-500 mt-1">{errors.slot}</p>
                )}
              </div>
            )}

            {/* Consultation arrival time / Preferred Time Slot */}
            {isDoctorAvailable && (
              <div>
                <label className="block text-slate-700 font-semibold mb-1 flex items-center justify-between">
                  <span>Preferred Time Slot</span>
                  <button
                    type="button"
                    onClick={() => setStartTime(getActualCurrentTime())}
                    className="text-[10px] text-[#087E80] font-semibold hover:underline flex items-center gap-0.5"
                    title="Reset to current actual time"
                  >
                    <Clock className="w-2.5 h-2.5" />
                    <span>Current Time</span>
                  </button>
                </label>
                <div className="relative">
                  <Clock className="w-3.5 h-3.5 text-[#087E80] absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    placeholder={getActualCurrentTime()}
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Stores the actual time when the appointment is booked.
                </p>
              </div>
            )}

            {/* Type & Status */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Consultation Type
                </label>
                <select
                  value={appointmentType}
                  onChange={(e) => setAppointmentType(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                >
                  <option value="General Consultation">General Consultation</option>
                  <option value="Specialist Consultation">Specialist Consultation</option>
                  <option value="Follow-up Review">Follow-up Review</option>
                  <option value="Procedure / Minor OT">Procedure / Minor OT</option>
                  <option value="Emergency Walk-in">Emergency Walk-in</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Initial Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                >
                  <option value="Scheduled">Scheduled</option>
                  <option value="In Consultation">In Consultation</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
            </div>

            {/* 2. Examination, Vitals & Clinical Findings */}
            <div className="p-3.5 bg-slate-50 border border-slate-200/90 rounded-xl space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
                    <HeartPulse className="w-3.5 h-3.5 stroke-[2.5]" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-black">
                      2. Examination, Vitals &amp; Clinical Findings
                    </h4>
                    <p className="text-[10px] text-slate-500 font-medium">
                      Telemetry &amp; triage signs recorded at check-in
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 text-[10px] font-bold text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200 self-start sm:self-auto">
                  <UserCheck className="w-3 h-3 text-[#087E80]" />
                  <span>
                    Entered by:{' '}
                    <strong className="text-black font-black">
                      {currentUser?.full_name || 'Staff Member'}
                    </strong>{' '}
                    (
                    {currentUser?.role
                      ? currentUser.role.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())
                      : 'Receptionist'}
                    )
                  </span>
                </div>
              </div>

              {/* Vitals Matrix Inputs */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-600 mb-1.5">
                  Vitals Telemetry
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      BP (mmHg)
                    </label>
                    <input
                      type="text"
                      value={vitals.bp}
                      onChange={(e) => handleVitalChange('bp', e.target.value)}
                      placeholder="120/80"
                      className="w-full px-1.5 py-1 text-xs font-black text-black border border-slate-200 rounded text-center bg-white focus:outline-none focus:border-[#087E80]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      Pulse (bpm)
                    </label>
                    <input
                      type="text"
                      value={vitals.pulse}
                      onChange={(e) => handleVitalChange('pulse', e.target.value)}
                      placeholder="76"
                      className="w-full px-1.5 py-1 text-xs font-black text-black border border-slate-200 rounded text-center bg-white focus:outline-none focus:border-[#087E80]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      Temp (°F)
                    </label>
                    <input
                      type="text"
                      value={vitals.temp}
                      onChange={(e) => handleVitalChange('temp', e.target.value)}
                      placeholder="98.6"
                      className="w-full px-1.5 py-1 text-xs font-black text-black border border-slate-200 rounded text-center bg-white focus:outline-none focus:border-[#087E80]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      SpO2 (%)
                    </label>
                    <input
                      type="text"
                      value={vitals.spo2}
                      onChange={(e) => handleVitalChange('spo2', e.target.value)}
                      placeholder="99"
                      className="w-full px-1.5 py-1 text-xs font-black text-black border border-slate-200 rounded text-center bg-white focus:outline-none focus:border-[#087E80]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      Resp (/min)
                    </label>
                    <input
                      type="text"
                      value={vitals.resp_rate}
                      onChange={(e) => handleVitalChange('resp_rate', e.target.value)}
                      placeholder="16"
                      className="w-full px-1.5 py-1 text-xs font-black text-black border border-slate-200 rounded text-center bg-white focus:outline-none focus:border-[#087E80]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      Weight (kg)
                    </label>
                    <input
                      type="text"
                      value={vitals.weight}
                      onChange={(e) => handleVitalChange('weight', e.target.value)}
                      placeholder="68"
                      className="w-full px-1.5 py-1 text-xs font-black text-black border border-slate-200 rounded text-center bg-white focus:outline-none focus:border-[#087E80]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      Height (cm)
                    </label>
                    <input
                      type="text"
                      value={vitals.height}
                      onChange={(e) => handleVitalChange('height', e.target.value)}
                      placeholder="172"
                      className="w-full px-1.5 py-1 text-xs font-black text-black border border-slate-200 rounded text-center bg-white focus:outline-none focus:border-[#087E80]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      BMI (kg/m²)
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={vitals.bmi || '—'}
                      placeholder="23.0"
                      className="w-full px-1.5 py-1 text-xs font-black text-[#087E80] bg-teal-50 border border-teal-200 rounded text-center cursor-default"
                    />
                  </div>
                </div>
              </div>

              {/* General & Systemic Examination */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-black mb-0.5">
                    General Physical Examination:
                  </label>
                  <input
                    type="text"
                    value={examination.general}
                    onChange={(e) => setExamination({ ...examination, general: e.target.value })}
                    placeholder="e.g. Conscious, oriented, no pallor, icterus, cyanosis, edema"
                    className="w-full px-2.5 py-1.5 text-xs font-bold text-black border border-slate-200 rounded bg-white focus:outline-none focus:border-[#087E80] placeholder-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-black mb-0.5">
                    Systemic Examination (CVS, RS, P/A, CNS):
                  </label>
                  <input
                    type="text"
                    value={examination.systemic}
                    onChange={(e) => setExamination({ ...examination, systemic: e.target.value })}
                    placeholder="e.g. RS: Clear vesicular breath sounds. CVS: S1 S2 heard"
                    className="w-full px-2.5 py-1.5 text-xs font-bold text-black border border-slate-200 rounded bg-white focus:outline-none focus:border-[#087E80] placeholder-slate-400"
                  />
                </div>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Clinical Notes / Chief Complaint
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Patient symptoms, reasons for visit..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] resize-none"
              />
            </div>
          </form>

          {/* Footer */}
          <div className="border-t border-slate-100 bg-white px-5 py-3.5 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-appointment-form"
              disabled={!doctors || doctors.length === 0 || !isDoctorAvailable}
              className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] disabled:opacity-40 disabled:cursor-not-allowed text-white px-4 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Save Changes &amp; Proceed to Payment</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
