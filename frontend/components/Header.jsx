'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  Menu,
  Search,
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
  Briefcase,
  CalendarClock,
  Phone,
  Mail,
  Building2,
  Sparkles,
} from 'lucide-react';
import { useAuth, useUI } from '@/context/AppContext';

export default function Header({
  title = 'Dashboard',
  subtitle,
  searchPlaceholder = 'Search patients by name, mobile or UHID...',
  actionButton,
  backUrl,
}) {
  const { user, logout, hasPermission, changePassword } = useAuth();
  const { toggleSidebar, searchQuery, setSearchQuery, isNotificationsOpen, toggleNotifications, notifications, markAllNotificationsRead, activeBranch, latestFollowUp } = useUI();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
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
    switch (role?.toLowerCase()) {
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

  const formatRoleName = (role, roleName) => {
    if (roleName) return roleName;
    if (!role) return 'Staff';
    switch (role.toLowerCase()) {
      case 'super_admin':
        return 'Super Admin';
      case 'clinic_admin':
        return 'Clinic Admin';
      case 'billing_staff':
        return 'Billing Staff';
      case 'doctor':
        return 'Doctor';
      case 'receptionist':
        return 'Receptionist';
      case 'pharmacist':
        return 'Pharmacist';
      default:
        return role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    }
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    const cleaned = name.replace(/\(.*?\)/g, '').trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    if (/^(dr\.?|mr\.?|mrs\.?|ms\.?)$/i.test(parts[0]) && parts.length > 2) {
      return (parts[1][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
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
    <header className="sticky top-0 z-30 bg-white border-b border-slate-300 min-h-16 px-3 sm:px-6 lg:px-8 flex flex-col justify-center min-w-0 shadow-xs">
      <div className="flex items-center justify-between gap-2 sm:gap-4 lg:gap-6 h-16 min-w-0">
        {/* Left side: Hamburger toggle + Back Button + Title + Subtitle */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
          <button
            onClick={toggleSidebar}
            aria-label="Toggle sidebar"
            className="p-1.5 sm:p-2 rounded-xl border border-slate-300 text-black hover:bg-slate-100 transition-colors shrink-0 cursor-pointer shadow-2xs"
          >
            <Menu className="w-4 h-4 stroke-[2.5]" />
          </button>

          {backUrl && (
            <Link
              href={backUrl}
              className="p-1.5 sm:px-3 sm:py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-black text-xs font-black shadow-2xs transition-colors shrink-0 flex items-center gap-2"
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
                <span className="truncate max-w-full xl:max-w-md text-slate-800 block">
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
        <div className="flex items-center gap-1.5 sm:gap-4 lg:gap-4.5 shrink-0">
          {/* Scheduled Follow-Up Navbar Indicator */}
          {latestFollowUp && (
            <Link
              href="/follow-ups"
              className="hidden sm:flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100/90 border border-teal-300 text-teal-950 transition-all text-xs font-black shadow-2xs group cursor-pointer shrink-0"
              title={`Follow-up Scheduled: ${latestFollowUp.patientName} on ${latestFollowUp.followUpDate} (${latestFollowUp.daysLeftText})`}
            >
              <div className="w-5 h-5 rounded-lg bg-[#087E80] text-white flex items-center justify-center shrink-0">
                <CalendarClock className="w-3.5 h-3.5 stroke-[2.5]" />
              </div>
              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                <span className="text-[11px] font-extrabold text-slate-600 hidden xl:inline">Follow-up:</span>
                <span className="hidden xl:block text-xs font-black text-black max-w-[150px] truncate">
                  {latestFollowUp.patientName}
                </span>
                <span className="hidden xl:inline text-teal-600 font-bold">·</span>
                <span className="hidden xl:inline text-xs font-mono font-black text-slate-900 shrink-0">
                  {latestFollowUp.followUpDate}
                </span>
                <span
                  className={`text-[10px] font-black px-1.5 py-0.5 rounded-md border shrink-0 ${
                    latestFollowUp.badgeColor || 'bg-[#087E80] text-white border-[#06696B]'
                  }`}
                >
                  {latestFollowUp.daysLeftText}
                </span>
              </div>
            </Link>
          )}

          {/* Desktop Search bar */}
          <div className="relative hidden xl:flex items-center mr-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 pointer-events-none stroke-[2.5]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-52 2xl:w-80 pl-10 pr-12 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl text-black placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] transition-all"
            />
            <kbd className="absolute right-3 text-xs bg-slate-200 text-black px-1.5 py-0.5 rounded-md font-mono font-bold pointer-events-none">
              ⌘K
            </kbd>
          </div>

          {/* Mobile Search Toggle Icon */}
          <button
            type="button"
            onClick={() => setIsMobileSearchOpen(!isMobileSearchOpen)}
            aria-label="Toggle search input"
            className={`${backUrl ? 'hidden sm:block' : ''} xl:hidden p-2 rounded-xl border border-slate-300 text-black hover:bg-slate-100 transition-colors shrink-0 cursor-pointer shadow-2xs`}
            title="Search"
          >
            <Search className="w-4 h-4 stroke-[2.5]" />
          </button>

          {/* Fullscreen icon */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 sm:p-2.5 rounded-xl border border-slate-300 text-black hover:bg-slate-100 transition-colors hidden sm:block cursor-pointer shadow-2xs"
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
              className="p-2 sm:p-2.5 rounded-xl border border-slate-300 text-black hover:bg-slate-100 transition-colors relative cursor-pointer shadow-2xs"
            >
              <Bell className="w-4 h-4 stroke-[2.5]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose-600 rounded-full ring-2 ring-white animate-pulse" />
              )}
            </button>

            {/* Notifications Dropdown Panel */}
            {isNotificationsOpen && (
              <div className="absolute right-0 mt-3 w-[calc(100vw-1.5rem)] sm:w-96 max-w-sm bg-white rounded-xl shadow-xl border border-slate-300 py-2.5 z-50 text-black animate-in fade-in slide-in-from-top-2 duration-150">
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
            // Phones: page buttons show their icon only, so the title keeps some room
            <div className="shrink-0 max-sm:[&_span]:sr-only">{actionButton}</div>
          ) : hasPermission('appointments:create') ? (
            <Link
              href="/appointments/new"
              className="flex items-center gap-1.5 sm:gap-2 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-2.5 sm:px-4 py-2 rounded-xl text-xs font-black shadow-xs transition-colors shrink-0 ml-0.5"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span className="hidden sm:inline">New Appointment</span>
            </Link>
          ) : null}

          {/* User Profile Menu */}
          <div className="relative ml-0.5" ref={userMenuRef}>
            <button
              type="button"
              onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
              className={`flex items-center gap-2 sm:gap-3 px-2 sm:px-3 py-1.5 rounded-xl border transition-all cursor-pointer shadow-2xs ${
                isUserMenuOpen
                  ? 'bg-slate-100 border-[#087E80] ring-2 ring-[#087E80]/15'
                  : 'bg-white border-slate-300 hover:bg-slate-50 hover:border-slate-400'
              }`}
              title="Open user profile menu"
              aria-expanded={isUserMenuOpen}
            >
              {user?.profile_photo ? (
                <img
                  src={user.profile_photo}
                  alt={user?.full_name || user?.username}
                  className="w-8 h-8 rounded-full object-cover shrink-0 ring-1.5 ring-[#087E80] shadow-2xs"
                />
              ) : user?.full_name?.toLowerCase().includes('abhishek') || user?.username?.toLowerCase().includes('abhishek') ? (
                <img
                  src="/logo.png"
                  alt="Dr. Abhisek Anand"
                  className="w-8 h-8 rounded-full object-cover shrink-0 ring-1 ring-amber-400 shadow-2xs"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#087E80] to-[#0a5c5e] text-white flex items-center justify-center text-xs font-black shrink-0 shadow-2xs ring-1 ring-white">
                  {getInitials(user?.full_name || user?.username)}
                </div>
              )}
              <div className="hidden xl:flex flex-col text-left min-w-0">
                <span className="text-xs font-black text-black leading-tight truncate max-w-[150px] lg:max-w-[200px]">
                  {user?.full_name || user?.username || 'My Profile'}
                </span>
                <span className="text-[10px] font-bold text-slate-700 truncate max-w-[150px] lg:max-w-[180px] leading-tight block mt-0.5">
                  {user?.department
                    ? `${formatRoleName(user?.role, user?.role_name)} · ${user.department}`
                    : formatRoleName(user?.role, user?.role_name)}
                </span>
              </div>
              <ChevronDown
                className={`hidden xs:block w-3.5 h-3.5 text-black stroke-[2.5] transition-transform duration-200 shrink-0 ${
                  isUserMenuOpen ? 'rotate-180 text-[#087E80]' : ''
                }`}
              />
            </button>

            {isUserMenuOpen && (
              <div className="absolute right-0 mt-3 w-[calc(100vw-1.5rem)] sm:w-80 max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-300 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              {/* Profile Card Header */}
              <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50/90 rounded-t-2xl">
                <div className="flex items-start gap-3">
                  {user?.profile_photo ? (
                    <img
                      src={user.profile_photo}
                      alt={user?.full_name || user?.username}
                      className="w-12 h-12 rounded-full object-cover shrink-0 ring-2 ring-[#087E80]/40 shadow-xs"
                    />
                  ) : user?.full_name?.toLowerCase().includes('abhishek') || user?.username?.toLowerCase().includes('abhishek') ? (
                    <img
                      src="/logo.png"
                      alt="Dr. Abhisek Anand"
                      className="w-12 h-12 rounded-full object-cover shrink-0 ring-2 ring-amber-400/80 shadow-xs"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#087E80] to-[#0a5c5e] text-white flex items-center justify-center text-sm font-black shrink-0 shadow-xs ring-2 ring-white">
                      {getInitials(user?.full_name || user?.username)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-black text-black truncate leading-snug">
                      {user?.full_name || user?.username || 'Active User'}
                    </p>
                    <p className="text-[11px] font-bold text-slate-600 truncate mt-0.5">
                      {user?.username ? `@${user.username}` : ''} {user?.id ? `· Staff ID: ${user.id}` : ''}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded border inline-block leading-tight ${getRoleBadge(user?.role)}`}>
                        {formatRoleName(user?.role, user?.role_name)}
                      </span>
                      {user?.department && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded border border-teal-200 bg-teal-50 text-teal-900 inline-block leading-tight truncate max-w-[130px]">
                          {user.department}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Additional user details (email & phone) */}
                {(user?.email || user?.phone) && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200/80 space-y-1 text-[11px] font-bold text-slate-700">
                    {user?.email && (
                      <div className="flex items-center gap-1.5 truncate">
                        <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="truncate">{user.email}</span>
                      </div>
                    )}
                    {user?.phone && (
                      <div className="flex items-center gap-1.5 truncate">
                        <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="truncate">{user.phone}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Menu Navigation Items */}
              <div className="py-1">
                <Link
                  href="/profile?tab=account"
                  onClick={() => setIsUserMenuOpen(false)}
                  className="w-full px-4 py-2 text-left hover:bg-slate-100 flex items-center gap-3 cursor-pointer transition-colors group"
                >
                  <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#087E80] flex items-center justify-center shrink-0 group-hover:bg-teal-100 transition">
                    <UserIcon className="w-4 h-4 stroke-[2.2]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-black text-black block leading-tight">My Complete Profile</span>
                    <span className="text-[10px] font-bold text-slate-600 block leading-tight">Personal &amp; contact details</span>
                  </div>
                </Link>

                <Link
                  href="/profile?tab=professional"
                  onClick={() => setIsUserMenuOpen(false)}
                  className="w-full px-4 py-2 text-left hover:bg-slate-100 flex items-center gap-3 cursor-pointer transition-colors group"
                >
                  <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0 group-hover:bg-blue-100 transition">
                    <Briefcase className="w-4 h-4 stroke-[2.2]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-black text-black block leading-tight">Workstation &amp; Credentials</span>
                    <span className="text-[10px] font-bold text-slate-600 block leading-tight">Department, degrees &amp; bio</span>
                  </div>
                </Link>

                {(user?.role === 'doctor' || user?.doctor_id) && (
                  <>
                    <Link
                      href="/profile?tab=availability"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="w-full px-4 py-2 text-left hover:bg-slate-100 flex items-center gap-3 cursor-pointer transition-colors group"
                    >
                      <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 group-hover:bg-amber-100 transition">
                        <CalendarClock className="w-4 h-4 stroke-[2.2]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-black text-black block leading-tight">OPD Schedule &amp; Slots</span>
                        <span className="text-[10px] font-bold text-slate-600 block leading-tight">Consultation hours &amp; availability</span>
                      </div>
                    </Link>

                    <Link
                      href="/profile?tab=quick_select"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="w-full px-4 py-2 text-left hover:bg-slate-100 flex items-center gap-3 cursor-pointer transition-colors group"
                    >
                      <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#087E80] flex items-center justify-center shrink-0 group-hover:bg-teal-100 transition">
                        <Sparkles className="w-4 h-4 stroke-[2.2]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-black text-black block leading-tight">Prescription Quick Selects</span>
                        <span className="text-[10px] font-bold text-slate-600 block leading-tight">Chief complaints &amp; advice presets</span>
                      </div>
                    </Link>
                  </>
                )}

                {hasPermission('users:view') && (
                  <Link
                    href="/users"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="w-full px-4 py-2 text-left hover:bg-slate-100 flex items-center gap-3 cursor-pointer transition-colors group"
                  >
                    <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0 group-hover:bg-indigo-100 transition">
                      <UserCog className="w-4 h-4 stroke-[2.2]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-black text-black block leading-tight">User Management</span>
                      <span className="text-[10px] font-bold text-slate-600 block leading-tight">Manage clinic staff &amp; accounts</span>
                    </div>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    setShowPasswordModal(true);
                  }}
                  className="w-full px-4 py-2 text-left hover:bg-slate-100 flex items-center gap-3 cursor-pointer transition-colors group"
                >
                  <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:bg-slate-200 transition">
                    <KeyRound className="w-4 h-4 stroke-[2.2]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-black text-black block leading-tight">Change Password</span>
                    <span className="text-[10px] font-bold text-slate-600 block leading-tight">Update account password</span>
                  </div>
                </button>

                <div className="my-1 border-t border-slate-200" />

                <button
                  type="button"
                  onClick={logout}
                  className="w-full px-4 py-2 text-left text-xs font-bold text-rose-700 hover:bg-rose-50 flex items-center gap-3 cursor-pointer transition-colors"
                >
                  <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center shrink-0">
                    <LogOut className="w-4 h-4 stroke-[2.2]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-black text-rose-700 block leading-tight">Sign Out</span>
                    <span className="text-[10px] font-bold text-rose-600 block leading-tight">End current login session</span>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>

      {/* Mobile Search Bar Expansion */}
      {isMobileSearchOpen && (
        <div className="xl:hidden w-full pb-3 pt-1 border-t border-slate-100 flex items-center gap-2 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none stroke-[2.5]" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full pl-9 pr-8 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl text-black placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-black text-xs font-black p-0.5"
              >
                ✕
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsMobileSearchOpen(false)}
            className="px-2.5 py-2 text-xs font-bold text-slate-600 hover:text-black rounded-lg border border-slate-200 bg-white shrink-0 cursor-pointer"
          >
            Close
          </button>
        </div>
      )}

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



    </header>
  );
}
