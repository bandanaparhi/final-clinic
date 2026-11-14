'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  Sparkles,
  Lock,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Shield,
  ArrowRight,
  Copy,
  Check,
  Stethoscope,
  Pill,
  Receipt,
  UserCheck,
  Key,
  Users,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';

// Standardized Clinical Test Accounts for manual role testing
const TEST_ACCOUNTS = [
  {
    id: 'super_admin',
    name: 'Jitu (Super Admin)',
    role: 'super_admin',
    roleLabel: 'Super Admin',
    category: 'admin',
    avatarText: 'SA',
    theme: {
      cardBg: 'bg-purple-50/50 hover:bg-purple-50',
      border: 'border-purple-300',
      badgeBg: 'bg-purple-100 text-purple-900 border-purple-300',
      avatarBg: 'bg-gradient-to-br from-purple-700 to-indigo-800 text-white',
      accentText: 'text-purple-800',
      btnPrimary: 'bg-purple-700 hover:bg-purple-800 text-white shadow-purple-900/20',
      btnSecondary: 'border-purple-300 text-purple-900 hover:bg-purple-100/70',
    },
    username: 'jitu@gmail.com',
    email: 'jitu@gmail.com',
    password: 'jitu2005',
    department: 'Clinic Ownership & Governance',
    description: 'Complete system authority, database access & full RBAC user management.',
    permissions: ['System Ownership', 'User Management', 'All Modules Access', 'Audit Logs'],
  },
  {
    id: 'clinic_admin',
    name: 'Aarav Mehta',
    role: 'clinic_admin',
    roleLabel: 'Clinic Admin',
    category: 'admin',
    avatarText: 'CA',
    theme: {
      cardBg: 'bg-blue-50/50 hover:bg-blue-50',
      border: 'border-blue-300',
      badgeBg: 'bg-blue-100 text-blue-900 border-blue-300',
      avatarBg: 'bg-gradient-to-br from-blue-700 to-indigo-700 text-white',
      accentText: 'text-blue-800',
      btnPrimary: 'bg-blue-700 hover:bg-blue-800 text-white shadow-blue-900/20',
      btnSecondary: 'border-blue-300 text-blue-900 hover:bg-blue-100/70',
    },
    username: 'admin.aarav',
    email: 'admin.aarav@clinic.com',
    password: 'Admin@123',
    department: 'Hospital Administration',
    description: 'Full clinic operational oversight, doctor schedules & staff administration.',
    permissions: ['Doctor Scheduling', 'Staff Operations', 'Service Catalog', 'Clinic Analytics'],
  },
  {
    id: 'doctor_derma',
    name: 'Dr. Abhishek Anand',
    role: 'doctor',
    roleLabel: 'Doctor (Pediatric Surgery)',
    category: 'doctor',
    avatarText: 'AA',
    avatarImage: '/logo.png',
    theme: {
      cardBg: 'bg-teal-50/50 hover:bg-teal-50',
      border: 'border-teal-300',
      badgeBg: 'bg-teal-100 text-teal-900 border-teal-300',
      avatarBg: 'bg-gradient-to-br from-[#087E80] to-[#044749] text-white',
      accentText: 'text-[#087E80]',
      btnPrimary: 'bg-[#087E80] hover:bg-[#06696B] text-white shadow-teal-900/20',
      btnSecondary: 'border-teal-300 text-[#087E80] hover:bg-teal-100/70',
    },
    username: 'dr.abhishek',
    email: 'dr.abhishek@clinic.com',
    password: 'Doctor@123',
    department: 'Pediatric Surgery OPD · Cabin 101',
    description: 'Outpatient consultations, clinical triage, digital e-prescriptions & daily patient queue.',
    permissions: ['OPD Patient Queue', 'E-Prescriptions', 'Clinical History', 'Diagnosis & Rx'],
  },
  {
    id: 'doctor_cardio',
    name: 'Dr. Rajesh Sharma',
    role: 'doctor',
    roleLabel: 'Doctor (Cardiology)',
    category: 'doctor',
    avatarText: 'RS',
    theme: {
      cardBg: 'bg-sky-50/50 hover:bg-sky-50',
      border: 'border-sky-300',
      badgeBg: 'bg-sky-100 text-sky-900 border-sky-300',
      avatarBg: 'bg-gradient-to-br from-sky-600 to-blue-700 text-white',
      accentText: 'text-sky-800',
      btnPrimary: 'bg-sky-700 hover:bg-sky-800 text-white shadow-sky-900/20',
      btnSecondary: 'border-sky-300 text-sky-900 hover:bg-sky-100/70',
    },
    username: 'dr.rajesh',
    email: 'dr.rajesh@clinic.com',
    password: 'Doctor@123',
    department: 'Cardiology OPD · Cabin 102',
    description: 'Cardiology outpatient clinic, 12-lead ECG reviews, patient vitals & electronic medical records.',
    permissions: ['Cardiology Consultations', 'ECG Reviews', 'Vitals Triage', 'Prescription Finalization'],
  },
  {
    id: 'receptionist',
    name: 'Kavita Sen',
    role: 'receptionist',
    roleLabel: 'Receptionist',
    category: 'staff',
    avatarText: 'KS',
    theme: {
      cardBg: 'bg-amber-50/50 hover:bg-amber-50',
      border: 'border-amber-300',
      badgeBg: 'bg-amber-100 text-amber-950 border-amber-300',
      avatarBg: 'bg-gradient-to-br from-amber-600 to-orange-700 text-white',
      accentText: 'text-amber-900',
      btnPrimary: 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-900/20',
      btnSecondary: 'border-amber-300 text-amber-950 hover:bg-amber-100/70',
    },
    username: 'recep.kavita',
    email: 'recep.kavita@clinic.com',
    password: 'Recep@123',
    department: 'Front Desk & Reception',
    description: 'Patient onboarding, daily sequential token generation (#1 morning/evening) & appointment booking.',
    permissions: ['Daily Token Allocation', 'Patient Registration', 'Doctor Booking', 'Queue Call-In'],
  },
  {
    id: 'pharmacist',
    name: 'Suresh Verma',
    role: 'pharmacist',
    roleLabel: 'Pharmacist',
    category: 'staff',
    avatarText: 'SV',
    theme: {
      cardBg: 'bg-emerald-50/50 hover:bg-emerald-50',
      border: 'border-emerald-300',
      badgeBg: 'bg-emerald-100 text-emerald-950 border-emerald-300',
      avatarBg: 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white',
      accentText: 'text-emerald-900',
      btnPrimary: 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-emerald-900/20',
      btnSecondary: 'border-emerald-300 text-emerald-950 hover:bg-emerald-100/70',
    },
    username: 'pharma.suresh',
    email: 'pharma.suresh@clinic.com',
    password: 'Pharm@123',
    department: 'In-House Pharmacy & POS',
    description: 'Prescription dispensing, batch-wise FEFO inventory management, medicine billing & receipts.',
    permissions: ['POS Medicine Dispensing', 'Inventory Stock-In', 'Bill Generation', 'Official Receipts'],
  },
  {
    id: 'billing_staff',
    name: 'Manish Gupta',
    role: 'billing_staff',
    roleLabel: 'Billing Staff',
    category: 'staff',
    avatarText: 'MG',
    theme: {
      cardBg: 'bg-rose-50/50 hover:bg-rose-50',
      border: 'border-rose-300',
      badgeBg: 'bg-rose-100 text-rose-950 border-rose-300',
      avatarBg: 'bg-gradient-to-br from-rose-600 to-red-700 text-white',
      accentText: 'text-rose-900',
      btnPrimary: 'bg-rose-700 hover:bg-rose-800 text-white shadow-rose-900/20',
      btnSecondary: 'border-rose-300 text-rose-950 hover:bg-rose-100/70',
    },
    username: 'billing.manish',
    email: 'billing.manish@clinic.com',
    password: 'Bill@123',
    department: 'Billing Counter & Accounts',
    description: 'OPD consultation billing, multi-tender payment settlement (Cash/UPI/Card), invoicing & ledgers.',
    permissions: ['Doctor Fee Billing', 'Invoice Generation', 'Payment Settlement', 'Refunds & Receipts'],
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isAuthLoading } = useApp();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedRoleCategory, setSelectedRoleCategory] = useState('all');
  const [copiedKey, setCopiedKey] = useState(null);
  const [highlightField, setHighlightField] = useState(false);

  // If already authenticated, redirect to dashboard
  useEffect(() => {
    if (!isAuthLoading && isAuthenticated) {
      if (typeof window !== 'undefined') {
        window.location.assign('/dashboard');
      } else {
        router.replace('/dashboard');
      }
    }
  }, [isAuthenticated, isAuthLoading, router]);

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!username.trim() || !password) {
      setError('Please provide your username or email and password.');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      await login({ username: username.trim(), password });
      if (typeof window !== 'undefined') {
        window.location.assign('/dashboard');
      } else {
        router.replace('/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please verify your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAutoFill = (acc) => {
    setUsername(acc.username);
    setPassword(acc.password);
    setError('');
    setHighlightField(true);
    setTimeout(() => setHighlightField(false), 1500);

    // Scroll up smoothly to form if user clicked from lower cards
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleQuickLogin = async (acc) => {
    setUsername(acc.username);
    setPassword(acc.password);
    setError('');
    setIsLoading(true);

    try {
      await login({ username: acc.username, password: acc.password });
      if (typeof window !== 'undefined') {
        window.location.assign('/dashboard');
      } else {
        router.replace('/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please verify your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const copyText = (text, key) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  const filteredAccounts = TEST_ACCOUNTS.filter((acc) => {
    if (selectedRoleCategory === 'all') return true;
    return acc.category === selectedRoleCategory;
  });

  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#042F31]">
        <div className="flex flex-col items-center gap-4 bg-white/10 p-8 rounded-3xl border border-white/20 backdrop-blur-md">
          <div className="w-12 h-12 border-4 border-white border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-black text-white tracking-wide">Checking clinical security session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#022324] via-[#087E80] to-[#033E40] py-10 sm:py-16 px-4 sm:px-6 lg:px-8 relative overflow-x-hidden">
      {/* Decorative ambient glowing orbs */}
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-emerald-400/25 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-teal-300/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main Container */}
      <div className="w-full max-w-6xl mx-auto relative z-10 space-y-10">
        
        {/* ========================================================================= */}
        {/* SECTION 1: PRIMARY LOGIN CARD                                             */}
        {/* ========================================================================= */}
        <div className="max-w-xl sm:max-w-2xl mx-auto bg-white rounded-3xl shadow-2xl border-4 border-teal-600/20 p-4 xs:p-6 sm:p-10 md:p-12">
          {/* Brand Header */}
          <div className="text-center mb-7">
            <div className="inline-flex flex-col xs:flex-row items-center gap-3.5 p-3.5 sm:p-4 bg-gradient-to-r from-teal-50 via-slate-50 to-teal-50 rounded-3xl border-2 border-teal-300 mb-4 shadow-sm">
              <img
                src="/logo.png"
                alt="Dr. Abhisek Anand Logo"
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover shrink-0 border-2 border-amber-400 shadow-md"
              />
              <div className="text-center xs:text-left pr-0 xs:pr-4">
                <span className="font-black text-2xl sm:text-3xl text-slate-950 tracking-tight block leading-tight">
                  Dr. Abhisek Anand
                </span>
                <span className="text-xs sm:text-sm uppercase font-black text-[#087E80] tracking-wider block mt-0.5">
                  New Life Clinic · Pediatric Surgery
                </span>
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-950">
              Clinical Portal Sign In
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm font-bold text-slate-600 max-w-lg mx-auto">
              Sign in with your clinical credentials or select any test user card below to test manually.
            </p>
          </div>

          {/* Quick Notice to Use Cards Below */}
          <div className="mb-6 p-3 rounded-2xl bg-teal-50/80 border border-teal-200 flex items-center justify-between gap-2 text-xs font-bold text-teal-950">
            <div className="flex items-center gap-2">
              <Key className="w-4 h-4 text-[#087E80] shrink-0" />
              <span>Testing manually? See test cards with passwords below.</span>
            </div>
            <a
              href="#test-cards"
              className="text-[#087E80] font-black underline hover:text-[#065A5B] shrink-0"
            >
              View Cards ↓
            </a>
          </div>

          {/* Error Alert */}
          {error && (
            <div className="mb-6 p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 flex items-start gap-3 text-sm text-rose-950 animate-in fade-in duration-200 shadow-sm">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5 stroke-[2.5]" />
              <div className="flex-1 font-bold leading-relaxed">{error}</div>
            </div>
          )}

          {/* Form */}
          <form className="space-y-5" onSubmit={handleSubmit}>
            {/* Username Field */}
            <div>
              <label
                htmlFor="username"
                className="block text-xs sm:text-sm font-black text-slate-950 mb-1.5 uppercase tracking-wider"
              >
                Username or Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-teal-700">
                  <User className="w-5 h-5 stroke-[2.5]" />
                </div>
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={`block w-full pl-12 pr-4 py-3.5 text-base font-bold border-2 rounded-2xl bg-slate-50 text-slate-950 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-4 focus:ring-teal-500/20 transition-all shadow-xs ${
                    highlightField ? 'border-[#087E80] bg-teal-50/50 ring-4 ring-teal-500/30' : 'border-slate-300'
                  }`}
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label
                htmlFor="password"
                className="block text-xs sm:text-sm font-black text-slate-950 mb-1.5 uppercase tracking-wider"
              >
                Security Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-teal-700">
                  <Lock className="w-5 h-5 stroke-[2.5]" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your security password"
                  className={`block w-full pl-12 pr-12 py-3.5 text-base font-bold border-2 rounded-2xl bg-slate-50 text-slate-950 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-4 focus:ring-teal-500/20 transition-all shadow-xs ${
                    highlightField ? 'border-[#087E80] bg-teal-50/50 ring-4 ring-teal-500/30' : 'border-slate-300'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-500 hover:text-slate-950 transition-colors focus:outline-none cursor-pointer"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5 stroke-[2.5]" />
                  ) : (
                    <Eye className="w-5 h-5 stroke-[2.5]" />
                  )}
                </button>
              </div>
            </div>

            {/* Security Notice */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-extrabold pt-0.5">
              <span className="text-slate-700 flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-teal-700 stroke-[2.5]" />
                Role-Based Access Control (RBAC 2.0)
              </span>
              <span className="text-[#087E80] font-black uppercase tracking-wider bg-teal-50 px-2.5 py-0.5 rounded-lg border border-teal-300 inline-block w-fit">
                PostgreSQL Secured
              </span>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center items-center gap-3 py-3.5 sm:py-4 px-6 border-2 border-transparent rounded-2xl shadow-xl shadow-teal-900/30 text-base sm:text-lg font-black text-white bg-gradient-to-r from-[#087E80] via-[#0A9193] to-[#065A5B] hover:from-[#065A5B] hover:to-[#087E80] active:scale-[0.99] focus:outline-none focus:ring-4 focus:ring-teal-500/30 disabled:opacity-60 transition-all cursor-pointer"
            >
              {isLoading ? (
                <>
                  <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Authenticating Credentials...</span>
                </>
              ) : (
                <>
                  <span>Sign In to New Life Clinic</span>
                  <ArrowRight className="w-6 h-6 stroke-[3]" />
                </>
              )}
            </button>
          </form>

          {/* Compliance & Trust Footer */}
          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-slate-700">
            <span className="inline-flex items-center gap-1.5 text-teal-900">
              <CheckCircle2 className="w-4 h-4 text-teal-600 stroke-[2.5]" />
              PostgreSQL 17 on Supabase
            </span>
            <span className="text-slate-300 hidden sm:inline">•</span>
            <span className="inline-flex items-center gap-1.5 text-teal-900">
              <CheckCircle2 className="w-4 h-4 text-teal-600 stroke-[2.5]" />
              Hospital RBAC Security
            </span>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* SECTION 2: MANUAL TESTING USER CARDS WITH PASSWORDS                      */}
        {/* ========================================================================= */}
        <div id="test-cards" className="bg-white rounded-3xl shadow-2xl border-4 border-teal-600/20 p-6 sm:p-8 md:p-10 space-y-6">
          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-100 border border-teal-300 flex items-center justify-center text-[#087E80] shrink-0">
                  <Users className="w-5 h-5 stroke-[2.5]" />
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-950">
                  Manual Testing Accounts & Passwords
                </h2>
              </div>
              <p className="mt-1 text-xs sm:text-sm font-bold text-slate-600">
                Every clinical role is ready for testing. Click &quot;Auto-Fill&quot; to populate the sign-in form, copy passwords, or click &quot;1-Click Sign In&quot;.
              </p>
            </div>

            {/* Filter Pills */}
            <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200 self-start md:self-auto overflow-x-auto max-w-full">
              {[
                { key: 'all', label: `All Roles (${TEST_ACCOUNTS.length})` },
                { key: 'doctor', label: 'Doctors (2)' },
                { key: 'admin', label: 'Admin (2)' },
                { key: 'staff', label: 'Clinical Staff (3)' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedRoleCategory(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                    selectedRoleCategory === tab.key
                      ? 'bg-white text-black shadow-xs'
                      : 'text-slate-600 hover:text-black'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {filteredAccounts.map((acc) => {
              const isUsernameCopied = copiedKey === `${acc.id}-user`;
              const isPasswordCopied = copiedKey === `${acc.id}-pass`;

              return (
                <div
                  key={acc.id}
                  className={`rounded-2xl border-2 p-4 sm:p-5 flex flex-col justify-between transition-all shadow-xs hover:shadow-md ${acc.theme.border} ${acc.theme.cardBg}`}
                >
                  <div className="space-y-3.5">
                    {/* Card Header: Avatar, Name & Role Badge */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        {acc.avatarImage ? (
                          <img
                            src={acc.avatarImage}
                            alt={acc.name}
                            className="w-11 h-11 rounded-xl object-cover shrink-0 shadow-xs border border-amber-400/80"
                          />
                        ) : (
                          <div
                            className={`w-11 h-11 rounded-xl flex items-center justify-center font-black text-sm shrink-0 shadow-xs ${acc.theme.avatarBg}`}
                          >
                            {acc.avatarText}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="text-base font-black text-slate-950 truncate">
                            {acc.name}
                          </h3>
                          <p className="text-[11px] font-bold text-slate-600 truncate">
                            {acc.department}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${acc.theme.badgeBg}`}
                      >
                        {acc.roleLabel}
                      </span>
                    </div>

                    {/* Role Description */}
                    <p className="text-xs font-bold text-slate-700 leading-snug">
                      {acc.description}
                    </p>

                    {/* Credentials Display Box */}
                    <div className="bg-white rounded-xl border border-slate-300 p-3 space-y-2.5 shadow-2xs">
                      {/* Username Row */}
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                          Username:
                        </span>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <code className="font-mono font-bold text-black bg-slate-100 px-2 py-0.5 rounded text-xs truncate max-w-[170px]">
                            {acc.username}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyText(acc.username, `${acc.id}-user`)}
                            className="p-1 rounded hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer shrink-0"
                            title="Copy Username"
                          >
                            {isUsernameCopied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Password Row */}
                      <div className="flex items-center justify-between gap-2 text-xs pt-1 border-t border-slate-100">
                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                          Password:
                        </span>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <code className="font-mono font-black text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded text-xs tracking-wider">
                            {acc.password}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyText(acc.password, `${acc.id}-pass`)}
                            className="p-1 rounded hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer shrink-0"
                            title="Copy Password"
                          >
                            {isPasswordCopied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Permissions Tags */}
                    <div className="flex flex-wrap gap-1">
                      {acc.permissions.map((perm, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] font-bold bg-white/80 text-slate-700 border border-slate-200 px-2 py-0.5 rounded-md"
                        >
                          {perm}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div className="mt-4 pt-3 border-t border-slate-200 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAutoFill(acc)}
                      className={`flex-1 py-2 px-3 rounded-xl border text-xs font-black transition-all cursor-pointer text-center ${acc.theme.btnSecondary} bg-white shadow-2xs`}
                    >
                      Fill Form
                    </button>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleQuickLogin(acc)}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer text-center shadow-xs flex items-center justify-center gap-1 ${acc.theme.btnPrimary}`}
                    >
                      <span>1-Click Sign In</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Outer Footer Notice */}
        <p className="text-center text-xs sm:text-sm font-bold text-teal-100/90 tracking-wide pb-6">
          New Life Clinic Management System · High-Performance Hospital & OPD Operations
        </p>
      </div>
    </div>
  );
}

