'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { X, Calendar, Clock, User, Phone, Stethoscope, Plus, Sun, Moon, CalendarClock, AlertCircle, UserPlus } from 'lucide-react';
import { getDoctorSlotsForDay, getDayKeyFromDate } from '@/data/doctorSlots';

export default function NewAppointmentModal({
  isOpen,
  onClose,
  prefilledDoctor,
  prefilledDate,
  prefilledTime,
  nextSerialNo,
  doctors = [],
  onSaveAppointment,
}) {
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState('2026-10-26');
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [startTime, setStartTime] = useState('09:00 AM');
  const [appointmentType, setAppointmentType] = useState('General Consultation');
  const [status, setStatus] = useState('Scheduled');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});

  // Sync selected doctor strictly with database doctors
  useEffect(() => {
    if (prefilledDoctor?.id) {
      setDoctorId(prefilledDoctor.id);
    } else if (doctors && doctors.length > 0) {
      if (!doctorId || !doctors.some((d) => d.id === doctorId)) {
        setDoctorId(doctors[0].id);
      }
    } else {
      setDoctorId('');
    }
    if (prefilledDate) {
      setDate(prefilledDate);
    }
  }, [prefilledDoctor, prefilledDate, isOpen, doctors]);

  const currentDoctor =
    doctors && doctors.length > 0
      ? doctors.find((d) => d.id === doctorId) || doctors[0]
      : null;

  // Available slots for this doctor on the selected date's day of the week
  const dayKey = getDayKeyFromDate(date);
  const availableSlots = currentDoctor ? getDoctorSlotsForDay(currentDoctor, date) : [];
  const isDoctorAvailable = availableSlots.length > 0;

  // Keep selected slot synced with available slots for the selected day
  useEffect(() => {
    if (availableSlots.length > 0) {
      const match = availableSlots.find((s) => s.id === selectedSlotId);
      if (!match) {
        setSelectedSlotId(availableSlots[0].id);
        if (!prefilledTime) {
          setStartTime(availableSlots[0].startTime);
        }
      }
    } else {
      setSelectedSlotId('');
    }
  }, [availableSlots, selectedSlotId, date, doctorId]);

  useEffect(() => {
    if (prefilledTime) {
      setStartTime(prefilledTime);
    }
  }, [prefilledTime]);

  const handleSlotSelect = (slot) => {
    setSelectedSlotId(slot.id);
    setStartTime(slot.startTime);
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

    if (!currentDoctor) {
      newErrors.doctor = 'Please add a doctor first from Doctors & Staff';
    } else if (!isDoctorAvailable || availableSlots.length === 0) {
      newErrors.slot = `${currentDoctor.name} has no available OPD slots on ${dayKey}. Please choose another date or doctor.`;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const activeSlotConfig =
      availableSlots.find((s) => s.id === selectedSlotId) ||
      availableSlots[0] || {
        id: 'SLOT_1',
        name: 'OPD Slot',
        startTime: startTime || '09:00 AM',
        endTime: '01:00 PM',
      };

    const newAppointment = {
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim() || undefined,
      doctorId: currentDoctor.id,
      doctorName: currentDoctor.name,
      specialization: currentDoctor.specialization,
      date,
      slotId: activeSlotConfig.id,
      slotName: activeSlotConfig.name || 'OPD Slot',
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
                  {nextSerialNo && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-teal-50 text-[#087E80] border border-teal-200">
                      Token #{nextSerialNo}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Book patient consultation in Doctor&apos;s OPD slot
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
            {/* Warning if no doctors exist in database */}
            {(!doctors || doctors.length === 0) && (
              <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/70 text-amber-900 flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-xs">No Doctors in Database</div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    There are currently no doctors registered in the clinic database. Please add a doctor in Doctors & Staff before scheduling appointments.
                  </p>
                  <Link
                    href="/staff"
                    onClick={onClose}
                    className="inline-flex items-center gap-1 mt-1 text-[11px] font-bold text-[#087E80] hover:underline"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Go to Doctors & Staff
                  </Link>
                </div>
              </div>
            )}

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
                  onChange={(e) => {
                    setPatientName(e.target.value);
                    if (errors.name) setErrors({ ...errors, name: undefined });
                  }}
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
                Doctor <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Stethoscope className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <select
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  disabled={!doctors || doctors.length === 0}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] disabled:bg-slate-100 disabled:text-slate-400"
                >
                  {!doctors || doctors.length === 0 ? (
                    <option value="">No doctors registered in database</option>
                  ) : (
                    doctors.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.name} — {doc.specialization}
                      </option>
                    ))
                  )}
                </select>
              </div>
              {errors.doctor && (
                <p className="text-[10px] text-rose-500 mt-1">{errors.doctor}</p>
              )}
            </div>

            {/* Date Picker */}
            <div>
              <label className="block text-slate-700 font-semibold mb-1 flex items-center justify-between">
                <span>Appointment Date</span>
                <span className="text-[11px] font-semibold text-[#087E80]">
                  Day: {dayKey}
                </span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>

            {/* Doctor Customizable Daily Slots */}
            {currentDoctor && (
              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 flex items-center justify-between">
                  <span>Select Doctor OPD Slot</span>
                  <span className="text-slate-400 font-normal">
                    {isDoctorAvailable
                      ? `(${availableSlots.length} slot${availableSlots.length > 1 ? 's' : ''} on ${dayKey})`
                      : `(Doctor Off on ${dayKey})`}
                  </span>
                </label>

                {!isDoctorAvailable ? (
                  <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/50 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-rose-800">
                        Doctor Not Available on {dayKey}
                      </div>
                      <p className="text-[11px] text-rose-700 mt-0.5">
                        {currentDoctor.name} does not have consultation slots scheduled for {dayKey}s. Please choose a different date.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {availableSlots.map((slot) => {
                      const isSelected = selectedSlotId === slot.id;
                      const isEvening =
                        slot.name.toLowerCase().includes('evening') ||
                        slot.name.toLowerCase().includes('night');
                      return (
                        <div
                          key={slot.id}
                          onClick={() => handleSlotSelect(slot)}
                          className={`p-2.5 rounded-lg border cursor-pointer select-none transition-all ${
                            isSelected
                              ? 'border-[#087E80] bg-teal-50/50 ring-1 ring-[#087E80]'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="flex items-center gap-1.5 text-slate-900 font-bold text-[11px]">
                              {isEvening ? (
                                <Moon className="w-3.5 h-3.5 text-indigo-500" />
                              ) : (
                                <Sun className="w-3.5 h-3.5 text-amber-500" />
                              )}
                              <span>{slot.name}</span>
                            </span>
                          </div>
                          <div className="font-mono font-bold text-xs text-[#087E80]">
                            {slot.startTime} – {slot.endTime}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Capacity: {slot.maxCapacity || 10} tokens
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {errors.slot && (
                  <p className="text-[10px] text-rose-500 mt-1">{errors.slot}</p>
                )}
              </div>
            )}

            {/* Consultation arrival time */}
            {isDoctorAvailable && (
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Expected Patient Consultation Time
                </label>
                <div className="relative">
                  <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    placeholder="09:00 AM"
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
              </div>
            )}

            {/* Type & Status */}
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
                  <option value="Specialist Consultation">Specialist Consultation</option>
                  <option value="Follow-up Review">Follow-up Review</option>
                  <option value="Procedure / Minor OT">Procedure / Minor OT</option>
                  <option value="Emergency Walk-in">Emergency Walk-in</option>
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
              disabled={!doctors || doctors.length === 0 || !isDoctorAvailable}
              className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] disabled:opacity-40 disabled:cursor-not-allowed text-white px-4 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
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
