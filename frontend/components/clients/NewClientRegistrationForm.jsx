'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  Check,
  FileText,
  X,
  Lightbulb,
  Calendar,
  AlertCircle,
  Stethoscope,
  Activity,
  Heart,
  ShieldCheck,
  Scale,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { mockDoctors } from '@/data/mockDoctors';
import { getDoctors } from '@/services/api';

// Convert stored format to DD/MM/YYYY
const toDisplayDob = (raw) => {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) return trimmed;
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const [y, m, d] = trimmed.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }
  return trimmed;
};

// Auto-mask typed digits into DD/MM/YYYY format (e.g. typing 30122022 -> 30/12/2022)
const formatDobInput = (val) => {
  const digits = val.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};

// Calculate age in full years from DD/MM/YYYY or YYYY-MM-DD
const calculateAgeFromDob = (dobStr) => {
  if (!dobStr) return '';
  const display = toDisplayDob(dobStr);
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(display)) return '';
  const [d, m, y] = display.split('/').map(Number);
  const birthDate = new Date(y, m - 1, d);
  const today = new Date();
  if (birthDate > today || isNaN(birthDate.getTime())) return '';
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 0 ? String(age) : '';
};

export default function NewClientRegistrationForm({ onCancel, onSuccess }) {
  const { addClient } = useApp();
  const [doctorsList, setDoctorsList] = useState(mockDoctors);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    dob: '',
    age: '',
    weight: '70 kg',
    gender: 'Male',
    bloodGroup: 'B+',
    patientCategory: 'General OPD',
    maritalStatus: 'Single',
    mobile: '',
    email: '',
    address: '',
    city: '',
    pincode: '',
    doctor: mockDoctors[0]?.name || 'Dr. jiyu',
    department: mockDoctors[0]?.specialization || 'Dermatology',
    chiefComplaint: '',
    allergies: 'None reported',
    medicalHistory: '',
    consultationFee: '700',
    paymentMode: 'UPI',
    emergencyContactName: '',
    emergencyRelationship: 'Spouse',
    emergencyPhone: '',
  });

  useEffect(() => {
    getDoctors().then((docs) => {
      if (Array.isArray(docs) && docs.length > 0) {
        setDoctorsList(docs);
        setFormData((prev) => ({
          ...prev,
          doctor: prev.doctor || docs[0].name,
          department: prev.department || docs[0].specialization,
        }));
      }
    }).catch(console.error);
  }, []);

  const [dobDisplay, setDobDisplay] = useState('');
  const [dobError, setDobError] = useState('');
  const hiddenDateInputRef = useRef(null);

  const handleDobTextChange = (e) => {
    const raw = e.target.value;
    const formatted = formatDobInput(raw);
    setDobDisplay(formatted);
    setDobError('');

    if (formatted.length === 10) {
      const parts = formatted.split('/');
      const day = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10);
      const year = parseInt(parts[2], 10);

      if (month < 1 || month > 12) {
        setDobError('Invalid month (01-12)');
        setFormData((prev) => ({ ...prev, dob: formatted, age: '' }));
        return;
      }
      if (day < 1 || day > 31) {
        setDobError('Invalid day (01-31)');
        setFormData((prev) => ({ ...prev, dob: formatted, age: '' }));
        return;
      }

      const birthDate = new Date(year, month - 1, day);
      const today = new Date();

      if (birthDate > today) {
        setDobError('DOB cannot be in the future');
        setFormData((prev) => ({ ...prev, dob: formatted, age: '' }));
        return;
      }

      if (birthDate.getFullYear() === year && birthDate.getMonth() === month - 1 && birthDate.getDate() === day) {
        let calculatedAge = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
          calculatedAge--;
        }
        setFormData((prev) => ({
          ...prev,
          dob: formatted,
          age: calculatedAge >= 0 ? String(calculatedAge) : '',
        }));
      } else {
        setDobError('Invalid calendar date');
        setFormData((prev) => ({ ...prev, dob: formatted, age: '' }));
      }
    } else {
      setFormData((prev) => ({
        ...prev,
        dob: formatted,
        age: '',
      }));
    }
  };

  const handleNativePickerChange = (e) => {
    const ymd = e.target.value;
    if (!ymd) return;
    const [y, m, d] = ymd.split('-');
    const formatted = `${d}/${m}/${y}`;
    setDobDisplay(formatted);
    setDobError('');

    const birthDate = new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10));
    const today = new Date();
    let calculatedAge = today.getFullYear() - birthDate.getFullYear();
    const mo = today.getMonth() - birthDate.getMonth();
    if (mo < 0 || (mo === 0 && today.getDate() < birthDate.getDate())) {
      calculatedAge--;
    }

    setFormData((prev) => ({
      ...prev,
      dob: formatted,
      age: calculatedAge >= 0 ? String(calculatedAge) : prev.age,
    }));
  };

  const [errors, setErrors] = useState({});

  const validate = () => {
    const newErrors = {};

    if (!formData.firstName.trim()) {
      newErrors.firstName = 'First name is required';
    }

    if (!formData.mobile.trim()) {
      newErrors.mobile = 'Mobile number is required';
    } else if (formData.mobile.replace(/[^0-9]/g, '').length !== 10) {
      newErrors.mobile = 'Must be a 10-digit mobile number';
    }

    if (!formData.address.trim()) {
      newErrors.address = 'Residential address is required';
    }

    if (!formData.chiefComplaint.trim()) {
      newErrors.chiefComplaint = 'Chief complaint or reason for visit is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    const fullName = `${formData.firstName.trim()} ${formData.lastName.trim()}`.trim();
    const initials = `${formData.firstName[0] || ''}${formData.lastName[0] || formData.firstName[1] || ''}`.toUpperCase();
    const newUhid = `UHID-2026-${String(Math.floor(Math.random() * 900) + 100)}`;

    addClient({
      id: newUhid,
      name: fullName,
      avatar: initials || 'PT',
      avatarBg: 'bg-teal-600',
      age: calculateAgeFromDob(formData.dob) || formData.age || '30',
      dob: formData.dob || '',
      weight: formData.weight || '',
      gender: formData.gender,
      bloodGroup: formData.bloodGroup,
      mobile: formData.mobile,
      formattedMobile: `+91 ${formData.mobile}`,
      email: formData.email,
      address: formData.address,
      city: formData.city,
      pincode: formData.pincode,
      type: `${formData.department} OPD`,
      doctor: formData.doctor,
      lastServiceDate: '26 Oct 2026',
      lastServiceType: `${formData.department} Consultation`,
      lastServiceTeam: formData.doctor,
      diagnosis: formData.chiefComplaint,
      allergies: formData.allergies,
      notes: formData.medicalHistory || 'New patient intake completed.',
      jobsCount: 1,
      patientCategory: formData.patientCategory,
      insurance: formData.paymentMode === 'Insurance' ? 'TPA Empanelled' : 'Self Pay',
      emergencyContact: formData.emergencyContactName
        ? `${formData.emergencyContactName} (${formData.emergencyRelationship}) - ${formData.emergencyPhone}`
        : '—',
      altPhone: formData.emergencyPhone,
      taxId: newUhid,
    });

    if (onSuccess) {
      onSuccess();
    }
  };

  return (
    <div className="w-full min-w-0 space-y-4">
      {/* Top Header Toolbar */}
      <div className="w-full bg-white border border-slate-200/90 rounded-xl p-4 shadow-card flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
            title="Back to All Patients"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-sm font-bold text-slate-900 leading-tight">
              New Patient OPD Registration
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Fields marked <span className="text-rose-500 font-bold">*</span> are mandatory for clinical record creation
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-4 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Register Patient</span>
          </button>
        </div>
      </div>

      {/* Main Full-Width Patient Registration Form */}
      <div className="w-full min-w-0 space-y-4">
        {/* Clinical Tip Banner */}
        <div className="bg-teal-50/40 border border-teal-200/60 rounded-xl p-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-700">
            <div className="w-6 h-6 rounded-md bg-teal-100/80 text-[#087E80] flex items-center justify-center shrink-0">
              <Lightbulb className="w-3.5 h-3.5" />
            </div>
            <span>
              <strong>Universal Health ID (UHID):</strong> A standardized Universal Health ID is automatically generated. The mobile number links prior visit histories and e-prescriptions.
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="w-full min-w-0 space-y-4">
          {/* Card 1: Patient Demographics */}
          <div className="w-full bg-white rounded-xl border border-slate-200/90 p-5 shadow-card space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <span className="w-5 h-5 rounded-full bg-teal-50 text-[#087E80] font-bold text-xs flex items-center justify-center border border-teal-200/60">
                1
              </span>
              <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wide">
                Patient Demographics
              </h3>
            </div>

            {/* Row 1: First Name, Last Name, Date of Birth / Age */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  First name <span className="text-rose-500 font-bold">*</span>
                </label>
                <input
                  type="text"
                  value={formData.firstName}
                  onChange={(e) => {
                    setFormData({ ...formData, firstName: e.target.value });
                    if (errors.firstName) setErrors({ ...errors, firstName: undefined });
                  }}
                  placeholder="e.g. Rahul"
                  className={`w-full min-w-0 px-3 py-1.5 text-xs bg-white border rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 ${
                    errors.firstName
                      ? 'border-rose-400 focus:ring-rose-400'
                      : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                  }`}
                />
                {errors.firstName && (
                  <p className="text-[10px] text-rose-500 mt-1">{errors.firstName}</p>
                )}
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Last name
                </label>
                <input
                  type="text"
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  placeholder="e.g. Sharma"
                  className="w-full min-w-0 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>

              <div className="min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Date of birth {formData.age ? `(Age: ${formData.age} yrs)` : ''}
                  </label>
                  <span className="text-[10px] text-teal-600 font-semibold bg-teal-50 px-1.5 py-0.2 rounded border border-teal-100 font-mono">
                    DD/MM/YYYY
                  </span>
                </div>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-teal-600 absolute left-2.5 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    value={dobDisplay}
                    onChange={handleDobTextChange}
                    placeholder="30/12/2022"
                    className={`w-full min-w-0 pl-8 pr-7 py-1.5 text-xs font-mono bg-white border rounded-lg text-slate-800 placeholder-slate-300 focus:outline-none focus:ring-1 transition-all ${
                      dobError
                        ? 'border-amber-400 focus:ring-amber-400 focus:border-amber-400 bg-amber-50/20'
                        : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (hiddenDateInputRef.current) {
                        if (typeof hiddenDateInputRef.current.showPicker === 'function') {
                          hiddenDateInputRef.current.showPicker();
                        } else {
                          hiddenDateInputRef.current.focus();
                        }
                      }
                    }}
                    className="absolute right-2 top-2 p-0.5 text-slate-400 hover:text-teal-600 rounded transition-colors"
                    title="Open calendar picker"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                  </button>
                  <input
                    ref={hiddenDateInputRef}
                    type="date"
                    tabIndex={-1}
                    aria-hidden="true"
                    className="sr-only"
                    onChange={handleNativePickerChange}
                  />
                </div>
                {dobError && <p className="text-[10px] text-amber-600 mt-1 font-medium">{dobError}</p>}
              </div>
            </div>

            {/* Row 2: Gender, Blood Group & Weight */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Gender <span className="text-rose-500 font-bold">*</span>
                </label>
                <select
                  value={formData.gender}
                  onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                  className="w-full min-w-0 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Blood Group
                </label>
                <select
                  value={formData.bloodGroup}
                  onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                  className="w-full min-w-0 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                >
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="Unknown">Unknown</option>
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1 flex items-center gap-1">
                  <Scale className="w-3.5 h-3.5 text-teal-600" />
                  <span>Body Weight</span>
                </label>
                <input
                  type="text"
                  value={formData.weight}
                  onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                  placeholder="e.g. 70 kg"
                  className="w-full min-w-0 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>
            </div>
          </div>

          {/* Card 2: Contact Details */}
          <div className="w-full bg-white rounded-xl border border-slate-200/90 p-5 shadow-card space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <span className="w-5 h-5 rounded-full bg-teal-50 text-[#087E80] font-bold text-xs flex items-center justify-center border border-teal-200/60">
                2
              </span>
              <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wide">
                Contact &amp; Address
              </h3>
            </div>

            {/* Mobile number */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mobile number <span className="text-rose-500 font-bold">*</span>
              </label>
              <div className="flex rounded-lg border border-slate-200 overflow-hidden focus-within:ring-1 focus-within:ring-[#087E80] focus-within:border-[#087E80]">
                <span className="inline-flex items-center px-2.5 bg-slate-50 text-slate-500 font-semibold border-r border-slate-200 text-xs">
                  +91
                </span>
                <input
                  type="tel"
                  value={formData.mobile}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/[^0-9]/g, '').slice(0, 10);
                    setFormData({ ...formData, mobile: cleaned });
                    if (errors.mobile) setErrors({ ...errors, mobile: undefined });
                  }}
                  placeholder="10-digit mobile"
                  maxLength={10}
                  className="block w-full min-w-0 px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
                />
              </div>
              {errors.mobile && (
                <p className="text-[10px] text-rose-500 mt-1">{errors.mobile}</p>
              )}
            </div>

            {/* Residential Address */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Residential Address <span className="text-rose-500 font-bold">*</span>
              </label>
              <input
                type="text"
                value={formData.address}
                onChange={(e) => {
                  setFormData({ ...formData, address: e.target.value });
                  if (errors.address) setErrors({ ...errors, address: undefined });
                }}
                placeholder="House no., street, locality, landmark"
                className={`w-full min-w-0 px-3 py-1.5 text-xs bg-white border rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 ${
                  errors.address
                    ? 'border-rose-400 focus:ring-rose-400'
                    : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                }`}
              />
              {errors.address && (
                <p className="text-[10px] text-rose-500 mt-1">{errors.address}</p>
              )}
            </div>
          </div>

          {/* Card 3: Clinical & Consultation Details */}
          <div className="w-full bg-white rounded-xl border border-slate-200/90 p-5 shadow-card space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <span className="w-5 h-5 rounded-full bg-teal-50 text-[#087E80] font-bold text-xs flex items-center justify-center border border-teal-200/60">
                3
              </span>
              <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wide">
                Clinical Consultation &amp; Medical Details
              </h3>
            </div>

            {/* Row 1: Consulting Doctor & Specialty */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Consulting Doctor <span className="text-rose-500 font-bold">*</span>
                </label>
                <select
                  value={formData.doctor}
                  onChange={(e) => {
                    const doc = doctorsList.find(d => d.name === e.target.value);
                    setFormData({
                      ...formData,
                      doctor: e.target.value,
                      department: doc ? doc.specialization : formData.department,
                      consultationFee: doc?.consultation_fee ? doc.consultation_fee.replace(/[^0-9]/g, '') : formData.consultationFee,
                    });
                  }}
                  className="w-full min-w-0 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                >
                  {doctorsList.length === 0 ? (
                    <option value="">No doctors available</option>
                  ) : (
                    doctorsList.map((doc) => (
                      <option key={doc.id} value={doc.name}>
                        {doc.name} — {doc.specialization} ({doc.room})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Department / Specialty
                </label>
                <input
                  type="text"
                  value={formData.department}
                  readOnly
                  className="w-full min-w-0 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none"
                />
              </div>
            </div>

            {/* Row 2: Chief Complaint & Known Drug Allergies */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Chief Complaint / Reason for Visit <span className="text-rose-500 font-bold">*</span>
                </label>
                <input
                  type="text"
                  value={formData.chiefComplaint}
                  onChange={(e) => {
                    setFormData({ ...formData, chiefComplaint: e.target.value });
                    if (errors.chiefComplaint) setErrors({ ...errors, chiefComplaint: undefined });
                  }}
                  placeholder="e.g. Skin rash, acne flare-up, hair thinning"
                  className={`w-full min-w-0 px-3 py-1.5 text-xs bg-white border rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 ${
                    errors.chiefComplaint
                      ? 'border-rose-400 focus:ring-rose-400'
                      : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                  }`}
                />
                {errors.chiefComplaint && (
                  <p className="text-[10px] text-rose-500 mt-1">{errors.chiefComplaint}</p>
                )}
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Known Drug Allergies
                </label>
                <input
                  type="text"
                  value={formData.allergies}
                  onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                  placeholder="e.g. Penicillin, Sulfa, None reported"
                  className="w-full min-w-0 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>
            </div>

            {/* Row 3: Pre-existing Conditions / Medical History */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Medical History / Pre-existing Conditions
              </label>
              <textarea
                rows={2}
                value={formData.medicalHistory}
                onChange={(e) => setFormData({ ...formData, medicalHistory: e.target.value })}
                placeholder="e.g. History of eczema, thyroid medication, diabetes or past surgeries..."
                className="w-full min-w-0 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
          </div>

          {/* Card 4: Billing & Emergency Contact */}
          <div className="w-full bg-white rounded-xl border border-slate-200/90 p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-teal-50 text-[#087E80] font-bold text-xs flex items-center justify-center border border-teal-200/60">
                  4
                </span>
                <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wide">
                  Billing &amp; Emergency Contact
                </h3>
              </div>
            </div>

            {/* Row 1: Emergency Contact Person, Relationship, Emergency Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Emergency Contact Name
                </label>
                <input
                  type="text"
                  value={formData.emergencyContactName}
                  onChange={(e) => setFormData({ ...formData, emergencyContactName: e.target.value })}
                  placeholder="e.g. Sunita Sharma"
                  className="w-full min-w-0 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Relationship
                </label>
                <select
                  value={formData.emergencyRelationship}
                  onChange={(e) => setFormData({ ...formData, emergencyRelationship: e.target.value })}
                  className="w-full min-w-0 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                >
                  <option value="Spouse">Spouse</option>
                  <option value="Parent">Parent</option>
                  <option value="Sibling">Sibling</option>
                  <option value="Child">Child</option>
                  <option value="Friend / Relative">Friend / Relative</option>
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Emergency Phone
                </label>
                <input
                  type="tel"
                  value={formData.emergencyPhone}
                  onChange={(e) => setFormData({ ...formData, emergencyPhone: e.target.value })}
                  placeholder="10-digit mobile"
                  className="w-full min-w-0 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>
            </div>

            {/* Row 2: Consultation Fee & Payment Mode */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Consultation Fee (₹)
                </label>
                <input
                  type="text"
                  value={formData.consultationFee}
                  onChange={(e) => setFormData({ ...formData, consultationFee: e.target.value })}
                  className="w-full min-w-0 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mode of Payment
                </label>
                <select
                  value={formData.paymentMode}
                  onChange={(e) => setFormData({ ...formData, paymentMode: e.target.value })}
                  className="w-full min-w-0 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                >
                  <option value="UPI">UPI / QR Code</option>
                  <option value="Cash">Cash at Counter</option>
                  <option value="Card">Credit / Debit Card</option>
                  <option value="Insurance">Insurance / TPA</option>
                </select>
              </div>
            </div>
          </div>

          {/* Bottom Action Footer */}
          <div className="w-full bg-white border border-slate-200/90 rounded-xl p-4 shadow-card flex items-center justify-between gap-3 flex-wrap">
            <span className="text-[11px] text-slate-400">
              A unique Universal Health ID (UHID) will be assigned immediately.
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-4 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
              >
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Register Patient</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
