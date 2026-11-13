'use client';

import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, MapPin, User, Stethoscope, DollarSign, Phone, FileText } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { mockDoctors } from '@/data/mockDoctors';
import { servicesList } from '@/data/mockData';
import { handleEnterKeyNavigation } from '@/services/formNavigation';

export default function NewJobModal() {
  const { isNewJobModalOpen, setIsNewJobModalOpen, addJob, nextJobSerial } = useApp();

  const [formData, setFormData] = useState({
    client: '',
    phone: '',
    service: servicesList[0] || 'Dermatology Consultation',
    location: 'Cabin OPD-101',
    date: '2026-10-26',
    time: '10:00 AM',
    team: mockDoctors[0]?.name || '',
    price: '₹800',
    notes: '',
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsNewJobModalOpen(false);
    };
    if (isNewJobModalOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNewJobModalOpen, setIsNewJobModalOpen]);

  if (!isNewJobModalOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = {};

    if (!formData.client.trim()) newErrors.client = 'Patient name is required';
    if (!formData.phone.trim()) newErrors.phone = 'Mobile number is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const initials = formData.client.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'PT';

    addJob({
      ...formData,
      clientAvatar: initials,
      status: 'Scheduled',
    });

    setIsNewJobModalOpen(false);
    setFormData({
      client: '',
      phone: '',
      service: servicesList[0] || 'Dermatology Consultation',
      location: 'Cabin OPD-101',
      date: '2026-10-26',
      time: '10:00 AM',
      team: mockDoctors[0]?.name || '',
      price: '₹800',
      notes: '',
    });
    setErrors({});
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
              <Stethoscope className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Book Consultation Appointment
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-teal-50 text-[#087E80] border border-teal-200">
                  Token #{nextJobSerial}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Schedule an OPD slot, assign consulting doctor and notify patient
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsNewJobModalOpen(false)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          onKeyDown={handleEnterKeyNavigation}
          className="p-5 space-y-3.5 text-xs overflow-y-auto max-h-[75vh]"
        >
          {/* Patient Name */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Patient Name <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
              <input
                type="text"
                placeholder="e.g. Ramesh Kulkarni"
                value={formData.client}
                onChange={(e) => setFormData({ ...formData, client: e.target.value })}
                className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 ${
                  errors.client
                    ? 'border-rose-400 focus:ring-rose-400'
                    : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                }`}
              />
            </div>
            {errors.client && <p className="text-[10px] text-rose-500 mt-1">{errors.client}</p>}
          </div>

          {/* Contact Mobile */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Mobile Number <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
              <input
                type="tel"
                placeholder="+91 98450 12345"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 ${
                  errors.phone
                    ? 'border-rose-400 focus:ring-rose-400'
                    : 'border-slate-200 focus:ring-[#087E80] focus:border-[#087E80]'
                }`}
              />
            </div>
            {errors.phone && <p className="text-[10px] text-rose-500 mt-1">{errors.phone}</p>}
          </div>

          {/* Doctor & OPD Cabin */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Consulting Doctor
              </label>
              <select
                value={formData.team}
                onChange={(e) => {
                  const doc = mockDoctors.find(d => d.name === e.target.value);
                  setFormData({
                    ...formData,
                    team: e.target.value,
                    location: doc ? `Cabin ${doc.room}` : formData.location,
                  });
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              >
                {mockDoctors.length === 0 ? (
                  <option value="">No doctors registered</option>
                ) : (
                  mockDoctors.map((doc) => (
                    <option key={doc.id} value={doc.name}>
                      {doc.name} ({doc.specialization})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                OPD Cabin / Room
              </label>
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="OPD Cabin 101"
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>
            </div>
          </div>

          {/* Clinical Service / Specialty */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Treatment / Specialty
            </label>
            <select
              value={formData.service}
              onChange={(e) => setFormData({ ...formData, service: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
            >
              {servicesList.map((service) => (
                <option key={service} value={service}>
                  {service}
                </option>
              ))}
            </select>
          </div>

          {/* Date, Time & Fee */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Date
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Time Slot
              </label>
              <select
                value={formData.time}
                onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              >
                <option value="09:00 AM">09:00 AM</option>
                <option value="09:30 AM">09:30 AM</option>
                <option value="10:00 AM">10:00 AM</option>
                <option value="10:30 AM">10:30 AM</option>
                <option value="11:00 AM">11:00 AM</option>
                <option value="11:30 AM">11:30 AM</option>
                <option value="12:00 PM">12:00 PM</option>
                <option value="02:00 PM">02:00 PM</option>
                <option value="02:30 PM">02:30 PM</option>
                <option value="03:00 PM">03:00 PM</option>
                <option value="03:30 PM">03:30 PM</option>
                <option value="04:00 PM">04:00 PM</option>
                <option value="04:30 PM">04:30 PM</option>
                <option value="05:00 PM">05:00 PM</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Fee
              </label>
              <input
                type="text"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
          </div>

          {/* Clinical Notes / Chief Complaint */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Chief Complaints / Symptoms
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Mild erythema on cheeks, itching, requesting review of topical ointment."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] resize-none"
            />
          </div>

          {/* Modal Footer */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsNewJobModalOpen(false)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white font-semibold shadow-xs transition-colors"
            >
              Confirm Appointment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
