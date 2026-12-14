'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Save,
  Loader2,
  FlaskConical,
  Droplet,
  Clock,
  AlertCircle,
  Tag,
  ShieldCheck,
  Building,
  FileText,
  Percent,
} from 'lucide-react';

const COMMON_CATEGORIES = [
  'Profiles & Health Packages',
  'Biochemistry & Metabolic',
  'Immunology & Endocrinology',
  'Microbiology & Cultures',
  'Serology & Infectious Diseases',
  'Hematology & Blood',
  'Coagulation & Hemostasis',
  'Flow Cytometry & Molecular',
];

const COMMON_SAMPLE_TYPES = [
  'Blood / Serum (Red / SST Tube)',
  'Serum (Gel / Red Top Tube)',
  'EDTA Whole Blood (Purple Top)',
  'Sodium Citrate Plasma (Blue Top)',
  'Urine (Clean Catch Midstream)',
  'Stool Specimen',
  'Blood Culture Bottle (Sterile Collection)',
  'Heparinized Whole Blood (Green Top)',
];

const COMMON_TAT = [
  'Same Day (4–6 Hours)',
  'Same Day (8–10 Hours)',
  'Next Day (24 Hours)',
  '48–72 Hours (Culture Incubation)',
  '3–5 Working Days',
];

