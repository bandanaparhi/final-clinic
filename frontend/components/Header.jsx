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
  ShieldCheck,
  KeyRound,
  LogOut,
  User as UserIcon,
  UserCog,
  ChevronDown,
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
    user,
    logout,
    hasPermission,
    changePassword,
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
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState({ text: '', type: '' });
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const notifRef = useRef(null);
  const userMenuRef = useRef(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        if (isNotificationsOpen) {
          toggleNotifications();
        }
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isNotificationsOpen, toggleNotifications]);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!oldPassword || !newPassword) {
      setPasswordMsg({ text: 'Please fill in all fields.', type: 'error' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ text: 'New passwords do not match.', type: 'error' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordMsg({ text: 'New password must be at least 6 characters.', type: 'error' });
      return;
    }

    setIsChangingPassword(true);
    setPasswordMsg({ text: '', type: '' });
    try {
      await changePassword(oldPassword, newPassword);
      setPasswordMsg({ text: 'Password successfully updated!', type: 'success' });
      setTimeout(() => {
        setShowPasswordModal(false);
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPasswordMsg({ text: '', type: '' });
      }, 1500);
    } catch (err) {
      setPasswordMsg({ text: err.message || 'Failed to update password.', type: 'error' });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const getRoleBadge = (role) => {
    switch (role) {
      case 'super_admin':
        return 'bg-rose-100 text-rose-950 border-rose-300 font-black';
      case 'clinic_admin':
        return 'bg-indigo-100 text-indigo-950 border-indigo-300 font-black';
      case 'doctor':
        return 'bg-teal-100 text-teal-950 border-teal-300 font-black';
      case 'receptionist':
        return 'bg-blue-100 text-blue-950 border-blue-300 font-black';
      case 'pharmacist':
        return 'bg-amber-100 text-amber-950 border-amber-300 font-black';
      case 'billing_staff':
        return 'bg-emerald-100 text-emerald-950 border-emerald-300 font-black';
      default:
        return 'bg-slate-200 text-black border-slate-300 font-black';
    }
  };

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
    <header className="sticky top-0 z-30 bg-white border-b border-slate-300 h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sm:gap-6 min-w-0 shadow-xs">
      {/* Left side: Hamburger toggle + Back Button + Title + Subtitle */}
      <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1 sm:flex-initial">
        <button
          onClick={toggleSidebar}
          aria-label="Toggle sidebar"
          className="p-2 rounded-xl border border-slate-300 text-black hover:bg-slate-100 transition-colors shrink-0 cursor-pointer shadow-2xs"
        >
          <Menu className="w-4 h-4 stroke-[2.5]" />
        </button>

        {backUrl && (
          <Link
            href={backUrl}
            className="p-2 sm:px-3 sm:py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs font-black shadow-2xs transition-colors shrink-0 flex items-center gap-2"
            title="Go back"
          >
            <ArrowLeft className="w-4 h-4 text-black stroke-[2.5]" />
            <span className="hidden xs:inline">Back</span>
          </Link>
        )}

        <div className="min-w-0 flex flex-col justify-center py-0.5">
          <div className="flex items-center gap-2">
            <h1 className="font-black text-black text-sm sm:text-base lg:text-lg leading-tight truncate">
              {title}
            </h1>
          </div>
          <div className="text-xs font-bold text-slate-800 flex items-center gap-2 mt-1 leading-tight min-w-0">
            {subtitle ? (
              <span className="truncate max-w-[130px] xs:max-w-[220px] sm:max-w-md text-slate-800 block">
                {subtitle}
              </span>
            ) : (
              <div className="truncate max-w-[150px] xs:max-w-[240px] sm:max-w-none flex items-center gap-1.5">
                <span className="font-extrabold text-black">{activeBranch}</span>
                <span className="text-slate-400 font-bold">·</span>
                <span className="hidden sm:inline font-bold text-slate-800 capitalize">
                  {user?.role_name || user?.role?.replace('_', ' ') || 'Staff'} ·{' '}
                </span>
                <span className="font-bold text-slate-800">Active</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right side: Search + Actions + New Job Button */}
      <div className="flex items-center gap-3 sm:gap-4 lg:gap-4.5 shrink-0">
        {/* Search bar */}
        <div className="relative hidden md:flex items-center mr-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 pointer-events-none stroke-[2.5]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-60 lg:w-80 pl-10 pr-12 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl text-black placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] transition-all"
          />
          <kbd className="absolute right-3 text-xs bg-slate-200 text-black px-1.5 py-0.5 rounded-md font-mono font-bold pointer-events-none">
            ⌘K
          </kbd>
        </div>

        {/* Help button */}
        <button
          type="button"
          onClick={() => setShowHelpModal(true)}
          className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 text-black hover:bg-slate-100 text-xs font-bold transition-colors cursor-pointer shadow-2xs"
        >
          <Headphones className="w-4 h-4 text-black stroke-[2.5]" />
          <span>Help</span>
        </button>

        {/* Fullscreen icon */}
        <button
          type="button"
          onClick={toggleFullscreen}
          className="p-2.5 rounded-xl border border-slate-300 text-black hover:bg-slate-100 transition-colors hidden sm:block cursor-pointer shadow-2xs"
          title="Toggle Fullscreen"
        >
          <Maximize2 className="w-4 h-4 stroke-[2.5]" />
        </button>

        {/* Notification Bell with indicator */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={toggleNotifications}
            aria-label="Notifications"
            className="p-2.5 rounded-xl border border-slate-300 text-black hover:bg-slate-100 transition-colors relative cursor-pointer shadow-2xs"
          >
            <Bell className="w-4 h-4 stroke-[2.5]" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose-600 rounded-full ring-2 ring-white animate-pulse" />
            )}
          </button>

          {/* Notifications Dropdown Panel */}
          {isNotificationsOpen && (
            <div className="absolute right-0 mt-3 w-80 sm:w-96 bg-white rounded-xl shadow-xl border border-slate-300 py-2.5 z-50 text-black animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-black">Notifications</span>
                  {unreadCount > 0 && (
                    <span className="bg-teal-100 text-teal-950 text-xs font-black px-2 py-0.5 rounded border border-teal-300">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-xs text-[#087E80] hover:underline font-bold cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-200">
                {notifications.map((item) => (
                  <div
                    key={item.id}
                    className={`px-4 py-3 hover:bg-slate-50 transition-colors text-left flex items-start gap-3 ${
                      item.unread ? 'bg-teal-50/50' : ''
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {item.type === 'warning' && (
                        <AlertCircle className="w-4 h-4 text-amber-600 stroke-[2.5]" />
                      )}
                      {item.type === 'success' && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 stroke-[2.5]" />
                      )}
                      {item.type === 'info' && (
                        <Info className="w-4 h-4 text-[#087E80] stroke-[2.5]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-black text-black truncate">
                          {item.title}
                        </span>
                        <span className="text-xs font-bold text-slate-700 shrink-0 ml-2">
                          {item.time}
                        </span>
                      </div>
                      <p className="text-xs text-slate-800 font-medium line-clamp-2 mt-1 leading-snug">
                        {item.message}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Primary Action Button or role-conditioned default */}
        {actionButton ? (
          actionButton
        ) : hasPermission('appointments:create') ? (
          <Link
            href="/appointments/new"
            className="flex items-center gap-2 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-4 py-2 rounded-xl text-xs font-black shadow-xs transition-colors shrink-0 ml-0.5"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span className="hidden xs:inline">New Appointment</span>
          </Link>
        ) : null}

        {/* User Profile Menu */}
        <div className="relative ml-0.5" ref={userMenuRef}>
          <button
            type="button"
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
            className="flex items-center gap-3 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 transition-colors cursor-pointer shadow-2xs"
          >
            <div className="w-8 h-8 rounded-full bg-[#087E80] text-white flex items-center justify-center text-xs font-black shrink-0 shadow-2xs">
              {(user?.full_name || user?.username || 'U').slice(0, 2).toUpperCase()}
            </div>
            <div className="hidden md:flex flex-col text-left">
              <span className="text-xs font-black text-black leading-tight truncate max-w-[120px]">
                {user?.full_name?.split(' ')[0] || user?.username || 'Account'}
              </span>
              <span className={`text-[10px] font-black mt-0.5 px-1.5 py-0.5 rounded border inline-block leading-tight capitalize ${getRoleBadge(user?.role)}`}>
                {user?.role_name || user?.role || 'Staff'}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-black stroke-[2.5]" />
          </button>

          {isUserMenuOpen && (
            <div className="absolute right-0 mt-3 w-64 bg-white rounded-xl shadow-xl border border-slate-300 py-1.5 z-50 animate-in fade-in duration-150">
              <div className="px-4 py-3 border-b border-slate-200">
                <p className="text-sm font-black text-black truncate">
                  {user?.full_name || user?.username}
                </p>
                <p className="text-xs font-bold text-slate-800 truncate mt-0.5">{user?.email || 'Active User'}</p>
                <div className="mt-2">
                  <span className={`text-xs font-black px-2 py-0.5 rounded border inline-block ${getRoleBadge(user?.role)}`}>
                    {user?.role_name || user?.role}
                  </span>
                </div>
              </div>

              <div className="py-1">
                {hasPermission('users:view') && (
                  <Link
                    href="/users"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="w-full px-4 py-2.5 text-left text-xs font-bold text-black hover:bg-slate-100 flex items-center gap-2.5 cursor-pointer transition-colors"
                  >
                    <UserCog className="w-4 h-4 text-black stroke-[2.2]" />
                    <span>User Management</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    setShowPasswordModal(true);
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-bold text-black hover:bg-slate-100 flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <KeyRound className="w-4 h-4 text-black stroke-[2.2]" />
                  <span>Change Password</span>
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full px-4 py-2.5 text-left text-xs font-bold text-rose-700 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4 text-rose-700 stroke-[2.2]" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-sm p-6 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                  <KeyRound className="w-4 h-4 stroke-[2.5]" />
                </div>
                <h3 className="font-black text-black text-base">Update Password</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-black hover:bg-slate-100 cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            {passwordMsg.text && (
              <div
                className={`mt-3 p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
                  passwordMsg.type === 'error'
                    ? 'bg-rose-50 text-rose-900 border border-rose-300'
                    : 'bg-emerald-50 text-emerald-900 border border-emerald-300'
                }`}
              >
                {passwordMsg.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0 stroke-[2.5]" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 stroke-[2.5]" />
                )}
                <span>{passwordMsg.text}</span>
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="py-4 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-black mb-1.5">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] focus:outline-none placeholder-slate-400"
                  placeholder="Enter current password"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] focus:outline-none placeholder-slate-400"
                  placeholder="Minimum 6 characters"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] focus:outline-none placeholder-slate-400"
                  placeholder="Re-type new password"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isChangingPassword}
                  className="px-4 py-2 bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-black rounded-xl disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {isChangingPassword ? 'Updating...' : 'Save Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* Goclinicbox Help & Support Desk Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-md p-6 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                  <Headphones className="w-4 h-4 stroke-[2.5]" />
                </div>
                <h3 className="font-black text-black text-base">Goclinicbox Clinic Support Desk</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-black hover:bg-slate-100 cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-3.5 text-xs text-slate-800 font-semibold">
              <p>
                Need assistance with doctor rosters, drug inventory replenishment, or patient billing ledger?
              </p>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-300 space-y-2.5">
                <div>
                  <span className="text-slate-600 block text-xs uppercase font-black">Priority Clinic Hotline</span>
                  <span className="text-black font-black text-sm sm:text-base">+91 (800) 246-CLINIC</span>
                </div>
                <div>
                  <span className="text-slate-600 block text-xs uppercase font-black">Medical IT Dispatch</span>
                  <span className="text-[#087E80] font-black text-xs sm:text-sm">support@goclinicbox.in</span>
                </div>
                <div>
                  <span className="text-slate-600 block text-xs uppercase font-black">Operational Hours</span>
                  <span className="text-black font-extrabold text-xs">24/7 Clinical Systems Operations</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="px-5 py-2 rounded-xl bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-black cursor-pointer shadow-xs"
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
