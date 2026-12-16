'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CalendarPlus,
  ReceiptIndianRupee,
  UserCog,
  PackagePlus,
  ChartColumn,
  CalendarClock,
  Settings,
  Stethoscope,
  Calendar,
  Users,
  Pill,
  ListOrdered,
  History,
  AlertTriangle,
  ClipboardList,
} from 'lucide-react';
import { InvoiceTypeDialog } from '@/components/billing/NewInvoiceButton';

/**
 * Role-specific shortcuts shown at the top of the dashboard. The first action is the
 * role's primary task and is highlighted. Lists mirror the role menus in Sidebar.jsx;
 * `permission` hides an action from users whose role lacks that permission.
 */
const ACTIONS_BY_ROLE = {
  admin: [
    { label: 'Book Appointment', href: '/appointments/new', icon: CalendarPlus, permission: 'appointments:create' },
    { label: 'Create Invoice', href: '/invoices/new', icon: ReceiptIndianRupee },
    { label: 'Create User', href: '/users?create=true', icon: UserCog, permission: 'users:create' },
    { label: 'Restock Inventory', href: '/inventory/restock', icon: PackagePlus },
    { label: 'Reports', href: '/reports', icon: ChartColumn },
    { label: 'Doctor Availability', href: '/staff', icon: CalendarClock },
    { label: 'Settings', href: '/settings', icon: Settings },
  ],
  doctor: [
    { label: 'Start Consultation', href: '/consultation', icon: Stethoscope },
    { label: 'My Appointments', href: '/appointments', icon: Calendar },
    { label: 'My Patients', href: '/clients', icon: Users },
    { label: 'Prescriptions', href: '/prescriptions', icon: Pill },
    { label: 'Follow-ups', href: '/follow-ups', icon: ClipboardList },
    { label: 'My Availability', href: '/profile?tab=availability', icon: CalendarClock },
  ],
  receptionist: [
    { label: 'Book Appointment', href: '/appointments/new', icon: CalendarPlus },
    { label: 'OPD Queue', href: '/appointments?view=list', icon: ListOrdered },
    { label: 'Patients', href: '/clients', icon: Users },
    { label: 'Create Invoice', href: '/invoices/new', icon: ReceiptIndianRupee },
    { label: 'Doctor Availability', href: '/staff', icon: CalendarClock },
    { label: 'Follow-ups', href: '/follow-ups', icon: ClipboardList },
  ],
  pharmacist: [
    { label: 'Create Invoice', href: '/invoices/new', icon: ReceiptIndianRupee },
    { label: 'Dispense Medicine', href: '/pharmacy?tab=dispense', icon: Pill },
    { label: 'Stock Management', href: '/inventory', icon: PackagePlus },
    { label: 'Restock Inventory', href: '/inventory/restock', icon: PackagePlus },
    { label: 'Near Expiry', href: '/pharmacy?tab=near-expiry', icon: AlertTriangle },
    { label: 'Payment History', href: '/billing?tab=payments', icon: History },
  ],
  billing_staff: [
    { label: 'Create Invoice', href: '/invoices/new', icon: ReceiptIndianRupee },
    { label: 'Payment History', href: '/billing?tab=payments', icon: History },
    { label: 'Patients', href: '/clients', icon: Users },
    { label: 'Clinical Services', href: '/services', icon: Stethoscope },
    { label: 'Reports', href: '/reports', icon: ChartColumn },
  ],
};

function formatRole(user, role) {
  if (user?.role_name) return user.role_name;
  return (role || 'staff')
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export default function QuickActions({ user, role, hasPermission, statusSlot = null }) {
  // A super admin picks Doctor or Pharmacy before the invoice screen opens.
  const [chooseInvoice, setChooseInvoice] = useState(false);
  const isSuperAdmin = Boolean(user?.is_super_admin || role === 'super_admin');
  const actions = (ACTIONS_BY_ROLE[role] || ACTIONS_BY_ROLE.admin).filter(
    (a) => !a.permission || typeof hasPermission !== 'function' || hasPermission(a.permission)
  );

  return (
    <section
      aria-label="Quick actions"
      className="bg-white rounded-xl border border-slate-300 p-3 sm:p-3.5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-3 min-w-0 flex-wrap">
          <h2 className="text-base sm:text-lg font-black text-black leading-tight">Quick Actions</h2>
          {statusSlot}
        </div>
        <span className="text-xs sm:text-sm font-black px-2.5 py-1 rounded-md border bg-slate-100 text-black border-slate-300 shrink-0">
          {formatRole(user, role)}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-2 sm:gap-2.5">
        {actions.map((action, index) => {
          const Icon = action.icon;
          const isPrimary = index === 0;
          const tileClass = `flex flex-col items-center justify-center gap-2 rounded-lg border px-3 py-4 sm:py-5 text-center text-xs sm:text-sm font-black transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087E80] focus-visible:ring-offset-2 ${
                isPrimary
                  ? 'bg-[#087E80] border-[#087E80] text-white hover:bg-[#06696B] hover:border-[#06696B]'
                  : 'bg-white border-slate-300 text-black hover:border-[#087E80] hover:bg-teal-50/60'
              }`;
          const content = (
            <>
              <Icon
                aria-hidden="true"
                className={`w-6 h-6 stroke-[1.75] ${isPrimary ? 'text-white' : 'text-[#087E80]'}`}
              />
              <span className="leading-tight">{action.label}</span>
            </>
          );
          if (isSuperAdmin && action.href === '/invoices/new') {
            return (
              <button key={action.label} type="button" onClick={() => setChooseInvoice(true)} className={tileClass}>
                {content}
              </button>
            );
          }
          return (
            <Link key={action.label} href={action.href} className={tileClass}>
              {content}
            </Link>
          );
        })}
      </div>
      <InvoiceTypeDialog open={chooseInvoice} onClose={() => setChooseInvoice(false)} />
    </section>
  );
}
