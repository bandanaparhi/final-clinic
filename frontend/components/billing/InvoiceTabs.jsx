'use client';

import React from 'react';
import { FileText, Receipt, CheckCircle, Clock, Banknote, QrCode, Stethoscope, Pill, Layers } from 'lucide-react';

export default function InvoiceTabs({
  activeTab = 'all',
  onTabChange,
  counts = {},
  isPharmacist = false,
  isReceptionist = false,
  isDoctor = false,
  isSuperAdmin = false,
}) {
  const tabs = isPharmacist
    ? [
        { id: 'all', label: 'All Pharmacy Bills', icon: FileText, count: counts.all },
        { id: 'payments', label: 'Payment History', icon: Receipt, count: counts.payments !== undefined ? counts.payments : (counts.receipts !== undefined ? counts.receipts : counts.paid) },
        { id: 'paid', label: 'Paid Bills', icon: CheckCircle, count: counts.paid },
        { id: 'pending', label: 'Pending Dispensing', icon: Clock, count: counts.pending },
      ]
    : isDoctor
    ? [
        { id: 'all', label: 'My Consultation Invoices', icon: FileText, count: counts.all },
        { id: 'payments', label: 'Payment History', icon: Receipt, count: counts.payments !== undefined ? counts.payments : (counts.receipts !== undefined ? counts.receipts : counts.paid) },
        { id: 'paid', label: 'Paid Consultations', icon: CheckCircle, count: counts.paid },
        { id: 'pending', label: 'Pending Bills', icon: Clock, count: counts.pending },
      ]
    : isReceptionist
    ? [
        { id: 'all', label: 'All Receptionist Invoices', icon: FileText, count: counts.all },
        { id: 'payments', label: 'Payment History', icon: Receipt, count: counts.payments !== undefined ? counts.payments : (counts.receipts !== undefined ? counts.receipts : counts.paid) },
        { id: 'receptionist_cash', label: 'Cash Received', icon: Banknote, count: counts.receptionistCash },
        { id: 'receptionist_upi', label: 'UPI Received', icon: QrCode, count: counts.receptionistUpi },
        { id: 'paid', label: 'Paid Invoices', icon: CheckCircle, count: counts.paid },
        { id: 'pending', label: 'Pending Bills', icon: Clock, count: counts.pending },
      ]
    : isSuperAdmin
    ? [
        { id: 'all', label: 'All Bills (Together)', icon: Layers, count: counts.all },
        { id: 'receptionist_bills', label: 'Receptionist Bills', icon: Stethoscope, count: counts.receptionistBills },
        { id: 'pharmacist_bills', label: 'Pharmacist Bills', icon: Pill, count: counts.pharmacistBills },
        { id: 'payments', label: 'Payment History', icon: Receipt, count: counts.payments !== undefined ? counts.payments : (counts.receipts !== undefined ? counts.receipts : counts.paid) },
        { id: 'receptionist_cash', label: 'Cash Received', icon: Banknote, count: counts.receptionistCash },
        { id: 'receptionist_upi', label: 'UPI Received', icon: QrCode, count: counts.receptionistUpi },
        { id: 'paid', label: 'Paid Invoices', icon: CheckCircle, count: counts.paid },
        { id: 'pending', label: 'Pending Bills', icon: Clock, count: counts.pending },
      ]
    : [
        { id: 'all', label: 'All Bills (Together)', icon: Layers, count: counts.all },
        { id: 'receptionist_bills', label: 'Receptionist Bills', icon: Stethoscope, count: counts.receptionistBills },
        { id: 'pharmacist_bills', label: 'Pharmacist Bills', icon: Pill, count: counts.pharmacistBills },
        { id: 'payments', label: 'Payment History', icon: Receipt, count: counts.payments !== undefined ? counts.payments : (counts.receipts !== undefined ? counts.receipts : counts.paid) },
        { id: 'receptionist_cash', label: 'Cash Received', icon: Banknote, count: counts.receptionistCash },
        { id: 'receptionist_upi', label: 'UPI Received', icon: QrCode, count: counts.receptionistUpi },
        { id: 'paid', label: 'Paid Invoices', icon: CheckCircle, count: counts.paid },
        { id: 'pending', label: 'Pending Bills', icon: Clock, count: counts.pending },
      ];

  return (
    <div className="border-b border-slate-200">
      <div className="flex items-center gap-4 sm:gap-6 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const isActive =
            activeTab === tab.id ||
            (tab.id === 'payments' && (activeTab === 'receipts' || activeTab === 'payments'));
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange && onTabChange(tab.id)}
              className={`pb-3 text-xs font-black whitespace-nowrap transition-colors relative flex items-center gap-1.5 cursor-pointer ${
                isActive
                  ? 'text-[#087E80]'
                  : 'text-slate-600 hover:text-black'
              }`}
            >
              {Icon && <Icon className={`w-3.5 h-3.5 stroke-[2.5] ${isActive ? 'text-[#087E80]' : 'text-slate-400'}`} />}
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-black ${
                    isActive
                      ? 'bg-teal-100 text-[#087E80]'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {tab.count}
                </span>
              )}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#087E80] rounded-full" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