export default function LabTestFormModal({
  isOpen,
  onClose,
  initialData = null,
  onSave,
  categories = [],
}) {
  const isEditing = Boolean(initialData && (initialData.id || initialData.test_code));

  const [form, setForm] = useState({
    test_code: '',
    test_name: '',
    category: 'Profiles & Health Packages',
    department: 'Pathology & Laboratory Medicine',
    sample_type: 'Blood / Serum (Red / SST Tube)',
    fasting_required: false,
    turnaround_time: 'Same Day (4–6 Hours)',
    mrp: '',
    price: '',
    description: '',
    preparation_instructions: '',
    reference_range: '',
    clinical_notes: '',
    is_active: true,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Sync state with initialData
  useEffect(() => {
    if (initialData) {
      setForm({
        test_code: initialData.test_code || '',
        test_name: initialData.test_name || '',
        category: initialData.category || 'Profiles & Health Packages',
        department: initialData.department || 'Pathology & Laboratory Medicine',
        sample_type: initialData.sample_type || 'Blood / Serum (Red / SST Tube)',
        fasting_required: Boolean(initialData.fasting_required),
        turnaround_time: initialData.turnaround_time || 'Same Day (4–6 Hours)',
        mrp: initialData.mrp !== undefined && initialData.mrp !== null ? String(initialData.mrp) : '',
        price: initialData.price !== undefined && initialData.price !== null ? String(initialData.price) : '',
        description: initialData.description || '',
        preparation_instructions: initialData.preparation_instructions || '',
        reference_range: initialData.reference_range || '',
        clinical_notes: initialData.clinical_notes || '',
        is_active: initialData.is_active !== undefined ? Boolean(initialData.is_active) : true,
      });
    } else {
      setForm({
        test_code: '',
        test_name: '',
        category: 'Profiles & Health Packages',
        department: 'Pathology & Laboratory Medicine',
        sample_type: 'Blood / Serum (Red / SST Tube)',
        fasting_required: false,
        turnaround_time: 'Same Day (4–6 Hours)',
        mrp: '',
        price: '',
        description: '',
        preparation_instructions: '',
        reference_range: '',
        clinical_notes: '',
        is_active: true,
      });
    }
    setError(null);
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  // Live discount calculation
  const mrpNum = parseFloat(form.mrp) || 0;
  const priceNum = parseFloat(form.price) || 0;
  const discountPercent = mrpNum > 0 && mrpNum > priceNum ? Math.round(((mrpNum - priceNum) / mrpNum) * 10000) / 100 : 0;
  const savings = mrpNum > priceNum ? mrpNum - priceNum : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!form.test_code.trim()) {
      setError('Test Code is required (e.g. PR105, IM0016).');
      return;
    }
    if (!form.test_name.trim()) {
      setError('Test Name is required.');
      return;
    }
    if (form.price === '' || isNaN(parseFloat(form.price)) || parseFloat(form.price) < 0) {
      setError('Please provide a valid Proposed Rate / Clinic Fee (greater than or equal to 0).');
      return;
    }

    try {
      setIsSubmitting(true);
      const payload = {
        test_code: form.test_code.trim().toUpperCase(),
        test_name: form.test_name.trim(),
        category: form.category.trim(),
        department: form.department.trim(),
        sample_type: form.sample_type.trim(),
        fasting_required: Boolean(form.fasting_required),
        turnaround_time: form.turnaround_time.trim(),
        mrp: mrpNum > 0 ? mrpNum : priceNum,
        price: priceNum,
        description: form.description ? form.description.trim() : null,
        preparation_instructions: form.preparation_instructions ? form.preparation_instructions.trim() : null,
        reference_range: form.reference_range ? form.reference_range.trim() : null,
        clinical_notes: form.clinical_notes ? form.clinical_notes.trim() : null,
        is_active: Boolean(form.is_active),
      };

      await onSave(payload, initialData?.id || initialData?.test_code);
      onClose();
    } catch (err) {
      console.error('Error saving lab test:', err);
      setError(err.message || 'Failed to save lab test.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-3xl rounded-2xl border border-slate-300 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0">
              <FlaskConical className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-black">
                {isEditing ? `Edit Lab Test: ${form.test_code}` : 'Add New Lab Test / Diagnostic'}
              </h2>
              <p className="text-xs font-bold text-slate-500">
                {isEditing
                  ? 'Update pricing, turnaround time, sample type, or clinical instructions.'
                  : 'Register a new diagnostic investigation into the clinic laboratory catalogue.'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl border border-slate-200 hover:bg-slate-200/60 flex items-center justify-center text-slate-500 hover:text-black transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5 text-slate-800">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-800 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: Basic Identifiers */}
          <div className="space-y-3">
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
              1. Basic Test Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1">
                  Test Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={isEditing}
                  value={form.test_code}
                  onChange={(e) => setForm({ ...form, test_code: e.target.value.toUpperCase() })}
                  placeholder="e.g. PR105, BI050"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-xs font-black text-black focus:outline-none focus:ring-2 focus:ring-teal-500 uppercase disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-extrabold text-slate-900 mb-1">
                  Test Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.test_name}
                  onChange={(e) => setForm({ ...form, test_name: e.target.value })}
                  placeholder="e.g. THYROID PROFILE TOTAL (T3, T4, TSH)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-black text-black focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1">
                  Category / Discipline <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                >
                  {COMMON_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1">
                  Department
                </label>
                <input
                  type="text"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  placeholder="e.g. Pathology & Laboratory Medicine"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Pricing Configuration */}
          <div className="space-y-3 pt-3 border-t border-slate-200">
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
              2. Pricing &amp; Rates (INR)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1">
                  Maximum Retail Price (MRP in ₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.mrp}
                  onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                  placeholder="e.g. 620.00"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-black text-black focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1">
                  Proposed Rate / Clinic Fee (₹) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  placeholder="e.g. 100.00"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-black text-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-teal-50/30"
                />
              </div>
            </div>

            {/* Live Discount Calculator Preview */}
            {mrpNum > 0 && priceNum > 0 && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs font-bold flex-wrap gap-2">
                <span className="text-slate-600">
                  Calculated Patient Savings: <strong className="text-emerald-700">₹{savings.toFixed(2)}</strong>
                </span>
                <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-lg font-black text-[11px] border border-emerald-200">
                  {discountPercent}% Discount Applied
                </span>
              </div>
            )}
          </div>

          {/* Section 3: Specimen & Testing Parameters */}
          <div className="space-y-3 pt-3 border-t border-slate-200">
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
              3. Specimen &amp; Clinical Parameters
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1">
                  Sample / Specimen Type
                </label>
                <select
                  value={form.sample_type}
                  onChange={(e) => setForm({ ...form, sample_type: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                >
                  {COMMON_SAMPLE_TYPES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1">
                  Turnaround Time (TAT)
                </label>
                <select
                  value={form.turnaround_time}
                  onChange={(e) => setForm({ ...form, turnaround_time: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                >
                  {COMMON_TAT.map((tat) => (
                    <option key={tat} value={tat}>
                      {tat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Fasting & Active Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between cursor-pointer hover:bg-slate-100 transition">
                <div>
                  <span className="text-xs font-black text-slate-900 block">Fasting Required</span>
                  <span className="text-[11px] font-bold text-slate-500">Requires 10-12 hrs fasting</span>
                </div>
                <input
                  type="checkbox"
                  checked={form.fasting_required}
                  onChange={(e) => setForm({ ...form, fasting_required: e.target.checked })}
                  className="w-5 h-5 rounded text-[#087E80] focus:ring-teal-500"
                />
              </label>

              <label className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between cursor-pointer hover:bg-slate-100 transition">
                <div>
                  <span className="text-xs font-black text-slate-900 block">Active Status</span>
                  <span className="text-[11px] font-bold text-slate-500">Visible for billing &amp; orders</span>
                </div>
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="w-5 h-5 rounded text-[#087E80] focus:ring-teal-500"
                />
              </label>
            </div>
          </div>

          {/* Section 4: Clinical Instructions & Reference Ranges */}
          <div className="space-y-3 pt-3 border-t border-slate-200">
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
              4. Instructions &amp; Diagnostic Details
            </h3>

            <div>
              <label className="block text-xs font-extrabold text-slate-900 mb-1">
                Patient Preparation Instructions
              </label>
              <textarea
                rows={2}
                value={form.preparation_instructions}
                onChange={(e) => setForm({ ...form, preparation_instructions: e.target.value })}
                placeholder="e.g. 10–12 hours overnight fasting required. Water intake is permitted."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-900 mb-1">
                Clinical Indication / Description
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="e.g. Screening and diagnosis of thyroid dysfunctions including hypothyroidism and hyperthyroidism."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-900 mb-1">
                Reference Ranges &amp; Normal Values (Optional)
              </label>
              <input
                type="text"
                value={form.reference_range}
                onChange={(e) => setForm({ ...form, reference_range: e.target.value })}
                placeholder="e.g. TSH: 0.35–4.94 µIU/mL, T3: 0.8–2.0 ng/mL, T4: 5.1–14.1 µg/dL"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-black hover:bg-slate-100 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-[#087E80] text-white text-xs font-black hover:bg-teal-700 transition cursor-pointer flex items-center gap-2 shadow-sm disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 stroke-[2.5]" />
                  <span>{isEditing ? 'Save Changes' : 'Create Lab Test'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

