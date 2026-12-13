'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Shield,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '@/context/AppContext';

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isAuthLoading } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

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
      <div className="w-full max-w-xl sm:max-w-2xl mx-auto relative z-10 space-y-8">
        
        {/* ========================================================================= */}
        {/* PRIMARY LOGIN CARD                                                        */}
        {/* ========================================================================= */}
        <div className="bg-white rounded-3xl shadow-2xl border-4 border-teal-600/20 p-6 sm:p-10 md:p-12">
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
              Sign in with your clinical credentials to access your OPD and hospital dashboard.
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
                  className="block w-full pl-12 pr-4 py-3.5 text-base font-bold border-2 rounded-2xl bg-slate-50 text-slate-950 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-4 focus:ring-teal-500/20 transition-all shadow-xs border-slate-300"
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
                  className="block w-full pl-12 pr-12 py-3.5 text-base font-bold border-2 rounded-2xl bg-slate-50 text-slate-950 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#087E80] focus:ring-4 focus:ring-teal-500/20 transition-all shadow-xs border-slate-300"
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

        {/* Outer Footer Notice */}
        <p className="text-center text-xs sm:text-sm font-bold text-teal-100/90 tracking-wide pb-6">
          New Life Clinic Management System · High-Performance Hospital & OPD Operations
        </p>
      </div>
    </div>
  );
}

