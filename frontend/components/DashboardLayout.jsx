'use client';

import React from 'react';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import { useUI } from '@/context/AppContext';

export default function DashboardLayout({
  children,
  title = 'Dashboard',
  subtitle,
  searchPlaceholder,
  actionButton,
  backUrl,
  titleExtra,
}) {
  const { isSidebarCollapsed } = useUI();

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
          titleExtra={titleExtra}
        />

        {/* Page Content */}
        <main className="flex-1 p-2.5 sm:p-3 lg:p-4 min-w-0 w-full flex flex-col [&>.mx-auto]:w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
