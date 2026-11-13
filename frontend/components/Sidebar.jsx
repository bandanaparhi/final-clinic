'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  LayoutGrid,
  Users,
  Calendar,
  CalendarClock,
  Sparkles,
  CheckSquare,
  Package,
  Wrench,
  ShieldCheck,
  BarChart3,
  FileText,
  Settings,
  ChevronDown,
  LogOut,
  Building2,
  X,
  Activity,
  UserCheck,
  Stethoscope,
  Pill,
  UserCog,
  Shield,
  Receipt,
  PackagePlus,
  AlertTriangle,
  AlertCircle,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function Sidebar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const {
    user,
    logout,
    hasPermission,
    isSidebarCollapsed,
    isMobileSidebarOpen,
    closeMobileSidebar,
    toggleSidebar,
    activeBranch,
  } = useApp();

  const isCollapsed = isSidebarCollapsed && !isMobileSidebarOpen;
  const roleSlug = (user?.role || '').toLowerCase();

  // Strict role-specific navigation menus matching RBAC specification
  const getNavItems = () => {
    if (roleSlug === 'doctor') {
      return [
        { name: 'Dashboard', href: '/dashboard', icon: LayoutGrid },
        { name: 'My Appointments', href: '/appointments', icon: Calendar },
        { name: 'My Patients', href: '/clients', icon: Users },
        { name: 'Consultation', href: '/consultation', icon: Stethoscope },
        { name: 'Prescriptions', href: '/prescriptions', icon: Pill },
        { name: 'Follow-ups', href: '/follow-ups', icon: CalendarClock },
        { name: 'My Availability', href: '/profile?tab=availability', icon: CalendarClock },
        { name: 'My Profile', href: '/profile', icon: UserCheck },
      ];
    }

    if (roleSlug === 'receptionist') {
      return [
        { name: 'Dashboard', href: '/dashboard', icon: LayoutGrid },
        { name: 'Patients', href: '/clients', icon: Users },
        { name: 'Appointments', href: '/appointments', icon: Calendar },
        { name: 'OPD Queue', href: '/appointments?view=list', icon: Activity },
        { name: 'Billing', href: '/billing', icon: Receipt },
        { name: 'Invoices', href: '/invoices', icon: FileText },
        { name: 'Doctor Availability', href: '/staff', icon: CalendarClock },
        { name: 'Follow-ups', href: '/follow-ups', icon: CalendarClock },
        { name: 'My Profile', href: '/profile', icon: UserCheck },
      ];
    }

    if (roleSlug === 'pharmacist') {
      return [
        { name: 'Dashboard', href: '/dashboard', icon: LayoutGrid },
        { name: 'Pharmacy', href: '/pharmacy', icon: Pill },
        { name: 'Dispensing', href: '/pharmacy?tab=dispense', icon: Sparkles },
        { name: 'Inventory', href: '/inventory', icon: Package },
        { name: 'Stock Management', href: '/inventory', icon: PackagePlus },
        { name: 'Near Expiry', href: '/pharmacy?tab=near-expiry', icon: AlertTriangle },
        { name: 'Low Stock Alerts', href: '/pharmacy?tab=low-stock', icon: AlertCircle },
        { name: 'Billing & Invoices', href: '/billing', icon: FileText },
        { name: 'Payment History', href: '/billing?tab=payments', icon: Receipt },
        { name: 'My Profile', href: '/profile', icon: UserCheck },
      ];
    }

    if (roleSlug === 'billing_staff') {
      return [
        { name: 'Dashboard', href: '/dashboard', icon: LayoutGrid },
        { name: 'Billing', href: '/billing', icon: Receipt },
        { name: 'Invoices', href: '/invoices', icon: FileText },
        { name: 'Payment History', href: '/billing?tab=payments', icon: Receipt },
        { name: 'Patients', href: '/clients', icon: Users },
        { name: 'Clinical Services', href: '/services', icon: Stethoscope },
        { name: 'Reports', href: '/reports', icon: BarChart3 },
        { name: 'My Profile', href: '/profile', icon: UserCheck },
      ];
    }

    // Default: SUPER_ADMIN & CLINIC_ADMIN complete 15-item system menu
    return [
      { name: 'Dashboard', href: '/dashboard', icon: LayoutGrid },
      { name: 'User Management', href: '/users', icon: UserCog },
      { name: 'Appointments', href: '/appointments', icon: Calendar },
      { name: 'OPD Queue', href: '/appointments?view=list', icon: Activity },
      { name: 'Patients', href: '/clients', icon: Users },
      { name: 'Doctors', href: '/staff', icon: UserCheck },
      { name: 'Doctor Availability', href: '/staff', icon: CalendarClock },
      { name: 'Consultations', href: '/consultation', icon: Stethoscope },
      { name: 'Prescriptions', href: '/prescriptions', icon: Pill },
      { name: 'Pharmacy', href: '/pharmacy', icon: Pill },
      { name: 'Inventory', href: '/inventory', icon: Package },
      { name: 'Billing', href: '/billing', icon: Receipt },
      { name: 'Invoices', href: '/invoices', icon: FileText },
      { name: 'Clinical Services', href: '/services', icon: Stethoscope },
      { name: 'Equipment & SOPs', href: '/checklists', icon: CheckSquare },
      { name: 'Reports', href: '/reports', icon: BarChart3, badge: '1' },
      { name: 'Settings', href: '/settings', icon: Settings },
    ];
  };

  const navItems = getNavItems();

  const userInitials = (user?.full_name || user?.username || 'AC')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <>
      {/* Mobile overlay */}
      {isMobileSidebarOpen && (
        <div
          onClick={closeMobileSidebar}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 lg:hidden animate-in fade-in duration-200"
        />
      )}

      <aside
        className={`fixed top-0 left-0 z-50 h-screen bg-white border-r border-slate-200 transition-all duration-200 flex flex-col justify-between select-none ${
          isMobileSidebarOpen ? 'translate-x-0 w-[240px] shadow-2xl' : '-translate-x-full lg:translate-x-0'
        } ${
          isSidebarCollapsed ? 'lg:w-[68px]' : 'lg:w-[214px]'
        }`}
      >
        {/* Top Area: Logo & Branch Selector */}
        <div className="flex flex-col">
          {/* Logo Brand Header */}
          <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200">
            <Link
              href="/dashboard"
              onClick={closeMobileSidebar}
              className="flex items-center gap-3 overflow-hidden"
            >
              <div className="w-9 h-9 rounded-xl bg-teal-100 flex items-center justify-center shrink-0 border border-teal-300 shadow-2xs">
                <div className="relative">
                  <Activity className="w-5 h-5 text-[#087E80] stroke-[2.5]" />
                  <Sparkles className="w-2.5 h-2.5 text-[#087E80] absolute -top-1 -right-1" />
                </div>
              </div>
              {!isCollapsed && (
                <div className="flex items-center gap-1.5 overflow-hidden">
                  <span className="font-black text-lg text-black tracking-tight">Goclinicbox</span>
                </div>
              )}
            </Link>

            <button
              onClick={closeMobileSidebar}
              aria-label="Close sidebar menu"
              className="lg:hidden p-1 text-slate-600 hover:text-black rounded"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>

          {/* Clinic Brand Card */}
          <div className="p-3 border-b border-slate-200">
            <div
              className={`w-full bg-slate-100 border border-slate-300 rounded-lg p-2 flex items-center ${
                isCollapsed ? 'justify-center px-0' : 'justify-start gap-2'
              }`}
              title="New Life Clinic"
            >
              <div className="w-7 h-7 rounded-md bg-[#087E80] text-white flex items-center justify-center font-black text-xs shrink-0 shadow-xs">
                NL
              </div>
              {!isCollapsed && (
                <div className="truncate">
                  <div className="text-xs font-black text-black truncate leading-tight">
                    New Life Clinic
                  </div>
                  <div className="text-[10px] text-teal-900 font-extrabold flex items-center gap-1">
                    <span>Super-Speciality Clinic</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Navigation Links List */}
          <nav className="p-2 space-y-1 overflow-y-auto max-h-[calc(100vh-200px)]">
            {navItems.map((item) => {
              const Icon = item.icon;
              const currentTab = searchParams ? searchParams.get('tab') : null;
              const currentView = searchParams ? searchParams.get('view') : null;

              let isActive = false;
              if (item.href === '/profile?tab=availability') {
                isActive = pathname === '/profile' && currentTab === 'availability';
              } else if (item.href === '/profile') {
                isActive = pathname === '/profile' && currentTab !== 'availability';
              } else if (item.href === '/appointments?view=list') {
                isActive = pathname === '/appointments' && currentView === 'list';
              } else if (item.href === '/appointments') {
                isActive = pathname === '/appointments' && currentView !== 'list';
              } else if (item.href === '/billing?tab=payments') {
                isActive = pathname === '/billing' && (currentTab === 'payments' || currentTab === 'paid');
              } else if (item.href === '/invoices') {
                isActive = pathname.startsWith('/invoices');
              } else if (item.href === '/billing') {
                isActive = pathname.startsWith('/billing') && currentTab !== 'payments' && currentTab !== 'paid';
              } else if (item.href === '/dashboard') {
                isActive = pathname === '/dashboard' || pathname === '/';
              } else if (item.href === '/clients') {
                isActive = pathname.startsWith('/clients');
              } else {
                isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(`${item.href}/`));
              }

              const isCollapsedOnCurrentView = isSidebarCollapsed && !isMobileSidebarOpen;

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs sm:text-[13px] font-bold transition-all group relative ${
                    isActive
                      ? 'bg-teal-100 text-teal-950 font-black border border-teal-300'
                      : 'text-slate-800 hover:text-black hover:bg-slate-100'
                  } ${isCollapsedOnCurrentView ? 'justify-center px-0' : ''}`}
                  title={isCollapsedOnCurrentView ? item.name : undefined}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-[#087E80] stroke-[2.5]' : 'text-slate-700 stroke-[2] group-hover:text-black'
                    }`}
                  />
                  {!isCollapsedOnCurrentView && (
                    <span className="truncate flex-1">{item.name}</span>
                  )}

                  {!isCollapsedOnCurrentView && item.badge && (
                    <span className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                      {item.badge}
                    </span>
                  )}

                  {/* Collapsed Tooltip */}
                  {isCollapsedOnCurrentView && (
                    <div className="absolute left-full ml-2 px-2 py-1 bg-slate-900 text-white text-xs font-bold rounded opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">
                      {item.name}
                    </div>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Authenticated User Profile */}
        <div className="p-3 border-t border-slate-200 bg-white">
          <div
            className={`flex items-center gap-2.5 ${
              isCollapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            <Link
              href="/profile"
              onClick={closeMobileSidebar}
              className="flex items-center gap-2 overflow-hidden hover:opacity-80 transition-opacity cursor-pointer flex-1"
              title="View Profile & Settings"
            >
              <div className="w-7 h-7 rounded-full bg-[#087E80] text-white flex items-center justify-center text-xs font-black shrink-0 shadow-xs">
                {userInitials}
              </div>
              {!isCollapsed && (
                <div className="truncate">
                  <div className="text-xs font-black text-black truncate leading-tight">
                    {user?.full_name || user?.username || 'User'}
                  </div>
                  <div className="text-xs font-bold text-slate-800 truncate leading-tight capitalize">
                    {user?.role_name || user?.role || 'Staff'} · Online
                  </div>
                </div>
              )}
            </Link>

            {!isCollapsed && (
              <button
                type="button"
                onClick={logout}
                className="p-1 text-slate-600 hover:text-rose-700 rounded transition-colors cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-4 h-4 stroke-[2.5]" />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
