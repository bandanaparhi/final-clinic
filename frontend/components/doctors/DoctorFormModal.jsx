'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Stethoscope,
  Phone,
  Mail,
  MapPin,
  Clock,
  Sun,
  Moon,
  Plus,
  Trash2,
  Copy,
  Check,
  Save,
  Award,
  Calendar,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import {
  WEEK_DAYS,
  createDefaultDaySlots,
} from '@/data/doctorSlots';
import { useApp } from '@/context/AppContext';

export const SPECIALTY_OPTIONS = [
  'Dermatology',
  'General Medicine',
  'Cardiology',
  'Gynecology',
  'Orthopedics',
  'Pediatrics',
  'ENT',
  'Ophthalmology',
  'Neurology',
  'Dental Care',
  'Cosmetology',
  'Pulmonology',
];

export default function DoctorFormModal({
  isOpen,
  onClose,
  doctorToEdit,
  onSaveDoctor,
}) {
  const { user, hasPermission } = useApp() || {};
  const roleSlug = (user?.role || '').toLowerCase();
  const isEditing = Boolean(doctorToEdit);
  const canCreate = Boolean(hasPermission && hasPermission('staff:create') && roleSlug !== 'receptionist');
  const canEdit = Boolean(hasPermission && hasPermission('staff:edit') && roleSlug !== 'receptionist');

  const [name, setName] = useState('');
  const [specialization, setSpecialization] = useState('Dermatology');
  const [qualifications, setQualifications] = useState('MBBS, MD');
  const [experience, setExperience] = useState('8 yrs');
  const [room, setRoom] = useState('OPD-101');
  const [phone, setPhone] = useState('+91 98765 ');
  const [email, setEmail] = useState('');
  const [consultationFee, setConsultationFee] = useState('₹700');
  const [status, setStatus] = useState('Active');
  const [registrationNumber, setRegistrationNumber] = useState('DMC-12345');
  const [medicalCouncil, setMedicalCouncil] = useState('Medical Council of India');
  const [consultationDuration, setConsultationDuration] = useState(15);
  const [department, setDepartment] = useState('General OPD');
  const [bio, setBio] = useState('');
  const [clinicalExpertise, setClinicalExpertise] = useState('');

  // Day-by-Day customizable slots state
  const [daySlots, setDaySlots] = useState(createDefaultDaySlots);
  const [activeDayTab, setActiveDayTab] = useState('Mon');
  const [copyFeedback, setCopyFeedback] = useState(false);

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (doctorToEdit) {
      setName(doctorToEdit.name || '');
      setSpecialization(doctorToEdit.specialization || 'Dermatology');
      setQualifications(doctorToEdit.qualifications || 'MBBS, MD');
      setExperience(doctorToEdit.experience || '8 yrs');
      setRoom(doctorToEdit.room || 'OPD-101');
      setPhone(doctorToEdit.phone || '+91 98765 ');
      setEmail(doctorToEdit.email || '');
      setConsultationFee(doctorToEdit.consultationFee || doctorToEdit.consultation_fee || '₹700');
      setStatus(doctorToEdit.status || 'Active');
      setRegistrationNumber(doctorToEdit.registration_number || doctorToEdit.registrationNumber || 'DMC-12345');
      setMedicalCouncil(doctorToEdit.medical_council || doctorToEdit.medicalCouncil || 'Medical Council of India');
      setConsultationDuration(doctorToEdit.consultation_duration || doctorToEdit.consultationDuration || 15);
      setDepartment(doctorToEdit.department || 'General OPD');
      setBio(doctorToEdit.bio || '');
      setClinicalExpertise(
        Array.isArray(doctorToEdit.clinical_expertise)
          ? doctorToEdit.clinical_expertise.join(', ')
          : doctorToEdit.clinical_expertise || ''
      );

      // Initialize day slots from existing doctor
      const existingDaySlots = doctorToEdit.daySlots || doctorToEdit.day_slots || doctorToEdit.slot1?.day_slots;
      if (existingDaySlots) {
        setDaySlots(JSON.parse(JSON.stringify(existingDaySlots)));
      } else {
        // Convert legacy workingDays + slot1/slot2 to daySlots
        const workingDays = doctorToEdit.workingDays || doctorToEdit.working_days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const slot1 = doctorToEdit.slot1 || { name: 'Morning OPD', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 };
        const slot2 = doctorToEdit.slot2 || { name: 'Evening OPD', startTime: '04:00 PM', endTime: '08:00 PM', maxCapacity: 10 };

        const converted = {};
        WEEK_DAYS.forEach((d) => {
          const isWorking = workingDays.includes(d.key);
          converted[d.key] = {
            enabled: isWorking,
            slots: isWorking
              ? [
                  { id: `${d.key}_1`, name: slot1.name || 'Morning OPD', startTime: slot1.startTime || '09:00 AM', endTime: slot1.endTime || '01:00 PM', maxCapacity: slot1.maxCapacity || 10 },
                  { id: `${d.key}_2`, name: slot2.name || 'Evening OPD', startTime: slot2.startTime || '04:00 PM', endTime: slot2.endTime || '08:00 PM', maxCapacity: slot2.maxCapacity || 10 },
                ]
              : [
                  { id: `${d.key}_1`, name: 'Morning OPD', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 },
                ],
          };
        });
        setDaySlots(converted);
      }
      setActiveDayTab('Mon');
      setErrors({});
    } else {
      // Reset form for New Doctor
      setName('');
      setSpecialization('Dermatology');
      setQualifications('MBBS, MD');
      setExperience('5 yrs');
      setRoom(`OPD-${Math.floor(100 + Math.random() * 90)}`);
      setPhone('+91 98450 ' + Math.floor(10000 + Math.random() * 90000));
      setEmail('');
      setConsultationFee('₹700');
      setStatus('Active');
      setRegistrationNumber('DMC-' + Math.floor(10000 + Math.random() * 90000));
      setMedicalCouncil('Medical Council of India');
      setConsultationDuration(15);
      setDepartment('General OPD');
      setBio('');
      setClinicalExpertise('');
      setDaySlots(createDefaultDaySlots());
      setActiveDayTab('Mon');
      setErrors({});
    }
  }, [doctorToEdit, isOpen]);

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
  if (!isEditing && !canCreate) return null;
  if (isEditing && !canEdit) return null;

  // Toggle Day Working Status (Active or Off)
  const toggleDayWorking = (dayKey) => {
    setDaySlots((prev) => {
      const current = prev[dayKey] || { enabled: false, slots: [] };
      const nextEnabled = !current.enabled;
      let slots = current.slots || [];
      if (nextEnabled && slots.length === 0) {
        slots = [
          { id: `${dayKey}_${Date.now()}`, name: 'Morning OPD', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 },
        ];
      }
      return {
        ...prev,
        [dayKey]: {
          ...current,
          enabled: nextEnabled,
          slots,
        },
      };
    });
  };

  // Add slot to a specific day
  const addSlotToDay = (dayKey) => {
    setDaySlots((prev) => {
      const current = prev[dayKey] || { enabled: true, slots: [] };
      const slots = [...(current.slots || [])];
      
      // Determine smart default for new slot
      let newSlot;
      if (slots.length === 0) {
        newSlot = {
          id: `${dayKey}_${Date.now()}`,
          name: 'Morning OPD',
          startTime: '09:00 AM',
          endTime: '01:00 PM',
          maxCapacity: 10,
        };
      } else if (slots.length === 1) {
        newSlot = {
          id: `${dayKey}_${Date.now()}`,
          name: 'Evening OPD',
          startTime: '04:00 PM',
          endTime: '08:00 PM',
          maxCapacity: 10,
        };
      } else {
        newSlot = {
          id: `${dayKey}_${Date.now()}`,
          name: `Custom Slot ${slots.length + 1}`,
          startTime: '02:00 PM',
          endTime: '04:00 PM',
          maxCapacity: 8,
        };
      }

      return {
        ...prev,
        [dayKey]: {
          ...current,
          enabled: true,
          slots: [...slots, newSlot],
        },
      };
    });
  };

  // Remove slot from a specific day
  const removeSlotFromDay = (dayKey, slotIndex) => {
    setDaySlots((prev) => {
      const current = prev[dayKey] || { enabled: true, slots: [] };
      const updatedSlots = current.slots.filter((_, idx) => idx !== slotIndex);
      return {
        ...prev,
        [dayKey]: {
          ...current,
          slots: updatedSlots,
        },
      };
    });
  };

  // Update a specific slot field
  const updateSlotField = (dayKey, slotIndex, field, value) => {
    setDaySlots((prev) => {
      const current = prev[dayKey] || { enabled: true, slots: [] };
      const updatedSlots = current.slots.map((s, idx) => {
        if (idx !== slotIndex) return s;
        return {
          ...s,
          [field]: field === 'maxCapacity' ? Number(value) || 1 : value,
        };
      });
      return {
        ...prev,
        [dayKey]: {
          ...current,
          slots: updatedSlots,
        },
      };
    });
  };

  // Copy current active day's slots to all other days
  const handleCopyDayToAll = () => {
    const currentConfig = daySlots[activeDayTab];
    if (!currentConfig) return;

    setDaySlots((prev) => {
      const updated = { ...prev };
      WEEK_DAYS.forEach((d) => {
        if (d.key !== activeDayTab) {
          updated[d.key] = {
            enabled: currentConfig.enabled,
            slots: currentConfig.slots.map((s, idx) => ({
              ...s,
              id: `${d.key}_s${idx + 1}`,
            })),
          };
        }
      });
      return updated;
    });

    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2000);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = {};

    if (!name.trim()) {
      newErrors.name = 'Doctor name is required';
    }

    if (!room.trim()) {
      newErrors.room = 'OPD Room is required';
    }

    // Check that at least one day has an active slot
    const activeWorkingDays = WEEK_DAYS.filter(
      (d) => daySlots[d.key]?.enabled && (daySlots[d.key]?.slots?.length || 0) > 0
    ).map((d) => d.key);

    if (activeWorkingDays.length === 0) {
      newErrors.slots = 'Please configure at least one active slot for at least one working day.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    // Avatar initials
    const initials = name
      .replace(/^Dr\.\s*/i, '')
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'DR';

    const avatarBgs = [
      'bg-teal-600',
      'bg-purple-600',
      'bg-blue-600',
      'bg-rose-600',
      'bg-amber-600',
      'bg-emerald-600',
      'bg-indigo-600',
    ];
    const randomBg = avatarBgs[Math.floor(Math.random() * avatarBgs.length)];

    // Derive primary slot1 and slot2 fallback from the first working day with slots
    const firstActiveDay = activeWorkingDays[0] || 'Mon';
    const firstDaySlots = daySlots[firstActiveDay]?.slots || [];
    const fallbackSlot1 = firstDaySlots[0] || {
      name: 'Morning OPD',
      startTime: '09:00 AM',
      endTime: '01:00 PM',
      maxCapacity: 10,
    };
    const fallbackSlot2 = firstDaySlots[1] || {
      name: 'Evening OPD',
      startTime: '04:00 PM',
      endTime: '08:00 PM',
      maxCapacity: 10,
    };

    const doctorData = {
      ...(doctorToEdit?.id ? { id: doctorToEdit.id } : {}),
      name: name.trim().startsWith('Dr.') ? name.trim() : `Dr. ${name.trim()}`,
      specialization,
      qualifications,
      experience,
      room,
      phone,
      email: email || `${name.toLowerCase().replace(/[^a-z]/g, '')}@clinic.com`,
      consultationFee: consultationFee.startsWith('₹') ? consultationFee : `₹${consultationFee}`,
      status,
      available: status === 'Active',
      registration_number: registrationNumber,
      registrationNumber: registrationNumber,
      medical_council: medicalCouncil,
      medicalCouncil: medicalCouncil,
      consultation_duration: Number(consultationDuration) || 15,
      consultationDuration: Number(consultationDuration) || 15,
      department: department,
      bio: bio,
      clinical_expertise: clinicalExpertise ? clinicalExpertise.split(',').map((s) => s.trim()).filter(Boolean) : [],
      avatar: doctorToEdit?.avatar || initials,
      avatarBg: doctorToEdit?.avatarBg || randomBg,
      workingDays: activeWorkingDays,
      daySlots,
      day_slots: daySlots,
      slot1: {
        name: fallbackSlot1.name,
        startTime: fallbackSlot1.startTime,
        endTime: fallbackSlot1.endTime,
        maxCapacity: fallbackSlot1.maxCapacity,
      },
      slot2: {
        name: fallbackSlot2.name,
        startTime: fallbackSlot2.startTime,
        endTime: fallbackSlot2.endTime,
        maxCapacity: fallbackSlot2.maxCapacity,
      },
      profile_photo: doctorToEdit?.profile_photo || '',
      letterhead_image: doctorToEdit?.letterhead_image || '',
    };

    onSaveDoctor(doctorData);
    onClose();
  };

  const currentDayConfig = daySlots[activeDayTab] || { enabled: false, slots: [] };
  const currentDaySlots = currentDayConfig.slots || [];
  const activeDayObj = WEEK_DAYS.find((d) => d.key === activeDayTab);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className="w-screen max-w-full sm:max-w-xl sm:w-[580px] bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-14 px-5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
                {isEditing ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {isEditing ? 'Edit Doctor & Day-wise Slots' : 'Add New Doctor & Setup Daily Slots'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Configure clinical profile and custom OPD slots day by day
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

          {/* Form Content */}
          <form
            id="doctor-form"
            onSubmit={handleSubmit}
            className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-800"
          >
            {/* Section 1: Basic Info */}
            <div className="space-y-3">
              <h4 className="font-bold text-[11px] text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span>Doctor Information</span>
              </h4>

              {/* Doctor Name */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Doctor Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Dr. Aryan Sharma"
                    className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 ${
                      errors.name
                        ? 'border-rose-400 focus:ring-rose-400'
                        : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                    }`}
                  />
                </div>
                {errors.name && (
                  <p className="text-[10px] text-rose-500 mt-1">{errors.name}</p>
                )}
              </div>

              {/* Specialty & Qualifications */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Specialty <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Stethoscope className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <select
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                    >
                      {SPECIALTY_OPTIONS.map((spec) => (
                        <option key={spec} value={spec}>
                          {spec}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Qualifications
                  </label>
                  <div className="relative">
                    <Award className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={qualifications}
                      onChange={(e) => setQualifications(e.target.value)}
                      placeholder="e.g. MBBS, MD, DNB"
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                    />
                  </div>
                </div>
              </div>

              {/* OPD Room & Consultation Fee & Experience */}
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    OPD Cabin <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="OPD-101"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                  {errors.room && (
                    <p className="text-[10px] text-rose-500 mt-1">{errors.room}</p>
                  )}
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Fee (₹)
                  </label>
                  <input
                    type="text"
                    value={consultationFee}
                    onChange={(e) => setConsultationFee(e.target.value)}
                    placeholder="₹700"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Experience
                  </label>
                  <input
                    type="text"
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    placeholder="8 yrs"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
              </div>

              {/* Phone, Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Contact Phone
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  >
                    <option value="Active">Active / Available</option>
                    <option value="On Leave">On Leave</option>
                  </select>
                </div>
              </div>

              {/* Registration & Council */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Registration Number
                  </label>
                  <input
                    type="text"
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    placeholder="e.g. DMC-54321"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Medical Council
                  </label>
                  <input
                    type="text"
                    value={medicalCouncil}
                    onChange={(e) => setMedicalCouncil(e.target.value)}
                    placeholder="e.g. Delhi Medical Council"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
              </div>

              {/* Department & Consultation Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Dermatology & Cosmetology"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Consultation Duration (Mins)
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="120"
                    step="5"
                    value={consultationDuration}
                    onChange={(e) => setConsultationDuration(e.target.value)}
                    placeholder="15"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
              </div>

              {/* Clinical Expertise */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Clinical Expertise (comma-separated)
                </label>
                <input
                  type="text"
                  value={clinicalExpertise}
                  onChange={(e) => setClinicalExpertise(e.target.value)}
                  placeholder="e.g. Acne Treatment, Laser Therapy, Hair Restoration"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>

              {/* Bio */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Professional Biography
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Summary of experience, clinical background and patient care philosophy..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>
            </div>

            {/* Section 2: Day-by-Day Customizable OPD Slots */}
            <div className="pt-3 border-t border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#087E80]" />
                    <span>Daily OPD Slot Schedule (By Day)</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Select a day to customize its consultation slots (1 slot, 2 slots, or Off)
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCopyDayToAll}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#087E80] hover:text-[#06696B] bg-teal-50 hover:bg-teal-100 px-2 py-1 rounded-md transition-colors"
                  title="Copy the current day's slots to all other days"
                >
                  {copyFeedback ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700">Copied to all days!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy to all days</span>
                    </>
                  )}
                </button>
              </div>

              {/* Day Selection Tabs with Slot Count Badges */}
              <div className="grid grid-cols-7 gap-1.5 bg-slate-100 p-1 rounded-xl">
                {WEEK_DAYS.map((day) => {
                  const cfg = daySlots[day.key] || { enabled: false, slots: [] };
                  const isSelected = activeDayTab === day.key;
                  const isEnabled = cfg.enabled && (cfg.slots?.length || 0) > 0;
                  const slotCount = cfg.enabled ? cfg.slots?.length || 0 : 0;

                  return (
                    <button
                      key={day.key}
                      type="button"
                      onClick={() => setActiveDayTab(day.key)}
                      className={`py-2 px-1 rounded-lg text-center transition-all flex flex-col items-center justify-center gap-0.5 ${
                        isSelected
                          ? 'bg-[#087E80] text-white shadow-xs font-bold'
                          : isEnabled
                          ? 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200/60'
                          : 'bg-transparent text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      <span className="text-xs font-semibold">{day.short}</span>
                      <span
                        className={`text-[9px] px-1 py-0.2 rounded font-mono ${
                          isSelected
                            ? 'bg-white/20 text-white font-bold'
                            : isEnabled
                            ? 'text-teal-700 font-semibold'
                            : 'text-slate-400'
                        }`}
                      >
                        {isEnabled ? `${slotCount} slot${slotCount > 1 ? 's' : ''}` : 'Off'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active Day Configuration Panel */}
              <div className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-900">
                      {activeDayObj?.label} Slots
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        currentDayConfig.enabled && currentDaySlots.length > 0
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {currentDayConfig.enabled && currentDaySlots.length > 0
                        ? `${currentDaySlots.length} Active Slot${currentDaySlots.length > 1 ? 's' : ''}`
                        : 'Doctor Off (No Slots)'}
                    </span>
                  </div>

                  {/* Day Active / Off Toggle */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-slate-600">
                      {currentDayConfig.enabled ? 'Available / On Duty' : 'Doctor Off'}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleDayWorking(activeDayTab)}
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors focus:outline-none ${
                        currentDayConfig.enabled ? 'bg-[#087E80]' : 'bg-slate-300'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full bg-white shadow-xs transform transition-transform ${
                          currentDayConfig.enabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* If Day is Disabled (e.g. Sunday or Off day) */}
                {!currentDayConfig.enabled ? (
                  <div className="py-6 text-center space-y-2">
                    <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                      <Clock className="w-4 h-4" />
                    </div>
                    <p className="text-xs text-slate-600 font-semibold">
                      Dr. {name ? name.replace(/^Dr\.\s*/i, '') : 'Doctor'} is Off on {activeDayObj?.label}s
                    </p>
                    <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                      No consultation slots will be scheduled for this day. Click the toggle switch above to enable slots for {activeDayObj?.label}.
                    </p>
                    <button
                      type="button"
                      onClick={() => toggleDayWorking(activeDayTab)}
                      className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-teal-50 text-[#087E80] hover:bg-teal-100 transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Enable {activeDayObj?.label} Slots</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {/* If Day is Enabled: List of Customizable Slots */}
                    {currentDaySlots.map((slot, index) => {
                      const isMorning = index === 0;
                      return (
                        <div
                          key={slot.id || index}
                          className="p-3 bg-white rounded-lg border border-slate-200/90 shadow-2xs space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              {isMorning ? (
                                <Sun className="w-3.5 h-3.5 text-amber-500" />
                              ) : (
                                <Moon className="w-3.5 h-3.5 text-indigo-500" />
                              )}
                              <span className="font-bold text-xs text-slate-800">
                                Slot {index + 1}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeSlotFromDay(activeDayTab, index)}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded transition-colors"
                              title="Delete this slot"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                            {/* Slot Name */}
                            <div className="sm:col-span-1">
                              <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                                Slot Label
                              </label>
                              <input
                                type="text"
                                value={slot.name}
                                onChange={(e) =>
                                  updateSlotField(activeDayTab, index, 'name', e.target.value)
                                }
                                placeholder="Morning OPD"
                                className="w-full px-2 py-1 rounded border border-slate-200 text-xs bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                              />
                            </div>

                            {/* Start Time */}
                            <div>
                              <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                                Start Time
                              </label>
                              <input
                                type="text"
                                value={slot.startTime}
                                onChange={(e) =>
                                  updateSlotField(activeDayTab, index, 'startTime', e.target.value)
                                }
                                placeholder="09:00 AM"
                                className="w-full px-2 py-1 rounded border border-slate-200 text-xs font-mono bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                              />
                            </div>

                            {/* End Time */}
                            <div>
                              <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                                End Time
                              </label>
                              <input
                                type="text"
                                value={slot.endTime}
                                onChange={(e) =>
                                  updateSlotField(activeDayTab, index, 'endTime', e.target.value)
                                }
                                placeholder="01:00 PM"
                                className="w-full px-2 py-1 rounded border border-slate-200 text-xs font-mono bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                              />
                            </div>

                            {/* Max Capacity */}
                            <div>
                              <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                                Max Tokens
                              </label>
                              <input
                                type="number"
                                value={slot.maxCapacity}
                                onChange={(e) =>
                                  updateSlotField(activeDayTab, index, 'maxCapacity', e.target.value)
                                }
                                min="1"
                                max="50"
                                className="w-full px-2 py-1 rounded border border-slate-200 text-xs font-mono bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Add Slot Button for this day */}
                    <button
                      type="button"
                      onClick={() => addSlotToDay(activeDayTab)}
                      className="w-full py-2 border border-dashed border-teal-300 hover:border-[#087E80] bg-teal-50/50 hover:bg-teal-50 text-[#087E80] font-semibold text-xs rounded-lg flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {currentDaySlots.length === 0
                          ? `+ Add Slot to ${activeDayObj?.label}`
                          : currentDaySlots.length === 1
                          ? `+ Add 2nd Slot (e.g. Evening Session)`
                          : `+ Add Another Slot`}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {errors.slots && (
                <div className="flex items-center gap-1.5 text-rose-500 text-[11px] font-semibold">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{errors.slots}</span>
                </div>
              )}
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
              form="doctor-form"
              className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-4 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
            >
              <Save className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>{isEditing ? 'Save Changes' : 'Create Doctor'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
