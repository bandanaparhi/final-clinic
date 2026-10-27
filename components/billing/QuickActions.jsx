'use client';

import React from 'react';
import {
  FileText,
  Receipt,
  RotateCcw,
  BarChart3,
  CreditCard,
  ChevronRight,
  Pill,
} from 'lucide-react';

export default function QuickActions({
  onCreateInvoice,
  onGenerateReceipt,
  onProcessRefund,
  onViewReports,
  onManagePaymentMethods,
  onAddMedicineBill,
}) {
  const actions = [
    {
      id: 'create_invoice',
      label: 'Create Invoice / Bill',
      icon: FileText,
      onClick: onCreateInvoice,
    },
    {
      id: 'add_medicine_bill',
      label: 'Add Medicine Bill (Pharmacy)',
      icon: Pill,
      onClick: onAddMedicineBill || onCreateInvoice,
    },
    {
      id: 'generate_receipt',
      label: 'Generate Receipt',
      icon: Receipt,
      onClick: onGenerateReceipt,
    },
    {
      id: 'process_refund',
      label: 'Process Refund',
      icon: RotateCcw,
      onClick: onProcessRefund,
    },
    {
      id: 'view_reports',
      label: 'View Reports',
      icon: BarChart3,
      onClick: onViewReports,
    },
    {
      id: 'manage_methods',
      label: 'Manage Payment Methods',
      icon: CreditCard,
      onClick: onManagePaymentMethods,
    },
  ];

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs">
      <h3 className="text-xs font-bold text-slate-900 tracking-tight mb-3">
        Quick Actions
      </h3>

      <div className="space-y-1">
        {actions.map((act) => {
          const Icon = act.icon;
          return (
            <button
              key={act.id}
              onClick={act.onClick}
              className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 transition-colors text-left group"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80] group-hover:scale-105 transition-transform">
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-medium text-slate-700 group-hover:text-slate-900">
                  {act.label}
                </span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-colors" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
