'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { X, Pencil, Clock, Sun, Moon, AlertCircle, History, Loader2, Lock } from 'lucide-react';
import {
  getDoctorSlotsForDay,
  getDayKeyFromDate,
  isSlotExpiredForDate,
  getAutoSelectedSlotId,
  parseTimeToMinutes,
} from '@/data/doctorSlots';
import { getLocalTodayDate, getPatient, getAppointmentEditHistory } from '@/services/api';
import EditHistoryList from '@/components/common/EditHistoryList';
import AgeInput from '@/components/common/AgeInput';
import { ageInputError, fromAgeInput, toAgeInput } from '@/services/age';

const inputClass =
  'w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] disabled:bg-slate-100 disabled:text-slate-500';

// Saved slots carry an id; fall back to the time range for older data without one.
const slotKey = (slot) => (slot ? slot.id || `${slot.startTime}-${slot.endTime}` : '');

function slotContainingTime(slots, time) {
  const minutes = parseTimeToMinutes(time);
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) return null;
  return (
    slots.find((s) => parseTimeToMinutes(s.startTime) <= minutes && minutes <= parseTimeToMinutes(s.endTime)) || null
  );
}
const ageFields = (years, months) => {
  const { value, unit } = toAgeInput(years, months);
  return { patientAge: value, ageUnit: unit };
};


/**
 * Edit an existing appointment: doctor, date, OPD slot, patient details and notes.
 * Only changed fields are sent, with a reason, to PUT /appointments/{id}. The server
 * re-checks availability, duplicates and the queue token; its error is shown here.
 */
