'use client';

import React, { useEffect } from 'react';
import {
  X,
  MapPin,
  Phone,
  Mail,
  Calendar,
  Plus,
  MessageCircle,
  AlertTriangle,
  Activity,
  Heart,
  Stethoscope,
  ShieldCheck,
  FileText,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import Link from 'next/link';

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

export default function ClientDetailsDrawer() {
  const {
    selectedClientForDetails,
    setSelectedClientForDetails,
  } = useApp();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && selectedClientForDetails) {
        setSelectedClientForDetails(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedClientForDetails, setSelectedClientForDetails]);

  if (!selectedClientForDetails) return null;

  const patient = selectedClientForDetails;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={() => setSelectedClientForDetails(null)}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className="w-screen max-w-full sm:max-w-md sm:w-[500px] bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-[54px] px-5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
                <FileText className="w-3.5 h-3.5" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Patient Medical Record</h3>
            </div>
            <button
              onClick={() => setSelectedClientForDetails(null)}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-800">
            {/* Identity Card */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex items-start gap-3">
              <div
                className={`w-12 h-12 rounded-full ${
                  patient.avatarBg || 'bg-teal-600'
                } text-white flex items-center justify-center font-bold text-base shadow-xs shrink-0`}
              >
                {patient.avatar}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 text-sm truncate">
                    {patient.name}
                  </h4>
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-teal-50 text-[#087E80] border border-teal-200">
                    {patient.type || 'OPD'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 font-mono mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold text-slate-700">{patient.id}</span>
                  <span>·</span>
                  <span>{patient.age ? `${patient.age} Yrs` : 'Adult'}</span>
                  {patient.dob && (
                    <>
                      <span>·</span>
                      <span>DOB: {toDisplayDob(patient.dob)}</span>
                    </>
                  )}
                  <span>·</span>
                  <span>{patient.gender || 'Patient'}</span>
                  {patient.bloodGroup && (
                    <>
                      <span>·</span>
                      <span className="font-bold text-rose-600 bg-rose-50 px-1 rounded">{patient.bloodGroup}</span>
                    </>
                  )}
                  {(patient.weight || patient.vitals?.weight) && (
                    <>
                      <span>·</span>
                      <span className="font-semibold text-teal-700 bg-teal-50 px-1.5 rounded">{patient.weight || patient.vitals?.weight}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Contact Bar */}
            <div className="grid grid-cols-2 gap-2">
              <a
                href={`tel:${patient.mobile?.replace(/[^0-9]/g, '')}`}
                className="p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>Call Patient</span>
              </a>
              <a
                href={`https://wa.me/${patient.mobile?.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                <span>WhatsApp</span>
              </a>
            </div>

            {/* Clinical Alerts / Drug Allergies */}
            {patient.allergies && (
              <div className="bg-rose-50/70 border border-rose-200/80 rounded-xl p-3 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[11px] font-bold text-rose-800 uppercase tracking-wide">
                    Known Drug Allergies
                  </div>
                  <div className="text-xs text-rose-700 font-medium mt-0.5">
                    {patient.allergies}
                  </div>
                </div>
              </div>
            )}

            {/* Vitals Summary Card */}
            {(patient.vitals || patient.weight) && (
              <div className="border border-slate-200/80 rounded-xl p-3.5 bg-white space-y-2">
                <div className="flex items-center justify-between">
                  <h5 className="font-bold text-[11px] text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-teal-600" />
                    <span>Recent Vitals</span>
                  </h5>
                  <span className="text-[10px] text-slate-400">Recorded on {patient.lastServiceDate || 'Today'}</span>
                </div>
                <div className="grid grid-cols-4 gap-2 pt-1 text-center">
                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <div className="text-[10px] text-slate-400">BP</div>
                    <div className="text-xs font-bold text-slate-800 mt-0.5">{patient.vitals?.bp || '120/80'}</div>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <div className="text-[10px] text-slate-400">Pulse</div>
                    <div className="text-xs font-bold text-slate-800 mt-0.5">{patient.vitals?.pulse || '72 bpm'}</div>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <div className="text-[10px] text-slate-400">Weight</div>
                    <div className="text-xs font-bold text-teal-700 font-semibold mt-0.5">{patient.weight || patient.vitals?.weight || '—'}</div>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <div className="text-[10px] text-slate-400">BMI</div>
                    <div className="text-xs font-bold text-slate-800 mt-0.5">{patient.vitals?.bmi || '22.5'}</div>
                  </div>
                </div>
              </div>
            )}

            {/* Medical Diagnosis & Clinical History */}
            <div className="border border-slate-200/80 rounded-xl p-3.5 bg-white space-y-2.5">
              <h5 className="font-bold text-[11px] text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                <span>Consultation &amp; Diagnosis</span>
              </h5>
              
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-400 block">Attending Doctor</span>
                  <span className="font-semibold text-slate-800">
                    {patient.doctor || patient.lastServiceTeam || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Consultation Type</span>
                  <span className="font-semibold text-slate-800">
                    {patient.lastServiceType || 'Dermatology OPD'}
                  </span>
                </div>
              </div>

              {patient.diagnosis && (
                <div className="pt-1">
                  <span className="text-slate-400 block text-[11px]">Primary Diagnosis</span>
                  <p className="bg-teal-50/60 border border-teal-200/60 p-2.5 rounded-lg text-teal-900 font-medium text-xs mt-0.5">
                    {patient.diagnosis}
                  </p>
                </div>
              )}

              {patient.notes && (
                <div className="pt-1">
                  <span className="text-slate-400 block text-[11px]">Clinical Advice &amp; Rx Notes</span>
                  <p className="bg-slate-50 border border-slate-200 p-2.5 rounded-lg text-slate-700 text-xs mt-0.5 leading-relaxed">
                    {patient.notes}
                  </p>
                </div>
              )}
            </div>

            {/* Contact & Insurance Information */}
            <div className="border border-slate-200/80 rounded-xl p-3.5 bg-white space-y-2">
              <h5 className="font-bold text-[11px] text-slate-500 uppercase tracking-wider">
                Contact &amp; Insurance Details
              </h5>
              <div className="text-[11px]">
                <span className="text-slate-400 block">Phone</span>
                <span className="font-mono font-medium text-slate-800">
                  {patient.formattedMobile || patient.mobile}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Address</span>
                <span className="text-slate-800 font-medium text-xs">
                  {patient.address || '—'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 text-[11px]">
                <div>
                  <span className="text-slate-400 block">Insurance / TPA</span>
                  <span className="font-medium text-slate-800">{patient.insurance || 'Self Pay'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Emergency Contact</span>
                  <span className="font-medium text-slate-800 truncate block">{patient.emergencyContact || '—'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="border-t border-slate-100 bg-white px-5 py-3.5 flex items-center justify-between shrink-0">
            <button
              onClick={() => setSelectedClientForDetails(null)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition-colors"
            >
              Close
            </button>
            <div className="flex items-center gap-2">
              <Link
                href={`/clients/${encodeURIComponent(patient.id)}/edit`}
                onClick={() => setSelectedClientForDetails(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:text-[#087E80] hover:border-teal-200 hover:bg-teal-50/50 font-semibold text-xs transition-colors"
              >
                Edit Profile
              </Link>
              <Link
                href="/follow-ups"
                onClick={() => setSelectedClientForDetails(null)}
                className="px-3 py-1.5 rounded-lg border border-teal-200 text-[#087E80] hover:bg-teal-50 font-semibold text-xs transition-colors"
              >
                Schedule Follow-up
              </Link>
              <Link
                href="/appointments"
                onClick={() => setSelectedClientForDetails(null)}
                className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Book Appointment</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
