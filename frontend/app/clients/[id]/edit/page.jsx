'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import { useApp } from '@/context/AppContext';
import { getPatient } from '@/services/api';
import {
  ChevronLeft,
  Save,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Scale,
  Stethoscope,
  AlertTriangle,
  FileText,
  Activity,
  Heart,
  CheckCircle2,
  Clock,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react';

// Convert stored format (YYYY-MM-DD or DD/MM/YYYY) to DD/MM/YYYY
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

export default function EditPatientPage() {
  const params = useParams();
  const router = useRouter();
  const patientId = params?.id ? decodeURIComponent(params.id) : '';

  const { clients, updateClient, doctors } = useApp();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [patient, setPatient] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    mobile: '',
    email: '',
    dob: '',
    age: '',
    weight: '70 kg',
    gender: 'Male',
    bloodGroup: 'B+',
    address: '',
    city: '',
    pincode: '',
    doctor: '',
    type: 'General OPD',
    diagnosis: '',
    allergies: 'None reported',
    notes: '',
  });

  const [dobDisplay, setDobDisplay] = useState('');
  const [dobError, setDobError] = useState('');
  const [errors, setErrors] = useState({});
  const hiddenDateInputRef = useRef(null);

  // Load patient record from context or API
  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      setLoading(true);
      // 1. Try finding in loaded clients context
      const fromContext = clients.find(
        (c) => c.id === patientId || c.id?.toLowerCase() === patientId.toLowerCase()
      );

      let target = fromContext;

      // 2. If not found in context (e.g. direct URL entry), fetch from backend API
      if (!target && patientId) {
        try {
          target = await getPatient(patientId);
        } catch (e) {
          console.error('Error fetching patient:', e);
        }
      }

      if (isMounted) {
        if (target) {
          setPatient(target);
          const displayDob = toDisplayDob(target.dob || '');
          const calculatedAge =
            calculateAgeFromDob(displayDob) || (target.age ? String(target.age) : '');

          setDobDisplay(displayDob);
          setFormData({
            ...target,
            name: target.name || target.client || '',
            mobile: target.mobile || target.phone || '',
            email: target.email || '',
            dob: displayDob,
            age: calculatedAge,
            weight: target.weight || target.vitals?.weight || '70 kg',
            gender: target.gender || 'Male',
            bloodGroup: target.bloodGroup || target.blood_group || 'B+',
            address: target.address || '',
            city: target.city || '',
            pincode: target.pincode || '',
            doctor: target.doctor || (doctors && doctors[0]?.name) || '',
            type: target.type || 'General OPD',
            diagnosis: target.diagnosis || '',
            allergies: target.allergies || 'None reported',
            notes: target.notes || '',
          });
        }
        setLoading(false);
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, [patientId, clients, doctors]);

  // Handle typed DOB with auto-slashing (30122022 -> 30/12/2022)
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

      if (
        birthDate.getFullYear() === year &&
        birthDate.getMonth() === month - 1 &&
        birthDate.getDate() === day
      ) {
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

  // Handle native calendar picker selection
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
      age: calculatedAge >= 0 ? String(calculatedAge) : '',
    }));
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name?.trim()) newErrors.name = 'Patient name is required';
    if (!formData.mobile?.trim()) {
      newErrors.mobile = 'Mobile number is required';
    } else if (formData.mobile.replace(/[^0-9]/g, '').length !== 10) {
      newErrors.mobile = 'Must be a valid 10-digit mobile number';
    }
    if (!formData.address?.trim()) {
      newErrors.address = 'Residential address is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      const cleanMobile = formData.mobile.replace(/[^0-9]/g, '').slice(-10);
      const computedAge = calculateAgeFromDob(formData.dob) || formData.age;

      await updateClient({
        ...patient,
        ...formData,
        id: patientId,
        age: computedAge,
        formattedMobile: `+91 ${cleanMobile.slice(0, 5)} ${cleanMobile.slice(5)}`,
      });

      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
      }, 3500);
    } catch (err) {
      console.error('Failed to update patient:', err);
    } finally {
      setSaving(false);
    }
  };

  const initials = formData.name
    ? formData.name
        .split(' ')
        .map((p) => p[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'PT';

  return (
    <DashboardLayout title={`Edit Patient — ${patientId}`}>
      <div className="w-full min-w-0 max-w-[1400px] mx-auto space-y-5 pb-12">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link
              href="/clients"
              className="flex items-center gap-1 text-slate-600 hover:text-[#087E80] font-medium transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Patients</span>
            </Link>
            <span>/</span>
            <span className="font-mono text-slate-400">{patientId}</span>
            <span>/</span>
            <span className="font-semibold text-slate-800">Edit Profile</span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/clients"
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium text-xs transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              form="standalone-edit-patient-form"
              disabled={saving}
              className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] disabled:opacity-60 text-white px-4 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
            >
              {saving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Success Alert Banner */}
        {saveSuccess && (
          <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-between text-teal-800 animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
              <p className="text-xs font-medium">
                Patient record for <strong className="font-semibold">{formData.name}</strong> ({patientId}) has been successfully updated in the clinic database!
              </p>
            </div>
            <Link
              href="/clients"
              className="text-xs font-semibold text-teal-700 hover:underline shrink-0"
            >
              Return to Patient List →
            </Link>
          </div>
        )}

        {/* Loading State Skeleton */}
        {loading ? (
          <div className="p-12 text-center bg-white rounded-xl border border-slate-200/80 shadow-xs">
            <RefreshCw className="w-6 h-6 animate-spin text-[#087E80] mx-auto mb-3" />
            <p className="text-xs font-medium text-slate-500">Loading patient record {patientId}...</p>
          </div>
        ) : (
          <>
            {/* Top Patient Profile Summary Banner */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#087E80] to-[#0A9699] text-white flex items-center justify-center font-bold text-base shadow-sm">
                  {initials}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-bold text-slate-900">{formData.name || 'Patient'}</h2>
                    <span className="font-mono text-xs font-bold text-[#087E80] bg-teal-50 px-2 py-0.5 rounded border border-teal-100">
                      {patientId}
                    </span>
                    <span className="text-[11px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      {formData.type || 'General OPD'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                    <span>{formData.age ? `${formData.age} yrs` : 'Age pending'}</span>
                    <span>·</span>
                    <span>{formData.gender}</span>
                    <span>·</span>
                    <span className="font-bold text-rose-600 bg-rose-50 px-1 rounded">
                      {formData.bloodGroup}
                    </span>
                    <span>·</span>
                    <span>{formData.mobile ? `+91 ${formData.mobile}` : 'No phone'}</span>
                    {formData.doctor && (
                      <>
                        <span>·</span>
                        <span className="text-slate-700 font-medium">{formData.doctor}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Active Profile
                </span>
              </div>
            </div>

            {/* Main Form */}
            <form
              id="standalone-edit-patient-form"
              onSubmit={handleSubmit}
              className="space-y-5"
            >
              {/* Grid with 2 columns: Left for Demographics & Address, Right for Clinical Notes & Doctor */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Left 2 Cols: Personal & Address Information */}
                <div className="lg:col-span-2 space-y-5">
                  {/* Card 1: Personal & Demographics */}
                  <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                      <User className="w-4 h-4 text-[#087E80]" />
                      <h3 className="font-bold text-slate-900 text-sm">Personal & Demographics</h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Name */}
                      <div>
                        <label className="block text-slate-700 font-semibold text-xs mb-1">
                          Full Name <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                          <input
                            type="text"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 ${
                              errors.name
                                ? 'border-rose-400 focus:ring-rose-400'
                                : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                            }`}
                            placeholder="Patient's full name"
                          />
                        </div>
                        {errors.name && (
                          <p className="text-[10px] text-rose-500 mt-1 font-medium">{errors.name}</p>
                        )}
                      </div>

                      {/* Mobile */}
                      <div>
                        <label className="block text-slate-700 font-semibold text-xs mb-1">
                          Mobile Number <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                          <input
                            type="tel"
                            maxLength={10}
                            value={formData.mobile}
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/[^0-9]/g, '').slice(0, 10);
                              setFormData({ ...formData, mobile: cleaned });
                            }}
                            className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 ${
                              errors.mobile
                                ? 'border-rose-400 focus:ring-rose-400'
                                : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                            }`}
                            placeholder="10-digit mobile"
                          />
                        </div>
                        {errors.mobile && (
                          <p className="text-[10px] text-rose-500 mt-1 font-medium">{errors.mobile}</p>
                        )}
                      </div>
                    </div>

                    {/* DOB, Non-editable Auto-calculated Age & Weight */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
                      {/* Date of Birth Field */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-slate-700 font-semibold text-xs">
                            Date of Birth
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
                            className={`w-full pl-8 pr-7 py-1.5 rounded-lg border text-xs font-mono text-slate-800 placeholder-slate-300 focus:outline-none focus:ring-1 transition-all ${
                              dobError
                                ? 'border-amber-400 focus:ring-amber-400 focus:border-amber-400 bg-amber-50/20'
                                : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80] bg-white'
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
                        {dobError && (
                          <p className="text-[10px] text-amber-600 mt-1 font-medium">{dobError}</p>
                        )}
                      </div>

                      {/* Age Field: Non-Editable, Calculated from DOB */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-slate-700 font-semibold text-xs">
                            Age (Years)
                          </label>
                          <span className="text-[10px] text-teal-700 font-medium bg-teal-50 px-1.5 py-0.2 rounded border border-teal-100">
                            Auto
                          </span>
                        </div>
                        <input
                          type="text"
                          readOnly
                          disabled
                          value={formData.age ? `${formData.age} yrs` : ''}
                          placeholder="Auto from DOB"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-slate-50 text-slate-700 cursor-not-allowed select-none focus:outline-none placeholder-slate-400"
                        />
                      </div>

                      {/* Weight */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-slate-700 font-semibold text-xs flex items-center gap-1">
                            <Scale className="w-3.5 h-3.5 text-teal-600" />
                            <span>Weight</span>
                          </label>
                        </div>
                        <input
                          type="text"
                          value={formData.weight || ''}
                          onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                          placeholder="e.g. 70 kg"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                        />
                      </div>
                    </div>

                    {/* Gender & Blood Group */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div>
                        <label className="block text-slate-700 font-semibold text-xs mb-1">
                          Gender
                        </label>
                        <select
                          value={formData.gender}
                          onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                        >
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-slate-700 font-semibold text-xs mb-1">
                          Blood Group
                        </label>
                        <select
                          value={formData.bloodGroup}
                          onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                        >
                          <option value="A+">A+</option>
                          <option value="A-">A-</option>
                          <option value="B+">B+</option>
                          <option value="B-">B-</option>
                          <option value="O+">O+</option>
                          <option value="O-">O-</option>
                          <option value="AB+">AB+</option>
                          <option value="AB-">AB-</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Contact & Address */}
                  <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                      <MapPin className="w-4 h-4 text-[#087E80]" />
                      <h3 className="font-bold text-slate-900 text-sm">Contact & Residential Details</h3>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold text-xs mb-1">
                        Residential Address <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                        <input
                          type="text"
                          value={formData.address}
                          onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                          placeholder="Street, apartment, locality"
                          className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 ${
                            errors.address
                              ? 'border-rose-400 focus:ring-rose-400'
                              : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                          }`}
                        />
                      </div>
                      {errors.address && (
                        <p className="text-[10px] text-rose-500 mt-1 font-medium">{errors.address}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-slate-700 font-semibold text-xs mb-1">
                          City / Region
                        </label>
                        <input
                          type="text"
                          value={formData.city || ''}
                          onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                          placeholder="e.g. Mumbai, Maharashtra"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-700 font-semibold text-xs mb-1">
                          Email Address
                        </label>
                        <div className="relative">
                          <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                          <input
                            type="email"
                            value={formData.email || ''}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            placeholder="patient@email.com"
                            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right 1 Col: Clinical, Doctor & Medical Notes */}
                <div className="space-y-5">
                  <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                      <Stethoscope className="w-4 h-4 text-[#087E80]" />
                      <h3 className="font-bold text-slate-900 text-sm">Consultation & Care</h3>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold text-xs mb-1 flex items-center gap-1">
                        <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                        <span>Consulting Doctor</span>
                      </label>
                      <select
                        value={formData.doctor || ''}
                        onChange={(e) => setFormData({ ...formData, doctor: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                      >
                        {doctors && doctors.length > 0 ? (
                          doctors.map((d) => (
                            <option key={d.id} value={d.name}>
                              {d.name} — {d.specialization} ({d.room})
                            </option>
                          ))
                        ) : (
                          <option value={formData.doctor}>{formData.doctor || 'Dr. jiyu'}</option>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold text-xs mb-1">
                        Primary Diagnosis / Chief Complaint
                      </label>
                      <input
                        type="text"
                        value={formData.diagnosis || ''}
                        onChange={(e) => setFormData({ ...formData, diagnosis: e.target.value })}
                        placeholder="e.g. Skin checkup, Mild acne"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold text-xs mb-1 flex items-center gap-1 text-rose-600">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Known Drug Allergies</span>
                      </label>
                      <input
                        type="text"
                        value={formData.allergies || ''}
                        onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                        placeholder="e.g. Penicillin, Sulfa drugs"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50/30 text-xs text-rose-900 focus:outline-none focus:ring-1 focus:ring-rose-400"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold text-xs mb-1">
                        Clinical Notes / Observations
                      </label>
                      <textarea
                        rows={5}
                        value={formData.notes || ''}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        placeholder="Ongoing treatment plan, patient history, diet advice..."
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] resize-none"
                      />
                    </div>
                  </div>

                  {/* Summary Info Card */}
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-xs text-slate-600 space-y-2">
                    <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-[#087E80]" />
                      <span>Record Details</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      UHID is system-assigned and linked to all billing, appointments, and prescriptions for this patient.
                    </p>
                  </div>
                </div>
              </div>

              {/* Bottom Actions Bar */}
              <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs flex items-center justify-between">
                <Link
                  href="/clients"
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition-colors"
                >
                  Cancel & Return
                </Link>

                <div className="flex items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] disabled:opacity-60 text-white px-5 py-2 rounded-lg text-xs font-semibold shadow-xs transition-colors"
                  >
                    {saving ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Updating Patient Record...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        <span>Update Patient Record</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
