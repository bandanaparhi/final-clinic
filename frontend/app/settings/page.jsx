'use client';

import React, { useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { Settings, Save, Shield, Bell, MapPin } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function SettingsPage() {
  const { activeBranch, setActiveBranch } = useApp();
  const [companyName, setCompanyName] = useState('Arogya Skin & Hair Super-Speciality Clinic');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [saved, setSaved] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <DashboardLayout title="System Settings">
      <div className="space-y-4 max-w-[1536px] mx-auto">
        <form onSubmit={handleSave} className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-6 shadow-card max-w-2xl space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Clinic Center &amp; OPD Configuration</h2>
              <p className="text-[11px] text-slate-500">Global defaults for appointment scheduling, auto-invoicing, and pharmacy reordering</p>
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
            <label className="block font-semibold text-slate-700 mb-1">Primary OPD Branch</label>
            <select
              value={activeBranch}
              onChange={(e) => setActiveBranch(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] bg-white"
            >
              <option value="Arogya Skin Clinic - Indiranagar">Arogya Skin Clinic - Indiranagar</option>
              <option value="Arogya Skin Clinic - Koramangala">Arogya Skin Clinic - Koramangala</option>
              <option value="Arogya Laser Center - Whitefield">Arogya Laser Center - Whitefield</option>
            </select>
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
              className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-5 py-2 rounded-lg text-xs font-semibold shadow-xs transition-colors w-full sm:w-auto"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
