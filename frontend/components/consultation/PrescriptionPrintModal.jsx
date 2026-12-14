'use client';

/**
 * Prescription preview and print (A4).
 *
 * The prescription is split into small blocks (patient strip, each clinical paragraph, the
 * medicines header, each medicine row, advice paragraphs, follow-up + signature). The blocks are
 * measured off-screen at the real print width, then packed into A4 pages, so the on-screen
 * preview shows exactly the pages that print. Nothing is clipped: a long prescription continues
 * on the next page with the letterhead, a running patient line and the medicines header repeated.
 *
 * Data comes from the saved record: a completed consultation is re-read from the server when the
 * dialog opens, and the doctor (letterhead, qualifications) is read with getDoctorById(), because
 * list endpoints never carry images.
 */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, CheckCircle2, Sparkles, Eye, EyeOff, Loader2, AlertTriangle } from 'lucide-react';
import { getConsultationById, getDoctorById } from '@/services/api';
import { formatAge } from '@/services/age';

const PX_PER_MM = 96 / 25.4;
const PX_PER_PT = 96 / 72;
const PAGE_W_MM = 210;
const PAGE_H_MM = 297;
const DEFAULT_LETTERHEAD = '/templates/dr_abhishek_letterhead.jpg';

// Area of each page that content may use, in mm from the page edges. The letterhead numbers follow
// the clinic's letterhead artwork (and the pre-printed pads made from it): the header rule ends about
// 56 mm from the top and the "Areas of special interest" footer band starts about 252 mm down.
const ZONES = {
  letterhead: { top: 58, bottom: 48, left: 11, right: 11 },
  standard: { top: 38, bottom: 13, left: 12, right: 12 },
};
const SAFETY_MM = 1.5; // slack for printer and font rounding
const PAGER_MM = 5; // "Page 1 of 2" strip, only on multi-page prescriptions

// Base font size (pt) per density. Every size inside the document is in em, so this one number scales it.
const DENSITY_PT = { comfortable: 10.25, normal: 9.5, compact: 8.6 };
const DENSITY_LABEL = { comfortable: 'Comfortable', normal: 'Normal', compact: 'Compact' };
const AUTO_ORDER = ['comfortable', 'normal', 'compact'];

const GAP_SECTION = 0.7; // em between sections
const GAP_TIGHT = 0.18; // em between pieces of one section

const VITALS = [
  ['weight', 'Wt', 'kg'],
  ['height', 'Ht', 'cm'],
  ['bmi', 'BMI', ''],
  ['temp', 'Temp', '°F'],
  ['pulse', 'Pulse', 'bpm'],
  ['spo2', 'SpO₂', '%'],
  ['bp', 'BP', 'mmHg'],
  ['resp_rate', 'RR', '/min'],
];

const clean = (v) => (v === null || v === undefined ? '' : String(v).trim());

// Long paragraphs are cut at sentence ends so no single block is taller than a page.
function chunkText(text, max = 900) {
  if (text.length <= max) return [text];
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
  const out = [];
  let cur = '';
  sentences.forEach((s) => {
    if (cur && (cur + s).length > max) {
      out.push(cur.trim());
      cur = '';
    }
    cur += s;
  });
  if (cur.trim()) out.push(cur.trim());
  return out.flatMap((c) => {
    if (c.length <= max * 1.5) return [c];
    const words = c.split(/\s+/);
    const parts = [];
    let p = '';
    words.forEach((w) => {
      if (p && (p + ' ' + w).length > max) {
        parts.push(p);
        p = '';
      }
      p = p ? `${p} ${w}` : w;
    });
    if (p) parts.push(p);
    return parts;
  });
}

const paragraphs = (text) =>
  clean(text)
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .flatMap((p) => chunkText(p));

const listLines = (text) =>
  clean(text)
    .split(/\n+/)
    .map((s) => s.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim())
    .filter(Boolean);

// The API returns naive UTC timestamps ("2026-12-11T08:00:00"); read them as UTC.
function parseServerDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  let s = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(s) && !/(Z|[+-]\d{2}:?\d{2})$/i.test(s)) s = `${s.replace(' ', 'T')}Z`;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

// A plain "YYYY-MM-DD" is a calendar date, not a UTC instant.
function parseCalendarDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean(value));
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return parseServerDate(value);
}

