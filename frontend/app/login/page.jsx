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
  Stethoscope,
  Pill,
  CreditCard,
  UserCheck,
  Building2,
  ArrowRight,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isAuthLoading } = useApp();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Quick autofill accounts
  const demoAccounts = [
    {
      role: 'Super Admin',
      username: 'jitu@gmail.com',
      password: 'jitu2005',
      badge: 'Full Access',
      badgeColor: 'bg-rose-600 text-white',
      icon: Shield,
    },
    {
      role: 'Root Admin',
      username: 'jsppp',
      password: 'Password@123',
      badge: 'Super Admin',
      badgeColor: 'bg-teal-700 text-white',
      icon: Building2,
    },
  ];

  // If already authenticated, redirect to dashboard
  useEffect(() => {
    if (!isAuthLoading && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, isAuthLoading, router]);

  const handleQuickLogin = (acc) => {
    setUsername(acc.username);
    setPassword(acc.password);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Please provide your username or email and password.');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      await login({ username: username.trim(), password });
      router.replace('/dashboard');
    } catch (err) {
      setError(err.message || 'Login failed. Please verify your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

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
    <div className="min-h-screen bg-gradient-to-br from-[#022324] via-[#087E80] to-[#033E40] flex flex-col justify-center py-10 sm:py-16 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Decorative ambient glowing orbs */}
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-emerald-400/25 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-teal-300/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main Container */}
      <div className="w-full max-w-xl sm:max-w-2xl mx-auto relative z-10">
        <div className="bg-white rounded-3xl shadow-2xl border-4 border-teal-600/20 p-6 sm:p-10 md:p-12">
          {/* Brand Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-3.5 p-3 sm:p-3.5 bg-gradient-to-r from-teal-50 via-emerald-50 to-teal-50 rounded-2xl border-2 border-teal-300 mb-5 shadow-xs">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#087E80] to-[#044749] flex items-center justify-center text-white shadow-lg shadow-teal-900/40">
                <div className="relative">
                  <Activity className="w-8 h-8 sm:w-9 sm:h-9 stroke-[2.75]" />
                  <Sparkles className="w-4 h-4 text-amber-300 absolute -top-1 -right-1" />
                </div>
              </div>
              <div className="text-left pr-4">
                <span className="font-black text-2xl sm:text-3xl text-slate-950 tracking-tight block leading-tight">
                  New Life Clinic
                </span>
                <span className="text-xs sm:text-sm uppercase font-extrabold text-[#087E80] tracking-widest block mt-0.5">
                  Healthcare Management System
                </span>
              </div>
            </div>

            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-950">
              Clinical Portal Sign In
            </h1>
            <p className="mt-2 text-sm sm:text-base font-bold text-slate-600 max-w-lg mx-auto">
              Secure, role-based healthcare information system for clinicians, pharmacy, billing & clinic administration.
            </p>
          </div>

          {/* Error Alert */}
          {error && (
            <div className="mb-6 p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 flex items-start gap-3 text-sm text-rose-950 animate-in fade-in duration-200 shadow-sm">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5 stroke-[2.5]" />
              <div className="flex-1 font-bold leading-relaxed">{error}</div>
            </div>
          )}

          {/* Form */}
          <form className="space-y-6" onSubmit={handleSubmit}>
            {/* Username Field */}
            <div>
              <label
                htmlFor="username"
                className="block text-sm font-black text-slate-950 mb-2 uppercase tracking-wider"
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
                  placeholder="e.g. jitu@gmail.com or jsppp"
                  className="block w-full pl-12 pr-4 py-4 text-base font-bold border-2 border-slate-300 rounded-2xl bg-slate-50 text-slate-950 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-4 focus:ring-teal-500/20 transition-all shadow-xs"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-black text-slate-950 mb-2 uppercase tracking-wider"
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
                  className="block w-full pl-12 pr-12 py-4 text-base font-bold border-2 border-slate-300 rounded-2xl bg-slate-50 text-slate-950 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-4 focus:ring-teal-500/20 transition-all shadow-xs"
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

            {/* Security Pill Notice */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm font-extrabold pt-1">
              <span className="text-slate-700 flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-teal-700 stroke-[2.5]" />
                Self-registration is restricted by administrator
              </span>
              <span className="text-[#087E80] font-black uppercase tracking-wider bg-teal-50 px-3 py-1 rounded-lg border border-teal-300 inline-block w-fit">
                RBAC 2.0 Protected
              </span>
            </div>

            {/* Big Bold Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center items-center gap-3 py-4 sm:py-4.5 px-6 border-2 border-transparent rounded-2xl shadow-xl shadow-teal-900/30 text-base sm:text-lg font-black text-white bg-gradient-to-r from-[#087E80] via-[#0A9193] to-[#065A5B] hover:from-[#065A5B] hover:to-[#087E80] active:scale-[0.99] focus:outline-none focus:ring-4 focus:ring-teal-500/30 disabled:opacity-60 transition-all cursor-pointer"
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

          {/* Quick Super Admin Credentials Helper */}
          <div className="mt-8 pt-7 border-t-2 border-slate-200">
            <div className="flex items-center justify-between mb-3.5">
              <span className="text-xs sm:text-sm font-black text-slate-950 uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500 fill-amber-500" />
                Quick Super Admin Autofill
              </span>
              <span className="text-xs font-black text-teal-800 bg-teal-50 px-2.5 py-1 rounded-md border border-teal-300">
                1-Click Autofill
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {demoAccounts.map((acc) => {
                const Icon = acc.icon;
                const isSelected = username === acc.username;
                return (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={() => handleQuickLogin(acc)}
                    className={`p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3.5 cursor-pointer ${
                      isSelected
                        ? 'border-[#087E80] bg-teal-50/90 ring-2 ring-[#087E80] shadow-md'
                        : 'border-slate-300 bg-slate-50 hover:bg-teal-50/50 hover:border-teal-500 hover:shadow-xs'
                    }`}
                  >
                    <div className="mt-0.5 p-2.5 rounded-xl bg-white text-teal-800 border-2 border-teal-200 shadow-xs">
                      <Icon className="w-5 h-5 stroke-[2.5]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-sm font-black text-slate-950">
                          {acc.role}
                        </span>
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${acc.badgeColor}`}>
                          {acc.badge}
                        </span>
                      </div>
                      <div className="text-xs font-mono font-bold text-slate-700 truncate">
                        {acc.username}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compliance & Trust Footer */}
          <div className="mt-8 pt-6 border-t-2 border-slate-100 flex flex-wrap items-center justify-center gap-4 text-xs font-extrabold text-slate-700">
            <span className="inline-flex items-center gap-1.5 text-teal-900">
              <CheckCircle2 className="w-4 h-4 text-teal-600 stroke-[2.5]" />
              PostgreSQL 17 on Supabase
            </span>
            <span className="text-slate-300 hidden sm:inline">•</span>
            <span className="inline-flex items-center gap-1.5 text-teal-900">
              <CheckCircle2 className="w-4 h-4 text-teal-600 stroke-[2.5]" />
              Role-Based Access Control
            </span>
            <span className="text-slate-300 hidden sm:inline">•</span>
            <span className="inline-flex items-center gap-1.5 text-teal-900">
              <CheckCircle2 className="w-4 h-4 text-teal-600 stroke-[2.5]" />
              AES-256 Encrypted
            </span>
          </div>
        </div>

        {/* Outer Footer Notice */}
        <p className="mt-6 text-center text-xs sm:text-sm font-bold text-teal-100/90 tracking-wide">
          New Life Clinic Management System · High-Performance Hospital & OPD Operations
        </p>
      </div>
    </div>
  );
}
