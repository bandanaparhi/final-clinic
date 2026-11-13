'use client';

import React, { useEffect } from 'react';
import { Printer, X, Download, ShieldCheck, Phone, Mail, MapPin, Calendar, Clock, Stethoscope, CheckCircle2 } from 'lucide-react';

export default function PrescriptionPrintModal({
  isOpen,
  onClose,
  consultation,
  patient,
  doctor,
  clinicInfo = {
    name: 'New Life Clinic',
    tagline: 'Multi-Specialty Outpatient Care & Diagnostics',
    address: '14/B, Healthcare Boulevard, Sector 4, New Delhi - 110001',
    phone: '+91 (800) 246-CLINIC / +91 98111 22334',
    email: 'contact@clinic.drabhishekanand.co.in',
    regNo: 'REG/DL/2026/08942',
  },
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !consultation) return null;

  const handlePrint = () => {
    window.print();
  };

  const cnsDate = consultation.created_at
    ? new Date(consultation.created_at).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

  const vitals = consultation.vitals || {};
  const diagnosis = consultation.diagnosis || {};
  const prescriptions = consultation.prescriptions || [];
  const followUp = consultation.follow_up || {};

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto print:p-0 print:bg-white print:static"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-3xl max-h-[92vh] overflow-y-auto my-auto print:border-none print:shadow-none print:max-w-none print:w-full print:m-0 print:max-h-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Toolbar (hidden on print) */}
        <div className="px-3.5 sm:px-5 py-3 bg-slate-100 border-b border-slate-300 flex items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-teal-100 border border-teal-300 flex items-center justify-center text-[#087E80] shrink-0">
              <Printer className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-black text-xs sm:text-sm truncate">
                Official Digital E-Prescription
              </h3>
              <p className="text-[11px] sm:text-xs font-bold text-slate-800 truncate">
                Prescription #{consultation.id} · Ready to print
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white text-xs font-black rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 stroke-[2.5]" />
              <span className="hidden sm:inline">Print Prescription</span>
              <span className="sm:hidden">Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-slate-200/80 hover:bg-slate-300 text-slate-800 hover:text-black text-xs font-black rounded-xl transition-colors cursor-pointer"
              title="Close and finish patient consultation"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 stroke-[2.5]" />
              <span className="hidden sm:inline">Finish &amp; Close</span>
              <span className="sm:hidden">Close</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 sm:p-2 text-slate-500 hover:text-black hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              title="Close and finish consultation"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* Printable Prescription Body */}
        <div id="printable-prescription" className="p-6 sm:p-8 text-black print:p-6 print:text-black space-y-5">
          {/* Clinic Header */}
          <div className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#087E80] text-white flex items-center justify-center font-black text-base print:bg-black print:text-white">
                  +
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-black tracking-tight">
                  {clinicInfo.name}
                </h1>
              </div>
              <p className="text-xs font-bold text-slate-800 mt-0.5">
                {clinicInfo.tagline}
              </p>
              <p className="text-[11px] font-semibold text-slate-700 mt-1 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-slate-600 inline" />
                <span>{clinicInfo.address}</span>
              </p>
              <p className="text-[11px] font-semibold text-slate-700 flex items-center gap-3 mt-0.5">
                <span>Phone: {clinicInfo.phone}</span>
                <span>·</span>
                <span>Email: {clinicInfo.email}</span>
              </p>
            </div>

            <div className="text-left sm:text-right shrink-0">
              <div className="inline-block bg-teal-50 border border-teal-300 px-3 py-1 rounded-lg text-left print:bg-transparent print:border-black">
                <div className="text-[10px] uppercase font-black text-slate-600">Consulting Clinician</div>
                <div className="text-sm font-black text-black">
                  {consultation.doctor_name || doctor?.name || 'Dr. Rajesh Sharma'}
                </div>
                <div className="text-xs font-bold text-[#087E80] print:text-black">
                  {doctor?.specialization || 'Consultant Physician'}
                </div>
                <div className="text-[10px] font-mono font-bold text-slate-700">
                  Reg No: {doctor?.reg_no || 'MCI-2018-84729'}
                </div>
              </div>
            </div>
          </div>

          {/* Patient Details Matrix */}
          <div className="bg-slate-50 border border-slate-300 rounded-xl p-3.5 sm:p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 print:bg-transparent print:border-slate-400 text-xs">
            <div>
              <span className="text-[10px] uppercase font-black text-slate-600 block">Patient Name</span>
              <span className="font-black text-sm text-black">
                {consultation.patient_name || patient?.name}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-black text-slate-600 block">UHID / Patient ID</span>
              <span className="font-mono font-black text-black">
                {consultation.patient_uhid || patient?.id || 'UHID-2026-XXXX'}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-black text-slate-600 block">Age / Gender</span>
              <span className="font-bold text-black">
                {consultation.patient_age || patient?.age || '—'} Yrs · {consultation.patient_gender || patient?.gender || '—'}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-black text-slate-600 block">Date &amp; Time</span>
              <span className="font-bold text-black">
                {cnsDate}
              </span>
            </div>
          </div>

          {/* Vitals Summary Strip */}
          {(vitals.bp || vitals.pulse || vitals.temp || vitals.spo2 || vitals.weight) && (
            <div className="border border-slate-200 rounded-lg p-2.5 bg-slate-50/50 print:bg-transparent print:border-slate-300 text-xs flex items-center gap-4 flex-wrap font-bold">
              <span className="text-[10px] uppercase font-black text-slate-600">Vitals:</span>
              {vitals.bp && <span>BP: <strong className="text-black font-black">{vitals.bp} mmHg</strong></span>}
              {vitals.pulse && <span>Pulse: <strong className="text-black font-black">{vitals.pulse} bpm</strong></span>}
              {vitals.temp && <span>Temp: <strong className="text-black font-black">{vitals.temp} °F</strong></span>}
              {vitals.spo2 && <span>SpO2: <strong className="text-black font-black">{vitals.spo2} %</strong></span>}
              {vitals.weight && <span>Weight: <strong className="text-black font-black">{vitals.weight} kg</strong></span>}
              {vitals.bmi && <span>BMI: <strong className="text-black font-black">{vitals.bmi}</strong></span>}
            </div>
          )}

          {/* Clinical Complaints & Diagnosis */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {consultation.chief_complaints && (
              <div className="border-l-3 border-[#087E80] pl-3 py-0.5">
                <span className="text-[10px] uppercase font-black text-slate-600 block">Chief Complaints</span>
                <p className="font-bold text-black mt-0.5 whitespace-pre-line">
                  {consultation.chief_complaints}
                </p>
              </div>
            )}

            {(diagnosis.primary || (diagnosis.secondary && diagnosis.secondary.length > 0)) && (
              <div className="border-l-3 border-indigo-600 pl-3 py-0.5">
                <span className="text-[10px] uppercase font-black text-slate-600 block">Diagnosis</span>
                <p className="font-black text-black text-sm mt-0.5">
                  {diagnosis.primary || 'Clinical Diagnosis'}
                </p>
                {diagnosis.secondary && diagnosis.secondary.length > 0 && (
                  <p className="text-xs font-semibold text-slate-800 mt-0.5">
                    Secondary: {diagnosis.secondary.join(', ')}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* ℞ Prescription Table */}
          <div className="pt-2">
            <div className="flex items-center gap-2 mb-2 pb-1 border-b border-slate-300">
              <span className="text-2xl font-serif font-black text-[#087E80] print:text-black">℞</span>
              <span className="font-black text-sm uppercase tracking-wider text-black">
                Prescription (Medicines)
              </span>
            </div>

            {prescriptions.length === 0 ? (
              <p className="text-xs italic text-slate-500 py-3">No medicines prescribed.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] sm:min-w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-300 text-black font-black uppercase text-[10px] tracking-wider bg-slate-100 print:bg-transparent">
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">Medicine &amp; Strength</th>
                      <th className="py-2 px-3">Dosage</th>
                      <th className="py-2 px-3">Frequency</th>
                      <th className="py-2 px-3">Duration</th>
                      <th className="py-2 px-3">Instructions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {prescriptions.map((med, idx) => (
                      <tr key={idx} className="font-semibold text-black">
                        <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-slate-600">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-black text-black text-xs sm:text-sm">
                          {med.medicine_name || med.name}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-black">
                          {med.dosage || '1 tab'}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-black">
                          {med.frequency || '1-0-1'}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-black">
                          {med.duration || '5 days'}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">
                          {med.instructions || 'After food'}
                          {med.special_instructions && (
                            <span className="block text-[11px] font-medium text-slate-700 italic">
                              {med.special_instructions}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Advice to Patient */}
          {consultation.advice && (
            <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/50 print:bg-transparent print:border-slate-300 text-xs">
              <span className="text-[10px] uppercase font-black text-slate-600 block">
                Advice &amp; Instructions to Patient
              </span>
              <p className="font-bold text-black mt-1 leading-relaxed whitespace-pre-line">
                {consultation.advice}
              </p>
            </div>
          )}

          {/* Follow-up Note */}
          {followUp && followUp.enabled && (
            <div className="bg-teal-50/60 border border-teal-300 rounded-xl p-3 text-xs flex items-center justify-between print:bg-transparent print:border-slate-400">
              <div>
                <span className="text-[10px] uppercase font-black text-[#087E80] print:text-black block">
                  Recommended Follow-up Visit
                </span>
                <span className="font-black text-sm text-black">
                  Next Review: {followUp.date ? new Date(followUp.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : `After ${followUp.period_days || 7} days`}
                </span>
                {followUp.instructions && (
                  <p className="text-[11px] font-semibold text-slate-700 mt-0.5">
                    Note: {followUp.instructions}
                  </p>
                )}
              </div>
              <Calendar className="w-5 h-5 text-[#087E80] print:hidden" />
            </div>
          )}

          {/* Doctor Signature & Legal Stamp Footer */}
          <div className="pt-8 flex items-end justify-between border-t border-slate-300 text-xs">
            <div className="text-[10px] text-slate-600 max-w-xs leading-tight">
              <p>Generated via Goclinicbox Electronic Medical Records (EMR).</p>
              <p>Valid digital prescription under National Medical Commission guidelines.</p>
            </div>

            <div className="text-right">
              <div className="inline-block border-b border-slate-900 pb-1 w-44 text-center">
                <span className="font-script text-base text-slate-800 font-bold italic block">
                  {consultation.doctor_name || doctor?.name}
                </span>
              </div>
              <div className="text-xs font-black text-black mt-1">
                {consultation.doctor_name || doctor?.name}
              </div>
              <div className="text-[10px] font-bold text-slate-700">
                Authorised Medical Practitioner
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer (hidden on print) */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between print:hidden">
          <div className="text-xs text-slate-600 font-medium hidden sm:block">
            <span>Prescription signed electronically. Ready for dispensing or pharmacy.</span>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 stroke-[2.5]" />
              <span>Print Rx</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white text-xs font-black rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
              <span>Finish &amp; Close Consultation</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