export default function EditAppointmentModal({ appointment, isOpen, onClose, onSave, doctors = [] }) {
  const [form, setForm] = useState(null);
  const [initial, setInitial] = useState(null);
  const [scheduleTouched, setScheduleTouched] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const scheduleLocked = appointment?.status === 'Completed' || appointment?.status === 'Cancelled';

  // Prefill from the appointment, then add the patient-record fields (email, address).
  useEffect(() => {
    if (!isOpen || !appointment) return undefined;
    const base = {
      doctorId: appointment.doctorId || appointment.doctor_id || '',
      date: appointment.date || '',
      startTime: appointment.startTime || appointment.start_time || '',
      endTime: appointment.endTime || appointment.end_time || '',
      patientName: appointment.patientName || appointment.patient_name || '',
      patientPhone: appointment.patientPhone || appointment.patient_phone || '',
      ...ageFields(appointment.patientAge ?? appointment.patient_age, appointment.patientAgeMonths ?? appointment.patient_age_months),
      patientGender: appointment.patientGender || appointment.patient_gender || '',
      patientEmail: '',
      patientAddress: '',
      notes: appointment.notes || '',
    };
    setForm(base);
    setInitial(base);
    setScheduleTouched(false);
    setSelectedSlotId('');
    setError('');
    setShowHistory(false);

    let cancelled = false;
    const patientId = appointment.patientId || appointment.patient_id;
    if (patientId) {
      getPatient(patientId).then((p) => {
        if (cancelled || !p) return;
        const extra = { patientEmail: p.email || '', patientAddress: p.address || '' };
        setForm((f) => (f ? { ...f, ...extra } : f));
        setInitial((i) => (i ? { ...i, ...extra } : i));
      });
    }
    return () => {
      cancelled = true;
    };
  }, [isOpen, appointment]);

  const doctor = useMemo(
    () => doctors.find((d) => d.id === form?.doctorId) || null,
    [doctors, form?.doctorId]
  );
  const slots = useMemo(() => (doctor && form?.date ? getDoctorSlotsForDay(doctor, form.date) : []), [doctor, form?.date]);
  const dayKey = form?.date ? getDayKeyFromDate(form.date) : '';

  // Runs when the slot list changes (doctor or date). At first: highlight the slot the
  // appointment is in. After the user changes doctor/date: pick the next open slot and move
  // the time into it. Typing a time doesn't come through here (see the time input).
  useEffect(() => {
    if (!form) return;
    if (!scheduleTouched) {
      setSelectedSlotId(slotKey(slotContainingTime(slots, form.startTime)));
      return;
    }
    const keyed = slots.map((s) => ({ ...s, id: slotKey(s) }));
    const autoId = getAutoSelectedSlotId(keyed, form.date, selectedSlotId);
    setSelectedSlotId(autoId);
    const matched = keyed.find((s) => s.id === autoId);
    if (matched && !slotContainingTime([matched], form.startTime)) {
      setForm((f) => ({ ...f, startTime: matched.startTime, endTime: matched.endTime }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && isOpen && !saving && onClose();
    if (isOpen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, saving, onClose]);

  const loadHistory = useCallback(() => getAppointmentEditHistory(appointment?.id), [appointment?.id]);

  if (!isOpen || !appointment || !form) return null;

  const set = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setError('');
  };
  const setSchedule = (field, value) => {
    setScheduleTouched(true);
    set(field, value);
  };
  const handleSlotSelect = (slot) => {
    if (isSlotExpiredForDate(slot, form.date)) return;
    setScheduleTouched(true);
    setSelectedSlotId(slotKey(slot));
    setForm((f) => ({ ...f, startTime: slot.startTime, endTime: slot.endTime }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const reason = (form.editReason || '').trim();
    const updates = {};

    if (scheduleTouched && !scheduleLocked) {
      const today = getLocalTodayDate();
      if (!form.date || form.date < today) {
        setError('Appointments cannot be moved to a past date.');
        return;
      }
      if (!doctor) {
        setError('Please select a doctor.');
        return;
      }
      if (slots.length === 0) {
        setError(`${doctor.name} has no OPD slots on ${dayKey}. Please choose another date or doctor.`);
        return;
      }
      const slot = slots.find((s) => slotKey(s) === selectedSlotId);
      if (!slot) {
        setError(`${form.startTime || 'This time'} is outside ${doctor.name}'s OPD slots on ${dayKey}. Please pick a slot.`);
        return;
      }
      if (isSlotExpiredForDate(slot, form.date)) {
        setError('Please select an OPD slot that has not ended.');
        return;
      }
      if (form.date !== initial.date) updates.date = form.date;
      if (form.doctorId !== initial.doctorId) {
        updates.doctorId = form.doctorId;
        updates.doctorName = doctor.name;
      }
      if (form.startTime !== initial.startTime || updates.date || updates.doctorId) {
        updates.startTime = form.startTime;
        updates.endTime = form.endTime || slot.endTime;
      }
    }

    if (!form.patientName.trim()) {
      setError('Patient name cannot be empty.');
      return;
    }
    const textFields = ['patientName', 'patientPhone', 'patientGender', 'patientEmail', 'patientAddress', 'notes'];
    textFields.forEach((field) => {
      if ((form[field] || '').trim() !== (initial[field] || '').trim()) updates[field] = (form[field] || '').trim();
    });
    if (form.patientAge !== initial.patientAge || form.ageUnit !== initial.ageUnit) {
      if (form.patientAge === '' && initial.patientAge === '') {
        // Only the unit was switched on an empty box.
      } else {
        const ageError = form.patientAge === '' ? 'Please enter a valid age.' : ageInputError(form.patientAge, form.ageUnit);
        if (ageError) {
          setError(ageError);
          return;
        }
        const { age, ageMonths } = fromAgeInput(form.patientAge, form.ageUnit);
        updates.patientAge = age;
        updates.patientAgeMonths = ageMonths;
      }
    }

    if (Object.keys(updates).length === 0) {
      setError('Nothing has changed.');
      return;
    }
    if (reason.length < 3) {
      setError('Please give a reason for this change.');
      return;
    }

    setSaving(true);
    try {
      await onSave(appointment.id, { ...updates, editReason: reason });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save the changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[92vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
              <Pencil className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-xs">Edit Appointment</h3>
              <p className="text-[10px] text-slate-500">
                {appointment.id} · Token {appointment.token || '—'} · {appointment.patientId || appointment.patient_id || 'No UHID'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1 rounded text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs text-slate-800 overflow-y-auto">
          {/* Schedule */}
          <section className="space-y-2.5">
            <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Schedule</h4>
            {scheduleLocked && (
              <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 flex items-center gap-2 text-[11px] text-slate-600">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>This appointment is {appointment.status.toLowerCase()}, so its doctor, date and slot can't be changed.</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Doctor</label>
                <select
                  value={form.doctorId}
                  disabled={scheduleLocked}
                  onChange={(e) => setSchedule('doctorId', e.target.value)}
                  className={inputClass}
                >
                  {!doctor && <option value={form.doctorId}>{appointment.doctorName || 'Select doctor'}</option>}
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id} disabled={d.status === 'On Leave' && d.id !== initial.doctorId}>
                      {d.name}
                      {d.status === 'On Leave' ? ' (On Leave)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1 flex items-center justify-between">
                  <span>Date</span>
                  {dayKey && <span className="text-[11px] font-semibold text-[#087E80]">{dayKey}</span>}
                </label>
                <input
                  type="date"
                  min={scheduleLocked ? undefined : getLocalTodayDate()}
                  value={form.date}
                  disabled={scheduleLocked}
                  onChange={(e) => setSchedule('date', e.target.value)}
                  className={inputClass}
                  required
                />
              </div>
            </div>

            {!scheduleLocked && (
              <div>
                <label className="block text-slate-700 font-semibold mb-1.5">OPD Slot</label>
                {slots.length === 0 ? (
                  <div className="p-3 rounded-lg border border-amber-200 bg-amber-50/50 flex items-center gap-2 text-amber-800 text-[11px]">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      {doctor ? `${doctor.name} has no OPD slots on ${dayKey}.` : 'Select a doctor to see slots.'}
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {slots.map((slot) => {
                      const isExpired = isSlotExpiredForDate(slot, form.date);
                      const isSelected = selectedSlotId === slotKey(slot);
                      const isEvening = slot.name ? /evening|night/i.test(slot.name) : parseTimeToMinutes(slot.startTime) >= 840;
                      return (
                        <div
                          key={slotKey(slot)}
                          onClick={() => handleSlotSelect(slot)}
                          className={`p-2.5 rounded-lg border transition-all select-none ${
                            isExpired && !isSelected
                              ? 'bg-slate-100/70 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed'
                              : isSelected
                              ? 'border-[#087E80] bg-teal-50/50 ring-1 ring-[#087E80] cursor-pointer'
                              : 'border-slate-200 bg-white hover:border-slate-300 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="flex items-center gap-1.5 font-bold text-[11px]">
                              {isExpired ? (
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                              ) : isEvening ? (
                                <Moon className="w-3.5 h-3.5 text-indigo-500" />
                              ) : (
                                <Sun className="w-3.5 h-3.5 text-amber-500" />
                              )}
                              <span>{slot.name || (parseTimeToMinutes(slot.startTime) >= 840 ? 'Evening OPD' : 'Morning OPD')}</span>
                            </span>
                            {isExpired ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 uppercase">
                                Ended
                              </span>
                            ) : isSelected ? (
                              <span className="w-2 h-2 rounded-full bg-[#087E80]" />
                            ) : null}
                          </div>
                          <div className={`font-mono font-bold text-xs ${isExpired ? 'text-slate-400' : 'text-[#087E80]'}`}>
                            {slot.startTime} – {slot.endTime}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="sm:w-1/2">
              <label className="block text-slate-700 font-semibold mb-1">Consultation Time</label>
              <div className="relative">
                <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={form.startTime}
                  disabled={scheduleLocked}
                  onChange={(e) => {
                    setSchedule('startTime', e.target.value);
                    setSelectedSlotId(slotKey(slotContainingTime(slots, e.target.value)));
                  }}
                  className={`${inputClass} pl-8 font-mono`}
                  required
                />
              </div>
              <p className="text-[10px] text-slate-500 mt-1">
                The token is reassigned only if the date, doctor or session (morning/evening) changes.
              </p>
            </div>
          </section>

          {/* Patient */}
          <section className="space-y-2.5 pt-3 border-t border-slate-100">
            <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Patient details <span className="normal-case font-medium">(updates the patient record)</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Name</label>
                <input value={form.patientName} onChange={(e) => set('patientName', e.target.value)} className={inputClass} required />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Mobile</label>
                <input value={form.patientPhone} onChange={(e) => set('patientPhone', e.target.value)} className={inputClass} inputMode="tel" />
              </div>
              <div className="grid grid-cols-[3fr_2fr] gap-2.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Age</label>
                  <AgeInput
                    value={form.patientAge}
                    unit={form.ageUnit}
                    onValueChange={(v) => set('patientAge', v)}
                    onUnitChange={(v) => set('ageUnit', v)}
                    inputClass={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Gender</label>
                  <select value={form.patientGender} onChange={(e) => set('patientGender', e.target.value)} className={inputClass}>
                    <option value="">—</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Email</label>
                <input type="email" value={form.patientEmail} onChange={(e) => set('patientEmail', e.target.value)} className={inputClass} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-semibold mb-1">Address</label>
                <input value={form.patientAddress} onChange={(e) => set('patientAddress', e.target.value)} className={inputClass} />
              </div>
            </div>
          </section>

          {/* Notes + reason */}
          <section className="space-y-2.5 pt-3 border-t border-slate-100">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Notes</label>
              <textarea rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Reason for change <span className="text-rose-500">*</span>
              </label>
              <input
                value={form.editReason || ''}
                onChange={(e) => set('editReason', e.target.value)}
                placeholder="e.g. Patient asked for the evening session"
                className={inputClass}
              />
              <p className="text-[10px] text-slate-500 mt-1">Saved in the edit history with your name and the time.</p>
            </div>
          </section>

          {error && (
            <div className="p-2.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* History */}
          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="flex items-center gap-1.5 text-[11px] font-bold text-[#087E80] hover:underline"
            >
              <History className="w-3.5 h-3.5" />
              {showHistory ? 'Hide edit history' : 'View edit history'}
            </button>
            {showHistory && (
              <div className="mt-2">
                <EditHistoryList load={loadHistory} />
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-3.5 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs shadow-xs transition-colors flex items-center gap-1.5"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
