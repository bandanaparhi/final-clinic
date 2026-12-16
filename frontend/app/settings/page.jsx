'use client';

import React from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import InvoiceLayoutConfigForm from '@/components/billing/InvoiceLayoutConfigForm';

export default function SettingsPage() {
  return (
    <DashboardLayout
      title="System Settings"
      subtitle="Manage the printed invoice layout"
    >
      <div className="space-y-6 max-w-[1536px] mx-auto">
        <div className="max-w-4xl">
            <div className="mb-4">
              <h2 className="text-base font-bold text-slate-900">Invoice &amp; Bill Layout Customizer</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Customize pharmacy name, dispensary headers, facility address, phone numbers, drug license number (DL), GSTIN, and custom logo displayed on printed patient invoices and receipts.
              </p>
            </div>
            <InvoiceLayoutConfigForm />
        </div>

      </div>
    </DashboardLayout>
  );
}
