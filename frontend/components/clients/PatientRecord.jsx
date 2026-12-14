'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { CalendarPlus, Edit2, Phone, Printer } from 'lucide-react';
import { useAuth } from '@/context/AppContext';
import { getPatientRecord } from '@/services/api';
import { onClinicDataChange } from '@/services/realtime';
import { formatAge } from '@/services/age';

const PrescriptionPrintModal = dynamic(() => import('@/components/consultation/PrescriptionPrintModal'), { ssr: false, loading: () => null });

const card = 'bg-white rounded-xl border border-slate-300 p-4 shadow-sm';
const VITAL_LABELS = { bp: 'BP', pulse: 'Pulse', temp: 'Temp', resp_rate: 'Resp', spo2: 'SpO2', weight: 'Weight', height: 'Height', bmi: 'BMI' };
// Saved by the consultation console when the doctor typed no diagnosis.
const PLACEHOLDER_DIAGNOSIS = 'Clinical Diagnosis';

const formatDay = (value) => {
  if (!value) return '—';
  // API timestamps are naive UTC; a plain YYYY-MM-DD is a calendar date.
  const iso = value.length === 10 ? `${value}T00:00:00` : /[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const diagnosisOf = (cns) => {
  const { primary, secondary } = cns.diagnosis || {};
  return [primary, ...(Array.isArray(secondary) ? secondary : [secondary])].filter((d) => d && d !== PLACEHOLDER_DIAGNOSIS);
};

// Every appointment gets an empty draft consultation; those aren't visits yet.
const isVisit = (cns) =>
  cns.status === 'completed' || diagnosisOf(cns).length > 0 || cns.prescriptions?.length > 0 || Boolean(cns.advice);

const medicineLine = (m) =>
  [m.medicine_name || m.name, m.dosage, m.frequency, m.duration, m.instructions].filter(Boolean).join(' · ');

function Field({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{label}</dt>
      <dd className="text-xs font-bold text-slate-900 break-words">{children || '—'}</dd>
    </div>
  );
}

function VisitCard({ visit, onPrint }) {
  const vitals = Object.entries(VITAL_LABELS).filter(([key]) => visit.vitals?.[key]);
  const diagnosis = diagnosisOf(visit);
  return (
    <article className={card}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-black text-black">{formatDay(visit.completed_at || visit.created_at)}</h3>
          <p className="text-xs font-semibold text-slate-600">
            {visit.doctor_name} · {visit.id}
            {visit.status !== 'completed' && <span className="ml-1.5 text-amber-700 font-black">Draft</span>}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onPrint(visit)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-black hover:border-[#087E80] hover:text-[#087E80] cursor-pointer shrink-0"
        >
          <Printer className="w-3.5 h-3.5" /> Prescription
        </button>
      </div>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label="Complaints">{visit.chief_complaints}</Field>
        <Field label="Diagnosis">{diagnosis.join(', ')}</Field>
        {visit.diagnosis?.notes && <Field label="Diagnosis notes">{visit.diagnosis.notes}</Field>}
        {visit.investigations && <Field label="Investigations">{visit.investigations}</Field>}
        {visit.advice && <Field label="Advice">{visit.advice}</Field>}
        {visit.follow_up?.enabled && <Field label="Follow-up">{formatDay(visit.follow_up.date)}</Field>}
        {vitals.length > 0 && (
          <Field label="Vitals">{vitals.map(([key, label]) => `${label} ${visit.vitals[key]}`).join(' · ')}</Field>
        )}
      </dl>
      {visit.prescriptions?.length > 0 && (
        <ul className="mt-3 border-t border-slate-200 pt-2 space-y-1 text-xs font-semibold text-slate-800 list-disc pl-4">
          {visit.prescriptions.map((m, i) => (
            <li key={i}>{medicineLine(m)}</li>
          ))}
        </ul>
      )}
    </article>
  );
}

/** A patient's profile, medical history, visits, prescriptions and appointments in one place. */
export default function PatientRecord({ patientId }) {
  const { hasPermission } = useAuth();
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('visits');
  const [printing, setPrinting] = useState(null);

  const load = useCallback(() => {
    getPatientRecord(patientId)
      .then((data) => {
        setRecord(data);
        setError('');
      })
      .catch((err) => setError(err.message));
  }, [patientId]);

  useEffect(() => {
    load();
    return onClinicDataChange(load, 300, { resources: ['patients', 'appointments', 'consultations'] });
  }, [load]);

  const visits = useMemo(() => (record?.consultations || []).filter(isVisit), [record]);
  const prescribed = useMemo(() => visits.filter((v) => v.prescriptions?.length > 0), [visits]);
  const pastDiagnoses = useMemo(() => [...new Set(visits.flatMap(diagnosisOf))], [visits]);

  if (!record) {
    return (
      <div className={card} role={error ? 'alert' : 'status'}>
        <p className="text-xs font-bold text-slate-800">{error || 'Loading patient record…'}</p>
        {error && (
          <button type="button" onClick={load} className="mt-2 text-xs font-black text-[#087E80] underline cursor-pointer">
            Retry
          </button>
        )}
      </div>
    );
  }

  const { patient, appointments, clinicalAccess } = record;
  const bookingLink = `/appointments/new?${new URLSearchParams({
    patientId: patient.id,
    patientName: patient.name || '',
    patientPhone: patient.mobile || '',
    age: patient.age ?? '',
    ageMonths: patient.age_months ?? '',
    gender: patient.gender || '',
    bloodGroup: patient.blood_group || '',
    address: patient.address || '',
  })}`;
  const tabs = [
    ...(clinicalAccess
      ? [
          ['visits', `Visits & consultations (${visits.length})`],
          ['prescriptions', `Prescriptions (${prescribed.length})`],
        ]
      : []),
    ['appointments', `Appointments (${appointments.length})`],
  ];
  const activeTab = tabs.some(([key]) => key === tab) ? tab : tabs[0][0];

  return (
    <div className="w-full max-w-[1200px] mx-auto space-y-3">
      {error && <p role="alert" className="text-xs font-bold text-amber-800">{error}</p>}

      <section className={card} aria-label="Profile">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-black">{patient.name}</h2>
            <p className="text-xs font-mono font-bold text-slate-600">{patient.id}</p>
          </div>
          <div className="flex gap-2">
            {hasPermission('patients:edit') && (
              <Link href={`/clients/${encodeURIComponent(patient.id)}/edit`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-black hover:border-[#087E80]">
                <Edit2 className="w-3.5 h-3.5" /> Edit profile
              </Link>
            )}
            {hasPermission('appointments:create') && (
              <Link href={bookingLink} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-black">
                <CalendarPlus className="w-3.5 h-3.5" /> Book appointment
              </Link>
            )}
          </div>
        </div>
        <dl className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <Field label="Age">{formatAge(patient.age, patient.age_months)}</Field>
          <Field label="Gender">{patient.gender}</Field>
          <Field label="Blood group">{patient.blood_group}</Field>
          <Field label="Weight">{patient.weight}</Field>
          <Field label="Mobile">
            {patient.mobile && (
              <a href={`tel:${patient.mobile}`} className="inline-flex items-center gap-1 text-[#087E80]">
                <Phone className="w-3 h-3" />
                {patient.mobile}
              </a>
            )}
          </Field>
          <Field label="Registered">{formatDay(patient.created_at)}</Field>
          <Field label="Email">{patient.email}</Field>
          <Field label="Address">{patient.address}</Field>
          <Field label="Emergency contact">{patient.emergency_contact}</Field>
        </dl>
      </section>

      <section className={card} aria-label="Medical history">
        <h2 className="text-sm font-black text-black mb-2">Medical history</h2>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Allergies">{patient.allergies}</Field>
          <Field label="Recorded condition">{patient.diagnosis}</Field>
          {clinicalAccess && <Field label="Past diagnoses">{pastDiagnoses.join(', ')}</Field>}
          <Field label="Notes">{patient.notes}</Field>
        </dl>
      </section>

      {!clinicalAccess && (
        <p className="text-xs font-bold text-slate-600">
          Consultation details and prescriptions are visible to doctors and clinic admins.
        </p>
      )}

      <div role="tablist" className="flex gap-1.5 flex-wrap">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            onClick={() => setTab(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer ${
              activeTab === key ? 'bg-[#087E80] border-[#087E80] text-white' : 'bg-white border-slate-300 text-slate-800 hover:border-[#087E80]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'visits' &&
        (visits.length ? (
          visits.map((v) => <VisitCard key={v.id} visit={v} onPrint={setPrinting} />)
        ) : (
          <p className={`${card} text-xs font-bold text-slate-600`}>No consultations recorded yet.</p>
        ))}

      {activeTab === 'prescriptions' && (
        <div className={card}>
          {prescribed.length === 0 && <p className="text-xs font-bold text-slate-600">No prescriptions recorded yet.</p>}
          {prescribed.map((v) => (
            <div key={v.id} className="py-2.5 first:pt-0 last:pb-0 border-b last:border-0 border-slate-200">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-xs font-black text-black">
                  {formatDay(v.completed_at || v.created_at)} · {v.doctor_name}
                </h3>
                <button type="button" onClick={() => setPrinting(v)} className="inline-flex items-center gap-1 text-xs font-black text-[#087E80] cursor-pointer shrink-0">
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
              </div>
              <ul className="mt-1 space-y-0.5 text-xs font-semibold text-slate-800 list-disc pl-4">
                {v.prescriptions.map((m, i) => (
                  <li key={i}>{medicineLine(m)}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'appointments' && (
        <div className={`${card} overflow-x-auto`}>
          {appointments.length === 0 ? (
            <p className="text-xs font-bold text-slate-600">No appointments recorded yet.</p>
          ) : (
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 font-black text-black uppercase">
                  {['Date', 'Time', 'Doctor', 'Type', 'Token', 'Status'].map((h) => (
                    <th key={h} className="pb-2 pr-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-semibold text-slate-800">
                {appointments.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-3 font-bold whitespace-nowrap">{formatDay(a.date)}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{a.startTime}</td>
                    <td className="py-2 pr-3">{a.doctorName}</td>
                    <td className="py-2 pr-3">{a.appointmentType}</td>
                    <td className="py-2 pr-3">{a.token}</td>
                    <td className="py-2">{a.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {printing && (
        <PrescriptionPrintModal
          isOpen
          onClose={() => setPrinting(null)}
          consultation={printing}
          patient={{ id: patient.id, name: patient.name, mobile: patient.mobile, age: patient.age, ageMonths: patient.age_months, gender: patient.gender }}
          doctor={{ id: printing.doctor_id, name: printing.doctor_name }}
        />
      )}
    </div>
  );
}
