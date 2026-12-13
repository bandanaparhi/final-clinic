'use client';

import React, { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { ShieldAlert, ArrowLeft, Home, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AppContext';

// Route to permission module mapping
const ROUTE_PERMISSION_MAP = [
  { prefix: '/appointments', perm: 'appointments:view', module: 'Appointments & Scheduling' },
  { prefix: '/clients', perm: 'patients:view', module: 'Patient Registry' },
  { prefix: '/follow-ups', perm: 'follow_ups:view', module: 'Follow-ups' },
  { prefix: '/staff', perm: 'staff:view', module: 'Doctors & Staff Roster' },
  { prefix: '/services', perm: 'services:view', module: 'Clinical Services' },
  { prefix: '/pharmacy', perm: 'pharmacy:view', module: 'Pharmacy & Dispensing' },
  { prefix: '/inventory', perm: 'inventory:view', module: 'Drug & Supply Inventory' },
  { prefix: '/equipment', perm: 'equipment:view', module: 'Medical Equipment' },
  { prefix: '/checklists', perm: 'checklists:view', module: 'Clinical Checklists & SOPs' },
  { prefix: '/inspections', perm: 'inspections:view', module: 'NABH Quality Inspections' },
  { prefix: '/reports', perm: 'reports:view', module: 'Clinical & Financial Reports' },
  { prefix: '/billing', perm: 'billing:view', module: 'Billing & Invoices' },
  { prefix: '/invoices', perm: 'billing:view', module: 'Billing & Invoices' },
  { prefix: '/settings', perm: 'settings:view', module: 'Clinic Settings' },
  { prefix: '/users', perm: 'users:view', module: 'User Management & Security' },
  { prefix: '/dashboard', perm: 'dashboard:view', module: 'Clinical Dashboard' },
];

export default function AuthGuard({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, isAuthLoading, hasPermission, logout } = useAuth();

  // Redirect to /login if unauthenticated and not loading
  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated && pathname !== '/login') {
      router.replace('/login');
    }
  }, [isAuthLoading, isAuthenticated, pathname, router]);

  // Loading Screen
  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F1F5F9]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-3 border-teal-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Verifying session permissions...</p>
        </div>
      </div>
    );
  }

  // Not authenticated
  if (!isAuthenticated && pathname !== '/login') {
    return null;
  }

  // Allow login page without restrictions
  if (pathname === '/login') {
    return children;
  }

  // Check required permission for current route
  const matchedRoute = ROUTE_PERMISSION_MAP.find((r) =>
    pathname === r.prefix || pathname.startsWith(`${r.prefix}/`)
  );

  if (matchedRoute && !hasPermission(matchedRoute.perm)) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-200 p-6 text-center animate-in fade-in duration-200">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center mx-auto text-rose-600 mb-4 shadow-xs">
            <ShieldAlert className="w-7 h-7" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 mb-2">
            <span>Signed in as:</span>
            <span className="text-[#087E80] capitalize font-bold">{user?.role_name || user?.role}</span>
          </div>

          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Access Restricted (403 Forbidden)
          </h2>
          <p className="text-xs text-slate-600 mt-2 leading-relaxed">
            Your role does not possess the granular permissions required to access the{' '}
            <span className="font-semibold text-slate-800">{matchedRoute.module}</span> module (
            <code className="bg-slate-100 text-slate-700 px-1 py-0.5 rounded text-[10px]">
              {matchedRoute.perm}
            </code>
            ).
          </p>

          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2">
            <Link
              href="/dashboard"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Back to Dashboard</span>
            </Link>

            <button
              type="button"
              onClick={logout}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return children;
}

