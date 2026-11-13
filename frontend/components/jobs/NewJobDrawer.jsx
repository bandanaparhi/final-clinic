'use client';

import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, DollarSign, Stethoscope, User, MapPin } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { mockClients } from '@/data/mockClients';
import {
  cleaningServicesData,
  locationTypes,
  cleaningFrequencies,
  cleaningTeams,
} from '@/data/mockServices';
import FormField from './FormField';
import JobFormSection from './JobFormSection';
import ClientSearch from './ClientSearch';
import ToggleRow from './ToggleRow';
import { getLocalTodayDate } from '@/services/api';
import { handleEnterKeyNavigation } from '@/services/formNavigation';

export default function NewJobDrawer() {
  const { isNewJobModalOpen, setIsNewJobModalOpen, addJob, nextJobSerial, clients = [] } = useApp();

  const [formData, setFormData] = useState({
    client: '',
    mobile: '',
    service: cleaningServicesData[0]?.name || 'Dermatology Consultation',
    fee: `₹${cleaningServicesData[0]?.baseFee || 800}`,
    date: getLocalTodayDate(),
    time: '10:00 AM',
    locationType: 'OPD Cabin 101',
    frequency: 'Initial OPD Visit',
    address: 'New Life Clinic, OPD Wing A',
    team: cleaningTeams[0] || '',
    notes: '',
    teamNotified: true,
    paymentReceived: true,
  });

  const [errors, setErrors] = useState({});
  const [selectedExistingClient, setSelectedExistingClient] = useState(null);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isNewJobModalOpen) {
        setIsNewJobModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNewJobModalOpen, setIsNewJobModalOpen]);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (isNewJobModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isNewJobModalOpen]);

  if (!isNewJobModalOpen) return null;

  // Handle client selection from search
  const handleSelectClient = (client) => {
    setSelectedExistingClient(client);
    setFormData((prev) => ({
      ...prev,
      client: client.name,
      mobile: client.mobile,
      address: client.address || prev.address,
      notes: client.notes ? `${prev.notes ? prev.notes + ' ' : ''}${client.notes}` : prev.notes,
    }));
    setErrors((prev) => ({
      ...prev,
      client: undefined,
      mobile: undefined,
    }));
  };

  const handleServiceChange = (e) => {
    const serviceName = e.target.value;
    const foundService = cleaningServicesData.find((s) => s.name === serviceName);
    const newFee = foundService ? `₹${foundService.baseFee.toLocaleString()}` : '';

    setFormData((prev) => ({
      ...prev,
      service: serviceName,
      fee: newFee,
    }));

    if (errors.service) {
      setErrors((prev) => ({ ...prev, service: undefined }));
    }
  };

  const handleMobileChange = (e) => {
    const cleaned = e.target.value.replace(/[^0-9]/g, '').slice(0, 10);
    setFormData((prev) => ({ ...prev, mobile: cleaned }));

    if (cleaned.length === 10) {
      const match = (clients || []).find((c) => (c.mobile || '').replace(/[^0-9]/g, '').slice(-10) === cleaned);
      if (match) {
        handleSelectClient(match);
      }
    }

    if (errors.mobile) {
      setErrors((prev) => ({ ...prev, mobile: undefined }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.client.trim()) {
      newErrors.client = 'Patient name is required';
    }

    if (!formData.mobile.trim()) {
      newErrors.mobile = 'Mobile number is required';
    } else if (formData.mobile.replace(/[^0-9]/g, '').length !== 10) {
      newErrors.mobile = 'Must be a valid 10-digit mobile number';
    }

    if (!formData.service) {
      newErrors.service = 'Specialty / service is required';
    }

    if (!formData.date) {
      newErrors.date = 'Date is required';
    } else if (formData.date < getLocalTodayDate()) {
      newErrors.date = 'Appointments cannot be booked for past dates';
    }

    if (!formData.time) {
      newErrors.time = 'Start time is required';
    }

    if (!formData.team) {
      newErrors.team = 'Consulting doctor is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    addJob({
      client: formData.client,
      phone: `+91 ${formData.mobile.slice(0, 5)} ${formData.mobile.slice(5)}`,
      service: formData.service,
      location: formData.locationType || 'OPD Cabin 101',
      date: formData.date,
      time: formData.time,
      team: formData.team,
      price: formData.fee || '₹800',
      source: formData.frequency,
      paymentStatus: formData.paymentReceived ? 'Paid' : 'Unpaid',
      status: 'Scheduled',
      notes: formData.notes,
    });

    setIsNewJobModalOpen(false);
    setFormData({
      client: '',
      mobile: '',
      service: cleaningServicesData[0]?.name || 'Dermatology Consultation',
      fee: `₹${cleaningServicesData[0]?.baseFee || 800}`,
      date: getLocalTodayDate(),
      time: '10:00 AM',
      locationType: 'OPD Cabin 101',
      frequency: 'Initial OPD Visit',
      address: 'New Life Clinic, OPD Wing A',
      team: cleaningTeams[0] || '',
      notes: '',
      teamNotified: true,
      paymentReceived: true,
    });
    setErrors({});
    setSelectedExistingClient(null);
  };

  const handleClose = () => {
    setIsNewJobModalOpen(false);
    setErrors({});
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={handleClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className="w-screen max-w-full sm:max-w-md sm:w-[480px] bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between transform transition-transform duration-200 ease-out"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-[52px] px-5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
                <Stethoscope className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">
                Book Consultation Appointment
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-teal-50 text-[#087E80] border border-teal-200">
                Token #{nextJobSerial}
              </span>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Close panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form Scroll Area */}
          <form
            id="new-appointment-form"
            onSubmit={handleSubmit}
            onKeyDown={handleEnterKeyNavigation}
            className="flex-1 overflow-y-auto p-5 space-y-5 text-xs text-slate-800"
          >
            {/* Section A: PATIENT */}
            <JobFormSection title="PATIENT DETAILS">
              <ClientSearch
                onSelectClient={handleSelectClient}
                selectedClientName={formData.client}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <FormField
                  label="Mobile number"
                  required
                  error={errors.mobile}
                >
                  <div className="flex rounded-md shadow-2xs border border-slate-200/90 focus-within:ring-1 focus-within:ring-[#087E80] focus-within:border-[#087E80] overflow-hidden bg-white">
                    <span className="inline-flex items-center px-2.5 bg-slate-50 text-slate-500 font-semibold border-r border-slate-200 text-xs">
                      +91
                    </span>
                    <input
                      type="tel"
                      value={formData.mobile}
                      onChange={handleMobileChange}
                      placeholder="10-digit mobile"
                      maxLength={10}
                      className="block w-full px-2.5 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
                    />
                  </div>
                </FormField>

                <FormField
                  label="Patient name"
                  required
                  error={errors.client}
                >
                  <input
                    type="text"
                    value={formData.client}
                    onChange={(e) => {
                      setFormData({ ...formData, client: e.target.value });
                      if (errors.client) setErrors({ ...errors, client: undefined });
                    }}
                    placeholder="Enter patient full name"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200/90 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] shadow-2xs"
                  />
                </FormField>
              </div>

              <p className="text-[10px] text-slate-400 -mt-1 leading-tight">
                Registered patients are matched automatically by mobile.
              </p>
            </JobFormSection>

            {/* Section B: CONSULTATION DETAILS */}
            <JobFormSection title="CONSULTATION &amp; PROCEDURE">
              <FormField
                label="Clinical Specialty / Procedure"
                required
                error={errors.service}
              >
                <select
                  value={formData.service}
                  onChange={handleServiceChange}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200/90 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] shadow-2xs"
                >
                  {cleaningServicesData.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} (Base: ₹{s.baseFee})
                    </option>
                  ))}
                </select>
              </FormField>

              {/* 3-column row: Date, Time, Fee */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <FormField label="Date" required error={errors.date}>
                  <div className="relative">
                    <input
                      type="date"
                      min={getLocalTodayDate()}
                      value={formData.date}
                      onChange={(e) => {
                        const val = e.target.value;
                        const today = getLocalTodayDate();
                        if (val && val < today) {
                          setFormData({ ...formData, date: today });
                          setErrors({ ...errors, date: 'Past dates are not allowed. Date reset to today.' });
                        } else {
                          setFormData({ ...formData, date: val });
                          if (errors.date) setErrors({ ...errors, date: undefined });
                        }
                      }}
                      className="w-full pl-2 pr-7 py-1.5 text-xs bg-white border border-slate-200/90 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] shadow-2xs"
                    />
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-2 pointer-events-none" />
                  </div>
                </FormField>

                <FormField label="Time Slot" required error={errors.time}>
                  <div className="relative">
                    <input
                      type="text"
                      value={formData.time}
                      onChange={(e) => {
                        setFormData({ ...formData, time: e.target.value });
                        if (errors.time) setErrors({ ...errors, time: undefined });
                      }}
                      placeholder="10:00 AM"
                      className="w-full pl-2 pr-7 py-1.5 text-xs bg-white border border-slate-200/90 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] shadow-2xs font-mono"
                    />
                    <Clock className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-2 pointer-events-none" />
                  </div>
                </FormField>

                <FormField label="Consultation Fee">
                  <div className="relative">
                    <input
                      type="text"
                      value={formData.fee}
                      onChange={(e) => setFormData({ ...formData, fee: e.target.value })}
                      placeholder="₹800"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200/90 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] shadow-2xs font-semibold"
                    />
                  </div>
                </FormField>
              </div>

              {/* 2-column row: Cabin Location & Visit Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="OPD Cabin / Room">
                  <select
                    value={formData.locationType}
                    onChange={(e) => setFormData({ ...formData, locationType: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200/90 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] shadow-2xs"
                  >
                    {locationTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Visit Category">
                  <select
                    value={formData.frequency}
                    onChange={(e) => setFormData({ ...formData, frequency: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200/90 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] shadow-2xs"
                  >
                    {cleaningFrequencies.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              {/* Assigned Consulting Doctor */}
              <FormField
                label="Consulting Doctor"
                required
                error={errors.team}
              >
                <select
                  value={formData.team}
                  onChange={(e) => {
                    setFormData({ ...formData, team: e.target.value });
                    if (errors.team) setErrors({ ...errors, team: undefined });
                  }}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200/90 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] shadow-2xs"
                >
                  {cleaningTeams.length === 0 ? (
                    <option value="">No doctors configured</option>
                  ) : (
                    cleaningTeams.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))
                  )}
                </select>
              </FormField>

              {/* Chief Complaints */}
              <FormField label="Chief Complaints / Symptoms">
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Patient reported symptoms, prior medical history or referral notes..."
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200/90 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] shadow-2xs resize-none"
                />
              </FormField>
            </JobFormSection>

            {/* Section C: Optional Appointment Settings */}
            <div className="pt-2 border-t border-slate-100 space-y-1">
              <ToggleRow
                id="toggle-doctor-notified"
                label="Notify consulting doctor &amp; prep OPD cabin"
                checked={formData.teamNotified}
                onChange={(val) => setFormData({ ...formData, teamNotified: val })}
              />
              <ToggleRow
                id="toggle-advance-payment"
                label="Mark consultation fee as collected at counter"
                checked={formData.paymentReceived}
                onChange={(val) => setFormData({ ...formData, paymentReceived: val })}
              />
            </div>
          </form>

          {/* Drawer Footer */}
          <div className="border-t border-slate-100 bg-white px-5 py-3.5 flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-appointment-form"
              className="px-5 py-2 rounded-lg bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white font-semibold text-xs shadow-xs transition-colors"
            >
              Confirm Appointment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
