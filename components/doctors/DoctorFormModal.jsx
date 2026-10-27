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
  Save,
  Award,
  DollarSign,
  Calendar,
} from 'lucide-react';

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

export const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function DoctorFormModal({
  isOpen,
  onClose,
  doctorToEdit,
  onSaveDoctor,
}) {
  const isEditing = Boolean(doctorToEdit);

  const [name, setName] = useState('');
  const [specialization, setSpecialization] = useState('Dermatology');
  const [qualifications, setQualifications] = useState('MBBS, MD');
  const [experience, setExperience] = useState('8 yrs');
  const [room, setRoom] = useState('OPD-101');
  const [phone, setPhone] = useState('+91 98765 ');
  const [email, setEmail] = useState('');
  const [consultationFee, setConsultationFee] = useState('₹700');
  const [status, setStatus] = useState('Active');
  const [workingDays, setWorkingDays] = useState(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);

  // Slot 1 (Morning Session)
  const [slot1Start, setSlot1Start] = useState('09:00 AM');
  const [slot1End, setSlot1End] = useState('01:00 PM');
  const [slot1Capacity, setSlot1Capacity] = useState(10);

  // Slot 2 (Evening Session)
  const [slot2Start, setSlot2Start] = useState('04:00 PM');
  const [slot2End, setSlot2End] = useState('08:00 PM');
  const [slot2Capacity, setSlot2Capacity] = useState(10);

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
      setConsultationFee(doctorToEdit.consultationFee || '₹700');
      setStatus(doctorToEdit.status || 'Active');
      setWorkingDays(doctorToEdit.workingDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);

      // Slot 1
      setSlot1Start(doctorToEdit.slot1?.startTime || '09:00 AM');
      setSlot1End(doctorToEdit.slot1?.endTime || '01:00 PM');
      setSlot1Capacity(doctorToEdit.slot1?.maxCapacity || 10);

      // Slot 2
      setSlot2Start(doctorToEdit.slot2?.startTime || '04:00 PM');
      setSlot2End(doctorToEdit.slot2?.endTime || '08:00 PM');
      setSlot2Capacity(doctorToEdit.slot2?.maxCapacity || 10);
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
      setWorkingDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
      setSlot1Start('09:00 AM');
      setSlot1End('01:00 PM');
      setSlot1Capacity(10);
      setSlot2Start('04:00 PM');
      setSlot2End('08:00 PM');
      setSlot2Capacity(10);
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

  const toggleDay = (day) => {
    if (workingDays.includes(day)) {
      if (workingDays.length > 1) {
        setWorkingDays(workingDays.filter((d) => d !== day));
      }
    } else {
      setWorkingDays([...workingDays, day]);
    }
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

    const doctorData = {
      id: doctorToEdit?.id || `DOC-${Math.floor(100 + Math.random() * 900)}`,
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
      avatar: doctorToEdit?.avatar || initials,
      avatarBg: doctorToEdit?.avatarBg || randomBg,
      workingDays,
      slot1: {
        name: 'Morning OPD',
        startTime: slot1Start,
        endTime: slot1End,
        maxCapacity: Number(slot1Capacity) || 10,
      },
      slot2: {
        name: 'Evening OPD',
        startTime: slot2Start,
        endTime: slot2End,
        maxCapacity: Number(slot2Capacity) || 10,
      },
    };

    onSaveDoctor(doctorData);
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
          className="w-screen max-w-full sm:max-w-lg sm:w-[520px] bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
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
                  {isEditing ? 'Edit Doctor Details' : 'Add New Doctor'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {isEditing ? 'Update clinical details & 2 OPD session timings' : 'Register a new clinician with OPD slot schedule'}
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
                    placeholder="e.g. Dr. Rohan Deshpande"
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
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Fee (₹)
                  </label>
                  <input
                    type="text"
                    value={consultationFee}
                    onChange={(e) => setConsultationFee(e.target.value)}
                    placeholder="₹800"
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

              {/* Phone, Email, Status */}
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
                    <option value="Active">Active / On Duty</option>
                    <option value="On Leave">On Leave</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section 2: Working Days */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <label className="block text-slate-700 font-semibold text-[11px] uppercase tracking-wider">
                Working Days
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_DAYS.map((day) => {
                  const active = workingDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                        active
                          ? 'bg-[#087E80] text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 3: The 2 Doctor OPD Slots (Strictly 2 slots per doctor) */}
            <div className="pt-2 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-[11px] text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#087E80]" />
                  <span>OPD Consultation Sessions (2 Slots by Doctor)</span>
                </h4>
              </div>

              {/* Slot 1: Morning OPD */}
              <div className="p-3 bg-amber-50/40 rounded-xl border border-amber-200/70 space-y-2">
                <div className="flex items-center gap-1.5 text-amber-900 font-bold text-xs">
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  <span>Slot 1: Morning OPD Session</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                      Start Time
                    </label>
                    <input
                      type="text"
                      value={slot1Start}
                      onChange={(e) => setSlot1Start(e.target.value)}
                      placeholder="09:00 AM"
                      className="w-full px-2 py-1 rounded border border-slate-200 text-xs font-mono bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                      End Time
                    </label>
                    <input
                      type="text"
                      value={slot1End}
                      onChange={(e) => setSlot1End(e.target.value)}
                      placeholder="01:00 PM"
                      className="w-full px-2 py-1 rounded border border-slate-200 text-xs font-mono bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                      Max Tokens
                    </label>
                    <input
                      type="number"
                      value={slot1Capacity}
                      onChange={(e) => setSlot1Capacity(e.target.value)}
                      min="1"
                      max="30"
                      className="w-full px-2 py-1 rounded border border-slate-200 text-xs font-mono bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                </div>
              </div>

              {/* Slot 2: Evening OPD */}
              <div className="p-3 bg-indigo-50/40 rounded-xl border border-indigo-200/70 space-y-2">
                <div className="flex items-center gap-1.5 text-indigo-900 font-bold text-xs">
                  <Moon className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Slot 2: Evening OPD Session</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                      Start Time
                    </label>
                    <input
                      type="text"
                      value={slot2Start}
                      onChange={(e) => setSlot2Start(e.target.value)}
                      placeholder="04:00 PM"
                      className="w-full px-2 py-1 rounded border border-slate-200 text-xs font-mono bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                      End Time
                    </label>
                    <input
                      type="text"
                      value={slot2End}
                      onChange={(e) => setSlot2End(e.target.value)}
                      placeholder="08:00 PM"
                      className="w-full px-2 py-1 rounded border border-slate-200 text-xs font-mono bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                      Max Tokens
                    </label>
                    <input
                      type="number"
                      value={slot2Capacity}
                      onChange={(e) => setSlot2Capacity(e.target.value)}
                      min="1"
                      max="30"
                      className="w-full px-2 py-1 rounded border border-slate-200 text-xs font-mono bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                </div>
              </div>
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
