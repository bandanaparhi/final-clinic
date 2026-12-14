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
  HeartPulse,
  Droplet,
  MapPin,
  Mail,
  FileText,
  AlertCircle,
  CheckCircle2,
  CalendarClock,
  Sun,
  Moon,
  Sparkles,
  Loader2,
  UserPlus,
  Search,
  Check,
  X,
  UserCheck,
  ArrowRight,
} from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth, useClinicData } from '@/context/AppContext';
import { getDoctors, getPatients, createAppointment, getLocalTodayDate, getClinicalServices, isAbortError } from '@/services/api';
import {
  getDoctorSlotsForDay,
  getDayKeyFromDate,
  isSlotExpiredForDate,
  getAutoSelectedSlotId,
} from '@/data/doctorSlots';
import CountryCodePhoneInput from '@/components/common/CountryCodePhoneInput';
import DoctorSelector from '@/components/appointments/DoctorSelector';
import { handleEnterKeyNavigation } from '@/services/formNavigation';
import AgeInput from '@/components/common/AgeInput';
import { ageInputError, ageInputFromDob, formatAge, fromAgeInput, toAgeInput } from '@/services/age';

function NewAppointmentForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryDoctorId = searchParams?.get('doctorId') || searchParams?.get('doctor');
  const queryDate = searchParams?.get('date');
  const queryTime = searchParams?.get('time') || searchParams?.get('timeSlot');
  const queryPatientId = searchParams?.get('patientId') || searchParams?.get('uhid') || '';
  const queryPatientName = searchParams?.get('patientName') || searchParams?.get('name') || '';
  const queryPatientPhone = searchParams?.get('patientPhone') || searchParams?.get('phone') || searchParams?.get('mobile') || '';
  const queryAge = searchParams?.get('age') || '';
  const queryAgeMonths = searchParams?.get('ageMonths') || '';
  const queryGender = searchParams?.get('gender') || '';
  const queryBloodGroup = searchParams?.get('bloodGroup') || '';
  const queryDob = searchParams?.get('dob') || '';
  const queryAddress = searchParams?.get('address') || '';

  // Database loaded doctors
  const [doctors, setDoctors] = useState([]);
  const [isLoadingDoctors, setIsLoadingDoctors] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Form State
  // Required:
  const [patientId, setPatientId] = useState(() => queryPatientId);
  const [patientName, setPatientName] = useState(() => queryPatientName);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(() => {
    const today = getLocalTodayDate();
    if (queryDate && queryDate >= today) {
      return queryDate;
    }
    return today;
  });
  const getActualCurrentTime = () => {
    return new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [startTime, setStartTime] = useState(() => queryTime || getActualCurrentTime());
  const [appointmentType, setAppointmentType] = useState('General Consultation');

  // Optional Patient Details (explicitly optional):
  const [patientPhone, setPatientPhone] = useState(() => queryPatientPhone);
  const [dob, setDob] = useState(() => queryDob);
  const [age, setAge] = useState(() => queryAgeMonths || queryAge);
  const [ageUnit, setAgeUnit] = useState(() => (queryAgeMonths ? 'months' : 'years'));
  const [bloodGroup, setBloodGroup] = useState(() => queryBloodGroup);
  const [gender, setGender] = useState(() => queryGender);
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState(() => queryAddress);
  const [notes, setNotes] = useState('');

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (queryPatientId) setPatientId(queryPatientId);
    if (queryPatientName) setPatientName(queryPatientName);
    if (queryPatientPhone) setPatientPhone(queryPatientPhone);
    if (queryAgeMonths) {
      setAge(queryAgeMonths);
      setAgeUnit('months');
    } else if (queryAge) setAge(queryAge);
    if (queryGender) setGender(queryGender);
    if (queryBloodGroup) setBloodGroup(queryBloodGroup);
    if (queryDob) setDob(queryDob);
    if (queryAddress) setAddress(queryAddress);
    try {
      router.prefetch('/invoices/new');
    } catch (_) {}
  }, [queryPatientId, queryPatientName, queryPatientPhone, queryAge, queryGender, queryBloodGroup, queryDob, queryAddress, router]);

  // Live Patient Search & Autocomplete State
  const { user: currentUser } = useAuth();
  const { clients } = useClinicData();
  const [isNewPatient, setIsNewPatient] = useState(() => !queryPatientId);

  // 2. Examination, Vitals & Clinical Findings State (Entered at Triage / Check-in)
  const [activeServices, setActiveServices] = useState([]);

  useEffect(() => {
    getClinicalServices({ status: 'active' })
      .then((data) => {
        if (Array.isArray(data)) {
          setActiveServices(data);
        }
      })
      .catch((err) => console.error('Failed to load active clinical services:', err));
  }, []);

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
  const [chiefComplaint, setChiefComplaint] = useState('');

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
  const [isPatientDropdownOpen, setIsPatientDropdownOpen] = useState(false);
  const [isSearchingPatients, setIsSearchingPatients] = useState(false);
  const [remotePatients, setRemotePatients] = useState([]);
  const patientDropdownRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (patientDropdownRef.current && !patientDropdownRef.current.contains(e.target)) {
        setIsPatientDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced search for existing patients from backend database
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
        const results = await getPatients({ search: query, limit: 10, signal: controller.signal });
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

  // Aggregate and deduplicate patients matching current keyword
  const matchedPatients = useMemo(() => {
    const query = (patientName || '').trim().toLowerCase();
    const map = new Map();

    // 1. From AppContext clients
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

    // 2. From remote API search
    (remotePatients || []).forEach((p) => {
      if (p && (p.id || p.patientId)) {
        map.set(p.id || p.patientId, p);
      }
    });

    return Array.from(map.values()).slice(0, 8);
  }, [clients, remotePatients, patientName]);

  const handleSelectExistingPatient = (patient) => {
    const pId = patient.id || patient.patientId || '';
    const pName = patient.name || patient.patientName || '';
    const pPhone = patient.mobile || patient.phone || '';
    const pAge = toAgeInput(patient.age, patient.ageMonths ?? patient.age_months);
    const pGender = patient.gender || '';
    const pBloodGroup = patient.bloodGroup || patient.blood_group || '';
    const pDob = patient.dob || '';
    const pAddress = patient.address || '';
    const pEmail = patient.email || '';

    setPatientId(pId);
    setPatientName(pName);
    setPatientPhone(pPhone);
    setAge(pAge.value);
    setAgeUnit(pAge.unit);
    setGender(pGender);
    setBloodGroup(pBloodGroup);
    setDob(pDob);
    setAddress(pAddress);
    setEmail(pEmail);
    if (patient.vitals && typeof patient.vitals === 'object') {
      setVitals((prev) => ({ ...prev, ...patient.vitals }));
    }
    if (patient.weight) {
      const cleanW = String(patient.weight).replace(/[^\d.]/g, '');
      if (cleanW) setVitals((prev) => ({ ...prev, weight: cleanW }));
    }
    setIsNewPatient(false);
    setIsPatientDropdownOpen(false);
    if (errors.patientName) {
      setErrors((prev) => ({ ...prev, patientName: undefined }));
    }
  };

  const handleChooseNewPatient = (nameOverride) => {
    setPatientId('');
    setIsNewPatient(true);
    setIsPatientDropdownOpen(false);
    if (typeof nameOverride === 'string' && nameOverride.trim()) {
      setPatientName(nameOverride.trim());
    }
    if (errors.patientName) {
      setErrors((prev) => ({ ...prev, patientName: undefined }));
    }
  };

  const handleClearPatientLink = () => {
    setPatientId('');
    setIsNewPatient(true);
    setIsPatientDropdownOpen(true);
  };

  // Auto-calculate age if DOB is entered
  const handleDobChange = (e) => {
    const val = e.target.value;
    setDob(val);
    const fromDob = ageInputFromDob(val);
    if (fromDob) {
      setAge(fromDob.value);
      setAgeUnit(fromDob.unit);
    }
  };

  // Fetch doctors from live PostgreSQL database
  useEffect(() => {
    let isMounted = true;
    getDoctors()
      .then((docs) => {
        if (!isMounted) return;
        setDoctors(docs || []);
        if (docs && docs.length > 0) {
          const matched = queryDoctorId
            ? docs.find(
                (d) =>
                  d.id === queryDoctorId ||
                  String(d.id).toLowerCase() === String(queryDoctorId).toLowerCase() ||
                  (d.name && d.name.toLowerCase() === queryDoctorId.toLowerCase())
              )
            : null;
          setDoctorId(matched ? matched.id : docs[0].id);
        }
      })
      .catch((err) => {
        console.error('Failed to load doctors for new appointment:', err);
        setErrorMessage('Failed to connect to doctor database.');
      })
      .finally(() => {
        if (isMounted) setIsLoadingDoctors(false);
      });

    return () => {
      isMounted = false;
    };
  }, [queryDoctorId]);

  const currentDoctor = useMemo(() => {
    if (!doctors || doctors.length === 0) return null;
    return doctors.find((d) => d.id === doctorId) || doctors[0];
  }, [doctors, doctorId]);

  // Available slots for doctor on the chosen date
  const dayKey = useMemo(() => getDayKeyFromDate(date), [date]);
  const availableSlots = useMemo(() => {
    if (!currentDoctor) return [];
    return getDoctorSlotsForDay(currentDoctor, date);
  }, [currentDoctor, date]);

  const isDoctorAvailable = availableSlots.length > 0;

  // Sync selected slot whenever date or doctor availableSlots changes
  useEffect(() => {
    if (availableSlots.length > 0) {
      if (queryTime) {
        const slotMatch = availableSlots.find(
          (s) => s.startTime === queryTime || s.id === queryTime
        );
        if (slotMatch) {
          setSelectedSlotId(slotMatch.id);
          setStartTime(slotMatch.startTime);
          return;
        }
      }
      const autoId = getAutoSelectedSlotId(availableSlots, date, selectedSlotId);
      setSelectedSlotId(autoId);
      const matched = availableSlots.find((s) => s.id === autoId);
      if (matched && !startTime) {
        setStartTime(matched.startTime);
      }
    } else {
      setSelectedSlotId('');
    }
  }, [availableSlots, date, queryTime]);

  const handleSelectSlot = (slot) => {
    if (isSlotExpiredForDate(slot, date)) return;
    setSelectedSlotId(slot.id);
    if (slot.startTime) {
      setStartTime(slot.startTime);
    }
  };

  // Form Validation & Submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage(null);
    const newErrors = {};

    const today = getLocalTodayDate();
    if (!date || date < today) {
      newErrors.date = 'Appointments cannot be booked for past dates. Please select today or a future date.';
    }

    if (!patientName.trim()) {
      newErrors.patientName = 'Patient full name is required';
    }

    if (!currentDoctor) {
      newErrors.doctor = 'Please select a registered doctor';
    } else if (!isDoctorAvailable || availableSlots.length === 0) {
      newErrors.slot = `${currentDoctor.name} does not have OPD slots on ${dayKey}. Please choose another date or doctor.`;
    } else {
      const activeSlotForValidation = availableSlots.find((s) => s.id === selectedSlotId);
      if (activeSlotForValidation && isSlotExpiredForDate(activeSlotForValidation, date)) {
        newErrors.slot = `The ${activeSlotForValidation.name || 'selected slot'} ended at ${activeSlotForValidation.endTime}. Please select an upcoming active slot.`;
      } else if (!selectedSlotId) {
        newErrors.slot = 'All slots for today have concluded or no active slot was selected. Please choose a future date.';
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const activeSlot = availableSlots.find((s) => s.id === selectedSlotId) || availableSlots[0] || {
        id: 'SLOT_1',
        name: 'OPD Slot',
        startTime: startTime || '09:00 AM',
        endTime: '01:00 PM',
      };

      // Appointment booking time defaults to the selected OPD session's startTime
      const actualBookingTime = activeSlot?.startTime || startTime || getActualCurrentTime();

      const activeDocFee =
        currentDoctor?.consultationFee ||
        currentDoctor?.consultation_fee ||
        currentDoctor?.fee ||
        500;
      const cleanFeeNum = parseInt(String(activeDocFee).replace(/[^\d]/g, ''), 10) || 500;

      const payload = {
        patientId: isNewPatient ? undefined : (patientId || undefined),
        patient_id: isNewPatient ? undefined : (patientId || undefined),
        isNewPatient: Boolean(isNewPatient || !patientId),
        is_new_patient: Boolean(isNewPatient || !patientId),
        forceNewUhid: Boolean(isNewPatient || !patientId),
        patientName: patientName.trim(),
        patient_name: patientName.trim(),
        patientPhone: patientPhone.trim() || undefined,
        patient_phone: patientPhone.trim() || undefined,
        patientDob: dob || undefined,
        patient_dob: dob || undefined,
        patientBloodGroup: bloodGroup || undefined,
        patient_blood_group: bloodGroup || undefined,
        patientGender: gender || undefined,
        patient_gender: gender || undefined,
        patientAge: fromAgeInput(age, ageUnit).age,
        patientAgeMonths: fromAgeInput(age, ageUnit).ageMonths,
        patientEmail: email.trim() || undefined,
        patient_email: email.trim() || undefined,
        patientAddress: address.trim() || undefined,
        patient_address: address.trim() || undefined,
        doctorId: currentDoctor.id,
        doctor_id: currentDoctor.id,
        doctorName: currentDoctor.name,
        doctor_name: currentDoctor.name,
        specialization: currentDoctor.specialization || 'General OPD',
        date: date,
        startTime: actualBookingTime,
        start_time: actualBookingTime,
        preferredTimeSlot: actualBookingTime,
        preferred_time_slot: actualBookingTime,
        endTime: activeSlot.endTime,
        end_time: activeSlot.endTime,
        appointmentType: appointmentType,
        appointment_type: appointmentType,
        status: 'Scheduled',
        notes: notes.trim() || undefined,
        chief_complaint: chiefComplaint.trim() || notes.trim() || undefined,
        chiefComplaint: chiefComplaint.trim() || notes.trim() || undefined,
        vitals: vitals,
        examination: examination,
        recorded_by: `${currentUser?.full_name || 'Staff Member'} (${currentUser?.role ? currentUser.role.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Receptionist'})`,
        recordedBy: `${currentUser?.full_name || 'Staff Member'} (${currentUser?.role ? currentUser.role.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Receptionist'})`,
        consultationFee: cleanFeeNum,
        bookedAt: new Date().toLocaleString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      // Do NOT insert in DB yet! The appointment is saved to DB only after payment is completed.
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('pending_appointment_booking', JSON.stringify(payload));
      }

      const pId = payload.patientId || '';
      const pName = payload.patientName;
      const pPhone = payload.patientPhone || '';
      const dId = payload.doctorId;
      const dName = payload.doctorName;
      const dSpec = payload.specialization;
      const fee = payload.consultationFee;

      setSuccessMessage(
        `Appointment details saved! Redirecting to collect doctor consultation fee of ₹${fee}. The appointment will be saved in the database once payment is complete.`
      );

      setTimeout(() => {
        const dest = `/invoices/new?patientId=${encodeURIComponent(pId)}&patientName=${encodeURIComponent(pName)}&patientPhone=${encodeURIComponent(pPhone)}&doctorId=${encodeURIComponent(dId)}&doctorName=${encodeURIComponent(dName)}&doctorSpecialty=${encodeURIComponent(dSpec)}&fee=${encodeURIComponent(fee)}&pendingAppointment=true&type=Consultation`;
        try {
          router.push(dest);
        } catch (_) {
          if (typeof window !== 'undefined') {
            window.location.assign(dest);
          }
        }
      }, 500);
    } catch (err) {
      console.error('Failed to prepare appointment for payment:', err);
      setErrorMessage(err.message || 'Failed to prepare appointment for payment.');
      setIsSubmitting(false);
    }
  };

  const bloodGroupOptions = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];
  const genderOptions = ['Male', 'Female', 'Other', 'Prefer not to say'];
  const appointmentTypeOptions = useMemo(() => {
    const list = [
      'General Consultation',
      'Follow-up Review',
      'Emergency / Walk-in',
      'Health Checkup & Diagnostics',
    ];
    activeServices.forEach((s) => {
      if (s.name && !list.includes(s.name)) {
        list.push(s.name);
      }
    });
    return list;
  }, [activeServices]);

  return (
    <DashboardLayout
      title="Book New Appointment"
      subtitle="Schedule patient consultation with automatic daily queue token & hospital UHID generation."
      searchPlaceholder="Search patients by name, mobile or UHID..."
      actionButton={
        <Link
          href="/appointments"
          className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition-colors shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Scheduler</span>
        </Link>
      }
    >
      <div className="w-full max-w-4xl mx-auto space-y-6 pb-12">
        {/* Navigation Breadcrumb & Back to Scheduler */}
        <div className="flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-500">
            <Link href="/appointments" className="hover:text-[#087E80] font-medium transition-colors">
              Appointments
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-800">New Appointment</span>
          </div>

          <Link
            href="/appointments"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087E80] hover:text-[#066567] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Scheduler</span>
          </Link>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <p className="font-medium">{errorMessage}</p>
          </div>
        )}

        {/* Success Alert */}
        {successMessage && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <p className="font-medium">{successMessage}</p>
          </div>
        )}

        {/* Empty Doctor Database Alert */}
        {!isLoadingDoctors && doctors.length === 0 && (
          <div className="p-5 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-amber-900">No Doctors Registered in Database</h4>
              <p className="text-xs text-amber-800 leading-relaxed">
                You must add at least one consulting doctor in Doctors &amp; Staff before booking patient appointments.
              </p>
              <div className="pt-2">
                <Link
                  href="/staff"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#087E80] text-white rounded-lg text-xs font-semibold hover:bg-[#06696B] transition-colors shadow-2xs"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Register Doctor Now</span>
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Main Appointment Form */}
        <form
          onSubmit={handleSubmit}
          onKeyDown={(e) =>
            handleEnterKeyNavigation(e, {
              onBeforeAdvance: () => setIsPatientDropdownOpen(false),
            })
          }
          className="space-y-6"
        >
          {/* Card 1: Patient Details */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                  <User className="w-4 h-4" />
                </div>
                <span>Patient Information</span>
              </div>
              <span className="text-[11px] text-slate-400 font-medium">
                Fields marked <span className="text-rose-500 font-bold">*</span> are required
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Linked Existing Patient vs New Patient Indicator */}
              {patientId && !isNewPatient ? (
                <div className="sm:col-span-2 p-3.5 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between shadow-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                      {patientName ? patientName[0].toUpperCase() : 'P'}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-teal-950">
                          Existing Patient Linked: <span className="font-extrabold">{patientName}</span>
                        </span>
                        <span className="text-[10px] font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded-full border border-teal-200 font-mono">
                          {patientId}
                        </span>
                      </div>
                      <div className="text-[11px] text-teal-700 mt-0.5">
                        {patientPhone ? `Mobile: ${patientPhone}` : ''}
                        {gender ? ` · ${gender}` : ''}
                        {age ? ` · ${formatAge(...Object.values(fromAgeInput(age, ageUnit)))}` : ''}
                        {bloodGroup ? ` · Blood: ${bloodGroup}` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearPatientLink}
                    className="text-[11px] font-bold text-teal-700 hover:text-teal-900 bg-white hover:bg-teal-100/60 border border-teal-300 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                  >
                    Change / Create New ID
                  </button>
                </div>
              ) : (
                <div className="sm:col-span-2 p-3 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-amber-900">
                    <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      <strong className="font-bold">New Patient Mode:</strong> A unique hospital UHID (e.g. <code className="font-mono bg-amber-100 px-1 py-0.5 rounded text-[11px]">UHID-{date.replace(/-/g, '')}-001</code>) will be automatically generated upon booking.
                    </span>
                  </div>
                  {matchedPatients.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIsPatientDropdownOpen(true)}
                      className="text-[11px] font-bold text-amber-800 hover:underline shrink-0 ml-2 cursor-pointer"
                    >
                      {matchedPatients.length} existing patient{matchedPatients.length > 1 ? 's' : ''} available
                    </button>
                  )}
                </div>
              )}

              {/* Patient Full Name with Live Keyword Search Autocomplete */}
              <div className="sm:col-span-2 relative" ref={patientDropdownRef}>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span>
                    Patient Full Name <span className="text-rose-500">*</span>
                  </span>
                  <span className="text-[11px] text-slate-500 font-normal">
                    Type keyword to check if patient already exists
                  </span>
                </label>

                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    {isSearchingPatients ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#087E80]" />
                    ) : (
                      <Search className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                  <input
                    id="patientName"
                    type="text"
                    autoComplete="off"
                    placeholder="Search by patient name, phone number, or UHID..."
                    value={patientName}
                    onFocus={() => setIsPatientDropdownOpen(true)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPatientName(val);
                      setIsNewPatient(true);
                      setPatientId('');
                      setIsPatientDropdownOpen(true);
                      if (errors.patientName) {
                        setErrors((prev) => ({ ...prev, patientName: undefined }));
                      }
                    }}
                    className={`w-full text-xs pl-9 pr-24 py-2.5 rounded-lg border bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 transition-all ${
                      errors.patientName
                        ? 'border-rose-300 focus:ring-rose-500'
                        : 'border-slate-200 focus:border-[#087E80] focus:ring-[#087E80]'
                    }`}
                  />

                  {/* Right Action Badge */}
                  <div className="absolute inset-y-0 right-0 pr-2 flex items-center gap-1">
                    {patientId && !isNewPatient ? (
                      <span className="text-[10px] font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded-md border border-teal-200 font-mono">
                        {patientId}
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                        New UHID
                      </span>
                    )}
                  </div>
                </div>

                {errors.patientName && (
                  <p className="text-[11px] text-rose-600 mt-1">{errors.patientName}</p>
                )}

                {/* Floating Autocomplete Dropdown */}
                {isPatientDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden text-xs max-h-80 flex flex-col">
                    {/* Top Action: Create New Patient ID */}
                    <div className="p-2 border-b border-slate-100 bg-slate-50/70">
                      <button
                        type="button"
                        onClick={() => handleChooseNewPatient(patientName)}
                        className="w-full text-left p-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-[#087E80] font-bold flex items-center justify-between transition-colors border border-teal-200/80 cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <UserPlus className="w-4 h-4 text-[#087E80] shrink-0" />
                          <div>
                            <div>
                              + Register as New Patient{' '}
                              {patientName.trim() ? `"${patientName.trim()}"` : ''}
                            </div>
                            <div className="text-[10px] text-teal-700 font-normal">
                              Creates a distinct patient profile and generates a new unique hospital UHID.
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono uppercase bg-[#087E80] text-white px-2 py-0.5 rounded font-bold shrink-0">
                          New UHID
                        </span>
                      </button>
                    </div>

                    {/* Status Header */}
                    <div className="px-3 py-1.5 bg-slate-100/60 border-b border-slate-100 text-[11px] font-semibold text-slate-500 flex items-center justify-between">
                      <span>
                        {patientName.trim()
                          ? `Existing patients matching "${patientName.trim()}" (${matchedPatients.length})`
                          : `Recently registered clinic patients (${matchedPatients.length})`}
                      </span>
                      {isSearchingPatients && (
                        <span className="text-[10px] text-[#087E80] flex items-center gap-1 font-normal">
                          <Loader2 className="w-3 h-3 animate-spin" /> Searching...
                        </span>
                      )}
                    </div>

                    {/* Patient Items List */}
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
                              className={`w-full text-left p-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                                isSelected ? 'bg-teal-50/80 hover:bg-teal-100/80' : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs shrink-0">
                                  {pName[0]?.toUpperCase() || 'P'}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-800 flex items-center gap-2">
                                    <span className="truncate">{pName}</span>
                                    <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200 shrink-0 font-semibold">
                                      {pId}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                    {pPhone ? `📞 ${pPhone}` : 'No phone'}
                                    {p.gender ? ` · ${p.gender}` : ''}
                                    {formatAge(p.age, p.ageMonths) ? ` · ${formatAge(p.age, p.ageMonths)}` : ''}
                                    {p.bloodGroup || p.blood_group ? ` · ${p.bloodGroup || p.blood_group}` : ''}
                                    {p.doctor ? ` · Dr. ${p.doctor}` : ''}
                                  </div>
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#087E80] hover:underline">
                                  Select Existing
                                </span>
                              </div>
                            </button>
                          );
                        })
                      ) : (
                        <div className="p-4 text-center text-slate-500 space-y-1">
                          <p className="font-medium text-xs">
                            No existing patients found matching &ldquo;{patientName.trim()}&rdquo;
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Click &ldquo;+ Register as New Patient&rdquo; above to assign a brand new unique UHID.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Mobile Phone (Optional) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile / Phone Number <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <CountryCodePhoneInput
                  value={patientPhone}
                  onChange={(cleanNumber, details) => setPatientPhone(details.fullNumber)}
                  placeholder="98765 43210"
                />
              </div>

              {/* Email Address (Optional) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="email"
                    placeholder="patient@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full text-xs pl-8 pr-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all"
                  />
                </div>
              </div>

              {/* Date of Birth (Optional) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Date of Birth (DOB) <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={handleDobChange}
                  className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all"
                />
              </div>

              {/* Age (Optional) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Age <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <AgeInput
                  value={age}
                  unit={ageUnit}
                  onValueChange={setAge}
                  onUnitChange={setAgeUnit}
                  inputClass="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all"
                />
              </div>

              {/* Blood Group (Optional) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <Droplet className="w-3 h-3 text-rose-500" />
                  <span>Blood Group</span>
                  <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <select
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all cursor-pointer"
                >
                  <option value="">Select blood group (optional)</option>
                  {bloodGroupOptions.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              {/* Gender (Optional) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Gender <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all cursor-pointer"
                >
                  <option value="">Select gender (optional)</option>
                  {genderOptions.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              {/* Address (Optional) */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  <span>Address / City</span>
                  <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. 104 Anand Vihar, Pune"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all"
                />
              </div>
            </div>
          </div>

          {/* Card 2: 2. Examination, Vitals & Clinical Findings */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700 shrink-0 shadow-2xs">
                  <HeartPulse className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-black">
                    2. Examination, Vitals &amp; Clinical Findings
                  </h3>
                  <p className="text-[11px] font-bold text-slate-600">
                    Initial triage telemetry &amp; clinical observations entered at check-in
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-700 self-start sm:self-auto">
                <UserCheck className="w-3.5 h-3.5 text-[#087E80]" />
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

            {/* Chief Complaints / Reason for Visit */}
            <div>
              <label className="block text-xs font-black text-black mb-1">
                Chief Complaints &amp; Clinical Reason for Visit:
              </label>
              <input
                type="text"
                value={chiefComplaint}
                onChange={(e) => setChiefComplaint(e.target.value)}
                placeholder="e.g. Recurrent fever x 3 days, acute abdominal pain, pediatric surgery review"
                className="w-full px-3.5 py-2 text-xs font-bold text-black border border-slate-200 rounded-lg bg-slate-50/40 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] placeholder-slate-400 transition-all"
              />
            </div>

            {/* Vitals Matrix Inputs */}
            <div>
              <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-2">
                Patient Physiological Telemetry (Vitals)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    BP (mmHg)
                  </label>
                  <input
                    type="text"
                    value={vitals.bp}
                    onChange={(e) => handleVitalChange('bp', e.target.value)}
                    placeholder="120/80"
                    className="w-full px-2.5 py-1.5 text-xs font-black text-black border border-slate-200 rounded-lg text-center bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    Pulse (bpm)
                  </label>
                  <input
                    type="text"
                    value={vitals.pulse}
                    onChange={(e) => handleVitalChange('pulse', e.target.value)}
                    placeholder="76"
                    className="w-full px-2.5 py-1.5 text-xs font-black text-black border border-slate-200 rounded-lg text-center bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    Temp (°F)
                  </label>
                  <input
                    type="text"
                    value={vitals.temp}
                    onChange={(e) => handleVitalChange('temp', e.target.value)}
                    placeholder="98.6"
                    className="w-full px-2.5 py-1.5 text-xs font-black text-black border border-slate-200 rounded-lg text-center bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    SpO2 (%)
                  </label>
                  <input
                    type="text"
                    value={vitals.spo2}
                    onChange={(e) => handleVitalChange('spo2', e.target.value)}
                    placeholder="99"
                    className="w-full px-2.5 py-1.5 text-xs font-black text-black border border-slate-200 rounded-lg text-center bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    Resp (/min)
                  </label>
                  <input
                    type="text"
                    value={vitals.resp_rate}
                    onChange={(e) => handleVitalChange('resp_rate', e.target.value)}
                    placeholder="16"
                    className="w-full px-2.5 py-1.5 text-xs font-black text-black border border-slate-200 rounded-lg text-center bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    Weight (kg)
                  </label>
                  <input
                    type="text"
                    value={vitals.weight}
                    onChange={(e) => handleVitalChange('weight', e.target.value)}
                    placeholder="68"
                    className="w-full px-2.5 py-1.5 text-xs font-black text-black border border-slate-200 rounded-lg text-center bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    Height (cm)
                  </label>
                  <input
                    type="text"
                    value={vitals.height}
                    onChange={(e) => handleVitalChange('height', e.target.value)}
                    placeholder="172"
                    className="w-full px-2.5 py-1.5 text-xs font-black text-black border border-slate-200 rounded-lg text-center bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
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
            </div>

            {/* General & Systemic Examination */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-black text-black mb-1">
                  General Physical Examination:
                </label>
                <input
                  type="text"
                  value={examination.general}
                  onChange={(e) => setExamination({ ...examination, general: e.target.value })}
                  placeholder="e.g. Conscious, oriented, no pallor, icterus, cyanosis, or pedal edema"
                  className="w-full px-3 py-2 text-xs font-bold text-black border border-slate-200 rounded-lg bg-slate-50/40 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] placeholder-slate-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-black mb-1">
                  Systemic Examination (CVS, RS, P/A, CNS):
                </label>
                <input
                  type="text"
                  value={examination.systemic}
                  onChange={(e) => setExamination({ ...examination, systemic: e.target.value })}
                  placeholder="e.g. RS: Clear vesicular breath sounds. CVS: S1 S2 heard, no murmurs"
                  className="w-full px-3 py-2 text-xs font-bold text-black border border-slate-200 rounded-lg bg-slate-50/40 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] placeholder-slate-400 transition-all"
                />
              </div>
            </div>
          </div>

          {/* Card 3: Doctor, Date & OPD Slot */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 pb-3 border-b border-slate-100">
              <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                <Stethoscope className="w-4 h-4" />
              </div>
              <span>Clinical Scheduling &amp; Slot</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Doctor Select: Modern Today's Available Doctors Selector */}
              <div>
                <DoctorSelector
                  doctors={doctors}
                  selectedDoctorId={doctorId}
                  onSelectDoctor={(newDocId) => setDoctorId(newDocId)}
                  date={date}
                  error={errors.doctor}
                  disabled={isLoadingDoctors || doctors.length === 0}
                  label="Consulting Doctor"
                  required
                />
              </div>

              {/* Appointment Date */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Appointment Date <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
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
                    className={`w-full text-xs pl-8 pr-3.5 py-2.5 rounded-lg border ${
                      errors.date ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
                    } bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all cursor-pointer`}
                  />
                </div>
                {errors.date && (
                  <p className="text-[11px] text-rose-500 font-medium mt-1">{errors.date}</p>
                )}
              </div>
            </div>

            {/* Doctor Schedule Slot Cards */}
            <div className="pt-2">
              <label className="block text-xs font-semibold text-slate-700 mb-2 flex items-center justify-between">
                <span>
                  Available OPD Sessions for <span className="text-[#087E80]">{dayKey}</span>
                </span>
                <span className="text-[11px] font-normal text-slate-500">
                  {currentDoctor?.name || 'Selected Doctor'}
                </span>
              </label>

              {!isDoctorAvailable ? (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-semibold">Doctor is Off on {dayKey}:</strong>{' '}
                    {currentDoctor?.name} does not have OPD slots configured for this day. Please select another date (e.g. weekdays) or choose another doctor.
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {availableSlots.length > 0 && availableSlots.every((s) => isSlotExpiredForDate(s, date)) && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>All OPD consultation sessions for today have concluded. Please select tomorrow or an upcoming date.</span>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {availableSlots.map((slot) => {
                      const isExpired = isSlotExpiredForDate(slot, date);
                      const isSelected = selectedSlotId === slot.id && !isExpired;
                      const isEvening = slot.name?.toLowerCase().includes('evening') || slot.startTime?.includes('PM');

                      return (
                        <div
                          key={slot.id}
                          onClick={() => !isExpired && handleSelectSlot(slot)}
                          className={`p-3 rounded-xl border transition-all ${
                            isExpired
                              ? 'bg-slate-100/70 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed select-none'
                              : isSelected
                              ? 'bg-teal-50/70 border-[#087E80] ring-1 ring-[#087E80] cursor-pointer'
                              : 'bg-white border-slate-200 hover:border-teal-200 hover:bg-slate-50/60 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div
                                className={`w-6 h-6 rounded-md flex items-center justify-center ${
                                  isExpired
                                    ? 'bg-slate-200 text-slate-400'
                                    : isEvening
                                    ? 'bg-indigo-50 text-indigo-600'
                                    : 'bg-amber-50 text-amber-600'
                                }`}
                              >
                                {isEvening ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                              </div>
                              <span className={`text-xs font-bold ${isExpired ? 'text-slate-500' : 'text-slate-800'}`}>
                                {slot.name}
                              </span>
                            </div>
                            {isExpired ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 uppercase">
                                Slot Ended ({slot.endTime})
                              </span>
                            ) : isSelected ? (
                              <span className="w-2 h-2 rounded-full bg-[#087E80]" />
                            ) : null}
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[11px] font-medium">
                            <span className={`font-mono ${isExpired ? 'text-slate-400' : 'text-slate-700'}`}>
                              {slot.startTime} – {slot.endTime}
                            </span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${isExpired ? 'bg-slate-200/60 text-slate-400' : 'bg-slate-100 text-slate-600'}`}>
                              Max {slot.maxCapacity || 10} tokens
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {errors.slot && <p className="text-[11px] text-rose-600 mt-1.5">{errors.slot}</p>}
            </div>

            {/* Appointment Type & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Appointment Type
                </label>
                <select
                  value={appointmentType}
                  onChange={(e) => setAppointmentType(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all cursor-pointer"
                >
                  {appointmentTypeOptions.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span>Preferred Time Slot</span>
                  <button
                    type="button"
                    onClick={() => setStartTime(getActualCurrentTime())}
                    className="text-[10px] text-[#087E80] font-semibold hover:underline flex items-center gap-1"
                    title="Set to current actual time"
                  >
                    <Clock className="w-2.5 h-2.5" />
                    <span>Set Current Time</span>
                  </button>
                </label>
                <div className="relative">
                  <Clock className="w-3.5 h-3.5 text-[#087E80] absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="text"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    placeholder={getActualCurrentTime()}
                    className="w-full text-xs pl-8 pr-3.5 py-2.5 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] font-mono transition-all"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Stores the actual time when the appointment is booked.
                </p>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <FileText className="w-3 h-3 text-slate-400" />
                  <span>Clinical Chief Complaint &amp; Notes</span>
                  <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <textarea
                  rows="3"
                  placeholder="e.g. Skin rash on forearms for 2 weeks, routine consultation review, etc. (optional)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full text-xs p-3 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all"
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Link
              href="/appointments"
              className="px-4 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Scheduler</span>
            </Link>
            <button
              type="submit"
              disabled={isSubmitting || !isDoctorAvailable || doctors.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-xs transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Preparing Invoice &amp; Payment...</span>
                </>
              ) : (
                <>
                  <span>Next: Generate Invoice &amp; Payment</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}

export default function NewAppointmentPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 text-[#087E80] animate-spin" />
            <p className="text-xs text-slate-500 font-medium">Loading Appointment Booking...</p>
          </div>
        </div>
      }
    >
      <NewAppointmentForm />
    </Suspense>
  );
}
