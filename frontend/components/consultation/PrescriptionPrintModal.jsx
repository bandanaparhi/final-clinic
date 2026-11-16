'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  X,
  MapPin,
  Calendar,
  CheckCircle2,
  Sparkles,
  FileText,
  Eye,
  EyeOff,
  Stethoscope,
  ChevronDown,
} from 'lucide-react';

export default function PrescriptionPrintModal({
  isOpen,
  onClose,
  consultation,
  patient,
  doctor,
  clinicInfo = {
    name: 'New Life Clinic by A & A',
    tagline: 'Care Today | Healthier Tomorrow',
    address: 'Soubhagya nagar, Bhubaneswar, Behind Mia by Tanishq',
    phone: '+91 (800) 246-CLINIC / +91 98111 22334',
    email: 'contact@clinic.drabhishekanand.co.in',
    regNo: 'REG/OD/2026/08942',
  },
}) {
  // Determine if this consultation belongs to Dr. Abhishek Anand
  const doctorName = String(consultation?.doctor_name || doctor?.name || '').toLowerCase();
  const isAbhishekAnand =
    doctorName.includes('abhishek') ||
    doctorName.includes('anand') ||
    doctor?.id === 'DOC-108' ||
    doctor?.email?.toLowerCase().includes('abhishek') ||
    !consultation?.doctor_name; // Default to Dr. Abhishek Anand for clinic if not specified

  // Doctor unique custom letterhead resolution:
  // If doctor has a unique custom letterhead image uploaded, use it.
  // Otherwise, keep the default normal one (/templates/dr_abhishek_letterhead.jpg).
  const customLetterheadImage = doctor?.letterhead_image || doctor?.letterheadImage || consultation?.doctor_letterhead_image || null;
  const activeLetterheadSrc = customLetterheadImage || '/templates/dr_abhishek_letterhead.jpg';
  const hasCustomLetterhead = Boolean(customLetterheadImage);

  // Template Style: 'abhishek' (custom branded letterhead) or 'standard' (general clinic layout)
  const [templateStyle, setTemplateStyle] = useState('abhishek');

  // Letterhead Background Visibility (true = print with background image on plain paper/PDF; false = hide for pre-printed physical pad)
  const [showLetterheadBg, setShowLetterheadBg] = useState(true);

  // Density mode: 'normal' | 'compact'
  const [density, setDensity] = useState('normal');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (typeof document !== 'undefined') {
        document.body.classList.remove('prescription-print-open');
      }
    };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isOpen) {
      document.body.classList.add('prescription-print-open');
    } else {
      document.body.classList.remove('prescription-print-open');
    }
    return () => {
      document.body.classList.remove('prescription-print-open');
    };
  }, [isOpen]);

  useEffect(() => {
    if (isAbhishekAnand) {
      setTemplateStyle('abhishek');
    } else {
      setTemplateStyle('standard');
    }
  }, [isAbhishekAnand, consultation?.doctor_name, doctor?.name]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'p' && isOpen) {
        e.preventDefault();
        handlePrint();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !consultation || !mounted) return null;

  const vitals = consultation.vitals || {};
  const examination = consultation.examination || {};
  const investigations = consultation.investigations || '';
  const diagnosis = consultation.diagnosis || {};
  const prescriptions = consultation.prescriptions || [];
  const followUp = consultation.follow_up || {};

  const patientName = consultation.patient_name || patient?.name || 'Patient Name';
  const patientUhid = consultation.patient_uhid || patient?.id || 'UHID-2026-XXXX';
  const patientAge = consultation.patient_age || patient?.age;
  const patientGender = consultation.patient_gender || patient?.gender;
  const patientPhone = consultation.patient_phone || patient?.mobile || '';

  const ageGenderStr = [
    patientAge ? `${patientAge} Yrs` : null,
    patientGender || null,
  ]
    .filter(Boolean)
    .join(' / ') || '—';

  const hasVitals = Boolean(
    vitals.weight || vitals.height || vitals.bp || vitals.pulse || vitals.temp || vitals.spo2 || vitals.resp_rate
  );

  const hasExamination = Boolean(
    examination.general || examination.systemic || examination.clinical_findings
  );

  const isCompact = density === 'compact' || prescriptions.length > 5;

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

  const cnsTime = consultation.created_at
    ? new Date(consultation.created_at).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
    : new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

  // Bulletproof Prescription Print Handler
  const handlePrint = () => {
    if (typeof document !== 'undefined') {
      document.body.classList.add('prescription-print-open');
    }
    window.print();
  };

  const modalContent = (
    <div id="rx-modal-portal">
      {/* Isolated Prescription Print Stylesheet */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              @page {
                size: A4 portrait;
                margin: 0 !important;
              }
              *, *::before, *::after {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                box-sizing: border-box !important;
              }
              html, body {
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                width: 210mm !important;
                height: 297mm !important;
                min-height: 297mm !important;
                overflow: visible !important;
              }
              /* 1. HIDE ENTIRE BACKGROUND APPLICATION (Sidebar, Header, Main, Consultation Screen) */
              body > *:not(#rx-modal-portal) {
                display: none !important;
                visibility: hidden !important;
                height: 0 !important;
                max-height: 0 !important;
                overflow: hidden !important;
              }
              /* 2. ISOLATE PORTAL TO TOP-LEFT 210mm x 297mm */
              #rx-modal-portal {
                display: block !important;
                visibility: visible !important;
                position: absolute !important;
                top: 0 !important;
                left: 0 !important;
                width: 210mm !important;
                height: 297mm !important;
                min-height: 297mm !important;
                max-height: 297mm !important;
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                z-index: 9999999 !important;
                overflow: hidden !important;
              }
              #rx-modal-backdrop {
                display: block !important;
                visibility: visible !important;
                position: static !important;
                background: transparent !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                padding: 0 !important;
                margin: 0 !important;
                width: 210mm !important;
                height: 297mm !important;
                min-height: 297mm !important;
                max-height: 297mm !important;
                overflow: visible !important;
              }
              #rx-modal-card {
                display: block !important;
                visibility: visible !important;
                position: static !important;
                border: none !important;
                box-shadow: none !important;
                width: 210mm !important;
                height: 297mm !important;
                min-height: 297mm !important;
                max-height: 297mm !important;
                margin: 0 !important;
                padding: 0 !important;
                overflow: hidden !important;
                background: #ffffff !important;
              }
              #printable-prescription-wrapper {
                display: block !important;
                visibility: visible !important;
                position: relative !important;
                width: 210mm !important;
                height: 297mm !important;
                min-height: 297mm !important;
                max-height: 297mm !important;
                margin: 0 auto !important;
                padding: 0 !important;
                border: none !important;
                box-shadow: none !important;
                border-radius: 0 !important;
                overflow: hidden !important;
                background: #ffffff !important;
                page-break-inside: avoid !important;
                page-break-after: avoid !important;
              }
              /* 3. HIDE MODAL UI CONTROLS */
              #rx-modal-header,
              #rx-modal-footer,
              .print\\:hidden,
              button,
              header,
              aside,
              nav {
                display: none !important;
                visibility: hidden !important;
              }
            }
          `,
        }}
      />

      <div
        id="rx-modal-backdrop"
        className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto print:p-0 print:bg-white print:static"
        onClick={onClose}
      >
        <div
          id="rx-modal-card"
          className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-4xl max-h-[96vh] overflow-y-auto my-auto print:border-none print:shadow-none print:max-w-none print:w-full print:m-0 print:max-h-none"
          onClick={(e) => e.stopPropagation()}
        >
          {/* ===================================================================== */}
          {/* MODAL TOOLBAR (Hidden during print)                                   */}
          {/* ===================================================================== */}
          <div id="rx-modal-header" className="px-3.5 sm:px-5 py-3 bg-slate-100 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2.5 print:hidden">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-teal-100 border border-teal-300 flex items-center justify-center text-[#087E80] shrink-0 shadow-xs">
                <Printer className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-black text-xs sm:text-sm truncate">
                    Official Digital E-Prescription
                  </h3>
                  {templateStyle === 'abhishek' ? (
                    hasCustomLetterhead ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                        <Sparkles className="w-3 h-3 text-emerald-700" /> {doctor?.name || 'Doctor'} Unique Letterhead
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-teal-100 text-[#087E80] border border-teal-300">
                        <Sparkles className="w-3 h-3" /> Dr. Abhishek Anand Letterhead (Default)
                      </span>
                    )
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-800">
                      Standard Clinic Layout
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-bold text-slate-700 truncate">
                  Prescription #{consultation.id || 'CNS-NEW'} · {patientName} ({patientUhid})
                </p>
              </div>
            </div>

            {/* Customization & Controls */}
            <div className="flex items-center flex-wrap gap-2 shrink-0">
              {/* Template Switcher */}
              <div className="flex items-center bg-white border border-slate-300 rounded-lg p-0.5 shadow-2xs text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setTemplateStyle('abhishek')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    templateStyle === 'abhishek'
                      ? 'bg-[#087E80] text-white shadow-2xs'
                      : 'text-slate-700 hover:text-black hover:bg-slate-100'
                  }`}
                  title={hasCustomLetterhead ? `${doctor?.name || 'Doctor'} official letterhead pad template` : 'Official letterhead pad template'}
                >
                  {hasCustomLetterhead ? `${doctor?.name?.replace('Dr. ', '') || 'Doctor'} Pad (Custom)` : 'Doctor Letterhead Pad'}
                </button>
                <button
                  type="button"
                  onClick={() => setTemplateStyle('standard')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    templateStyle === 'standard'
                      ? 'bg-[#087E80] text-white shadow-2xs'
                      : 'text-slate-700 hover:text-black hover:bg-slate-100'
                  }`}
                  title="Standard multi-specialty clinic template"
                >
                  Standard Layout
                </button>
              </div>

              {/* Letterhead Background Toggle (for pad stationery vs white paper) */}
              {templateStyle === 'abhishek' && (
                <button
                  type="button"
                  onClick={() => setShowLetterheadBg(!showLetterheadBg)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                    showLetterheadBg
                      ? 'bg-teal-50 text-teal-800 border-teal-300 hover:bg-teal-100'
                      : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                  }`}
                  title={
                    showLetterheadBg
                      ? 'Background image active (for plain paper print or PDF export)'
                      : 'Background hidden (for feeding pre-printed clinic stationery into printer)'
                  }
                >
                  {showLetterheadBg ? (
                    <>
                      <Eye className="w-3.5 h-3.5 text-teal-700" />
                      <span>Letterhead Image: ON</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5 text-amber-700" />
                      <span>Pad Stationery Mode</span>
                    </>
                  )}
                </button>
              )}

              {/* Density Mode */}
              <div className="hidden sm:flex items-center bg-white border border-slate-300 rounded-lg p-0.5 shadow-2xs text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setDensity('normal')}
                  className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                    !isCompact
                      ? 'bg-slate-800 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-black hover:bg-slate-100'
                  }`}
                  title="Standard comfortable spacing"
                >
                  Normal
                </button>
                <button
                  type="button"
                  onClick={() => setDensity('compact')}
                  className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                    isCompact
                      ? 'bg-slate-800 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-black hover:bg-slate-100'
                  }`}
                  title="Compact typography for multi-drug prescriptions"
                >
                  Compact
                </button>
              </div>

              {/* Primary Print Action */}
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white text-xs font-black rounded-lg shadow-xs transition-colors cursor-pointer"
                title="Print prescription on A4 paper"
              >
                <Printer className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Print Prescription</span>
              </button>

              {/* Close Action */}
              <button
                type="button"
                onClick={onClose}
                className="p-1 text-slate-500 hover:text-black hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                title="Close modal"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>
          </div>

          {/* ===================================================================== */}
          {/* PRINTABLE PRESCRIPTION CONTAINER                                      */}
          {/* ===================================================================== */}
          <div className="p-3 sm:p-6 bg-slate-200/60 print:p-0 print:bg-white overflow-x-auto flex justify-center">
            {templateStyle === 'abhishek' ? (
              /* ================================================================= */
              /* 1. DR. ABHISHEK ANAND BRANDED LETTERHEAD TEMPLATE                 */
              /* ================================================================= */
              <div
                id="printable-prescription-wrapper"
                className="relative w-full max-w-[760px] aspect-[210/297] bg-white shadow-2xl rounded-sm overflow-hidden select-none print:shadow-none print:rounded-none print:w-[210mm] print:h-[297mm] print:max-h-[297mm] print:aspect-auto"
                style={{
                  WebkitPrintColorAdjust: 'exact',
                  printColorAdjust: 'exact',
                }}
              >
                {/* Background Image of the Official Doctor Letterhead */}
                {showLetterheadBg ? (
                  <img
                    src={activeLetterheadSrc}
                    alt={hasCustomLetterhead ? `${doctor?.name || 'Doctor'} Letterhead` : 'Official Clinic Doctor Letterhead'}
                    className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none z-0"
                    style={{
                      WebkitPrintColorAdjust: 'exact',
                      printColorAdjust: 'exact',
                      imageRendering: '-webkit-optimize-contrast',
                    }}
                  />
                ) : (
                  /* Physical Pre-Printed Stationery Guide (shows watermark faint borders in preview only) */
                  <div className="absolute inset-0 w-full h-full pointer-events-none z-0 border-2 border-dashed border-slate-300/60 print:border-none">
                    <div className="absolute top-[19.2%] left-0 right-0 border-b-2 border-dashed border-teal-500/40 text-[9px] font-mono text-teal-600 text-center print:hidden">
                      [ Top Pre-Printed Header Zone Ends Here ]
                    </div>
                    <div className="absolute bottom-[14.8%] left-0 right-0 border-t-2 border-dashed border-teal-500/40 text-[9px] font-mono text-teal-600 text-center print:hidden">
                      [ Bottom Pre-Printed Footer Zone Starts Here ]
                    </div>
                  </div>
                )}

                {/* =============================================================== */}
                {/* MIDDLE CONTENT ZONE: ALL DATA INSIDE THE TEMPLATE               */}
                {/* Coordinates: Top 20.0% -> Bottom 15.0%, Left 5.2%, Right 5.2%  */}
                {/* =============================================================== */}
                <div
                  className="absolute z-10 flex flex-col"
                  style={{
                    top: '20.0%',
                    bottom: '15.0%',
                    left: '5.2%',
                    right: '5.2%',
                  }}
                >
                  <div className={isCompact ? 'space-y-1.5' : 'space-y-2'}>
                    {/* Patient Information Strip */}
                    <div className="border-b border-[#0B3B48]/25 pb-1.5">
                      <div className="flex items-center justify-between gap-3 text-slate-900">
                        <div className="min-w-0">
                          <span className="text-[8.5px] uppercase font-bold text-slate-500 tracking-wider block">
                            Patient Name
                          </span>
                          <div className="flex items-baseline gap-2">
                            <span className="text-xs sm:text-sm font-black text-[#0B3B48] leading-tight truncate">
                              {patientName}
                            </span>
                            {patientPhone && (
                              <span className="text-[10px] text-slate-600 font-semibold hidden sm:inline">
                                · {patientPhone}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-center shrink-0">
                          <span className="text-[8.5px] uppercase font-bold text-slate-500 tracking-wider block">
                            Age / Gender
                          </span>
                          <span className="text-[11px] sm:text-xs font-bold text-slate-900 block">
                            {ageGenderStr}
                          </span>
                        </div>
                        <div className="text-center shrink-0">
                          <span className="text-[8.5px] uppercase font-bold text-slate-500 tracking-wider block">
                            UHID
                          </span>
                          <span className="text-[11px] sm:text-xs font-mono font-bold text-[#087E80] block">
                            {patientUhid}
                          </span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[8.5px] uppercase font-bold text-slate-500 tracking-wider block">
                            Date &amp; Time
                          </span>
                          <span className="text-[11px] sm:text-xs font-bold text-slate-900 block">
                            {cnsDate} {cnsTime && <span className="text-[9.5px] font-semibold text-slate-600 hidden sm:inline">{cnsTime}</span>}
                          </span>
                        </div>
                      </div>

                      {/* Pediatric Vitals Strip */}
                      {hasVitals && (
                        <div className="flex items-center gap-2 flex-wrap mt-1 pt-1 border-t border-dashed border-slate-200 text-[9.5px]">
                          <span className="text-[8px] font-black uppercase tracking-wider text-[#087E80] bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200">
                            Vitals
                          </span>
                          {vitals.weight && (
                            <span className="text-slate-800">
                              Weight: <strong className="font-black text-[#0B3B48]">{vitals.weight} kg</strong>
                            </span>
                          )}
                          {vitals.height && (
                            <span className="text-slate-800">
                              Height: <strong className="font-bold text-slate-900">{vitals.height} cm</strong>
                            </span>
                          )}
                          {vitals.bmi && (
                            <span className="text-slate-800">
                              BMI: <strong className="font-bold text-slate-900">{vitals.bmi}</strong>
                            </span>
                          )}
                          {vitals.temp && (
                            <span className="text-slate-800">
                              Temp: <strong className="font-bold text-slate-900">{vitals.temp} °F</strong>
                            </span>
                          )}
                          {vitals.pulse && (
                            <span className="text-slate-800">
                              Pulse: <strong className="font-bold text-slate-900">{vitals.pulse} bpm</strong>
                            </span>
                          )}
                          {vitals.spo2 && (
                            <span className="text-slate-800">
                              SpO2: <strong className="font-bold text-slate-900">{vitals.spo2}%</strong>
                            </span>
                          )}
                          {vitals.bp && (
                            <span className="text-slate-800">
                              BP: <strong className="font-bold text-slate-900">{vitals.bp} mmHg</strong>
                            </span>
                          )}
                          {vitals.resp_rate && (
                            <span className="text-slate-800">
                              RR: <strong className="font-bold text-slate-900">{vitals.resp_rate}/min</strong>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Chief Complaints & Clinical Diagnosis */}
                    {(consultation.chief_complaints || diagnosis.primary || (diagnosis.secondary && diagnosis.secondary.length > 0)) && (
                      <div className="grid grid-cols-12 gap-2 text-[10px] leading-snug">
                        {consultation.chief_complaints && (
                          <div className={diagnosis.primary ? 'col-span-6' : 'col-span-12'}>
                            <span className="text-[8px] uppercase font-black text-slate-500 tracking-wider block">
                              Chief Complaints
                            </span>
                            <p className="font-semibold text-slate-800 mt-0.5 whitespace-pre-line">
                              {consultation.chief_complaints}
                            </p>
                          </div>
                        )}
                        {diagnosis.primary && (
                          <div className={consultation.chief_complaints ? 'col-span-6' : 'col-span-12'}>
                            <span className="text-[8px] uppercase font-black text-slate-500 tracking-wider block">
                              Clinical Impression / Diagnosis
                            </span>
                            <p className="font-black text-[#0B3B48] mt-0.5">
                              {diagnosis.primary}
                              {diagnosis.secondary && diagnosis.secondary.length > 0 && (
                                <span className="font-normal text-slate-600 text-[9.5px] ml-1">
                                  ({diagnosis.secondary.join(', ')})
                                </span>
                              )}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Examination Findings & Investigations */}
                    {(hasExamination || investigations) && (
                      <div className="space-y-1 text-[9.5px] pt-1 border-t border-dashed border-slate-200">
                        {hasExamination && (
                          <div>
                            <span className="text-[8px] uppercase font-black text-slate-500 tracking-wider inline mr-1.5">
                              Examination Findings:
                            </span>
                            <span className="font-medium text-slate-800">
                              {[examination.general, examination.clinical_findings, examination.systemic].filter(Boolean).join(' · ')}
                            </span>
                          </div>
                        )}
                        {investigations && (
                          <div className="mt-0.5">
                            <span className="text-[8px] uppercase font-black text-[#087E80] tracking-wider block mb-0.5">
                              Investigations Advised:
                            </span>
                            <div className="font-bold text-slate-900 whitespace-pre-line pl-1 text-[9px] leading-relaxed">
                              {investigations}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* ℞ Prescription Medicines Table */}
                    <div className="pt-1">
                      <div className="flex items-center gap-1.5 mb-1 pb-0.5 border-b border-[#087E80]/40">
                        <span className="text-xl font-serif font-black text-[#087E80] leading-none">℞</span>
                        <span className="text-[9.5px] font-black uppercase tracking-wider text-[#0B3B48]">
                          Medicines Prescribed
                        </span>
                        {prescriptions.length > 0 && (
                          <span className="text-[9px] font-bold text-slate-500 ml-auto">
                            ({prescriptions.length} {prescriptions.length === 1 ? 'medicine' : 'medicines'})
                          </span>
                        )}
                      </div>

                      {prescriptions.length === 0 ? (
                        <p className="text-[10.5px] italic text-slate-500 py-1.5">
                          No oral or topical medicines prescribed.
                        </p>
                      ) : (
                        <div className="w-full">
                          <table className="w-full text-left border-collapse text-[9.5px]">
                            <thead>
                              <tr className="border-b border-[#0B3B48]/20 text-[#0B3B48] font-black uppercase text-[8px] tracking-wider bg-teal-50/60">
                                <th className="py-1 px-1.5 w-6 text-center">#</th>
                                <th className="py-1 px-1.5">Medicine &amp; Strength</th>
                                <th className="py-1 px-1.5 w-16">Dosage</th>
                                <th className="py-1 px-1.5 w-24">Frequency</th>
                                <th className="py-1 px-1.5 w-16">Duration</th>
                                <th className="py-1 px-1.5">Instructions / Notes</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {prescriptions.map((med, idx) => (
                                <tr key={idx} className="font-medium text-slate-900 hover:bg-slate-50/50">
                                  <td className="py-1 px-1.5 text-center font-bold text-slate-500 text-[9px]">
                                    {idx + 1}
                                  </td>
                                  <td className="py-1 px-1.5 font-black text-[#0B3B48] text-[10px]">
                                    {med.medicine_name || med.name}
                                  </td>
                                  <td className="py-1 px-1.5 font-bold">
                                    {med.dosage || '1 tab'}
                                  </td>
                                  <td className="py-1 px-1.5 font-bold text-[#087E80]">
                                    {med.frequency || '1-0-1'}
                                  </td>
                                  <td className="py-1 px-1.5 font-medium text-slate-800">
                                    {med.duration || '5 days'}
                                  </td>
                                  <td className="py-1 px-1.5 text-slate-700 italic">
                                    {med.instructions || 'After food'}
                                    {med.special_instructions && ` · ${med.special_instructions}`}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bottom Strip of Data Zone: Advice & Follow-up */}
                  {(consultation.advice || (followUp && followUp.enabled)) && (
                    <div className="mt-auto pt-1.5 border-t border-slate-200/80">
                      <div className="grid grid-cols-12 gap-2 text-[9.5px]">
                        {consultation.advice && (
                          <div className={followUp && followUp.enabled ? 'col-span-8' : 'col-span-12'}>
                            <span className="text-[8px] uppercase font-black text-slate-500 tracking-wider block">
                              Advice &amp; Instructions to Parents / Patient
                            </span>
                            <p className="text-slate-800 font-medium whitespace-pre-line leading-relaxed mt-0.5">
                              {consultation.advice}
                            </p>
                          </div>
                        )}
                        {followUp && followUp.enabled && (
                          <div className={consultation.advice ? 'col-span-4' : 'col-span-12'}>
                            <div className="bg-teal-50/80 border border-teal-200 rounded p-1.5">
                              <span className="text-[7.5px] uppercase font-black text-[#087E80] block">
                                Recommended Follow-up Visit
                              </span>
                              <span className="font-black text-slate-900 text-[10px] block mt-0.5">
                                {followUp.date
                                  ? new Date(followUp.date).toLocaleDateString('en-IN', {
                                      day: 'numeric',
                                      month: 'short',
                                      year: 'numeric',
                                    })
                                  : `Review after ${followUp.period_days || 7} days`}
                              </span>
                              {followUp.instructions && (
                                <span className="text-[8.5px] text-slate-600 italic block mt-0.5">
                                  {followUp.instructions}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* =============================================================== */}
                {/* DOCTOR MANUAL SIGNATURE UNDERLINE & DETAILS                     */}
                {/* When letterhead background is visible, the image already has   */}
                {/* the doctor credentials and single signature underline. When   */}
                {/* toggled off (stationery mode), render the 1 clean line + info. */}
                {/* =============================================================== */}
                {!showLetterheadBg && (
                  <div
                    className="absolute text-center pointer-events-none z-20"
                    style={{
                      right: '3.8%',
                      bottom: '8.8%',
                      width: '21%',
                    }}
                  >
                    {/* Single underline for doctor's manual physical signature */}
                    <div className="border-b-2 border-[#0B3B48] w-full mb-1"></div>
                    <div className="text-right">
                      <div className="text-xs font-black text-[#0B3B48] leading-tight">
                        {consultation.doctor_name || doctor?.name || 'Dr. Abhishek Anand'}
                      </div>
                      <div className="text-[9px] font-bold text-slate-700">
                        {doctor?.qualifications || doctor?.degree || 'MBBS, DrNB, FMAS'}
                      </div>
                      <div className="text-[8.5px] font-semibold text-[#087E80]">
                        {doctor?.specialization || 'Pediatric Surgery'}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* ================================================================= */
              /* 2. STANDARD CLINIC LAYOUT (Fallback for other doctors)            */
              /* ================================================================= */
              <div
                id="printable-prescription-wrapper"
                className="w-full max-w-[760px] bg-white shadow-2xl rounded-sm p-6 sm:p-8 text-black print:p-6 print:text-black space-y-4 print:shadow-none print:w-[210mm] print:h-[297mm]"
              >
                {/* Clinic Header */}
                <div className="border-b-2 border-slate-900 pb-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <img
                        src="/logo.png"
                        alt="Dr. Abhisek Anand Logo"
                        className="w-11 h-11 rounded-full object-cover shrink-0 border border-amber-400 shadow-2xs"
                      />
                      <div>
                        <h1 className="text-xl sm:text-2xl font-black text-black tracking-tight leading-tight">
                          Dr. Abhisek Anand
                        </h1>
                        <p className="text-xs font-bold text-[#087E80]">{clinicInfo.name} · Pediatric Surgery</p>
                      </div>
                    </div>
                    <p className="text-xs font-bold text-slate-800 mt-0.5">{clinicInfo.tagline}</p>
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
                      <div className="text-[10px] uppercase font-black text-slate-600">
                        Consulting Clinician
                      </div>
                      <div className="text-sm font-black text-black">
                        {consultation.doctor_name || doctor?.name || 'Dr. Abhishek Anand'}
                      </div>
                      <div className="text-xs font-bold text-[#087E80] print:text-black">
                        {doctor?.specialization || 'Pediatric Surgery'}
                      </div>
                      <div className="text-[10px] font-mono font-bold text-slate-700">
                        Reg No: {doctor?.reg_no || 'MCI-2018-84729'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Patient Details Matrix */}
                <div className="bg-slate-50 border border-slate-300 rounded-xl p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 print:bg-transparent print:border-slate-400 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-black text-slate-600 block">
                      Patient Name
                    </span>
                    <span className="font-black text-sm text-black">{patientName}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-black text-slate-600 block">
                      UHID / Patient ID
                    </span>
                    <span className="font-mono font-black text-black">{patientUhid}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-black text-slate-600 block">
                      Age / Gender
                    </span>
                    <span className="font-bold text-black">{ageGenderStr}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-black text-slate-600 block">
                      Date &amp; Time
                    </span>
                    <span className="font-bold text-black">{cnsDate} {cnsTime}</span>
                  </div>
                </div>

                {/* Vitals Summary Strip */}
                {hasVitals && (
                  <div className="border border-slate-200 rounded-lg p-2 bg-slate-50/50 print:bg-transparent print:border-slate-300 text-xs flex items-center gap-4 flex-wrap font-bold">
                    <span className="text-[10px] uppercase font-black text-slate-600">Vitals:</span>
                    {vitals.weight && (
                      <span>
                        Weight: <strong className="text-black font-black">{vitals.weight} kg</strong>
                      </span>
                    )}
                    {vitals.height && (
                      <span>
                        Height: <strong className="text-black font-black">{vitals.height} cm</strong>
                      </span>
                    )}
                    {vitals.bp && (
                      <span>
                        BP: <strong className="text-black font-black">{vitals.bp} mmHg</strong>
                      </span>
                    )}
                    {vitals.pulse && (
                      <span>
                        Pulse: <strong className="text-black font-black">{vitals.pulse} bpm</strong>
                      </span>
                    )}
                    {vitals.temp && (
                      <span>
                        Temp: <strong className="text-black font-black">{vitals.temp} °F</strong>
                      </span>
                    )}
                    {vitals.spo2 && (
                      <span>
                        SpO2: <strong className="text-black font-black">{vitals.spo2} %</strong>
                      </span>
                    )}
                    {vitals.bmi && (
                      <span>
                        BMI: <strong className="text-black font-black">{vitals.bmi}</strong>
                      </span>
                    )}
                  </div>
                )}

                {/* Clinical Complaints & Diagnosis */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {consultation.chief_complaints && (
                    <div className="border-l-3 border-[#087E80] pl-3 py-0.5">
                      <span className="text-[10px] uppercase font-black text-slate-600 block">
                        Chief Complaints
                      </span>
                      <p className="font-bold text-black mt-0.5 whitespace-pre-line">
                        {consultation.chief_complaints}
                      </p>
                    </div>
                  )}

                  {(diagnosis.primary || (diagnosis.secondary && diagnosis.secondary.length > 0)) && (
                    <div className="border-l-3 border-indigo-600 pl-3 py-0.5">
                      <span className="text-[10px] uppercase font-black text-slate-600 block">
                        Diagnosis
                      </span>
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

                {/* Examination & Investigations */}
                {(hasExamination || investigations) && (
                  <div className="space-y-1 text-xs border-t border-dashed border-slate-200 pt-2">
                    {hasExamination && (
                      <div>
                        <span className="text-[10px] uppercase font-black text-slate-600 inline mr-1.5">
                          Examination Findings:
                        </span>
                        <span className="font-semibold text-slate-900">
                          {[examination.general, examination.clinical_findings, examination.systemic].filter(Boolean).join(' · ')}
                        </span>
                      </div>
                    )}
                    {investigations && (
                      <div className="mt-1">
                        <span className="text-[10px] uppercase font-black text-[#087E80] tracking-wider block mb-0.5">
                          Investigations Advised:
                        </span>
                        <div className="font-bold text-slate-900 whitespace-pre-line pl-1 text-[9.5px] leading-relaxed">
                          {investigations}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ℞ Prescription Table */}
                <div className="pt-2">
                  <div className="flex items-center gap-2 mb-2 pb-1 border-b border-slate-300">
                    <span className="text-2xl font-serif font-black text-[#087E80] print:text-black">
                      ℞
                    </span>
                    <span className="font-black text-sm uppercase tracking-wider text-black">
                      Prescription (Medicines)
                    </span>
                  </div>

                  {prescriptions.length === 0 ? (
                    <p className="text-xs italic text-slate-500 py-2">No medicines prescribed.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[520px] sm:min-w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-300 text-black font-black uppercase text-[10px] tracking-wider bg-slate-100 print:bg-transparent">
                            <th className="py-1.5 px-2.5">#</th>
                            <th className="py-1.5 px-2.5">Medicine &amp; Strength</th>
                            <th className="py-1.5 px-2.5">Dosage</th>
                            <th className="py-1.5 px-2.5">Frequency</th>
                            <th className="py-1.5 px-2.5">Duration</th>
                            <th className="py-1.5 px-2.5">Instructions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {prescriptions.map((med, idx) => (
                            <tr key={idx} className="font-semibold text-black">
                              <td className="py-2 px-2.5 font-mono text-[11px] font-bold text-slate-600">
                                {idx + 1}
                              </td>
                              <td className="py-2 px-2.5 font-black text-black text-xs sm:text-sm">
                                {med.medicine_name || med.name}
                              </td>
                              <td className="py-2 px-2.5 font-bold text-black">
                                {med.dosage || '1 tab'}
                              </td>
                              <td className="py-2 px-2.5 font-bold text-black">
                                {med.frequency || '1-0-1'}
                              </td>
                              <td className="py-2 px-2.5 font-bold text-black">
                                {med.duration || '5 days'}
                              </td>
                              <td className="py-2 px-2.5 font-bold text-slate-900">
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
                  <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/50 print:bg-transparent print:border-slate-300 text-xs">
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
                  <div className="bg-teal-50/60 border border-teal-300 rounded-xl p-2.5 text-xs flex items-center justify-between print:bg-transparent print:border-slate-400">
                    <div>
                      <span className="text-[10px] uppercase font-black text-[#087E80] print:text-black block">
                        Recommended Follow-up Visit
                      </span>
                      <span className="font-black text-sm text-black">
                        Next Review:{' '}
                        {followUp.date
                          ? new Date(followUp.date).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : `After ${followUp.period_days || 7} days`}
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

                {/* Doctor Signature & Legal Stamp Footer (Single clean signature line) */}
                <div className="pt-6 flex items-end justify-between text-xs">
                  <div className="text-[10px] text-slate-600 max-w-xs leading-tight">
                    <p>Generated via Goclinicbox Electronic Medical Records (EMR).</p>
                    <p>Valid digital prescription under National Medical Commission guidelines.</p>
                  </div>

                  <div className="text-right">
                    {/* Single clean line with clearance for doctor's physical manual signature */}
                    <div className="inline-block border-b-2 border-slate-900 w-52 mb-1.5 h-14">
                      {/* Empty space reserved for manual physical signature with pen */}
                    </div>
                    <div className="text-xs font-black text-black">
                      {consultation.doctor_name || doctor?.name || 'Dr. Abhishek Anand'}
                    </div>
                    <div className="text-[11px] font-bold text-slate-800">
                      {doctor?.qualifications || doctor?.degree || 'MBBS, DrNB, FMAS'} · {doctor?.specialization || 'Pediatric Surgery'}
                    </div>
                    <div className="text-[10px] font-semibold text-slate-600">
                      {doctor?.reg_no ? `Reg No: ${doctor.reg_no}` : 'Reg No: MCI-2018-84729'} · Authorised Medical Practitioner
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ===================================================================== */}
          {/* MODAL FOOTER (Hidden during print)                                   */}
          {/* ===================================================================== */}
          <div id="rx-modal-footer" className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between print:hidden">
            <div className="text-xs text-slate-600 font-medium hidden sm:block">
              {templateStyle === 'abhishek' ? (
                <span className="text-[#087E80] font-bold">
                  {hasCustomLetterhead
                    ? `✓ Official unique letterhead loaded for ${doctor?.name || 'Doctor'}.`
                    : '✓ Official Dr. Abhishek Anand Pediatric Surgery letterhead loaded (Default).'}
                </span>
              ) : (
                <span>Prescription formatted with signature line for manual doctor signing.</span>
              )}
            </div>
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white text-xs font-black rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 stroke-[2.5]" />
                <span>Print Prescription</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 px-4 py-2 border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                <span>Finish &amp; Close</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
