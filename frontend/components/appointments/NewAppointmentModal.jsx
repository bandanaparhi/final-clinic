'use client';

import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, User, Phone, Stethoscope, Plus, Sun, Moon } from 'lucide-react';
import { mockDoctors } from '@/data/mockDoctors';

export default function NewAppointmentModal({
  isOpen,
  onClose,
  prefilledDoctor,
  prefilledDate,
  prefilledTime,
  nextSerialNo,
  onSaveAppointment,
}) {
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [doctorId, setDoctorId] = useState(mockDoctors[0]?.id || '');
  const [date, setDate] = useState('2026-10-26');
  const [selectedSlot, setSelectedSlot] = useState('SLOT_1'); // 'SLOT_1' | 'SLOT_2'
  const [startTime, setStartTime] = useState('09:00 AM');
  const [appointmentType, setAppointmentType] = useState('General Consultation');
  const [status, setStatus] = useState('Scheduled');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});

  const currentDoctor = mockDoctors.find((d) => d.id === doctorId) || mockDoctors[0];

  const slot1Config = currentDoctor?.slot1 || {
    name: 'Morning OPD',
    startTime: '09:00 AM',
    endTime: '01:00 PM',
    maxCapacity: 10,
  };

  const slot2Config = currentDoctor?.slot2 || {
    name: 'Evening OPD',
    startTime: '04:00 PM',
    endTime: '08:00 PM',
    maxCapacity: 10,
  };

  useEffect(() => {
    if (prefilledDoctor) {
      setDoctorId(prefilledDoctor.id);
    }
    if (prefilledDate) {
      setDate(prefilledDate);
    }
    if (prefilledTime) {
      setStartTime(prefilledTime);
      const isEvening = prefilledTime.toLowerCase().includes('pm') && !prefilledTime.includes('12:');
      setSelectedSlot(isEvening ? 'SLOT_2' : 'SLOT_1');
    }
  }, [prefilledDoctor, prefilledDate, prefilledTime, isOpen]);

  // When selected slot changes, align default start time if needed
  const handleSlotSelect = (slotKey) => {
    setSelectedSlot(slotKey);
    if (slotKey === 'SLOT_1') {
      setStartTime(slot1Config.startTime);
    } else {
      setStartTime(slot2Config.startTime);
    }
  };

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

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = {};

    if (!patientName.trim()) {
      newErrors.name = 'Patient name is required';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const doc = currentDoctor;
    const activeSlotConfig = selectedSlot === 'SLOT_1' ? slot1Config : slot2Config;
    const assignedSerial = nextSerialNo || 1;

    const newAppointment = {
      id: `APT-${500 + assignedSerial}`,
      serialNo: assignedSerial,
      token: `#${assignedSerial}`,
      patientId: `PAT-${200 + assignedSerial}`,
      patientName,
      patientPhone: patientPhone || '+91 98450 00000',
      doctorId: doc.id,
      doctorName: doc.name,
      specialization: doc.specialization,
      date,
      slotId: selectedSlot,
      slotName: selectedSlot === 'SLOT_1' ? 'Slot 1: Morning OPD' : 'Slot 2: Evening OPD',
      slotRange: `${activeSlotConfig.startTime} – ${activeSlotConfig.endTime}`,
      startTime: startTime || activeSlotConfig.startTime,
      endTime: activeSlotConfig.endTime,
      status,
      appointmentType,
      notes: notes || 'New clinic consultation booked via calendar.',
    };

    onSaveAppointment(newAppointment);
    setPatientName('');
    setPatientPhone('');
    setNotes('');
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
          className="w-screen max-w-full sm:max-w-md sm:w-[480px] bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-14 px-5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
                <Plus className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900 text-sm">
                    New Appointment
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-teal-50 text-[#087E80] border border-teal-200">
                    Token #{nextSerialNo || 1}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Book patient consultation in Doctor&apos;s OPD slot (Serial #{nextSerialNo || 1})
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
            id="new-appointment-form"
            onSubmit={handleSubmit}
            className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-800"
          >
            {/* Patient Name & Phone */}
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Patient Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="e.g. Rahul Aryan"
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

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="tel"
                  value={patientPhone}
                  onChange={(e) => setPatientPhone(e.target.value)}
                  placeholder="+91 98450 12345"
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>
            </div>

            {/* Doctor */}
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Doctor
              </label>
              <div className="relative">
                <Stethoscope className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <select
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                >
                  {mockDoctors.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.name} — {doc.specialization}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Date Picker */}
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Appointment Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>

            {/* Doctor 2-Slot Selector (Only 2 slots per doctor) */}
            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Select Doctor OPD Slot <span className="text-slate-400 font-normal">(2 slots available)</span>
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {/* Slot 1: Morning Session */}
                <div
                  onClick={() => handleSlotSelect('SLOT_1')}
                  className={`p-3 rounded-xl border cursor-pointer transition-all select-none flex flex-col justify-between ${
                    selectedSlot === 'SLOT_1'
                      ? 'border-[#087E80] bg-teal-50/50 shadow-xs ring-1 ring-[#087E80]'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                      <span className="font-bold text-slate-900 text-[11px]">Slot 1: Morning</span>
                    </div>
                    <span
                      className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                        selectedSlot === 'SLOT_1'
                          ? 'border-[#087E80] bg-[#087E80]'
                          : 'border-slate-300'
                      }`}
                    >
                      {selectedSlot === 'SLOT_1' && (
                        <span className="w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </span>
                  </div>
                  <div className="font-mono font-bold text-xs text-[#087E80] mt-1">
                    {slot1Config.startTime} – {slot1Config.endTime}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Morning OPD Session
                  </div>
                </div>

                {/* Slot 2: Evening Session */}
                <div
                  onClick={() => handleSlotSelect('SLOT_2')}
                  className={`p-3 rounded-xl border cursor-pointer transition-all select-none flex flex-col justify-between ${
                    selectedSlot === 'SLOT_2'
                      ? 'border-[#087E80] bg-indigo-50/40 shadow-xs ring-1 ring-[#087E80]'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      <Moon className="w-3.5 h-3.5 text-indigo-500" />
                      <span className="font-bold text-slate-900 text-[11px]">Slot 2: Evening</span>
                    </div>
                    <span
                      className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                        selectedSlot === 'SLOT_2'
                          ? 'border-[#087E80] bg-[#087E80]'
                          : 'border-slate-300'
                      }`}
                    >
                      {selectedSlot === 'SLOT_2' && (
                        <span className="w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </span>
                  </div>
                  <div className="font-mono font-bold text-xs text-indigo-700 mt-1">
                    {slot2Config.startTime} – {slot2Config.endTime}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Evening OPD Session
                  </div>
                </div>
              </div>
            </div>

            {/* Preferred Consultation / Arrival Time within Slot */}
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Consultation Arrival Time <span className="text-slate-400 font-normal">(within slot window)</span>
              </label>
              <div className="relative">
                <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  placeholder={selectedSlot === 'SLOT_1' ? slot1Config.startTime : slot2Config.startTime}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>
              <div className="flex flex-wrap gap-1 mt-1.5">
                {(selectedSlot === 'SLOT_1'
                  ? ['09:00 AM', '09:30 AM', '10:00 AM', '11:00 AM', '12:00 PM']
                  : ['04:00 PM', '04:30 PM', '05:00 PM', '06:00 PM', '07:00 PM']
                ).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setStartTime(t)}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium transition-colors ${
                      startTime === t
                        ? 'bg-[#087E80] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Consultation Type & Status */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Consultation Type
                </label>
                <select
                  value={appointmentType}
                  onChange={(e) => setAppointmentType(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                >
                  <option value="General Consultation">General Consultation</option>
                  <option value="Acne Consultation">Acne Consultation</option>
                  <option value="Laser Session">Laser Session</option>
                  <option value="Follow-up Review">Follow-up Review</option>
                  <option value="Health Checkup">Health Checkup</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Initial Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                >
                  <option value="Scheduled">Scheduled</option>
                  <option value="In Consultation">In Consultation</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Clinical Notes / Chief Complaint
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Patient symptoms, reasons for visit..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] resize-none"
              />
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
              form="new-appointment-form"
              className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-4 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Confirm Booking</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
