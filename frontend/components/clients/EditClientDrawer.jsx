'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, Edit2, Save, User, Phone, MapPin, Mail, AlertTriangle, Stethoscope, Calendar, Scale } from 'lucide-react';
import { useApp } from '@/context/AppContext';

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

export default function EditClientDrawer() {
  const { selectedClientForEdit, setSelectedClientForEdit, updateClient, doctors } = useApp();

  const [formData, setFormData] = useState(null);
  const [dobDisplay, setDobDisplay] = useState('');
  const [dobError, setDobError] = useState('');
  const [errors, setErrors] = useState({});
  const hiddenDateInputRef = useRef(null);

  useEffect(() => {
    if (selectedClientForEdit) {
      const displayDob = toDisplayDob(selectedClientForEdit.dob || '');
      const calculatedAge = calculateAgeFromDob(displayDob) || (selectedClientForEdit.age ? String(selectedClientForEdit.age) : '');
      setDobDisplay(displayDob);
      setDobError('');
      setFormData({
        ...selectedClientForEdit,
        mobile: selectedClientForEdit.mobile || '',
        name: selectedClientForEdit.name || '',
        email: selectedClientForEdit.email || '',
        dob: displayDob,
        age: calculatedAge,
        weight: selectedClientForEdit.weight || selectedClientForEdit.vitals?.weight || '',
        address: selectedClientForEdit.address || '',
        city: selectedClientForEdit.city || '',
        pincode: selectedClientForEdit.pincode || '',
        bloodGroup: selectedClientForEdit.bloodGroup || 'B+',
        gender: selectedClientForEdit.gender || 'Male',
        doctor: selectedClientForEdit.doctor || (doctors && doctors[0]?.name) || '',
        diagnosis: selectedClientForEdit.diagnosis || '',
        allergies: selectedClientForEdit.allergies || 'None reported',
        notes: selectedClientForEdit.notes || '',
      });
      setErrors({});
    }
  }, [selectedClientForEdit, doctors]);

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

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && selectedClientForEdit) {
        setSelectedClientForEdit(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedClientForEdit, setSelectedClientForEdit]);

  if (!selectedClientForEdit || !formData) return null;

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Patient name is required';
    if (!formData.mobile.trim()) {
      newErrors.mobile = 'Mobile number is required';
    } else if (formData.mobile.replace(/[^0-9]/g, '').length !== 10) {
      newErrors.mobile = 'Must be a 10-digit mobile number';
    }
    if (!formData.address.trim()) newErrors.address = 'Residential address is required';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    updateClient({
      ...selectedClientForEdit,
      ...formData,
      formattedMobile: `+91 ${formData.mobile.slice(0, 5)} ${formData.mobile.slice(5)}`,
    });

    setSelectedClientForEdit(null);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={() => setSelectedClientForEdit(null)}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className="w-screen max-w-full sm:max-w-md sm:w-[480px] bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-[52px] px-5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
                <Edit2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Edit Patient — {formData.id}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedClientForEdit(null)}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form */}
          <form
            id="edit-patient-form"
            onSubmit={handleSubmit}
            className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-800"
          >
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Patient Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 ${
                    errors.name ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                  }`}
                />
              </div>
              {errors.name && <p className="text-[10px] text-rose-500 mt-1">{errors.name}</p>}
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Mobile Number <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="tel"
                  value={formData.mobile}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/[^0-9]/g, '').slice(0, 10);
                    setFormData({ ...formData, mobile: cleaned });
                  }}
                  maxLength={10}
                  className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 ${
                    errors.mobile ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                  }`}
                />
              </div>
              {errors.mobile && <p className="text-[10px] text-rose-500 mt-1">{errors.mobile}</p>}
            </div>

            {/* Date of Birth, Age, and Weight */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                {dobError && <p className="text-[10px] text-amber-600 mt-1 font-medium">{dobError}</p>}
              </div>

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

              <div>
                <label className="block text-slate-700 font-semibold mb-1 flex items-center gap-1">
                  <Scale className="w-3.5 h-3.5 text-teal-600" />
                  <span>Weight</span>
                </label>
                <input
                  type="text"
                  value={formData.weight || ''}
                  onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                  placeholder="e.g. 70 kg"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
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

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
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
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Residential Address <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 ${
                    errors.address ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                  }`}
                />
              </div>
              {errors.address && <p className="text-[10px] text-rose-500 mt-1">{errors.address}</p>}
            </div>


            <div>
              <label className="block text-slate-700 font-semibold mb-1 flex items-center gap-1">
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
              <label className="block text-slate-700 font-semibold mb-1">
                Primary Diagnosis / Chief Complaint
              </label>
              <input
                type="text"
                value={formData.diagnosis}
                onChange={(e) => setFormData({ ...formData, diagnosis: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1 flex items-center gap-1 text-rose-600">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Known Drug Allergies</span>
              </label>
              <input
                type="text"
                value={formData.allergies}
                onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50/30 text-xs text-rose-900 focus:outline-none focus:ring-1 focus:ring-rose-400"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Clinical Notes / Advice
              </label>
              <textarea
                rows={3}
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] resize-none"
              />
            </div>
          </form>

          {/* Footer */}
          <div className="border-t border-slate-100 bg-white px-5 py-3.5 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => setSelectedClientForEdit(null)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-patient-form"
              className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-4 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Update Patient Record</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
