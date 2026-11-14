'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Stethoscope,
  Save,
  Loader2,
  DollarSign,
  Clock,
  Tag,
  FileText,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Building,
  Plus,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { createClinicalService, updateClinicalService, createClinicalServiceCategory } from '@/services/api';

export default function ServiceFormModal({
  isOpen,
  onClose,
  initialData = null,
  onSaved,
  categories = [],
  onCategoryAdded,
}) {
  const isEdit = !!initialData?.id;

  const [formData, setFormData] = useState({
    name: '',
    service_code: '',
    category: 'Consultation',
    department: 'General',
    price: 500,
    additional_charges: 0,
    tax_percent: 18,
    duration_minutes: 30,
    description: '',
    detailed_description: '',
    is_active: true,
    availability: 'All Working Days',
    booking_available: true,
    applicable_patient_type: 'All Patients',
    preparation_instructions: '',
    post_procedure_instructions: '',
    clinical_notes: '',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [showNewCatInput, setShowNewCatInput] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [activeTab, setActiveTab] = useState('basic'); // 'basic', 'pricing', 'clinical'

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setFormData({
          name: initialData.name || '',
          service_code: initialData.service_code || initialData.code || initialData.id || '',
          category: initialData.category || 'Consultation',
          department: initialData.department || initialData.specialty || 'General',
          price: Number(initialData.price ?? 500),
          additional_charges: Number(initialData.additional_charges ?? 0),
          tax_percent: Number(initialData.tax_percent ?? 18),
          duration_minutes: Number(initialData.duration_minutes ?? 30),
          description: initialData.description || '',
          detailed_description: initialData.detailed_description || '',
          is_active: initialData.is_active !== false,
          availability: initialData.availability || 'All Working Days',
          booking_available: initialData.booking_available !== false,
          applicable_patient_type: initialData.applicable_patient_type || 'All Patients',
          preparation_instructions: initialData.preparation_instructions || '',
          post_procedure_instructions: initialData.post_procedure_instructions || '',
          clinical_notes: initialData.clinical_notes || '',
        });
      } else {
        setFormData({
          name: '',
          service_code: '',
          category: categories[0]?.name || 'Consultation',
          department: 'General',
          price: 500,
          additional_charges: 0,
          tax_percent: 18,
          duration_minutes: 30,
          description: '',
          detailed_description: '',
          is_active: true,
          availability: 'All Working Days',
          booking_available: true,
          applicable_patient_type: 'All Patients',
          preparation_instructions: '',
          post_procedure_instructions: '',
          clinical_notes: '',
        });
      }
      setError(null);
      setShowNewCatInput(false);
      setNewCatName('');
      setActiveTab('basic');
    }
  }, [isOpen, initialData, categories]);

  // Dynamic final price calculation
  const calculatedPricing = useMemo(() => {
    const base = Number(formData.price || 0);
    const add = Number(formData.additional_charges || 0);
    const sub = base + add;
    const gstRate = Number(formData.tax_percent || 0);
    const gstAmt = sub * (gstRate / 100);
    const total = sub + gstAmt;
    return {
      subtotal: sub,
      gstAmount: Math.round(gstAmt * 100) / 100,
      finalTotal: Math.round(total * 100) / 100,
    };
  }, [formData.price, formData.additional_charges, formData.tax_percent]);

  if (!isOpen) return null;

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleAddNewCategory = async () => {
    if (!newCatName.trim()) return;
    try {
      const res = await createClinicalServiceCategory({
        name: newCatName.trim(),
        description: `${newCatName.trim()} clinical services`,
      });
      if (onCategoryAdded) onCategoryAdded(res);
      setFormData((prev) => ({ ...prev, category: res.name }));
      setShowNewCatInput(false);
      setNewCatName('');
    } catch (err) {
      console.error('Error creating category:', err);
      // Fallback: still set it locally
      setFormData((prev) => ({ ...prev, category: newCatName.trim() }));
      setShowNewCatInput(false);
      setNewCatName('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setError('Please provide a Procedure or Service Name.');
      setActiveTab('basic');
      return;
    }
    if (formData.price === '' || isNaN(formData.price) || Number(formData.price) < 0) {
      setError('Please enter a valid non-negative consultation / procedure fee.');
      setActiveTab('pricing');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const payload = {
      name: formData.name.trim(),
      service_code: formData.service_code.trim() || undefined,
      category: formData.category,
      department: formData.department.trim() || 'General',
      duration_minutes: Number(formData.duration_minutes || 30),
      price: Number(formData.price),
      additional_charges: Number(formData.additional_charges || 0),
      tax_percent: Number(formData.tax_percent || 0),
      description: formData.description.trim() || undefined,
      detailed_description: formData.detailed_description.trim() || undefined,
      is_active: formData.is_active,
      availability: formData.availability,
      booking_available: formData.booking_available,
      applicable_patient_type: formData.applicable_patient_type,
      preparation_instructions: formData.preparation_instructions.trim() || undefined,
      post_procedure_instructions: formData.post_procedure_instructions.trim() || undefined,
      clinical_notes: formData.clinical_notes.trim() || undefined,
    };

    try {
      let savedService;
      if (isEdit) {
        savedService = await updateClinicalService(initialData.id, payload);
      } else {
        savedService = await createClinicalService(payload);
      }
      if (onSaved) onSaved(savedService, isEdit ? 'updated' : 'created');
      onClose();
    } catch (err) {
      console.error('Failed to save clinical service:', err);
      setError(err.message || 'Failed to save clinical service. Please check fields.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-teal-50/60 via-white to-slate-50 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200/80 flex items-center justify-center text-[#087E80]">
              <Stethoscope className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                {isEdit ? 'Edit Clinical Service / Procedure' : 'Add New Clinical Service / Procedure'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {isEdit
                  ? `Update protocol, pricing or status for ${initialData?.id || initialData?.name}`
                  : 'Register a new clinical treatment, procedure package or OPD consultation'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center border-b border-slate-200 bg-slate-50/70 px-5 text-xs font-semibold shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('basic')}
            className={`py-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'basic'
                ? 'border-[#087E80] text-[#087E80] bg-white font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Basic Info</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pricing')}
            className={`py-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'pricing'
                ? 'border-[#087E80] text-[#087E80] bg-white font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>Pricing &amp; Duration</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('clinical')}
            className={`py-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'clinical'
                ? 'border-[#087E80] text-[#087E80] bg-white font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Rules &amp; SOP Instructions</span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: BASIC INFORMATION */}
          {activeTab === 'basic' && (
            <div className="space-y-3.5 animate-in fade-in duration-150">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Procedure / Service Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    placeholder="e.g. PRP Hair Restoration Session"
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Service Code / ID
                  </label>
                  <input
                    type="text"
                    value={formData.service_code}
                    onChange={(e) => handleChange('service_code', e.target.value)}
                    placeholder={isEdit ? initialData?.id : 'Auto (e.g. SRV-109)'}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Category Selection */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Category <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowNewCatInput(!showNewCatInput)}
                      className="text-[11px] text-[#087E80] hover:underline font-medium flex items-center gap-0.5"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{showNewCatInput ? 'Select Existing' : 'New Category'}</span>
                    </button>
                  </div>

                  {showNewCatInput ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder="Type new category..."
                        className="flex-1 text-xs px-3 py-2 rounded-lg border border-teal-200 bg-teal-50/30 focus:outline-none focus:border-[#087E80]"
                      />
                      <button
                        type="button"
                        onClick={handleAddNewCategory}
                        className="px-2.5 py-2 text-xs font-semibold bg-[#087E80] text-white rounded-lg hover:bg-[#06696B]"
                      >
                        Add
                      </button>
                    </div>
                  ) : (
                    <select
                      value={formData.category}
                      onChange={(e) => handleChange('category', e.target.value)}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                    >
                      {categories.map((c) => (
                        <option key={c.id || c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                      {/* Fallback standard categories if list is empty */}
                      {categories.length === 0 && (
                        <>
                          <option value="Consultation">Consultation</option>
                          <option value="Diagnostic">Diagnostic</option>
                          <option value="Procedure">Procedure</option>
                          <option value="Cosmetology">Cosmetology</option>
                          <option value="Minor Surgery">Minor Surgery</option>
                          <option value="Dental">Dental</option>
                          <option value="Ophthalmology">Ophthalmology</option>
                          <option value="Physiotherapy">Physiotherapy</option>
                          <option value="Laboratory Tests">Laboratory Tests</option>
                        </>
                      )}
                    </select>
                  )}
                </div>

                {/* Department */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department / Specialty
                  </label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => handleChange('department', e.target.value)}
                    placeholder="e.g. Dermatology, Cardiology, OPD"
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Summary Description
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => handleChange('description', e.target.value)}
                  placeholder="One-line summary shown on cards and invoice receipts..."
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              {/* Detailed Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Detailed Clinical Description / Procedure Scope
                </label>
                <textarea
                  rows={2}
                  value={formData.detailed_description}
                  onChange={(e) => handleChange('detailed_description', e.target.value)}
                  placeholder="Comprehensive clinical scope, clinical rationale, anatomical focus..."
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              {/* Active Toggle & Booking Toggle */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => handleChange('is_active', e.target.checked)}
                    className="w-4 h-4 rounded text-[#087E80] focus:ring-[#087E80] border-slate-300"
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    Service Active (Available in clinic)
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.booking_available}
                    onChange={(e) => handleChange('booking_available', e.target.checked)}
                    className="w-4 h-4 rounded text-[#087E80] focus:ring-[#087E80] border-slate-300"
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    Available for OPD Online / Appointment Scheduling
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* TAB 2: PRICING & DURATION */}
          {activeTab === 'pricing' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Base Procedure Fee (₹) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs text-slate-400 font-semibold">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={formData.price}
                      onChange={(e) => handleChange('price', e.target.value)}
                      placeholder="800"
                      className="w-full text-xs pl-7 pr-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80] font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Additional Charges (₹)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs text-slate-400 font-semibold">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={formData.additional_charges}
                      onChange={(e) => handleChange('additional_charges', e.target.value)}
                      placeholder="0"
                      className="w-full text-xs pl-7 pr-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                  <span className="text-[10px] text-slate-400">Tray, sterile packs, OT disposables</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    GST Rate (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={formData.tax_percent}
                      onChange={(e) => handleChange('tax_percent', e.target.value)}
                      placeholder="18"
                      className="w-full text-xs pr-7 pl-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                    />
                    <span className="absolute right-3 top-2 text-xs text-slate-400 font-semibold">%</span>
                  </div>
                  <span className="text-[10px] text-slate-400">Standard GST slab</span>
                </div>
              </div>

              {/* Live Price Breakdown Card */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Base Fee + Additional Charges:</span>
                  <span className="font-semibold text-slate-800">₹{calculatedPricing.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>GST ({formData.tax_percent || 0}%):</span>
                  <span className="font-semibold text-slate-800">₹{calculatedPricing.gstAmount.toFixed(2)}</span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-bold text-slate-900">
                  <span className="text-sm">Final Patient Billing Price:</span>
                  <span className="text-base text-[#087E80]">₹{calculatedPricing.finalTotal.toFixed(2)}</span>
                </div>
              </div>

              {/* Duration & Scheduling Settings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Estimated Duration (Minutes)
                  </label>
                  <div className="relative">
                    <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="number"
                      min="5"
                      step="5"
                      value={formData.duration_minutes}
                      onChange={(e) => handleChange('duration_minutes', e.target.value)}
                      placeholder="30"
                      className="w-full text-xs pl-8 pr-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Weekly Availability
                  </label>
                  <input
                    type="text"
                    value={formData.availability}
                    onChange={(e) => handleChange('availability', e.target.value)}
                    placeholder="e.g. All Working Days, Mon-Sat 9AM-5PM"
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Applicable Patient Demographics
                </label>
                <select
                  value={formData.applicable_patient_type}
                  onChange={(e) => handleChange('applicable_patient_type', e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                >
                  <option value="All Patients">All Patients (Adults, Pediatrics &amp; Geriatrics)</option>
                  <option value="Adults Only">Adults Only (18+)</option>
                  <option value="Pediatrics Only">Pediatrics Only (0 - 18 yrs)</option>
                  <option value="Female Patients Only">Female Patients / Antenatal Only</option>
                  <option value="Senior Citizens">Senior Citizens (60+)</option>
                </select>
              </div>
            </div>
          )}

          {/* TAB 3: CLINICAL SOP & PROTOCOLS */}
          {activeTab === 'clinical' && (
            <div className="space-y-3.5 animate-in fade-in duration-150">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pre-Procedure Preparation Instructions
                </label>
                <textarea
                  rows={2}
                  value={formData.preparation_instructions}
                  onChange={(e) => handleChange('preparation_instructions', e.target.value)}
                  placeholder="e.g. Fasting 8 hours prior, stop blood thinners 24h prior, wash treatment area..."
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Post-Procedure Care &amp; Discharge Instructions
                </label>
                <textarea
                  rows={2}
                  value={formData.post_procedure_instructions}
                  onChange={(e) => handleChange('post_procedure_instructions', e.target.value)}
                  placeholder="e.g. Apply cold pack for 15 mins, avoid direct sun exposure for 48h, return if swelling occurs..."
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Clinical Precautions &amp; Contraindications
                </label>
                <textarea
                  rows={2}
                  value={formData.clinical_notes}
                  onChange={(e) => handleChange('clinical_notes', e.target.value)}
                  placeholder="e.g. Contraindicated in active skin infection, verify allergy history, check baseline coagulation..."
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
                />
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-5 py-2 rounded-lg text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>{isEdit ? 'Save Changes' : 'Create Procedure'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
