'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  Menu,
  Search,
  Headphones,
  CalendarCheck,
  Maximize2,
  Bell,
  Plus,
  CheckCircle2,
  AlertCircle,
  Info,
  ExternalLink,
  ArrowLeft,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function Header({
  title = 'Dashboard',
  subtitle,
  searchPlaceholder = 'Search patients by name, mobile or UHID...',
  actionButton,
  backUrl,
}) {
  const {
    toggleSidebar,
    searchQuery,
    setSearchQuery,
    setIsNewJobModalOpen,
    isNotificationsOpen,
    toggleNotifications,
    notifications,
    markAllNotificationsRead,
    activeBranch,
  } = useApp();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const notifRef = useRef(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        if (isNotificationsOpen) {
          toggleNotifications();
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isNotificationsOpen, toggleNotifications]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
        setIsFullscreen(false);
      }
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 h-14 px-3 sm:px-6 flex items-center justify-between gap-2 min-w-0">
      {/* Left side: Hamburger toggle + Back Button + Title + Subtitle */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 sm:flex-initial">
        <button
          onClick={toggleSidebar}
          aria-label="Toggle sidebar"
          className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>

        {backUrl && (
          <Link
            href={backUrl}
            className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 text-xs font-semibold shadow-2xs transition-colors shrink-0 flex items-center gap-1.5"
            title="Go back"
          >
            <ArrowLeft className="w-4 h-4 text-slate-500" />
            <span className="hidden xs:inline">Back</span>
          </Link>
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-bold text-slate-900 text-sm sm:text-base leading-none truncate">
              {title}
            </h1>
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5 leading-none min-w-0">
            {subtitle ? (
              <span className="truncate max-w-[130px] xs:max-w-[220px] sm:max-w-md text-slate-500 block">
                {subtitle}
              </span>
            ) : (
              <div className="truncate max-w-[150px] xs:max-w-[240px] sm:max-w-none">
                <span className="font-medium text-slate-700">{activeBranch}</span>
                <span className="mx-1">·</span>
                <span className="hidden sm:inline">Clinic admin · </span>
                <span>Mon, 26 Oct 2026</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right side: Search + Actions + New Job Button */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Search bar */}
        <div className="relative hidden md:flex items-center">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-56 lg:w-72 pl-8 pr-10 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] transition-all"
          />
          <kbd className="absolute right-2 text-[10px] bg-slate-200/80 text-slate-500 px-1 py-0.5 rounded font-sans font-medium pointer-events-none">
            ⌘K
          </kbd>
        </div>

        {/* Upgrade / Quick Action Badge Button (matches screenshot) */}
        <button className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors">
          <span className="text-[#087E80] font-semibold">⚡ Upgrade</span>
        </button>

        {/* Help button */}
        <button
          onClick={() => setShowHelpModal(true)}
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors"
        >
          <Headphones className="w-3.5 h-3.5 text-slate-500" />
          <span>Help</span>
        </button>

        {/* Fullscreen icon */}
        <button
          onClick={toggleFullscreen}
          className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors hidden sm:block"
          title="Toggle Fullscreen"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        {/* Notification Bell with indicator */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={toggleNotifications}
            aria-label="Notifications"
            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors relative"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose-500 rounded-full ring-2 ring-white animate-pulse" />
            )}
          </button>

          {/* Notifications Dropdown Panel */}
          {isNotificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50 text-slate-800 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="px-3.5 py-2 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900">Notifications</span>
                  {unreadCount > 0 && (
                    <span className="bg-teal-50 text-[#087E80] text-[10px] font-semibold px-1.5 py-0.5 rounded">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllNotificationsRead}
                    className="text-[11px] text-[#087E80] hover:underline font-medium"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {notifications.map((item) => (
                  <div
                    key={item.id}
                    className={`px-3.5 py-2.5 hover:bg-slate-50 transition-colors text-left flex items-start gap-2.5 ${
                      item.unread ? 'bg-teal-50/30' : ''
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {item.type === 'warning' && (
                        <AlertCircle className="w-4 h-4 text-amber-500" />
                      )}
                      {item.type === 'success' && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      )}
                      {item.type === 'info' && (
                        <Info className="w-4 h-4 text-[#087E80]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-900 truncate">
                          {item.title}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0 ml-2">
                          {item.time}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5 leading-snug">
                        {item.message}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Primary Action Button */}
        {actionButton ? (
          actionButton
        ) : (
          <Link
            href="/appointments/new"
            className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>New Appointment</span>
          </Link>
        )}
      </div>

      {/* Goclinicbox Help & Support Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md p-5 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
                  <Headphones className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm">Goclinicbox Clinic Support Desk</h3>
              </div>
              <button
                onClick={() => setShowHelpModal(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-3 text-xs text-slate-600">
              <p>
                Need assistance with team dispatch, chemical restocking, or client invoice reconciliation?
              </p>
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5 font-medium">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Priority Hotline</span>
                  <span className="text-slate-900 font-bold text-sm">+91 (800) 246-FLOW</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Email Dispatch</span>
                  <span className="text-[#087E80] font-semibold">support@cleanflow.io</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Operational Hours</span>
                  <span className="text-slate-700">24/7 Facility Management Desk</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setShowHelpModal(false)}
                className="px-4 py-1.5 rounded-lg bg-[#087E80] text-white text-xs font-semibold"
              >
                Close Support
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
