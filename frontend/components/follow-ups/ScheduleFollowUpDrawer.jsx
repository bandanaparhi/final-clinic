'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Clock,
  User,
  Phone,
  Stethoscope,
  FileText,
  MessageSquare,
  AlertCircle,
  Plus,
  Search,
} from 'lucide-react';
import { followUpTypesList } from '@/data/options';
import { useClinicData } from '@/context/AppContext';
import CountryCodePhoneInput from '@/components/common/CountryCodePhoneInput';
import { getLocalTodayDate } from '@/services/api';
import { handleEnterKeyNavigation } from '@/services/formNavigation';

export default function ScheduleFollowUpDrawer({
  isOpen,
  onClose,
  onSaveFollowUp,
}) {
  // Real doctors from the clinic database (no sample doctors).
  const { doctors: doctorOptions = [], clients = [] } = useClinicData();
  // Real registered patients, in the shape this drawer's search uses.
  const patientOptions = clients.map((c) => ({
    patientName: c.name || '',
    patientId: c.id || '',
    patientPhone: c.mobile || c.phone || '',
  }));
  const [formData, setFormData] = useState({
    patientName: '',
    patientId: '',
    patientPhone: '',
    doctorId: doctorOptions[0]?.id || '',
    doctorName: doctorOptions[0]?.name || '',
    specialization: doctorOptions[0]?.specialization || '',
    followUpType: 'Routine Review',
    lastVisitDate: getLocalTodayDate(),
    followUpDate: getLocalTodayDate(),
    followUpTime: '10:30 AM',
    duration: '20 mins',
    status: 'Scheduled',
    reason: '',
    notes: '',
    reminderPreference: 'WhatsApp',
  });

  const [searchPatientQuery, setSearchPatientQuery] = useState('');
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);
  const [errors, setErrors] = useState({});

  // Escape key and scroll lock
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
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

  const filteredPatients = patientOptions.filter((p) => {
    const q = searchPatientQuery.toLowerCase();
    return (
      p.patientName.toLowerCase().includes(q) ||
      p.patientPhone.includes(q) ||
      p.patientId.toLowerCase().includes(q)
    );
  });

  const handleSelectPatient = (patient) => {
    setFormData((prev) => ({
      ...prev,
      patientName: patient.patientName,
      patientId: patient.patientId,
      patientPhone: patient.patientPhone,
    }));
    setSearchPatientQuery(patient.patientName);
    setShowPatientDropdown(false);
    if (errors.patient) {
      setErrors((prev) => ({ ...prev, patient: null }));
    }
  };

  const handleDoctorChange = (e) => {
    const docId = e.target.value;
    const doc = doctorOptions.find((d) => d.id === docId);
    if (doc) {
      setFormData((prev) => ({
        ...prev,
        doctorId: doc.id,
        doctorName: doc.name,
        specialization: doc.specialization,
      }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.patientName.trim()) {
      newErrors.patient = 'Patient name is required';
    }
    if (!formData.doctorId) {
      newErrors.doctor = 'Assigned doctor is required';
    }
    if (!formData.followUpType) {
      newErrors.type = 'Follow-up type is required';
    }
    if (!formData.followUpDate) {
      newErrors.date = 'Follow-up date is required';
    } else if (formData.followUpDate < getLocalTodayDate()) {
      newErrors.date = 'Follow-ups cannot be scheduled on past dates';
    }
    if (!formData.followUpTime) {
      newErrors.time = 'Follow-up time is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    // Format display date
    const d = new Date(formData.followUpDate);
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const formattedDate = !isNaN(d.getTime())
      ? `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`
      : formData.followUpDate;

    const initials = formData.patientName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();

    const newRecord = {
      id: `FU-${Date.now().toString().slice(-4)}`,
      patientId: formData.patientId || `PAT-${Math.floor(1000 + Math.random() * 9000)}`,
      patientName: formData.patientName,
      patientPhone: formData.patientPhone || '+91 98450 00000',
      avatar: initials || 'PT',
      avatarBg: 'bg-teal-600',
      doctorId: formData.doctorId,
      doctorName: formData.doctorName,
      specialization: formData.specialization,
      followUpType: formData.followUpType,
      lastVisitDate: formData.lastVisitDate || '26 Oct 2026',
      followUpDate: formData.followUpDate,
      formattedFollowUpDate: formattedDate,
      followUpTime: formData.followUpTime,
      duration: formData.duration,
      status: formData.status,
      reason: formData.reason || 'General clinical review consultation.',
      notes: formData.notes || 'Routine follow-up notes documented by clinician.',
      reminderPreference: formData.reminderPreference,
    };

    onSaveFollowUp(newRecord);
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
          className="w-screen max-w-full sm:max-w-md sm:w-[490px] bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-14 px-5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Schedule Follow-up
                </h3>
                <p className="text-[11px] text-slate-500">
                  Create a new clinical patient review appointment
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

          {/* Form Body */}
          <form
            id="schedule-followup-form"
            onSubmit={handleSubmit}
            onKeyDown={handleEnterKeyNavigation}
            className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-800"
          >
            {/* SECTION 1: Patient Information */}
            <div className="space-y-3 border-b border-slate-100 pb-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[11px] uppercase tracking-wider text-slate-400">
                  1. Patient Details
                </span>
                <span className="text-[10px] text-[#087E80] font-semibold">
                  Required *
                </span>
              </div>

              {/* Patient Quick-Search Autocomplete */}
              <div className="relative">
                <label className="block text-slate-700 font-semibold mb-1">
                  Search &amp; Select Existing Patient
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={searchPatientQuery}
                    onChange={(e) => {
                      setSearchPatientQuery(e.target.value);
                      setShowPatientDropdown(true);
                    }}
                    onFocus={() => setShowPatientDropdown(true)}
                    placeholder="Search by name, ID or phone..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50/50 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>

                {showPatientDropdown && searchPatientQuery.trim() !== '' && (
                  <div className="absolute top-full left-0 mt-1 w-full bg-white rounded-lg border border-slate-200 shadow-lg py-1 z-20 max-h-44 overflow-y-auto">
                    {filteredPatients.length === 0 ? (
                      <div className="px-3 py-2 text-slate-400 text-center text-[11px]">
                        No patient matching &quot;{searchPatientQuery}&quot;
                      </div>
                    ) : (
                      filteredPatients.map((p) => (
                        <div
                          key={p.patientId}
                          onClick={() => handleSelectPatient(p)}
                          className="px-3 py-1.5 hover:bg-slate-50 cursor-pointer flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-teal-100 text-[#087E80] text-[10px] font-bold flex items-center justify-center">
                              {p.avatar}
                            </span>
                            <div>
                              <div className="font-semibold text-slate-800 text-xs">
                                {p.patientName}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {p.patientPhone}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] font-mono text-slate-500">
                            {p.patientId}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Patient Name & Mobile Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Patient Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={formData.patientName}
                      onChange={(e) =>
                        setFormData({ ...formData, patientName: e.target.value })
                      }
                      placeholder="e.g. Ananya Sharma"
                      className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 ${
                        errors.patient
                          ? 'border-rose-400 focus:ring-rose-400'
                          : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                      }`}
                    />
                  </div>
                  {errors.patient && (
                    <p className="text-[10px] text-rose-500 mt-0.5">{errors.patient}</p>
                  )}
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Patient ID
                  </label>
                  <input
                    type="text"
                    value={formData.patientId}
                    onChange={(e) =>
                      setFormData({ ...formData, patientId: e.target.value })
                    }
                    placeholder="PAT-1082"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Mobile Number
                </label>
                <CountryCodePhoneInput
                  value={formData.patientPhone}
                  onChange={(cleanNumber, details) =>
                    setFormData({ ...formData, patientPhone: details.fullNumber })
                  }
                  placeholder="98765 43210"
                />
              </div>
            </div>

            {/* SECTION 2: Follow-up Clinical Details */}
            <div className="space-y-3 border-b border-slate-100 pb-4">
              <span className="font-bold text-[11px] uppercase tracking-wider text-slate-400 block">
                2. Consultation Details
              </span>

              {/* Assign Doctor */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Assign Doctor <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Stethoscope className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <select
                    value={formData.doctorId}
                    onChange={handleDoctorChange}
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  >
                    {doctorOptions.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.name} — {doc.specialization}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Follow-up Type & Previous Visit */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Follow-up Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.followUpType}
                    onChange={(e) =>
                      setFormData({ ...formData, followUpType: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  >
                    {followUpTypesList.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Previous Visit Date
                  </label>
                  <input
                    type="text"
                    value={formData.lastVisitDate}
                    onChange={(e) =>
                      setFormData({ ...formData, lastVisitDate: e.target.value })
                    }
                    placeholder="e.g. 12 Oct 2026"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
              </div>

              {/* Date, Time, Duration Row */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Follow-up Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    min={getLocalTodayDate()}
                    value={formData.followUpDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      const today = getLocalTodayDate();
                      setFormData({
                        ...formData,
                        followUpDate: val < today ? today : val,
                      });
                    }}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.followUpTime}
                    onChange={(e) =>
                      setFormData({ ...formData, followUpTime: e.target.value })
                    }
                    placeholder="10:30 AM"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Duration
                  </label>
                  <select
                    value={formData.duration}
                    onChange={(e) =>
                      setFormData({ ...formData, duration: e.target.value })
                    }
                    className="w-full px-1.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  >
                    <option value="15 mins">15 mins</option>
                    <option value="20 mins">20 mins</option>
                    <option value="30 mins">30 mins</option>
                    <option value="45 mins">45 mins</option>
                    <option value="60 mins">60 mins</option>
                  </select>
                </div>
              </div>

              {/* Status */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Initial Status
                </label>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="status"
                      value="Scheduled"
                      checked={formData.status === 'Scheduled'}
                      onChange={() => setFormData({ ...formData, status: 'Scheduled' })}
                      className="text-[#087E80] focus:ring-[#087E80]"
                    />
                    <span>Scheduled</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="status"
                      value="Confirmed"
                      checked={formData.status === 'Confirmed'}
                      onChange={() => setFormData({ ...formData, status: 'Confirmed' })}
                      className="text-[#087E80] focus:ring-[#087E80]"
                    />
                    <span>Confirmed</span>
                  </label>
                </div>
              </div>
            </div>

            {/* SECTION 3: Additional Clinical Notes & Reminders */}
            <div className="space-y-3">
              <span className="font-bold text-[11px] uppercase tracking-wider text-slate-400 block">
                3. Clinical Notes &amp; Reminders
              </span>

              {/* Reason for Follow-up */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Reason for Follow-up
                </label>
                <input
                  type="text"
                  value={formData.reason}
                  onChange={(e) =>
                    setFormData({ ...formData, reason: e.target.value })
                  }
                  placeholder="e.g. Post-procedure healing check &amp; suture review"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>

              {/* Doctor's Notes */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Doctor&apos;s Clinical Notes / Instructions
                </label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) =>
                    setFormData({ ...formData, notes: e.target.value })
                  }
                  placeholder="Notes from previous consultation or instructions for front desk..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] resize-none"
                />
              </div>

              {/* Reminder Preference */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Automated Reminder Channel
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {['WhatsApp', 'SMS', 'Email', 'None'].map((channel) => (
                    <button
                      key={channel}
                      type="button"
                      onClick={() =>
                        setFormData({ ...formData, reminderPreference: channel })
                      }
                      className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold text-center transition-all ${
                        formData.reminderPreference === channel
                          ? 'border-[#087E80] bg-teal-50 text-[#087E80]'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {channel}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </form>

          {/* Fixed Footer */}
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
              form="schedule-followup-form"
              className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-4 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Save Follow-up</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
