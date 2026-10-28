'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
} from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function Sidebar() {
  const pathname = usePathname();
  const {
    isSidebarCollapsed,
    isMobileSidebarOpen,
    closeMobileSidebar,
    toggleSidebar,
    activeBranch,
    setActiveBranch,
  } = useApp();
  const [showBranchMenu, setShowBranchMenu] = useState(false);

  const isCollapsed = isSidebarCollapsed && !isMobileSidebarOpen;

  const branches = ['Arogya Skin Clinic', 'Arogya Dental Care', 'Arogya Polyclinic'];

  const navItems = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutGrid },
    { name: 'Appointments', href: '/appointments', icon: Calendar },
    { name: 'Patients', href: '/clients', icon: Users },
    { name: 'Follow-ups', href: '/follow-ups', icon: CalendarClock },
    { name: 'Doctors & Staff', href: '/staff', icon: UserCheck },
    { name: 'Clinical Services', href: '/services', icon: Stethoscope },
    { name: 'Pharmacy', href: '/pharmacy', icon: Pill },
    { name: 'Inventory', href: '/inventory', icon: Package },
    { name: 'Medical Equipment', href: '/equipment', icon: Wrench },
    { name: 'Clinical SOPs', href: '/checklists', icon: CheckSquare },
    { name: 'NABH Audits', href: '/inspections', icon: ShieldCheck },
    { name: 'Reports', href: '/reports', icon: BarChart3, badge: '1' },
    { name: 'Billing & Invoices', href: '/billing', icon: FileText },
    { name: 'Clinic Settings', href: '/settings', icon: Settings },
  ];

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
          <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100">
            <Link
              href="/dashboard"
              onClick={closeMobileSidebar}
              className="flex items-center gap-2.5 overflow-hidden"
            >
              <div className="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center shrink-0 border border-teal-100/80">
                <div className="relative">
                  <Activity className="w-4 h-4 text-[#087E80]" />
                  <Sparkles className="w-2.5 h-2.5 text-[#087E80] absolute -top-1 -right-1" />
                </div>
              </div>
              {!isCollapsed && (
                <div className="flex items-center gap-1.5 overflow-hidden">
                  <span className="font-bold text-[15px] text-slate-900 tracking-tight">Goclinicbox</span>
                </div>
              )}
            </Link>

            <button
              onClick={closeMobileSidebar}
              aria-label="Close sidebar menu"
              className="lg:hidden p-1 text-slate-400 hover:text-slate-600 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Branch Switcher Card */}
          <div className="p-3 border-b border-slate-100">
            <div className="relative">
              <button
                onClick={() => setShowBranchMenu(!showBranchMenu)}
                className={`w-full bg-slate-50 hover:bg-slate-100/80 border border-slate-200/70 rounded-lg p-2 flex items-center transition-colors text-left ${
                  isCollapsed ? 'justify-center px-0' : 'justify-between'
                }`}
                title={activeBranch}
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  <div className="w-7 h-7 rounded-md bg-purple-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                    AC
                  </div>
                  {!isCollapsed && (
                    <div className="truncate">
                      <div className="text-xs font-semibold text-slate-800 truncate leading-tight">
                        {activeBranch}
                      </div>
                      <div className="text-[10px] text-slate-500 font-medium flex items-center gap-1">
                        <span>Switch Branch</span>
                      </div>
                    </div>
                  )}
                </div>
                {!isCollapsed && (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
                )}
              </button>

              {/* Branch Dropdown */}
              {showBranchMenu && !isCollapsed && (
                <div className="absolute top-full left-0 mt-1 w-full bg-white rounded-lg border border-slate-200 shadow-lg py-1 z-50">
                  <div className="px-3 py-1.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Select Branch
                  </div>
                  {branches.map((branch) => (
                    <button
                      key={branch}
                      onClick={() => {
                        setActiveBranch(branch);
                        setShowBranchMenu(false);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs flex items-center gap-2 hover:bg-slate-50 transition-colors ${
                        activeBranch === branch ? 'text-[#087E80] font-semibold bg-teal-50/60' : 'text-slate-700'
                      }`}
                    >
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      <span className="truncate">{branch}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Navigation Links List */}
          <nav className="p-2 space-y-0.5 overflow-y-auto max-h-[calc(100vh-200px)]">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href === '/dashboard' && pathname === '/') ||
                (item.href === '/clients' && pathname.startsWith('/clients')) ||
                (item.href === '/billing' && (pathname.startsWith('/billing') || pathname.startsWith('/invoices')));

              const isCollapsedOnCurrentView = isSidebarCollapsed && !isMobileSidebarOpen;

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-all group relative ${
                    isActive
                      ? 'bg-teal-50 text-[#087E80] font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  } ${isCollapsedOnCurrentView ? 'justify-center px-0' : ''}`}
                  title={isCollapsedOnCurrentView ? item.name : undefined}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-[#087E80]' : 'text-slate-400 group-hover:text-slate-600'
                    }`}
                  />
                  {!isCollapsedOnCurrentView && (
                    <span className="truncate flex-1">{item.name}</span>
                  )}

                  {!isCollapsedOnCurrentView && item.badge && (
                    <span className="w-4 h-4 rounded-full bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      {item.badge}
                    </span>
                  )}

                  {/* Collapsed Tooltip */}
                  {isCollapsedOnCurrentView && (
                    <div className="absolute left-full ml-2 px-2 py-1 bg-slate-900 text-white text-xs rounded opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">
                      {item.name}
                    </div>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Admin Profile */}
        <div className="p-3 border-t border-slate-200 bg-white">
          <div
            className={`flex items-center gap-2.5 ${
              isCollapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            <div className="flex items-center gap-2 overflow-hidden">
              <div className="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-semibold shrink-0 shadow-xs">
                KC
              </div>
              {!isCollapsed && (
                <div className="truncate">
                  <div className="text-xs font-semibold text-slate-900 truncate leading-tight">
                    Karan Choudhary
                  </div>
                  <div className="text-[10px] text-slate-500 truncate leading-tight">
                    Clinic admin · My account
                  </div>
                </div>
              )}
            </div>

            {!isCollapsed && (
              <button
                className="p-1 text-slate-400 hover:text-slate-600 rounded transition-colors"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
