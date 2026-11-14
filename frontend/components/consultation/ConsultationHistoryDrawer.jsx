'use client';

import React, { useState } from 'react';
import {
  X,
  History,
  Calendar,
  Clock,
  User,
  Stethoscope,
  Pill,
  ChevronDown,
  ChevronUp,
  FileText,
  AlertCircle,
  Printer,
} from 'lucide-react';

export default function ConsultationHistoryDrawer({
  isOpen,
  onClose,
  history = [],
  patient,
  onSelectHistoricalPrescription,
  onPrintPrescription,
}) {
  const [expandedId, setExpandedId] = useState(null);

  if (!isOpen) return null;

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className="w-screen max-w-full sm:max-w-md md:max-w-lg bg-white shadow-2xl border-l border-slate-300 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-16 px-5 border-b border-slate-300 flex items-center justify-between shrink-0 bg-white">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
                <History className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div>
                <h3 className="font-black text-black text-sm">
                  Clinical Consultation History
                </h3>
                <p className="text-xs font-bold text-slate-800">
                  {patient?.name || 'Patient'} · {patient?.id || 'UHID-2026-XXXX'}
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-black hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5 stroke-[2.5]" />
            </button>
          </div>

          {/* History List */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 text-xs">
            {history.length === 0 ? (
              <div className="py-16 text-center text-slate-600 flex flex-col items-center justify-center gap-2">
                <FileText className="w-8 h-8 text-slate-400 stroke-[2]" />
                <p className="font-black text-black text-sm">No Previous Consultations</p>
                <p className="text-xs font-bold text-slate-700">
                  This is the patient&apos;s first recorded clinical visit in Goclinicbox EMR.
                </p>
              </div>
            ) : (
              history.map((record, index) => {
                const isExpanded = expandedId === record.id || (index === 0 && expandedId === null);
                const recordDate = record.created_at
                  ? new Date(record.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Previous Visit';

                const vitals = record.vitals || {};
                const diagnosis = record.diagnosis || {};
                const prescriptions = record.prescriptions || [];

                return (
                  <div
                    key={record.id}
                    className="border border-slate-300 rounded-xl overflow-hidden bg-white shadow-2xs hover:border-[#087E80] transition-all"
                  >
                    {/* Collapsible Card Header */}
                    <button
                      type="button"
                      onClick={() => toggleExpand(record.id)}
                      className="w-full px-4 py-3 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-left transition-colors cursor-pointer border-b border-slate-200"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-sm text-black">
                            {recordDate}
                          </span>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded border ${
                              record.status === 'completed'
                                ? 'bg-emerald-100 text-emerald-950 border-emerald-300'
                                : 'bg-amber-100 text-amber-950 border-amber-300'
                            }`}
                          >
                            {record.status === 'completed' ? 'Finalized' : 'Draft'}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-[#087E80] mt-0.5">
                          {record.doctor_name || 'Dr. Consultant'}
                        </div>
                      </div>

                      <div className="p-1 rounded text-slate-500">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 stroke-[2.5]" />
                        ) : (
                          <ChevronDown className="w-4 h-4 stroke-[2.5]" />
                        )}
                      </div>
                    </button>

                    {/* Card Content */}
                    {isExpanded && (
                      <div className="p-4 space-y-3 bg-white text-xs text-black">
                        {/* Chief Complaints */}
                        {record.chief_complaints && (
                          <div>
                            <span className="text-[10px] uppercase font-black text-slate-600 block">
                              Chief Complaints:
                            </span>
                            <p className="font-bold text-black mt-0.5 whitespace-pre-line bg-slate-50 p-2 rounded-lg border border-slate-200">
                              {record.chief_complaints}
                            </p>
                          </div>
                        )}

                        {/* Diagnosis */}
                        {diagnosis.primary && (
                          <div>
                            <span className="text-[10px] uppercase font-black text-slate-600 block">
                              Diagnosis:
                            </span>
                            <p className="font-black text-black text-xs sm:text-sm mt-0.5">
                              {diagnosis.primary}
                            </p>
                            {diagnosis.secondary && diagnosis.secondary.length > 0 && (
                              <p className="text-xs font-semibold text-slate-700 mt-0.5">
                                Secondary: {diagnosis.secondary.join(', ')}
                              </p>
                            )}
                          </div>
                        )}

                        {/* Vitals */}
                        {(vitals.bp || vitals.pulse || vitals.temp) && (
                          <div className="p-2.5 rounded-lg bg-teal-50/50 border border-teal-200 text-xs font-bold flex items-center gap-3 flex-wrap">
                            <span className="text-[10px] uppercase font-black text-[#087E80]">Vitals:</span>
                            {vitals.bp && <span>BP: {vitals.bp}</span>}
                            {vitals.pulse && <span>Pulse: {vitals.pulse} bpm</span>}
                            {vitals.temp && <span>Temp: {vitals.temp} °F</span>}
                            {vitals.spo2 && <span>SpO2: {vitals.spo2}%</span>}
                            {vitals.weight && <span>Weight: {vitals.weight}kg</span>}
                          </div>
                        )}

                        {/* Prescribed Medicines */}
                        {prescriptions.length > 0 && (
                          <div>
                            <span className="text-[10px] uppercase font-black text-slate-600 block mb-1">
                              Prescribed Medicines ({prescriptions.length}):
                            </span>
                            <div className="space-y-1.5">
                              {prescriptions.map((med, mIdx) => (
                                <div
                                  key={mIdx}
                                  className="p-2 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between text-xs font-bold"
                                >
                                  <div>
                                    <span className="font-black text-black">
                                      {med.medicine_name || med.name}
                                    </span>
                                    <span className="text-slate-600 block text-[11px] font-semibold">
                                      {med.dosage} · {med.frequency} · {med.duration} ({med.instructions})
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Advice */}
                        {record.advice && (
                          <div>
                            <span className="text-[10px] uppercase font-black text-slate-600 block">
                              Advice:
                            </span>
                            <p className="font-bold text-slate-800 mt-0.5 whitespace-pre-line">
                              {record.advice}
                            </p>
                          </div>
                        )}

                        {/* Print Prescription Button */}
                        {onPrintPrescription && (
                          <div className="pt-2 border-t border-slate-200 flex items-center justify-end">
                            <button
                              type="button"
                              onClick={() => onPrintPrescription(record)}
                              className="px-3 py-1.5 rounded-lg border border-teal-300 bg-teal-50 hover:bg-teal-100 text-[#087E80] text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                              title="Print prescription from this visit"
                            >
                              <Printer className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>Print Prescription</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="h-14 px-5 border-t border-slate-300 flex items-center justify-between shrink-0 bg-slate-50">
            <span className="text-xs font-bold text-slate-700">
              {history.length} historical records
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs font-bold cursor-pointer transition-colors shadow-2xs"
            >
              Close History
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

