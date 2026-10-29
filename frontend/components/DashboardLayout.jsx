'use client';

import React from 'react';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import NewJobDrawer from '@/components/jobs/NewJobDrawer';
import { useApp } from '@/context/AppContext';

export default function DashboardLayout({
  children,
  title = 'Dashboard',
  subtitle,
  searchPlaceholder,
  actionButton,
  backUrl,
}) {
  const { isSidebarCollapsed } = useApp();

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-slate-800 flex overflow-x-hidden">
      {/* Left Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-h-screen min-w-0 w-full transition-all duration-200 overflow-x-hidden ${
          isSidebarCollapsed ? 'lg:ml-[68px]' : 'lg:ml-[214px]'
        }`}
      >
        {/* Top Header */}
        <Header
          title={title}
          subtitle={subtitle}
          searchPlaceholder={searchPlaceholder}
          actionButton={actionButton}
          backUrl={backUrl}
        />

        {/* Page Content */}
        <main className="flex-1 p-3 sm:p-5 lg:p-6 space-y-4 sm:space-y-5 min-w-0 w-full flex flex-col">
          {children}
        </main>
      </div>

      {/* Global New Appointment Slide-Over Drawer */}
      <NewJobDrawer />
    </div>
  );
}
