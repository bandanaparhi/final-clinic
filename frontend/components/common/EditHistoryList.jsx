'use client';

import React, { useEffect, useState } from 'react';
import { History, Loader2 } from 'lucide-react';

const FIELD_LABELS = {
  date: 'Date',
  start_time: 'Start time',
  end_time: 'End time',
  start_minutes: null, // internal: shown through start_time
  end_minutes: null,
  doctor_id: 'Doctor ID',
  doctor_name: 'Doctor',
  specialization: 'Specialization',
  token: 'Token',
  serial_no: null,
  status: 'Status',
  notes: 'Notes',
  patient_name: 'Patient name',
  patient_phone: 'Phone',
  patient_age: 'Age (years)',
  patient_age_months: 'Age (months)',
  patient_gender: 'Gender',
  'patient_record.name': 'Patient record: name',
  'patient_record.mobile': 'Patient record: mobile',
  'patient_record.age': 'Patient record: age (years)',
  'patient_record.age_months': 'Patient record: age (months)',
  'patient_record.gender': 'Patient record: gender',
  'patient_record.email': 'Patient record: email',
  'patient_record.address': 'Patient record: address',
  chief_complaints: 'Chief complaints',
  vitals: 'Vitals',
  examination: 'Examination',
  investigations: 'Investigations',
  diagnosis: 'Diagnosis',
  prescriptions: 'Prescription',
  advice: 'Advice',
  follow_up: 'Follow-up',
};

function formatValue(field, value) {
  if (value === null || value === undefined || value === '') return '—';
  if (field === 'prescriptions' && Array.isArray(value)) {
    if (value.length === 0) return 'none';
    return value
      .map((m) => [m.medicine_name || m.name, m.dosage, m.frequency, m.duration].filter(Boolean).join(' '))
      .join('; ');
  }
  if (field === 'diagnosis' && typeof value === 'object') {
    const secondary = Array.isArray(value.secondary) ? value.secondary.join(', ') : value.secondary;
    return [value.primary, secondary, value.notes].filter(Boolean).join(' · ') || '—';
  }
  if (field === 'follow_up' && typeof value === 'object') {
    if (!value.enabled) return 'none';
    return [value.date, value.instructions].filter(Boolean).join(' · ') || 'enabled';
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value).filter(([, v]) => v !== '' && v !== null && v !== undefined);
    return entries.length ? entries.map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ') : '—';
  }
  return String(value);
}

function formatWhen(value) {
  if (!value) return '';
  // Server timestamps are UTC without a zone marker.
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? String(value)
    : d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/**
 * Who changed a record, when, why, and each field's previous and new value.
 * `load` is called once when the list is first shown (no request until then).
 */
export default function EditHistoryList({ load, emptyText = 'No edits recorded yet.' }) {
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    load()
      .then((rows) => !cancelled && setEntries(Array.isArray(rows) ? rows : []))
      .catch((err) => !cancelled && setError(err.message || 'Could not load the edit history.'));
    return () => {
      cancelled = true;
    };
  }, [load]);

  if (error) return <p className="text-[11px] text-rose-600 font-medium">{error}</p>;
  if (entries === null) {
    return (
      <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading edit history…
      </p>
    );
  }
  if (entries.length === 0) return <p className="text-[11px] text-slate-500">{emptyText}</p>;

  return (
    <ol className="space-y-2">
      {entries.map((entry) => {
        const changes = (entry.changes || []).filter((c) => FIELD_LABELS[c.field] !== null);
        return (
          <li key={entry.id} className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-900">
                <History className="w-3.5 h-3.5 text-[#087E80]" />
                <span>{entry.edited_by_name || entry.username || 'Unknown user'}</span>
                {entry.edited_by_role && (
                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">
                    {String(entry.edited_by_role).replace(/_/g, ' ')}
                  </span>
                )}
              </div>
              <span className="text-[10px] text-slate-500 whitespace-nowrap">{formatWhen(entry.edited_at)}</span>
            </div>
            {entry.reason && (
              <p className="text-[11px] text-slate-700 mt-1">
                <span className="font-semibold">Reason:</span> {entry.reason}
              </p>
            )}
            {changes.length > 0 && (
              <ul className="mt-1.5 space-y-1">
                {changes.map((c, i) => (
                  <li key={`${c.field}-${i}`} className="text-[11px] text-slate-700 leading-snug">
                    <span className="font-semibold text-slate-900">{FIELD_LABELS[c.field] || c.field}:</span>{' '}
                    <span className="line-through text-slate-400">{formatValue(c.field, c.previous)}</span>
                    {' → '}
                    <span className="text-[#087E80] font-semibold">{formatValue(c.field, c.new)}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