const fmtDate = (d) => (d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const fmtTime = (d) => (d ? d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : '');

const withUnit = (value, unit) => {
  const v = clean(value);
  if (!v || !unit || /[a-z%°/]/i.test(v)) return v;
  return unit === '%' || unit.startsWith('/') || unit.startsWith('°') ? `${v}${unit}` : `${v} ${unit}`;
};

const isTrue = (v) => v === true || v === 'true' || v === 1;

/* ------------------------------------------------------------------------------------------------ */
/* Blocks                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

function sectionBlocks(key, title, pieces, { tone = '', contGap = GAP_TIGHT } = {}) {
  return pieces.map((piece, i) => ({
    key: `${key}-${i}`,
    kind: key,
    gap: i === 0 ? GAP_SECTION : contGap,
    // A piece that starts a new page gets "<title> (continued)" above it.
    contTitle: i > 0 ? title : null,
    tone,
    node: (
      <div className={`rx-sec${tone ? ` rx-sec-${tone}` : ''}${i === 0 ? ' rx-sec-first' : ''}`}>
        {i === 0 && <div className="rx-label rx-sec-title">{title}</div>}
        {piece}
      </div>
    ),
  }));
}

function SectionContinued({ title, tone }) {
  return (
    <div className={`rx-sec${tone ? ` rx-sec-${tone} rx-sec-first` : ''}`} style={tone ? { paddingBottom: 0 } : undefined}>
      <div className="rx-label rx-sec-title">{title} (continued)</div>
    </div>
  );
}

function MedicinesHeader({ count, continued }) {
  return (
    <div>
      <div className="rx-rx-head">
        <span className="rx-rx-sym">℞</span>
        <span className="rx-rx-title">{continued ? 'Medicines (continued)' : 'Medicines'}</span>
        {!continued && count > 0 && (
          <span className="rx-rx-count">
            {count} {count === 1 ? 'item' : 'items'}
          </span>
        )}
      </div>
      {count > 0 && (
        <div className="rx-med-row rx-med-th">
          <div className="rx-med-no">#</div>
          <div>Medicine</div>
          <div>Dose</div>
          <div>Frequency</div>
          <div>Duration</div>
          <div>Instructions</div>
        </div>
      )}
    </div>
  );
}

function buildBlocks(rec, ctx) {
  const blocks = [];
  const { template, doctorInfo } = ctx;

  /* Patient strip + vitals */
  const vitals = rec.vitals || {};
  const vitalItems = VITALS.map(([k, label, unit]) => [label, withUnit(vitals[k], unit)]).filter(([, v]) => v);
  blocks.push({
    key: 'patient',
    kind: 'patient',
    gap: 0,
    node: (
      <div className="rx-patient">
        <div className="rx-pt-grid">
          <div>
            <div className="rx-label">Patient</div>
            <div className="rx-pt-name">{rec.patientName || '—'}</div>
            {rec.patientPhone && <div className="rx-pt-sub">Ph: {rec.patientPhone}</div>}
          </div>
          <div>
            <div className="rx-label">Age / Sex</div>
            <div className="rx-pt-val">{rec.ageGender || '—'}</div>
          </div>
          <div>
            <div className="rx-label">UHID</div>
            <div className="rx-pt-val rx-mono">{rec.patientUhid || '—'}</div>
          </div>
          <div className="rx-right">
            <div className="rx-label">Date</div>
            <div className="rx-pt-val">{rec.dateStr || '—'}</div>
            {rec.timeStr && <div className="rx-pt-sub">{rec.timeStr}</div>}
          </div>
        </div>
        {vitalItems.length > 0 && (
          <div className="rx-vitals">
            <span className="rx-chip">Vitals</span>
            {vitalItems.map(([label, value]) => (
              <span key={label}>
                <span className="rx-vk">{label}</span> <b>{value}</b>
              </span>
            ))}
          </div>
        )}
      </div>
    ),
  });

  /* Complaints + diagnosis */
  const complaints = paragraphs(rec.chief_complaints);
  const dx = rec.diagnosis || {};
  const dxPrimary = clean(dx.primary);
  const dxSecondary = (Array.isArray(dx.secondary) ? dx.secondary : clean(dx.secondary).split(','))
    .map(clean)
    .filter(Boolean);
  const dxNotes = paragraphs(dx.notes);
  const dxMain =
    dxPrimary || dxSecondary.length ? (
      <div>
        {dxPrimary && <div className="rx-dx-primary">{dxPrimary}</div>}
        {dxSecondary.length > 0 &&
          (dxPrimary ? (
            <div className="rx-dx-sec">
              <span className="rx-k">Also:</span> {dxSecondary.join(', ')}
            </div>
          ) : (
            <div className="rx-dx-primary">{dxSecondary.join(', ')}</div>
          ))}
      </div>
    ) : null;
  const dxPieces = [
    ...(dxMain ? [dxMain] : []),
    ...dxNotes.map((p, i) => (
      <div key={`n${i}`} className="rx-text">
        {i === 0 && <span className="rx-k">Notes: </span>}
        {p}
      </div>
    )),
  ];
  const complaintsLen = clean(rec.chief_complaints).length;
  const dxLen = dxPrimary.length + dxSecondary.join(', ').length + clean(dx.notes).length;
  const pairUp =
    complaints.length > 0 &&
    dxPieces.length > 0 &&
    complaints.length <= 3 &&
    complaintsLen <= 260 &&
    dxLen <= 260;

  if (pairUp) {
    blocks.push({
      key: 'clinical-pair',
      kind: 'clinical',
      gap: GAP_SECTION,
      node: (
        <div className="rx-pair">
          <div>
            <div className="rx-label rx-sec-title">Chief Complaints</div>
            {complaints.map((p, i) => (
              <div key={i} className="rx-text">
                {p}
              </div>
            ))}
          </div>
          <div>
            <div className="rx-label rx-sec-title">Diagnosis</div>
            {dxPieces.map((p, i) => (
              <React.Fragment key={i}>{p}</React.Fragment>
            ))}
          </div>
        </div>
      ),
    });
  } else {
    if (complaints.length) {
      blocks.push(
        ...sectionBlocks(
          'complaints',
          'Chief Complaints',
          complaints.map((p) => <div className="rx-text">{p}</div>)
        )
      );
    }
    if (dxPieces.length) blocks.push(...sectionBlocks('diagnosis', 'Diagnosis', dxPieces));
  }

  /* Examination */
  const ex = rec.examination || {};
  const exParts = [
    ['General', clean(ex.general)],
    ['Systemic', clean(ex.systemic)],
    ['Findings', clean(ex.clinical_findings)],
  ].filter(([, v]) => v);
  if (exParts.length) {
    const total = exParts.reduce((n, [, v]) => n + v.length, 0);
    const pieces =
      total <= 200
        ? [
            <div className="rx-text">
              {exParts.map(([k, v], i) => (
                <React.Fragment key={k}>
                  {i > 0 && <span className="rx-sep"> · </span>}
                  <span className="rx-k">{k}:</span> {v}
                </React.Fragment>
              ))}
            </div>,
          ]
        : exParts.flatMap(([k, v]) =>
            paragraphs(v).map((p, i) => (
              <div className="rx-text">
                {i === 0 && <span className="rx-k">{k}: </span>}
                {p}
              </div>
            ))
          );
    blocks.push(...sectionBlocks('examination', 'Examination', pieces));
  }

  /* Investigations */
  const inv = listLines(rec.investigations);
  if (inv.length) {
    const twoCols = inv.length >= 4 && inv.every((l) => l.length <= 46);
    const groups = [];
    const size = twoCols ? 10 : 1;
    for (let i = 0; i < inv.length; i += size) groups.push(inv.slice(i, i + size));
    const pieces = groups.flatMap((g) =>
      twoCols
        ? [
            <ul className="rx-list rx-cols-2">
              {g.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>,
          ]
        : g.flatMap((l) =>
            chunkText(l).map((c, i) => (
              <ul className="rx-list">
                <li className={i > 0 ? 'rx-li-cont' : ''}>{c}</li>
              </ul>
            ))
          )
    );
    blocks.push(...sectionBlocks('investigations', 'Investigations Advised', pieces, { contGap: 0.05 }));
  }

  /* Medicines */
  const meds = Array.isArray(rec.prescriptions) ? rec.prescriptions : [];
  blocks.push({
    key: 'rx-head',
    kind: 'rx-head',
    gap: GAP_SECTION + 0.1,
    keepWithNext: meds.length > 0,
    node: <MedicinesHeader count={meds.length} />,
  });
  if (!meds.length) {
    blocks.push({
      key: 'rx-empty',
      kind: 'rx-empty',
      gap: GAP_TIGHT,
      node: <div className="rx-empty">No medicines prescribed.</div>,
    });
  }
  meds.forEach((med, idx) => {
    const name = clean(med?.medicine_name || med?.name) || '—';
    const special = clean(med?.special_instructions);
    blocks.push({
      key: `med-${idx}`,
      kind: 'med',
      gap: 0,
      node: (
        <div className={`rx-med-row${idx % 2 === 1 ? ' rx-med-alt' : ''}`}>
          <div className="rx-med-no">{idx + 1}</div>
          <div className="rx-med-name">{name}</div>
          <div className="rx-med-val">{clean(med?.dosage) || '—'}</div>
          <div className="rx-med-freq">{clean(med?.frequency) || '—'}</div>
          <div className="rx-med-val">{clean(med?.duration) || '—'}</div>
          <div className="rx-med-ins">
            {clean(med?.instructions) || (special ? '' : '—')}
            {special && <div className="rx-med-note">{special}</div>}
          </div>
        </div>
      ),
    });
  });

  /* Advice */
  const advice = paragraphs(rec.advice);
  if (advice.length) {
    const bullets = advice.length > 1;
    blocks.push(
      ...sectionBlocks(
        'advice',
        'Advice',
        advice.map((p) =>
          bullets ? (
            <ul className="rx-list">
              <li>{p}</li>
            </ul>
          ) : (
            <div className="rx-text">{p}</div>
          )
        ),
        { tone: 'note', contGap: 0 }
      )
    );
  }

  /* Follow-up + signature / stamp space (always last, kept with the block before it) */
  const fu = rec.follow_up || {};
  const fuOn = isTrue(fu.enabled);
  const fuDate = fuOn ? parseCalendarDate(fu.date) : null;
  const fuDays = Number(fu.period_days) > 0 ? Number(fu.period_days) : null;
  let fuText = '';
  if (fuOn) {
    if (fuDate) fuText = `${fmtDate(fuDate)}${fuDays ? ` (after ${fuDays} ${fuDays === 1 ? 'day' : 'days'})` : ''}`;
    else if (fuDays) fuText = `After ${fuDays} ${fuDays === 1 ? 'day' : 'days'}`;
    else fuText = 'As advised';
  }
  const fuNote = clean(fu.instructions);
  blocks.push({
    key: 'closing',
    kind: 'closing',
    gap: GAP_SECTION,
    keepWithPrev: true,
    node: (
      <div className="rx-closing">
        <div>
          {fuOn && (
            <div className="rx-fu-box">
              <div className="rx-label rx-teal">Follow-up visit</div>
              <div className="rx-fu-date">{fuText}</div>
              {fuNote && <div className="rx-fu-note rx-text">{fuNote}</div>}
            </div>
          )}
        </div>
        <div className="rx-sign">
          {template === 'standard' ? (
            <>
              <div className="rx-sign-space" />
              <div className="rx-sign-line" />
              <div className="rx-sign-name">{doctorInfo.name || 'Doctor'}</div>
              {doctorInfo.credentials && <div className="rx-sign-meta">{doctorInfo.credentials}</div>}
              {doctorInfo.regNo && <div className="rx-sign-meta">Reg. No. {doctorInfo.regNo}</div>}
            </>
          ) : (
            // The letterhead footer carries the doctor's name; this keeps room above it to sign and stamp.
            <div className="rx-stamp-space" />
          )}
        </div>
      </div>
    ),
  });

  return blocks;
}

/* ------------------------------------------------------------------------------------------------ */
/* Pagination                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

function paginate(blocks, heights, { zoneH, pagerH, runningH, rxContH, secContH, emPx }) {
  const attempt = (reservePager) => {
    const avail = zoneH - (reservePager ? pagerH : 0);
    const pages = [];
    let cur = null;
    let overflow = false;
    const open = () => {
      cur = { items: [], used: pages.length ? runningH : 0 };
      pages.push(cur);
    };
    const add = (i) => {
      const b = blocks[i];
      if (b.kind === 'med' && cur.items.length === 0 && pages.length > 1) {
        cur.items.push({ type: 'rx-cont', cost: rxContH });
        cur.used += rxContH;
      } else if (b.contTitle && cur.items.length === 0 && pages.length > 1) {
        cur.items.push({ type: 'sec-cont', title: b.contTitle, tone: b.tone, cost: secContH });
        cur.used += secContH;
      }
      const cost = (cur.items.length ? b.gap * emPx : 0) + heights[i];
      cur.items.push({ type: 'block', index: i, cost });
      cur.used += cost;
      if (cur.used > avail + 0.5) overflow = true;
    };
    open();
    for (let i = 0; i < blocks.length; i += 1) {
      const b = blocks[i];
      const first = cur.items.length === 0;
      let need = (first ? 0 : b.gap * emPx) + heights[i];
      if (b.keepWithNext && i + 1 < blocks.length) need += blocks[i + 1].gap * emPx + heights[i + 1];
      if (!first && cur.used + need > avail) {
        let carried = null;
        if (b.keepWithPrev && cur.items.length > 1) {
          const last = cur.items[cur.items.length - 1];
          if (last.type === 'block' && blocks[last.index].kind !== 'patient') {
            cur.items.pop();
            cur.used -= last.cost;
            carried = last.index;
          }
        }
        open();
        if (carried !== null) add(carried);
      }
      add(i);
    }
    return { pages: pages.map((p) => p.items), overflow };
  };
  const single = attempt(false);
  return single.pages.length > 1 ? attempt(true) : single;
}

/* ------------------------------------------------------------------------------------------------ */
/* Styles (screen + print)                                                                          */
/* ------------------------------------------------------------------------------------------------ */

const RX_CSS = `
.rx-sheet { position: relative; width: ${PAGE_W_MM}mm; height: ${PAGE_H_MM}mm; background: #fff; overflow: hidden; transform-origin: top left; }
.rx-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: fill; pointer-events: none; user-select: none; }
.rx-zone { position: absolute; display: flex; flex-direction: column; }
.rx-flow { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.rx-block { display: flow-root; flex: 0 0 auto; }
.rx-block-closing { margin-top: auto !important; }
.rx-doc { font-family: Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a; line-height: 1.32; font-weight: 500; text-align: left; }
.rx-doc *, .rx-std-head *, .rx-std-foot * { box-sizing: border-box; }
.rx-label { font-size: .72em; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #64748b; line-height: 1.25; }
.rx-teal { color: #087E80; }
.rx-sec-title { margin-bottom: .12em; }
.rx-text { white-space: pre-line; overflow-wrap: anywhere; }
.rx-k { font-weight: 700; color: #334155; }
.rx-sep { color: #94a3b8; }
.rx-patient { border-bottom: 1px solid rgba(11, 59, 72, .3); padding-bottom: .45em; }
.rx-pt-grid { display: grid; grid-template-columns: minmax(0, 2.5fr) minmax(0, 1fr) minmax(0, 1.35fr) minmax(0, 1.15fr); column-gap: 1em; align-items: start; }
.rx-pt-name { font-size: 1.24em; font-weight: 800; color: #0B3B48; line-height: 1.2; overflow-wrap: anywhere; }
.rx-pt-val { font-weight: 700; overflow-wrap: anywhere; }
.rx-pt-sub { font-size: .86em; color: #475569; }
.rx-right { text-align: right; }
.rx-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .94em; color: #087E80; }
.rx-vitals { display: flex; flex-wrap: wrap; align-items: center; gap: .2em .95em; margin-top: .4em; padding-top: .35em; border-top: 1px dashed #cbd5e1; font-size: .94em; }
.rx-vitals b { font-weight: 700; }
.rx-vk { color: #475569; }
.rx-chip { font-size: .76em; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: #087E80; border: 1px solid #99d5d6; background: #f0fdfa; border-radius: 3px; padding: .05em .45em; }
.rx-pair { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 1.4em; }
.rx-dx-primary { font-size: 1.06em; font-weight: 700; color: #0B3B48; overflow-wrap: anywhere; }
.rx-dx-sec { color: #334155; overflow-wrap: anywhere; }
.rx-list { margin: 0; padding: 0; list-style: none; }
.rx-list li { position: relative; padding-left: .95em; overflow-wrap: anywhere; }
.rx-list li::before { content: '•'; position: absolute; left: .15em; color: #087E80; font-weight: 800; }
.rx-list li.rx-li-cont::before { content: ''; }
.rx-cols-2 { column-count: 2; column-gap: 1.6em; }
.rx-cols-2 li { break-inside: avoid; }
.rx-sec-note { border-left: 2.5px solid #087E80; background: #f0fdfa; padding: .1em .65em .2em; }
.rx-sec-note.rx-sec-first { padding-top: .35em; }
.rx-rx-head { display: flex; align-items: baseline; gap: .45em; border-bottom: 1.5px solid #087E80; padding-bottom: .12em; }
.rx-rx-sym { font-family: Georgia, 'Times New Roman', serif; font-size: 1.85em; font-weight: 700; color: #087E80; line-height: 1; }
.rx-rx-title { font-size: .86em; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: #0B3B48; }
.rx-rx-count { margin-left: auto; font-size: .8em; color: #64748b; font-weight: 600; }
.rx-med-row { display: grid; grid-template-columns: 1.4em minmax(0, 3.1fr) minmax(0, 1.25fr) minmax(0, 1.45fr) minmax(0, 1.15fr) minmax(0, 2.3fr); column-gap: .7em; padding: .32em .35em; border-bottom: 1px solid #e2e8f0; align-items: start; }
.rx-med-row > div { overflow-wrap: anywhere; min-width: 0; }
.rx-med-th { font-size: .72em; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; color: #0B3B48; background: #f0fdfa; padding-top: .4em; padding-bottom: .4em; border-bottom-color: #b6e0e0; }
.rx-med-th > div:first-child { font-size: 1em; }
/* Opaque-ish row backing keeps the letterhead watermark from running through medicine text. */
.rx-med-row:not(.rx-med-th) { background: rgba(255, 255, 255, .9); }
.rx-med-row.rx-med-alt { background: rgba(244, 247, 250, .95); }
.rx-med-no { color: #64748b; font-weight: 700; text-align: right; }
.rx-med-name { font-size: 1.07em; font-weight: 700; color: #0B3B48; line-height: 1.25; }
.rx-med-val { font-weight: 600; }
.rx-med-freq { font-weight: 700; color: #087E80; }
.rx-med-ins { color: #334155; }
.rx-med-note { margin-top: .1em; font-weight: 700; color: #9a3412; }
.rx-empty { font-style: italic; color: #64748b; padding: .3em 0; }
.rx-closing { display: grid; grid-template-columns: minmax(0, 1fr) 62mm; column-gap: 1.2em; align-items: end; }
.rx-fu-box { display: inline-block; max-width: 100%; border: 1px solid #99d5d6; background: #f0fdfa; border-radius: 4px; padding: .35em .65em .4em; }
.rx-fu-date { font-size: 1.05em; font-weight: 800; color: #0f172a; }
.rx-fu-note { color: #334155; }
.rx-sign { text-align: right; }
.rx-stamp-space { height: 17mm; }
.rx-sign-space { height: 13mm; }
.rx-sign-line { border-top: 1.5px solid #0B3B48; }
.rx-sign-name { font-weight: 800; color: #0B3B48; margin-top: .2em; }
.rx-sign-meta { font-size: .86em; color: #334155; }
.rx-running { display: flex; justify-content: space-between; align-items: baseline; gap: 1em; font-size: .86em; color: #334155; border-bottom: 1px solid #e2e8f0; padding-bottom: .3em; margin-bottom: .55em; }
.rx-running b { color: #0B3B48; font-weight: 800; }
.rx-pager { position: absolute; left: 0; right: 0; bottom: 0; height: ${PAGER_MM}mm; display: flex; align-items: flex-end; justify-content: flex-end; gap: .8em; font-size: 7.5pt; font-weight: 600; color: #64748b; font-family: Inter, system-ui, -apple-system, Arial, sans-serif; }
.rx-std-head { position: absolute; top: 9mm; left: 12mm; right: 12mm; height: 25.5mm; display: flex; justify-content: space-between; align-items: flex-start; gap: 6mm; border-bottom: 2px solid #0f172a; font-family: Inter, system-ui, -apple-system, Arial, sans-serif; color: #0f172a; text-align: left; }
.rx-std-brand { display: flex; gap: 3mm; min-width: 0; }
.rx-std-logo { width: 13mm; height: 13mm; border-radius: 9999px; object-fit: cover; border: 1px solid #fbbf24; flex: 0 0 auto; }
.rx-std-name { font-size: 17pt; font-weight: 800; letter-spacing: -.01em; line-height: 1.1; }
.rx-std-clinic { font-size: 9pt; font-weight: 700; color: #087E80; margin-top: .4mm; }
.rx-std-meta { font-size: 8pt; color: #334155; margin-top: .6mm; }
.rx-std-doc { flex: 0 0 auto; max-width: 70mm; border: 1px solid #5eadae; border-radius: 2mm; padding: 1.6mm 3mm; text-align: left; }
.rx-std-doc .rx-label { font-size: 6.5pt; }
.rx-std-docname { font-size: 10.5pt; font-weight: 800; }
.rx-std-docmeta { font-size: 8pt; color: #334155; }
.rx-std-foot { position: absolute; left: 12mm; right: 12mm; bottom: 5mm; display: flex; justify-content: space-between; gap: 6mm; border-top: 1px solid #cbd5e1; padding-top: 1.2mm; font-size: 6.8pt; color: #64748b; font-family: Inter, system-ui, -apple-system, Arial, sans-serif; }
.rx-pad-guide { position: absolute; left: 0; right: 0; border-top: 1.5px dashed rgba(8, 126, 128, .45); font: 600 8px ui-monospace, Menlo, monospace; color: #087E80; text-align: center; }
.rx-measure { position: fixed; left: -30000px; top: 0; visibility: hidden; pointer-events: none; }
.rx-frame { position: relative; flex: 0 0 auto; background: #fff; box-shadow: 0 6px 24px rgba(15, 23, 42, .18); }
.rx-sheet, .rx-sheet * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }

@media print {
  @page { size: A4 portrait; margin: 0; }
  html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; height: auto !important; min-height: 0 !important; overflow: visible !important; }
  body > *:not(#rx-modal-portal) { display: none !important; }
  #rx-modal-portal, #rx-modal-backdrop, #rx-modal-card, #rx-preview, #rx-pages {
    display: block !important; position: static !important; inset: auto !important; transform: none !important;
    width: auto !important; height: auto !important; min-height: 0 !important; max-width: none !important; max-height: none !important;
    overflow: visible !important; margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 0 !important;
    box-shadow: none !important; background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important;
  }
  .rx-no-print, .rx-measure { display: none !important; }
  .rx-frame { width: ${PAGE_W_MM}mm !important; height: ${PAGE_H_MM}mm !important; margin: 0 !important; box-shadow: none !important; overflow: hidden !important; break-inside: avoid; page-break-inside: avoid; break-after: page; page-break-after: always; }
  .rx-frame:last-child { break-after: auto; page-break-after: auto; }
  .rx-sheet { transform: none !important; }
}
`;

/* ------------------------------------------------------------------------------------------------ */
/* Component                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

export default function PrescriptionPrintModal({
  isOpen,
  onClose,
  consultation,
  patient,
  doctor,
  // Pass the id of a saved consultation to print the stored record (e.g. a completed one in the console)
  // instead of the `consultation` object. Completed records passed in are re-read the same way.
  savedConsultationId = null,
  // Short message shown in the toolbar (e.g. "Unsaved edits are not printed").
  notice = '',
  clinicInfo = {
    name: 'New Life Clinic by A & A',
    tagline: 'Care Today | Healthier Tomorrow',
    address: 'Soubhagya nagar, Bhubaneswar, Behind Mia by Tanishq',
    phone: '',
    email: 'contact@clinic.drabhishekanand.co.in',
  },
}) {
  const [mounted, setMounted] = useState(false);
  const [userTemplate, setUserTemplate] = useState(null); // null = pick automatically
  const [showLetterheadBg, setShowLetterheadBg] = useState(true);
  const [densityMode, setDensityMode] = useState('auto'); // 'auto' | 'normal' | 'compact'
  const [fetchedRecord, setFetchedRecord] = useState(null);
  const [recordStatus, setRecordStatus] = useState('idle'); // idle | loading | done | failed
  const [fetchedDoctor, setFetchedDoctor] = useState(null);
  const [doctorStatus, setDoctorStatus] = useState('idle');
  const [letterheadState, setLetterheadState] = useState({ src: null, status: 'idle' });
  const [measure, setMeasure] = useState(null);
  const [fontsVersion, setFontsVersion] = useState(0);
  const [scale, setScale] = useState(1);
  const previewRef = useRef(null);
  const measureRef = useRef(null);

  useEffect(() => {
    setMounted(true);
    return () => document.body.classList.remove('prescription-print-open');
  }, []);

  useEffect(() => {
    if (isOpen) document.body.classList.add('prescription-print-open');
    else document.body.classList.remove('prescription-print-open');
    if (isOpen) setUserTemplate(null);
  }, [isOpen]);

  /* ---- saved record ---- */
  const savedId =
    savedConsultationId ||
    (consultation?.status === 'completed' && consultation?.id && !String(consultation.id).startsWith('CNS-DRAFT')
      ? consultation.id
      : null);

  useEffect(() => {
    if (!isOpen || !savedId) {
      setFetchedRecord(null);
      setRecordStatus('done');
      return undefined;
    }
    let alive = true;
    setRecordStatus('loading');
    getConsultationById(savedId)
      .then((rec) => {
        if (!alive) return;
        setFetchedRecord(rec && rec.id ? rec : null);
        setRecordStatus(rec && rec.id ? 'done' : 'failed');
      })
      .catch(() => {
        if (!alive) return;
        setFetchedRecord(null);
        setRecordStatus('failed');
      });
    return () => {
      alive = false;
    };
  }, [isOpen, savedId]);

  const source = fetchedRecord && fetchedRecord.id === savedId ? fetchedRecord : consultation;

  /* ---- doctor (letterhead, qualifications) ---- */
  const doctorId = source?.doctor_id || consultation?.doctor_id || doctor?.id || null;

  useEffect(() => {
    if (!isOpen || !doctorId) {
      setFetchedDoctor(null);
      setDoctorStatus('done');
      return undefined;
    }
    let alive = true;
    setDoctorStatus('loading');
    getDoctorById(doctorId)
      .then((d) => {
        if (!alive) return;
        setFetchedDoctor(d && d.id ? d : null);
        setDoctorStatus('done');
      })
      .catch(() => {
        if (alive) setDoctorStatus('done');
      });
    return () => {
      alive = false;
    };
  }, [isOpen, doctorId]);

  // The doctor passed in is used only when it is the record's doctor (or carries no id).
  const doctorProp = doctor && (!doctor.id || !doctorId || doctor.id === doctorId) ? doctor : null;
  const doc = useMemo(
    () => ({ ...(doctorProp || {}), ...(fetchedDoctor && fetchedDoctor.id === doctorId ? fetchedDoctor : {}) }),
    [doctorProp, fetchedDoctor, doctorId]
  );

  const doctorName = clean(source?.doctor_name) || clean(doc.name);
  const customLetterhead = doc.letterhead_image || doc.letterheadImage || source?.doctor_letterhead_image || '';
  const isDefaultLetterheadDoctor =
    /abhishek/i.test(doctorName) || doc.id === 'DOC-108' || /abhishek/i.test(clean(doc.email));
  const letterheadSrc = customLetterhead || (isDefaultLetterheadDoctor ? DEFAULT_LETTERHEAD : '');
  const hasCustomLetterhead = Boolean(customLetterhead);
  const templateStyle =
    (userTemplate === 'letterhead' && letterheadSrc) || userTemplate === 'standard'
      ? userTemplate
      : letterheadSrc
      ? 'letterhead'
      : 'standard';

  // Load the letterhead image before printing is allowed.
  useEffect(() => {
    if (!isOpen || !letterheadSrc) {
      setLetterheadState({ src: letterheadSrc, status: 'done' });
      return undefined;
    }
    let alive = true;
    setLetterheadState({ src: letterheadSrc, status: 'loading' });
    const img = new Image();
    const finish = (status) => alive && setLetterheadState({ src: letterheadSrc, status });
    img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => finish('done'));
    img.onerror = () => finish('failed');
    img.src = letterheadSrc;
    return () => {
      alive = false;
    };
  }, [isOpen, letterheadSrc]);

  /* ---- record shown on the page ---- */
  const rec = useMemo(() => {
    if (!source) return null;
    const age = clean(source.patient_age ?? patient?.age);
    // Months belong to whichever record supplied the age.
    const ageMonths = source.patient_age != null ? source.patient_age_months : patient?.ageMonths;
    const gender = clean(source.patient_gender) || clean(patient?.gender);
    const when = parseServerDate(source.created_at);
    return {
      ...source,
      patientName: clean(source.patient_name) || clean(patient?.name),
      patientUhid: clean(source.patient_uhid) || clean(source.patient_id) || clean(patient?.id),
      patientPhone: clean(source.patient_phone) || clean(patient?.mobile) || clean(patient?.phone),
      ageGender: [ageMonths != null || Number(age) ? formatAge(age, ageMonths, 'Yrs') : '', gender].filter(Boolean).join(' / '),
      dateStr: fmtDate(when),
      timeStr: fmtTime(when),
    };
  }, [source, patient]);

  const doctorInfo = useMemo(() => {
    const quals = clean(doc.qualifications || doc.degree);
    const spec = clean(doc.specialization);
    return {
      name: doctorName,
      credentials: [quals, spec].filter(Boolean).join(' · '),
      quals,
      spec,
      regNo: clean(doc.registration_number || doc.registrationNumber || doc.reg_no),
    };
  }, [doc, doctorName]);

  const blocks = useMemo(
    () => (rec ? buildBlocks(rec, { template: templateStyle, doctorInfo }) : []),
    [rec, templateStyle, doctorInfo]
  );

  const zone = ZONES[templateStyle];
  const zoneWmm = PAGE_W_MM - zone.left - zone.right;

  const runningHead = (pageNo, pageCount) => (
    <div className="rx-running">
      <span>
        <b>{rec?.patientName || '—'}</b>
        {rec?.patientUhid ? ` · ${rec.patientUhid}` : ''}
        {rec?.dateStr ? ` · ${rec.dateStr}` : ''}
      </span>
      <span>
        Page {pageNo} of {pageCount}
      </span>
    </div>
  );

  /* ---- measure blocks and lay out pages ---- */
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined' || !document.fonts?.ready) return;
    let alive = true;
    document.fonts.ready.then(() => alive && setFontsVersion((v) => v + 1));
    return () => {
      alive = false;
    };
  }, [isOpen]);

  useLayoutEffect(() => {
    if (!isOpen || !mounted || !measureRef.current || !blocks.length) return;
    const root = measureRef.current;
    const result = {};
    const zoneH = (PAGE_H_MM - zone.top - zone.bottom - SAFETY_MM) * PX_PER_MM;
    Object.keys(DENSITY_PT).forEach((dk) => {
      const box = root.querySelector(`[data-density="${dk}"]`);
      if (!box) return;
      const h = (sel) => {
        const el = box.querySelector(sel);
        return el ? el.getBoundingClientRect().height : 0;
      };
      const heights = blocks.map((_, i) => h(`[data-m="${i}"]`));
      result[dk] = paginate(blocks, heights, {
        zoneH,
        // Letterhead pages carry "Page x of n" inside the content area; the standard layout has a footer for it.
        pagerH: templateStyle === 'letterhead' ? PAGER_MM * PX_PER_MM : 0,
        runningH: h('[data-m="running"]'),
        rxContH: h('[data-m="rx-cont"]'),
        secContH: h('[data-m="sec-cont"]'),
        emPx: DENSITY_PT[dk] * PX_PER_PT,
      });
    });
    setMeasure({ blocks, template: templateStyle, result });
  }, [isOpen, mounted, blocks, templateStyle, zone, fontsVersion]);

  const layout = useMemo(() => {
    if (!measure || measure.blocks !== blocks || measure.template !== templateStyle) return null;
    let density = densityMode;
    if (densityMode === 'auto') {
      density = AUTO_ORDER.find((d) => measure.result[d]?.pages.length === 1) || 'normal';
    }
    const r = measure.result[density];
    return r ? { density, pages: r.pages, overflow: r.overflow } : null;
  }, [measure, blocks, templateStyle, densityMode]);

  /* ---- fit pages to the preview width ---- */
  useEffect(() => {
    if (!isOpen || !previewRef.current || typeof ResizeObserver === 'undefined') return undefined;
    const el = previewRef.current;
    const update = () => {
      const avail = el.clientWidth - 24;
      setScale(Math.max(0.3, Math.min(1, avail / (PAGE_W_MM * PX_PER_MM))));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen, mounted]);

  /* ---- print ---- */
  const loading =
    recordStatus === 'loading' ||
    doctorStatus === 'loading' ||
    (templateStyle === 'letterhead' &&
      showLetterheadBg &&
      (letterheadState.src !== letterheadSrc || letterheadState.status === 'loading')) ||
    !layout;
  const ready = !loading;

  const handlePrint = useCallback(() => {
    if (!ready) return;
    document.body.classList.add('prescription-print-open');
    window.print();
  }, [ready]);

  const printRef = useRef(handlePrint);
  printRef.current = handlePrint;

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
      if ((e.metaKey || e.ctrlKey) && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        printRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !consultation || !mounted || !rec) return null;

  const pageCount = layout?.pages.length || 0;
  const fontPt = DENSITY_PT[layout?.density || 'normal'];
  const multi = pageCount > 1;
  const zoneStyle = {
    top: `${zone.top}mm`,
    bottom: `${zone.bottom}mm`,
    left: `${zone.left}mm`,
    right: `${zone.right}mm`,
    fontSize: `${fontPt}pt`,
  };
  const pageWpx = PAGE_W_MM * PX_PER_MM;
  const pageHpx = PAGE_H_MM * PX_PER_MM;
  const letterheadBadge =
    templateStyle === 'letterhead'
      ? hasCustomLetterhead
        ? `${doctorName || 'Doctor'} letterhead`
        : 'Default clinic letterhead'
      : 'Standard clinic layout';

  const renderPage = (items, pageIdx) => {
    const last = pageIdx === pageCount - 1;
    return (
      <div
        key={pageIdx}
        className="rx-frame"
        style={{ width: `${pageWpx * scale}px`, height: `${pageHpx * scale}px` }}
      >
        <div className="rx-sheet" style={{ transform: `scale(${scale})` }}>
          {templateStyle === 'letterhead' &&
            (showLetterheadBg ? (
              <img className="rx-bg" src={letterheadSrc} alt="" draggable={false} />
            ) : (
              <div className="rx-no-print" aria-hidden>
                <div className="rx-pad-guide" style={{ top: `${zone.top - 1}mm` }}>
                  pre-printed header above
                </div>
                <div className="rx-pad-guide" style={{ bottom: `${zone.bottom - 1}mm` }}>
                  pre-printed footer below
                </div>
              </div>
            ))}

          {templateStyle === 'standard' && (
            <>
              <div className="rx-std-head">
                <div className="rx-std-brand">
                  <img src="/logo.png" alt="" className="rx-std-logo" />
                  <div style={{ minWidth: 0 }}>
                    <div className="rx-std-name">{clinicInfo.name}</div>
                    {clinicInfo.tagline && <div className="rx-std-clinic">{clinicInfo.tagline}</div>}
                    {clinicInfo.address && <div className="rx-std-meta">{clinicInfo.address}</div>}
                    {(clinicInfo.phone || clinicInfo.email) && (
                      <div className="rx-std-meta">
                        {[clinicInfo.phone && `Ph: ${clinicInfo.phone}`, clinicInfo.email].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
                <div className="rx-std-doc">
                  <div className="rx-label">Consulting Doctor</div>
                  <div className="rx-std-docname">{doctorInfo.name || '—'}</div>
                  {doctorInfo.credentials && <div className="rx-std-docmeta">{doctorInfo.credentials}</div>}
                  {doctorInfo.regNo && <div className="rx-std-docmeta">Reg. No. {doctorInfo.regNo}</div>}
                </div>
              </div>
              <div className="rx-std-foot">
                <span>Generated via Goclinicbox Electronic Medical Records (EMR).</span>
                {multi && (
                  <span>
                    Page {pageIdx + 1} of {pageCount}
                    {!last ? ' · continued overleaf' : ''}
                  </span>
                )}
              </div>
            </>
          )}

          <div className="rx-zone rx-doc" style={zoneStyle}>
            {pageIdx > 0 && <div className="rx-block">{runningHead(pageIdx + 1, pageCount)}</div>}
            <div className="rx-flow" style={multi && templateStyle === 'letterhead' ? { paddingBottom: `${PAGER_MM}mm` } : undefined}>
              {items.map((it, k) => {
                if (it.type === 'sec-cont') {
                  return (
                    <div key="sec-cont" className="rx-block">
                      <SectionContinued title={it.title} tone={it.tone} />
                    </div>
                  );
                }
                if (it.type === 'rx-cont') {
                  return (
                    <div key="rx-cont" className="rx-block">
                      <MedicinesHeader count={1} continued />
                    </div>
                  );
                }
                const b = blocks[it.index];
                const closing = b.kind === 'closing';
                const gapEm = k === 0 ? 0 : b.gap;
                return (
                  <div
                    key={b.key}
                    className={`rx-block${closing ? ' rx-block-closing' : ''}`}
                    style={closing ? { paddingTop: `${gapEm}em` } : { marginTop: `${gapEm}em` }}
                  >
                    {b.node}
                  </div>
                );
              })}
            </div>
            {multi && templateStyle === 'letterhead' && (
              <div className="rx-pager">
                {!last && <span>Continued on next page</span>}
                <span>
                  Page {pageIdx + 1} of {pageCount}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const toolbarBtn = 'px-2.5 py-1 rounded-md transition-colors cursor-pointer';
  const segOn = 'bg-[#087E80] text-white shadow-2xs';
  const segOff = 'text-slate-700 hover:text-black hover:bg-slate-100';

  const modalContent = (
    <div id="rx-modal-portal">
      <style dangerouslySetInnerHTML={{ __html: RX_CSS }} />

      {/* Off-screen copies used only to measure block heights at print size. */}
      <div ref={measureRef} className="rx-measure" aria-hidden>
        {Object.keys(DENSITY_PT).map((dk) => (
          <div key={dk} data-density={dk} className="rx-doc" style={{ width: `${zoneWmm}mm`, fontSize: `${DENSITY_PT[dk]}pt` }}>
            <div data-m="running" className="rx-block">
              {runningHead(2, 2)}
            </div>
            <div data-m="rx-cont" className="rx-block">
              <MedicinesHeader count={1} continued />
            </div>
            <div data-m="sec-cont" className="rx-block">
              <SectionContinued title="Advice" tone="note" />
            </div>
            {blocks.map((b, i) => (
              <div key={b.key} data-m={i} className="rx-block">
                {b.node}
              </div>
            ))}
          </div>
        ))}
      </div>

      <div
        id="rx-modal-backdrop"
        className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
        onClick={onClose}
      >
        <div
          id="rx-modal-card"
          className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-4xl max-h-[96vh] flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Toolbar (not printed) */}
          <div
            id="rx-modal-header"
            className="rx-no-print px-3.5 sm:px-5 py-3 bg-slate-100 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2.5 shrink-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-teal-100 border border-teal-300 flex items-center justify-center text-[#087E80] shrink-0 shadow-xs">
                <Printer className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-black text-black text-xs sm:text-sm truncate">Prescription</h3>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border ${
                      templateStyle === 'letterhead'
                        ? 'bg-teal-100 text-[#087E80] border-teal-300'
                        : 'bg-slate-200 text-slate-800 border-slate-300'
                    }`}
                  >
                    {templateStyle === 'letterhead' && <Sparkles className="w-3 h-3" />} {letterheadBadge}
                  </span>
                  {layout && (
                    <span className="text-[10px] font-bold text-slate-600">
                      {pageCount} {pageCount === 1 ? 'page' : 'pages'} · A4
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-bold text-slate-700 truncate">
                  {source?.id ? `#${source.id} · ` : ''}
                  {rec.patientName || 'Patient'}
                  {rec.patientUhid ? ` (${rec.patientUhid})` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-2 shrink-0">
              <div className="flex items-center bg-white border border-slate-300 rounded-lg p-0.5 shadow-2xs text-[11px] font-bold">
                <button
                  type="button"
                  disabled={!letterheadSrc}
                  onClick={() => setUserTemplate('letterhead')}
                  className={`${toolbarBtn} ${templateStyle === 'letterhead' ? segOn : segOff} disabled:opacity-40 disabled:cursor-not-allowed`}
                  title={letterheadSrc ? 'Print on the doctor letterhead' : 'No letterhead uploaded for this doctor'}
                >
                  Letterhead
                </button>
                <button
                  type="button"
                  onClick={() => setUserTemplate('standard')}
                  className={`${toolbarBtn} ${templateStyle === 'standard' ? segOn : segOff}`}
                  title="Standard clinic layout"
                >
                  Standard
                </button>
              </div>

              {templateStyle === 'letterhead' && (
                <button
                  type="button"
                  onClick={() => setShowLetterheadBg((v) => !v)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                    showLetterheadBg
                      ? 'bg-teal-50 text-teal-800 border-teal-300 hover:bg-teal-100'
                      : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                  }`}
                  title={
                    showLetterheadBg
                      ? 'Letterhead image printed (plain paper or PDF)'
                      : 'Letterhead image hidden (feed pre-printed pad paper)'
                  }
                >
                  {showLetterheadBg ? (
                    <>
                      <Eye className="w-3.5 h-3.5 text-teal-700" />
                      <span>Letterhead image: on</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5 text-amber-700" />
                      <span>Pre-printed pad</span>
                    </>
                  )}
                </button>
              )}

              <div className="flex items-center bg-white border border-slate-300 rounded-lg p-0.5 shadow-2xs text-[11px] font-bold">
                {['auto', 'normal', 'compact'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDensityMode(m)}
                    className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                      densityMode === m ? 'bg-slate-800 text-white shadow-2xs' : 'text-slate-600 hover:text-black hover:bg-slate-100'
                    }`}
                    title={
                      m === 'auto'
                        ? 'Largest text that fits one page; long prescriptions continue on more pages at normal size'
                        : `${DENSITY_LABEL[m]} text size`
                    }
                  >
                    {m === 'auto' ? `Auto${layout && densityMode === 'auto' ? ` · ${DENSITY_LABEL[layout.density]}` : ''}` : DENSITY_LABEL[m]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handlePrint}
                disabled={!ready}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] disabled:opacity-60 disabled:cursor-wait text-white text-xs font-black rounded-lg shadow-xs transition-colors cursor-pointer"
                title="Print on A4 (Ctrl/Cmd + P)"
              >
                {ready ? <Printer className="w-3.5 h-3.5 stroke-[2.5]" /> : <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{ready ? 'Print' : 'Preparing…'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-1 text-slate-500 hover:text-black hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>

            {(notice || recordStatus === 'failed' || letterheadState.status === 'failed' || layout?.overflow) && (
              <div className="w-full flex flex-col gap-1">
                {notice && <p className="text-[11px] font-bold text-amber-900">{notice}</p>}
                {recordStatus === 'failed' && (
                  <p className="text-[11px] font-bold text-rose-800 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Couldn&apos;t reload the saved consultation; showing the data on screen.
                  </p>
                )}
                {letterheadState.status === 'failed' && templateStyle === 'letterhead' && showLetterheadBg && (
                  <p className="text-[11px] font-bold text-rose-800 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> The letterhead image could not be loaded.
                  </p>
                )}
                {layout?.overflow && (
                  <p className="text-[11px] font-bold text-rose-800 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> One section is taller than a page and may be cut off. Shorten it or use Compact.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Pages */}
          <div id="rx-preview" ref={previewRef} className="flex-1 min-h-0 overflow-auto bg-slate-200/70 p-3">
            <div id="rx-pages" className="flex flex-col items-center gap-4">
              {layout ? (
                layout.pages.map((items, i) => renderPage(items, i))
              ) : (
                <div className="rx-no-print py-24 flex items-center gap-2 text-xs font-bold text-slate-600">
                  <Loader2 className="w-4 h-4 animate-spin" /> Laying out the prescription…
                </div>
              )}
            </div>
          </div>

          {/* Footer (not printed) */}
          <div id="rx-modal-footer" className="rx-no-print px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
            <div className="text-xs text-slate-600 font-medium hidden sm:block">
              {loading
                ? 'Loading the saved record and letterhead…'
                : templateStyle === 'letterhead'
                ? showLetterheadBg
                  ? `✓ ${letterheadBadge} loaded. Print on plain A4 or save as PDF.`
                  : 'Pre-printed pad mode: only the prescription text is printed.'
                : 'Standard layout with space to sign and stamp.'}
            </div>
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={handlePrint}
                disabled={!ready}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] disabled:opacity-60 disabled:cursor-wait text-white text-xs font-black rounded-xl shadow-xs transition-colors cursor-pointer"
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
