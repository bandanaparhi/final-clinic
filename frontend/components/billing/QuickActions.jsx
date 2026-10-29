import React from 'react';
import {
  FileText,
  Receipt,
  BarChart3,
  Pill,
  UserPlus,
  Sparkles,
} from 'lucide-react';

export default function QuickActions({
  onCreateInvoice,
  onGenerateReceipt,
  onAddPatient,
  onViewReports,
  onAddMedicineBill,
  className = '',
}) {
  const actions = [
    {
      id: 'create_invoice',
      label: 'Create Invoice',
      fullName: 'Create Invoice / Bill',
      icon: FileText,
      onClick: onCreateInvoice,
    },
    {
      id: 'add_patient',
      label: 'Add Patient',
      fullName: 'Register New Patient',
      icon: UserPlus,
      onClick: onAddPatient,
    },
    {
      id: 'add_medicine_bill',
      label: 'Pharmacy Bill',
      fullName: 'Add Medicine Bill (Pharmacy)',
      icon: Pill,
      onClick: onAddMedicineBill || onCreateInvoice,
    },
    {
      id: 'generate_receipt',
      label: 'Receipt',
      fullName: 'Generate Receipt',
      icon: Receipt,
      onClick: onGenerateReceipt,
    },
    {
      id: 'view_reports',
      label: 'Reports',
      fullName: 'View All Reports',
      icon: BarChart3,
      onClick: onViewReports,
    },
  ];

  return (
    <div className={`bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs flex flex-col justify-between ${className}`}>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-xs font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-teal-600" />
          <span>Quick Actions</span>
        </h3>
        <span className="text-[10px] font-medium text-slate-400">OPD Shortcuts</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
        {actions.map((act) => {
          const Icon = act.icon;
          return (
            <button
              key={act.id}
              onClick={act.onClick}
              title={act.fullName}
              className="flex flex-col items-center justify-center p-2 rounded-lg border border-slate-100 hover:border-teal-200 bg-slate-50/50 hover:bg-teal-50/60 transition-all text-center group min-w-0"
            >
              <div className="w-7 h-7 rounded-md bg-white border border-slate-200/80 flex items-center justify-center text-[#087E80] group-hover:bg-[#087E80] group-hover:text-white group-hover:border-[#087E80] transition-colors mb-1.5 shrink-0 shadow-2xs">
                <Icon className="w-3.5 h-3.5" />
              </div>
              <span className="text-[11px] font-semibold text-slate-700 group-hover:text-[#087E80] truncate w-full">
                {act.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
