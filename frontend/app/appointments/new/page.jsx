'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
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
} from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { getDoctors, createAppointment, getLocalTodayDate } from '@/services/api';
import {
  getDoctorSlotsForDay,
  getDayKeyFromDate,
  isSlotExpiredForDate,
  getAutoSelectedSlotId,
} from '@/data/doctorSlots';
import CountryCodePhoneInput from '@/components/common/CountryCodePhoneInput';
import DoctorSelector from '@/components/appointments/DoctorSelector';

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
  const [age, setAge] = useState(() => queryAge);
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
    if (queryAge) setAge(queryAge);
    if (queryGender) setGender(queryGender);
    if (queryBloodGroup) setBloodGroup(queryBloodGroup);
    if (queryDob) setDob(queryDob);
    if (queryAddress) setAddress(queryAddress);
  }, [queryPatientId, queryPatientName, queryPatientPhone, queryAge, queryGender, queryBloodGroup, queryDob, queryAddress]);

  // Auto-calculate age if DOB is entered
  const handleDobChange = (e) => {
    const val = e.target.value;
    setDob(val);
    if (val) {
      const birthYear = new Date(val).getFullYear();
      const currentYear = new Date().getFullYear();
      if (!isNaN(birthYear) && birthYear <= currentYear) {
        setAge(Math.max(0, currentYear - birthYear).toString());
      }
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

    const activeSlot = availableSlots.find((s) => s.id === selectedSlotId) || availableSlots[0] || {
      id: 'SLOT_1',
      name: 'OPD Slot',
      startTime: startTime || '09:00 AM',
      endTime: '01:00 PM',
    };

    // Appointment booking time defaults to the selected OPD session's startTime
    const actualBookingTime = activeSlot?.startTime || startTime || getActualCurrentTime();

    const payload = {
      patientId: patientId || undefined,
      patient_id: patientId || undefined,
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim() || undefined,
      patientDob: dob || undefined,
      patientBloodGroup: bloodGroup || undefined,
      patientGender: gender || undefined,
      patientAge: age ? parseInt(age, 10) : undefined,
      patientEmail: email.trim() || undefined,
      patientAddress: address.trim() || undefined,
      doctorId: currentDoctor.id,
      doctorName: currentDoctor.name,
      specialization: currentDoctor.specialization || 'General OPD',
      date: date,
      startTime: actualBookingTime,
      preferredTimeSlot: actualBookingTime,
      preferred_time_slot: actualBookingTime,
      endTime: activeSlot.endTime,
      appointmentType: appointmentType,
      status: 'Scheduled',
      notes: notes.trim() || undefined,
      bookedAt: new Date().toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    try {
      const result = await createAppointment(payload);
      const pId = result.patientId || result.patient_id || payload.patient_id;
      const pName = result.patientName || result.patient_name || payload.patientName || patientName.trim();
      const pPhone = result.patientPhone || result.patient_phone || payload.patientPhone || patientPhone.trim();
      const dId = result.doctorId || result.doctor_id || currentDoctor?.id;
      const dName = result.doctorName || result.doctor_name || currentDoctor?.name || '';
      const dSpec = result.specialization || currentDoctor?.specialization || '';
      setSuccessMessage(
        `Appointment booked successfully! Daily Queue Token: ${result.token || '#1'} (Patient: ${pName}). Redirecting to billing for doctor fees...`
      );
      setTimeout(() => {
        const dest = `/invoices/new?patientId=${encodeURIComponent(pId || '')}&patientName=${encodeURIComponent(pName || '')}&patientPhone=${encodeURIComponent(pPhone || '')}&doctorId=${encodeURIComponent(dId || '')}&doctorName=${encodeURIComponent(dName || '')}&doctorSpecialty=${encodeURIComponent(dSpec || '')}&appointmentId=${encodeURIComponent(result.id || '')}&type=Consultation`;
        if (typeof window !== 'undefined') {
          window.location.assign(dest);
        } else {
          router.push(dest);
        }
      }, 800);
    } catch (err) {
      console.error('Failed to create appointment:', err);
      setErrorMessage(err.message || 'Failed to persist appointment to database.');
      setIsSubmitting(false);
    }
  };

  const bloodGroupOptions = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];
  const genderOptions = ['Male', 'Female', 'Other', 'Prefer not to say'];
  const appointmentTypeOptions = [
    'General Consultation',
    'Follow-up Review',
    'Dermatology Procedure',
    'Emergency / Walk-in',
    'Health Checkup & Diagnostics',
  ];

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
        <form onSubmit={handleSubmit} className="space-y-6">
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
              {/* Linked Existing Patient Banner */}
              {patientId && (
                <div className="sm:col-span-2 p-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                      {patientName ? patientName[0].toUpperCase() : 'P'}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-teal-950">
                        Booking for Registered Patient: <span className="font-extrabold">{patientName}</span>
                      </div>
                      <div className="text-[11px] font-mono text-teal-700">
                        UHID: {patientId} {gender ? `· ${gender}` : ''} {age ? `· ${age} yrs` : ''} {bloodGroup ? `· ${bloodGroup}` : ''}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold bg-teal-200/90 text-teal-900 px-2.5 py-0.5 rounded-full border border-teal-300">
                    Existing Patient UHID
                  </span>
                </div>
              )}

              {/* Patient Full Name (Required) */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Patient Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="patientName"
                  type="text"
                  placeholder="e.g. Ramesh Chandra / Priya Sharma"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className={`w-full text-xs px-3.5 py-2.5 rounded-lg border bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 transition-all ${
                    errors.patientName
                      ? 'border-rose-300 focus:ring-rose-500'
                      : 'border-slate-200 focus:border-[#087E80] focus:ring-[#087E80]'
                  }`}
                />
                {errors.patientName && (
                  <p className="text-[11px] text-rose-600 mt-1">{errors.patientName}</p>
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
                <input
                  type="number"
                  min="0"
                  max="125"
                  placeholder="e.g. 34"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] transition-all"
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

          {/* Card 2: Doctor, Date & OPD Slot */}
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
                  <span>Booking in Database...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Save Changes &amp; Confirm Booking</span>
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
