'use client';

import React, { useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { Settings, Save, Shield, Bell, MapPin, Receipt, Sliders } from 'lucide-react';
import { useAuth, useUI } from '@/context/AppContext';
import InvoiceLayoutConfigForm from '@/components/billing/InvoiceLayoutConfigForm';

export default function SettingsPage() {
  const { user } = useAuth();
  const { activeBranch, setActiveBranch } = useUI();
  const [activeTab, setActiveTab] = useState('invoice_layout'); // default to invoice_layout or allow switching
  const [companyName, setCompanyName] = useState('New Life Clinic');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [saved, setSaved] = useState(false);

  const isSuperAdmin = Boolean(
    user?.is_super_admin ||
      (user?.role || '').toLowerCase() === 'super_admin' ||
      (user?.role || '').toLowerCase() === 'clinic_admin'
  );

  const handleSave = (e) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <DashboardLayout
      title="System Settings"
      subtitle="Manage global clinic configuration, staff defaults, and invoice layout metadata"
    >
      <div className="space-y-6 max-w-[1536px] mx-auto">
        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('invoice_layout')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'invoice_layout'
                ? 'border-[#087E80] text-[#087E80]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>Invoice &amp; Bill Layout</span>
            <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
              Super Admin
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'general'
                ? 'border-[#087E80] text-[#087E80]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>General Clinic &amp; OPD</span>
          </button>
        </div>

        {/* Tab 1: Invoice & Bill Layout */}
        {activeTab === 'invoice_layout' && (
          <div className="max-w-4xl">
            <div className="mb-4">
              <h2 className="text-base font-bold text-slate-900">Invoice &amp; Bill Layout Customizer</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Customize pharmacy name, dispensary headers, facility address, phone numbers, drug license number (DL), GSTIN, and custom logo displayed on printed patient invoices and receipts.
              </p>
            </div>
            <InvoiceLayoutConfigForm />
          </div>
        )}

        {/* Tab 2: General Clinic Settings */}
        {activeTab === 'general' && (
          <form
            onSubmit={handleSave}
            className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-6 shadow-card max-w-2xl space-y-4 text-xs"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Clinic Center &amp; OPD Configuration</h2>
                <p className="text-[11px] text-slate-500">
                  Global defaults for appointment scheduling, auto-invoicing, and pharmacy reordering
                </p>
              </div>
              {saved && (
                <span className="text-emerald-600 font-semibold text-xs shrink-0 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Settings saved!
                </span>
              )}
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Clinic Legal Entity</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Primary Clinic Facility</label>
              <input
                type="text"
                value={activeBranch}
                onChange={(e) => setActiveBranch(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] bg-white"
              />
            </div>

            <div className="pt-2 space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailAlerts}
                  onChange={(e) => setEmailAlerts(e.target.checked)}
                  className="rounded border-slate-300 text-[#087E80] focus:ring-[#087E80]"
                />
                <span className="text-slate-700 font-medium">Send real-time pharmacy low-stock and expiry warnings</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={smsAlerts}
                  onChange={(e) => setSmsAlerts(e.target.checked)}
                  className="rounded border-slate-300 text-[#087E80] focus:ring-[#087E80]"
                />
                <span className="text-slate-700 font-medium">Send automated WhatsApp &amp; SMS appointment reminders to patients</span>
              </label>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row justify-end">
              <button
                type="submit"
                className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-5 py-2 rounded-lg text-xs font-semibold shadow-xs transition-colors w-full sm:w-auto cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </DashboardLayout>
  );
}
