'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Building2,
  Phone,
  Mail,
  MapPin,
  FileText,
  Upload,
  RotateCcw,
  Save,
  CheckCircle2,
  Sparkles,
  Eye,
  ShieldCheck,
  Image as ImageIcon,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import {
  getInvoiceLayoutSettings,
  updateInvoiceLayoutSettings,
  resetInvoiceLayoutSettings,
  DEFAULT_INVOICE_LAYOUT,
} from '@/services/api';

export default function InvoiceLayoutConfigForm({ onSaveSuccess }) {
  const [formData, setFormData] = useState(DEFAULT_INVOICE_LAYOUT);
  const [initialData, setInitialData] = useState(DEFAULT_INVOICE_LAYOUT);
  const [previewMode, setPreviewMode] = useState('pharmacy'); // 'pharmacy' or 'clinic'
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null); // { type: 'success' | 'error', text: '' }
  const fileInputRef = useRef(null);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    getInvoiceLayoutSettings()
      .then((data) => {
        if (isMounted && data) {
          setFormData(data);
          setInitialData(data);
        }
      })
      .catch((err) => {
        console.error('Failed to load invoice layout settings:', err);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setStatusMessage({ type: 'error', text: 'Please select a valid image file (.png, .jpg, .svg, .webp).' });
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setStatusMessage({ type: 'error', text: 'Image size exceeds 2MB limit. Please choose a smaller logo.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUri = event.target?.result;
      if (dataUri) {
        handleChange('logo_url', dataUri);
        setStatusMessage({ type: 'success', text: 'Custom logo image loaded into preview.' });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    setStatusMessage(null);

    try {
      const updated = await updateInvoiceLayoutSettings(formData);
      setFormData(updated);
      setInitialData(updated);
      setStatusMessage({ type: 'success', text: 'Invoice and bill layout settings updated successfully!' });
      if (onSaveSuccess) onSaveSuccess(updated);
      setTimeout(() => {
        setStatusMessage(null);
      }, 4000);
    } catch (err) {
      console.error('Error saving invoice layout settings:', err);
      setStatusMessage({
        type: 'error',
        text: err.message || 'Failed to update invoice layout settings. Super Admin access required.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    if (
      !window.confirm(
        'Are you sure you want to restore the official clinic default layout?\n\nThis will reset Pharmacy Name, Subtitles, Address, Phone, DL and GSTIN to the standard clinic master preset.'
      )
    ) {
      return;
    }

    setIsSaving(true);
    setStatusMessage(null);
    try {
      const res = await resetInvoiceLayoutSettings();
      setFormData(res);
      setInitialData(res);
      setStatusMessage({ type: 'success', text: 'Layout restored to official clinic default preset.' });
      if (onSaveSuccess) onSaveSuccess(res);
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err) {
      console.error('Error resetting layout settings:', err);
      setStatusMessage({ type: 'error', text: err.message || 'Failed to reset settings.' });
    } finally {
      setIsSaving(false);
    }
  };

  const isPharmacyPreview = previewMode === 'pharmacy';

  if (isLoading) {
    return (
      <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
        <div className="w-7 h-7 border-3 border-[#087E80] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        <p className="text-xs text-slate-500 font-medium">Loading Bill Layout Configuration...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Notifications */}
      {statusMessage && (
        <div
          className={`p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-medium animate-in fade-in duration-200 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Live Interactive Bill Header Preview Card */}
      <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-5 sm:p-6 rounded-2xl shadow-md border border-slate-700/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-700">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#087E80] flex items-center justify-center text-white shrink-0 shadow-xs">
              <Eye className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white tracking-tight">Live Bill Header Preview</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400 text-amber-950">
                  Super Admin
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                This interactive preview mirrors exact appearance on printed invoices and patient receipts.
              </p>
            </div>
          </div>

          {/* Toggle Preview: Pharmacy vs OPD Clinic */}
          <div className="inline-flex p-1 bg-slate-800 rounded-lg border border-slate-700 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setPreviewMode('pharmacy')}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                isPharmacyPreview
                  ? 'bg-[#087E80] text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Pharmacy Dispensing Bill
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('clinic')}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                !isPharmacyPreview
                  ? 'bg-[#087E80] text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              OPD Clinic Bill
            </button>
          </div>
        </div>

        {/* The Paper Simulation Container */}
        <div className="mt-4 p-5 sm:p-6 bg-white text-slate-900 rounded-xl shadow-inner border border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-3">
                <img
                  src={formData.logo_url || '/logo.png'}
                  alt="Preview Logo"
                  className="w-12 h-12 rounded-full object-cover shrink-0 border-2 border-amber-400 shadow-xs"
                  onError={(e) => {
                    e.currentTarget.src = '/logo.png';
                  }}
                />
                <div>
                  <h4 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-tight">
                    {isPharmacyPreview
                      ? formData.pharmacy_name || 'New Life Pharmacy'
                      : formData.clinic_name || 'Dr. Abhisek Anand'}
                  </h4>
                  <span className="text-[11px] font-bold text-[#087E80] block">
                    {isPharmacyPreview
                      ? formData.pharmacy_heading || 'New Life Clinic · Pharmacy & Dispensary'
                      : formData.clinic_subheading || 'New Life Clinic · Pediatric Surgery'}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-600 mt-2 font-medium">
                {isPharmacyPreview
                  ? formData.pharmacy_subtitle || 'Speciality Pharmacy & Outpatient Prescription Dispensary'
                  : formData.clinic_subtitle || 'Speciality Dermatology, Trichology & Family Care'}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                {formData.address || '14/B, Healthcare Boulevard, Sector 4, New Delhi - 110001'}
              </p>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                Phone: <span className="text-slate-700">{formData.phone || '+91 (800) 246-CLINIC'}</span>
                {formData.email && (
                  <>
                    {' '}• Email: <span className="text-slate-700">{formData.email}</span>
                  </>
                )}
                {' '}• DL: <span className="font-mono text-slate-800">{formData.dl_number || 'DL-DL2026-9988'}</span>
                {' '}• GSTIN: <span className="font-mono text-slate-800">{formData.gstin || '07AAAAA0000A1Z5'}</span>
              </p>
            </div>

            <div className="text-left sm:text-right shrink-0">
              <span className="inline-block px-2.5 py-1 rounded text-[10px] font-black uppercase tracking-wider bg-slate-900 text-white">
                {isPharmacyPreview ? 'DSP-2026-1049' : 'INV-2026-8812'}
              </span>
              <div className="mt-1.5 text-[11px] text-slate-500">
                Date: <strong className="text-slate-700">15 Nov 2026</strong>
              </div>
              <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                Paid (Cash / UPI)
              </span>
            </div>
          </div>

          {/* Footer note in paper preview */}
          {formData.terms_note && (
            <div className="mt-3 pt-2 text-center text-[10px] text-slate-400 italic">
              {formData.terms_note}
            </div>
          )}
        </div>
      </div>

      {/* Editor Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200/90 shadow-card p-5 sm:p-7 space-y-6 text-xs">
        {/* Section 1: Logo & Branding Icon */}
        <div className="space-y-3 pb-5 border-b border-slate-200">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#087E80]" />
                <span>Invoice Logo & Brand Emblem</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                Upload your clinic / pharmacy logo or provide a direct image URL. Renders crisp circular emblem on all receipts.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="relative shrink-0">
              <img
                src={formData.logo_url || '/logo.png'}
                alt="Current Logo"
                className="w-16 h-16 rounded-full object-cover border-2 border-amber-400 shadow-xs bg-white"
                onError={(e) => {
                  e.currentTarget.src = '/logo.png';
                }}
              />
              <span className="absolute -bottom-1 -right-1 p-1 bg-[#087E80] text-white rounded-full shadow-2xs">
                <Sparkles className="w-3 h-3" />
              </span>
            </div>

            <div className="flex-1 w-full space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-1.5 bg-[#087E80] hover:bg-[#066567] text-white rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Logo Image</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleChange('logo_url', '/logo.png')}
                  className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                >
                  Default Logo (/logo.png)
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                  Or enter Logo URL / relative asset path:
                </label>
                <input
                  type="text"
                  value={formData.logo_url || ''}
                  onChange={(e) => handleChange('logo_url', e.target.value)}
                  placeholder="/logo.png or https://example.com/logo.png"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Pharmacy Bill Titles & Tagline */}
        <div className="space-y-4 pb-5 border-b border-slate-200">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[#087E80]" />
              <span>Pharmacy Bill Branding & Outpatient Prescription Headers</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Customizes the official Pharmacy retail dispensary bill banner (e.g. Speciality Pharmacy &amp; Outpatient Prescription Dispensary).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Pharmacy Name
              </label>
              <input
                type="text"
                value={formData.pharmacy_name || ''}
                onChange={(e) => handleChange('pharmacy_name', e.target.value)}
                placeholder="e.g. New Life Pharmacy"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Pharmacy Sub-heading / Department
              </label>
              <input
                type="text"
                value={formData.pharmacy_heading || ''}
                onChange={(e) => handleChange('pharmacy_heading', e.target.value)}
                placeholder="e.g. New Life Clinic · Pharmacy & Dispensary"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Pharmacy Subtitle / Specialty Tagline
              </label>
              <input
                type="text"
                value={formData.pharmacy_subtitle || ''}
                onChange={(e) => handleChange('pharmacy_subtitle', e.target.value)}
                placeholder="e.g. Speciality Pharmacy & Outpatient Prescription Dispensary"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Clinic / Doctor OPD Bill Titles */}
        <div className="space-y-4 pb-5 border-b border-slate-200">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#087E80]" />
              <span>Clinic / OPD Receptionist Bill Branding</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Customizes the legal entity and doctor specialty displayed on OPD consultation bills.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Doctor / Clinic Legal Entity Name
              </label>
              <input
                type="text"
                value={formData.clinic_name || ''}
                onChange={(e) => handleChange('clinic_name', e.target.value)}
                placeholder="e.g. Dr. Abhisek Anand"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Clinic Sub-heading
              </label>
              <input
                type="text"
                value={formData.clinic_subheading || ''}
                onChange={(e) => handleChange('clinic_subheading', e.target.value)}
                placeholder="e.g. New Life Clinic · Pediatric Surgery"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Clinic Subtitle / Speciality Description
              </label>
              <input
                type="text"
                value={formData.clinic_subtitle || ''}
                onChange={(e) => handleChange('clinic_subtitle', e.target.value)}
                placeholder="e.g. Speciality Dermatology, Trichology & Family Care"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
          </div>
        </div>

        {/* Section 4: Address, Contact, Drug License (DL) & GSTIN */}
        <div className="space-y-4 pb-5 border-b border-slate-200">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#087E80]" />
              <span>Address, Contact Numbers &amp; Statutory Tax Licenses</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Mandatory legal and regulatory identification numbers shown on printed tax bills and GST invoices.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Facility Physical Address Line
              </label>
              <input
                type="text"
                value={formData.address || ''}
                onChange={(e) => handleChange('address', e.target.value)}
                placeholder="e.g. 14/B, Healthcare Boulevard, Sector 4, New Delhi - 110001"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Contact Phone Number
              </label>
              <input
                type="text"
                value={formData.phone || ''}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="e.g. +91 (800) 246-CLINIC"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Official Accounts / Billing Email
              </label>
              <input
                type="email"
                value={formData.email || ''}
                onChange={(e) => handleChange('email', e.target.value)}
                placeholder="e.g. accounts@clinic.newlife.com"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Drug License Number (DL)
              </label>
              <input
                type="text"
                value={formData.dl_number || ''}
                onChange={(e) => handleChange('dl_number', e.target.value)}
                placeholder="e.g. DL-DL2026-9988"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-mono focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                GSTIN / Tax Identification
              </label>
              <input
                type="text"
                value={formData.gstin || ''}
                onChange={(e) => handleChange('gstin', e.target.value)}
                placeholder="e.g. 07AAAAA0000A1Z5"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-mono uppercase focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>
          </div>
        </div>

        {/* Section 5: Terms & Conditions Note */}
        <div className="space-y-3 pb-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#087E80]" />
              <span>Bill Footer Terms &amp; Conditions Note</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Disclaimer displayed at bottom of printable invoice and patient receipt.
            </p>
          </div>

          <div>
            <textarea
              rows={2}
              value={formData.terms_note || ''}
              onChange={(e) => handleChange('terms_note', e.target.value)}
              placeholder="e.g. Computer-generated invoice. Goods once sold are not returnable without valid batch receipt."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
            />
          </div>
        </div>

        {/* Buttons / Actions */}
        <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={isSaving}
            className="w-full sm:w-auto px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Clinic Defaults</span>
          </button>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="submit"
              disabled={isSaving}
              className="w-full sm:w-auto px-6 py-2 bg-[#087E80] hover:bg-[#066567] text-white rounded-lg text-xs font-semibold shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Saving Layout...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Bill Layout Changes</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

