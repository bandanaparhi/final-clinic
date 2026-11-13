'use client';

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  User,
  Shield,
  Key,
  Clock,
  Calendar,
  Stethoscope,
  Building,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Save,
  Plus,
  Trash2,
  Copy,
  Lock,
  Phone,
  Mail,
  CalendarClock,
  Briefcase,
  Sparkles,
  Coffee,
  Check,
  ArrowRight,
} from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { useApp } from '@/context/AppContext';
import {
  changeUserPassword,
  getDoctorById,
  updateDoctor,
  getDoctorAvailability,
  getDoctors,
  updateDoctorStatus,
  updateUserAccount,
} from '@/services/api';
import { WEEK_DAYS, createDefaultDaySlots } from '@/data/doctorSlots';

function ProfileContent() {
  const { user } = useApp();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');

  const [activeTab, setActiveTab] = useState(
    tabParam === 'availability' ? 'availability' : tabParam === 'security' ? 'security' : 'account'
  );

  // Sync tab with URL query parameter
  useEffect(() => {
    if (tabParam === 'availability') {
      setActiveTab('availability');
    } else if (tabParam === 'security') {
      setActiveTab('security');
    } else if (tabParam === 'account') {
      setActiveTab('account');
    }
  }, [tabParam]);

  // Password Change State
  const [pwdForm, setPwdForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdSuccess, setPwdSuccess] = useState(null);
  const [pwdError, setPwdError] = useState(null);

  // Doctor Details & Availability State
  const isDoctor =
    (user?.role || '').toLowerCase() === 'doctor' ||
    (user?.role_name || '').toLowerCase() === 'doctor' ||
    Boolean(user?.doctor_id);

  const [allDoctorsList, setAllDoctorsList] = useState([]);
  const [resolvedDoctorId, setResolvedDoctorId] = useState(user?.doctor_id || null);
  const [doctorData, setDoctorData] = useState(null);
  const [doctorStatus, setDoctorStatus] = useState('Available');
  const [daySlots, setDaySlots] = useState(createDefaultDaySlots());
  const [activeDayTab, setActiveDayTab] = useState('Mon');
  const [availLoading, setAvailLoading] = useState(false);
  const [availSaving, setAvailSaving] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [availSuccess, setAvailSuccess] = useState(null);
  const [availConflicts, setAvailConflicts] = useState([]);
  const [availError, setAvailError] = useState(null);
  const [copyFeedback, setCopyFeedback] = useState(false);

  // Editable Profile / Doctor Details State
  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    phone: '',
    specialization: 'General Physician',
    room: 'OPD-101',
    consultation_fee: '₹700',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(null);
  const [profileError, setProfileError] = useState(null);

  // Sync profileForm whenever user or doctorData updates
  useEffect(() => {
    setProfileForm({
      name: doctorData?.name || user?.full_name || '',
      email: doctorData?.email || user?.email || '',
      phone: doctorData?.phone || user?.phone || '',
      specialization: doctorData?.specialization || 'General Physician',
      room: doctorData?.room || 'OPD-101',
      consultation_fee: doctorData?.consultation_fee || doctorData?.consultationFee || '₹700',
    });
  }, [user, doctorData]);

  // Handle Save Profile / Doctor Details
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileSuccess(null);
    setProfileError(null);

    try {
      // 1. If Doctor, update doctor record
      if (isDoctor && resolvedDoctorId) {
        const updatedDoc = await updateDoctor(resolvedDoctorId, {
          name: profileForm.name.trim(),
          email: profileForm.email.trim(),
          phone: profileForm.phone.trim(),
          specialization: profileForm.specialization.trim(),
          room: profileForm.room.trim(),
          consultation_fee: profileForm.consultation_fee.trim(),
          consultationFee: profileForm.consultation_fee.trim(),
        });
        if (updatedDoc) {
          setDoctorData(updatedDoc);
        }
      }

      // 2. Update user account record
      if (user?.id) {
        await updateUserAccount(user.id, {
          full_name: profileForm.name.trim(),
          email: profileForm.email.trim(),
          phone: profileForm.phone.trim(),
        });
      }

      setProfileSuccess('Profile details saved and updated successfully!');
      setTimeout(() => setProfileSuccess(null), 4000);
    } catch (err) {
      console.error('Failed to save profile:', err);
      setProfileError(err.message || 'Failed to update profile details.');
    } finally {
      setProfileSaving(false);
    }
  };

  // Auto-resolve doctors and doctor ID
  useEffect(() => {
    let isMounted = true;
    async function initDoctors() {
      try {
        const allDocs = await getDoctors();
        if (!isMounted || !Array.isArray(allDocs)) return;
        setAllDoctorsList(allDocs);

        if (user?.doctor_id) {
          setResolvedDoctorId(user.doctor_id);
          return;
        }

        const userEmail = (user?.email || '').toLowerCase().trim();
        const userName = (user?.full_name || '').toLowerCase().replace('dr. ', '').replace('dr.', '').trim();

        let matched = allDocs.find(
          (d) => d.email && d.email.toLowerCase().trim() === userEmail
        );

        if (!matched && userName) {
          matched = allDocs.find((d) => {
            const docName = (d.name || '').toLowerCase().replace('dr. ', '').replace('dr.', '').trim();
            return docName.includes(userName) || userName.includes(docName);
          });
        }

        const chosenId = matched ? matched.id : allDocs[0]?.id;
        if (chosenId && !resolvedDoctorId) {
          setResolvedDoctorId(chosenId);
        }
      } catch (err) {
        console.error('Failed to init doctors for profile:', err);
      }
    }

    initDoctors();
    return () => {
      isMounted = false;
    };
  }, [user]);

  // Load Doctor Data & Availability
  useEffect(() => {
    if (!resolvedDoctorId) return;

    let isMounted = true;
    async function loadDoctorInfo() {
      setAvailLoading(true);
      try {
        const [doc, avail] = await Promise.all([
          getDoctorById(resolvedDoctorId),
          getDoctorAvailability(resolvedDoctorId),
        ]);

        if (!isMounted) return;

        if (doc) {
          setDoctorData(doc);
          setDoctorStatus(doc.status || (doc.available ? 'Available' : 'On Leave'));
          const defaultSlots = createDefaultDaySlots();
          const loadedSlots = doc.day_slots || doc.daySlots || {};
          const merged = { ...defaultSlots };
          WEEK_DAYS.forEach((d) => {
            if (loadedSlots[d.key]) {
              merged[d.key] = {
                enabled: loadedSlots[d.key].enabled !== false,
                slots: Array.isArray(loadedSlots[d.key].slots) ? loadedSlots[d.key].slots : [],
              };
            }
          });
          setDaySlots(merged);
        }

        if (avail && avail.conflicts) {
          setAvailConflicts(avail.conflicts);
        }
      } catch (err) {
        console.error('Failed to load doctor profile schedule:', err);
      } finally {
        if (isMounted) setAvailLoading(false);
      }
    }

    loadDoctorInfo();
    return () => {
      isMounted = false;
    };
  }, [resolvedDoctorId]);

  // Handle Quick Status Change (1-Click toggle)
  const handleQuickStatusChange = async (newStatus) => {
    if (!resolvedDoctorId || statusUpdating) return;
    setStatusUpdating(true);
    setAvailSuccess(null);
    setAvailError(null);

    const isAvail = newStatus === 'Available' || newStatus === 'Active';

    try {
      const updated = await updateDoctorStatus(resolvedDoctorId, newStatus, isAvail);
      setDoctorStatus(newStatus);
      if (updated) {
        setDoctorData(updated);
      }
      setAvailSuccess(`Availability status changed to "${newStatus}".`);
      setTimeout(() => setAvailSuccess(null), 4000);
    } catch (err) {
      console.error('Failed to update doctor status:', err);
      setAvailError(err.message || 'Failed to update status.');
    } finally {
      setStatusUpdating(false);
    }
  };

  // Handle Password Change
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwdSuccess(null);
    setPwdError(null);

    if (!pwdForm.current_password) {
      setPwdError('Please enter your current password.');
      return;
    }
    if (pwdForm.new_password.length < 6) {
      setPwdError('New password must be at least 6 characters.');
      return;
    }
    if (pwdForm.new_password !== pwdForm.confirm_password) {
      setPwdError('New passwords do not match.');
      return;
    }

    setPwdLoading(true);
    try {
      await changeUserPassword({
        current_password: pwdForm.current_password,
        new_password: pwdForm.new_password,
      });
      setPwdSuccess('Password changed successfully.');
      setPwdForm({
        current_password: '',
        new_password: '',
        confirm_password: '',
      });
    } catch (err) {
      setPwdError(err.message || 'Failed to update password.');
    } finally {
      setPwdLoading(false);
    }
  };

  // Schedule Manipulation
  const toggleDay = (dayKey) => {
    setDaySlots((prev) => {
      const cur = prev[dayKey] || { enabled: false, slots: [] };
      const nextEnabled = !cur.enabled;
      let slots = cur.slots;
      if (nextEnabled && (!slots || slots.length === 0)) {
        slots = [
          {
            id: `${dayKey}_1`,
            name: 'OPD Consultation',
            startTime: '09:00 AM',
            endTime: '01:00 PM',
            maxCapacity: 10,
          },
        ];
      }
      return {
        ...prev,
        [dayKey]: {
          ...cur,
          enabled: nextEnabled,
          slots,
        },
      };
    });
  };

  const addSlot = (dayKey) => {
    setDaySlots((prev) => {
      const cur = prev[dayKey] || { enabled: true, slots: [] };
      const slots = cur.slots || [];
      const isSecond = slots.length >= 1;
      const newSlot = {
        id: `${dayKey}_s${slots.length + 1}`,
        name: isSecond ? 'Evening OPD' : 'Morning OPD',
        startTime: isSecond ? '04:00 PM' : '09:00 AM',
        endTime: isSecond ? '08:00 PM' : '01:00 PM',
        maxCapacity: 10,
      };
      return {
        ...prev,
        [dayKey]: {
          ...cur,
          enabled: true,
          slots: [...slots, newSlot],
        },
      };
    });
  };

  const removeSlot = (dayKey, slotIdx) => {
    setDaySlots((prev) => {
      const cur = prev[dayKey] || { enabled: true, slots: [] };
      const updated = cur.slots.filter((_, idx) => idx !== slotIdx);
      return {
        ...prev,
        [dayKey]: {
          ...cur,
          slots: updated,
        },
      };
    });
  };

  const updateSlot = (dayKey, slotIdx, field, val) => {
    setDaySlots((prev) => {
      const cur = prev[dayKey] || { enabled: true, slots: [] };
      const updated = cur.slots.map((s, idx) => {
        if (idx !== slotIdx) return s;
        return {
          ...s,
          [field]: field === 'maxCapacity' ? Number(val) || 1 : val,
        };
      });
      return {
        ...prev,
        [dayKey]: {
          ...cur,
          slots: updated,
        },
      };
    });
  };

  const copyToAll = () => {
    const cur = daySlots[activeDayTab];
    if (!cur) return;
    setDaySlots((prev) => {
      const updated = { ...prev };
      WEEK_DAYS.forEach((d) => {
        if (d.key !== activeDayTab) {
          updated[d.key] = {
            enabled: cur.enabled,
            slots: (cur.slots || []).map((s, idx) => ({
              ...s,
              id: `${d.key}_s${idx + 1}`,
            })),
          };
        }
      });
      return updated;
    });
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2000);
  };

  const saveAvailability = async () => {
    if (!resolvedDoctorId) return;
    setAvailSaving(true);
    setAvailSuccess(null);
    setAvailError(null);
    setAvailConflicts([]);

    try {
      const activeDays = WEEK_DAYS.filter(
        (d) => daySlots[d.key]?.enabled && (daySlots[d.key]?.slots?.length || 0) > 0
      ).map((d) => d.key);

      const firstActive = activeDays[0] || 'Mon';
      const firstSlots = daySlots[firstActive]?.slots || [];
      const s1 = firstSlots[0] || {
        name: 'Morning OPD',
        startTime: '09:00 AM',
        endTime: '01:00 PM',
        maxCapacity: 10,
      };
      const s2 = firstSlots[1] || {
        name: 'Evening OPD',
        startTime: '04:00 PM',
        endTime: '08:00 PM',
        maxCapacity: 10,
      };

      const isAvail = doctorStatus === 'Available' || doctorStatus === 'Active';

      const updated = await updateDoctor(resolvedDoctorId, {
        name: doctorData?.name || user?.full_name,
        specialization: doctorData?.specialization,
        room: doctorData?.room,
        phone: doctorData?.phone || user?.phone,
        email: doctorData?.email || user?.email,
        working_days: activeDays,
        workingDays: activeDays,
        slot1: s1,
        slot2: s2,
        day_slots: daySlots,
        daySlots: daySlots,
        status: doctorStatus,
        available: isAvail,
        consultationFee: doctorData?.consultationFee || doctorData?.consultation_fee,
      });

      setDoctorData(updated);
      setAvailSuccess('Doctor weekly schedule and availability updated successfully.');

      // Refresh conflicts
      const refreshed = await getDoctorAvailability(resolvedDoctorId);
      if (refreshed && refreshed.conflicts && refreshed.conflicts.length > 0) {
        setAvailConflicts(refreshed.conflicts);
      }
    } catch (err) {
      setAvailError(err.message || 'Failed to update schedule.');
    } finally {
      setAvailSaving(false);
    }
  };

  const currentDayConfig = daySlots[activeDayTab] || { enabled: true, slots: [] };

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-6 pb-12">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-300 pb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight flex items-center gap-2">
              <User className="w-7 h-7 text-[#087E80] stroke-[2.5]" />
              My Profile &amp; Account Settings
            </h1>
            <p className="text-xs sm:text-sm font-bold text-slate-800 mt-1">
              Manage your personal credentials, security preferences
              {isDoctor && ', and clinical OPD consultation schedule'}.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-teal-100 border border-teal-300 text-teal-950 text-xs font-black shadow-xs">
            <Shield className="w-4 h-4 stroke-[2.5]" />
            <span className="capitalize">{user?.role_name || user?.role || 'Staff'} Account</span>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-300 gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('account')}
            className={`pb-3 px-4 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'account'
                ? 'border-[#087E80] text-[#087E80]'
                : 'border-transparent text-slate-700 hover:text-black'
            }`}
          >
            <User className="w-4 h-4 stroke-[2.5]" />
            Account Overview
          </button>

          {(isDoctor || activeTab === 'availability' || allDoctorsList.length > 0) && (
            <button
              onClick={() => setActiveTab('availability')}
              className={`pb-3 px-4 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'availability'
                  ? 'border-[#087E80] text-[#087E80]'
                  : 'border-transparent text-slate-700 hover:text-black'
              }`}
            >
              <CalendarClock className="w-4 h-4 stroke-[2.5]" />
              Doctor Availability &amp; Working Hours
              {availConflicts.length > 0 && (
                <span className="w-2.5 h-2.5 rounded-full bg-amber-600 animate-pulse" />
              )}
            </button>
          )}

          <button
            onClick={() => setActiveTab('security')}
            className={`pb-3 px-4 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'security'
                ? 'border-[#087E80] text-[#087E80]'
                : 'border-transparent text-slate-700 hover:text-black'
            }`}
          >
            <Key className="w-4 h-4 stroke-[2.5]" />
            Password &amp; Security
          </button>
        </div>

        {/* Tab 1: Account Overview */}
        {activeTab === 'account' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Identity Card */}
            <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-sm flex flex-col items-center text-center">
              <div className="w-20 h-20 rounded-full bg-[#087E80] text-white flex items-center justify-center text-2xl font-black shadow-md ring-4 ring-teal-100 mb-4">
                {(user?.full_name || user?.username || 'AC')
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2)}
              </div>
              <h2 className="text-lg font-black text-black">
                {user?.full_name || user?.username}
              </h2>
              <p className="text-xs font-bold text-slate-800 mt-0.5">@{user?.username}</p>

              <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-950 border border-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                Active Account
              </div>

              <div className="w-full border-t border-slate-200 mt-6 pt-5 space-y-3 text-left">
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-slate-800 font-bold flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-black stroke-[2.5]" /> System Role
                  </span>
                  <span className="font-black text-black capitalize">
                    {user?.role_name || user?.role}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-slate-800 font-bold flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-black stroke-[2.5]" /> Email
                  </span>
                  <span className="font-bold text-black">{user?.email || 'N/A'}</span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-slate-800 font-bold flex items-center gap-1.5">
                    <Phone className="w-4 h-4 text-black stroke-[2.5]" /> Phone
                  </span>
                  <span className="font-bold text-black">{user?.phone || 'N/A'}</span>
                </div>

                {isDoctor && (
                  <>
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-800 font-bold flex items-center gap-1.5">
                        <Building className="w-4 h-4 text-black stroke-[2.5]" /> Assigned OPD Room
                      </span>
                      <span className="font-black text-[#087E80]">{doctorData?.room || 'OPD-101'}</span>
                    </div>

                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-800 font-bold flex items-center gap-1.5">
                        <Stethoscope className="w-4 h-4 text-black stroke-[2.5]" /> Specialization
                      </span>
                      <span className="font-bold text-black">{doctorData?.specialization || 'Clinical Doctor'}</span>
                    </div>

                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-800 font-bold flex items-center gap-1.5">
                        <CalendarClock className="w-4 h-4 text-black stroke-[2.5]" /> Live Status
                      </span>
                      <span className={`font-black px-2 py-0.5 rounded text-xs ${
                        doctorStatus === 'Available' ? 'bg-emerald-100 text-emerald-950' :
                        doctorStatus === 'In Consultation' ? 'bg-amber-100 text-amber-950' :
                        doctorStatus === 'On Break' ? 'bg-orange-100 text-orange-950' :
                        'bg-slate-200 text-slate-800'
                      }`}>
                        {doctorStatus}
                      </span>
                    </div>
                  </>
                )}

                <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200">
                  <span className="text-slate-800 font-bold">Last Sign In</span>
                  <span className="text-black font-mono font-bold text-xs">
                    {user?.last_login_at
                      ? new Date(user.last_login_at).toLocaleString()
                      : 'Active now'}
                  </span>
                </div>
              </div>
            </div>

            {/* Details & Settings View */}
            <div className="lg:col-span-2 space-y-6">
              {/* If Doctor: OPD Availability Quick Card */}
              {isDoctor && (
                <div className="bg-gradient-to-r from-teal-50 to-emerald-50 rounded-2xl border-2 border-teal-300 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-[#087E80] text-white flex items-center justify-center shrink-0 shadow-sm">
                      <CalendarClock className="w-6 h-6 stroke-[2.5]" />
                    </div>
                    <div>
                      <h4 className="text-sm sm:text-base font-black text-black">
                        OPD Availability &amp; Working Hours
                      </h4>
                      <p className="text-xs font-bold text-slate-700 mt-0.5">
                        Configure multiple consultation sessions, working days, and breaks.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('availability')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#087E80] text-white text-xs font-black hover:bg-teal-700 transition shadow-sm cursor-pointer whitespace-nowrap self-start sm:self-auto"
                  >
                    <span>Manage Schedule</span>
                    <ArrowRight className="w-4 h-4 stroke-[3]" />
                  </button>
                </div>
              )}

              {/* Edit Details Card */}
              <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-sm space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 gap-2">
                  <div>
                    <h3 className="text-lg font-black text-black tracking-tight">
                      {isDoctor ? 'Doctor Clinical Profile & Information' : 'Personal Profile & Contact Information'}
                    </h3>
                    <p className="text-xs sm:text-sm font-bold text-slate-700 mt-0.5">
                      {isDoctor
                        ? 'Update your practitioner name, contact info, assigned cabin room, and consultation fee.'
                        : 'Update your account name, email address, and phone number.'}
                    </p>
                  </div>
                </div>

                {profileSuccess && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-black flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>{profileSuccess}</span>
                  </div>
                )}

                {profileError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-black flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                    <span>{profileError}</span>
                  </div>
                )}

                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Full Name */}
                    <div>
                      <label className="block text-xs font-extrabold text-slate-900 mb-1">
                        {isDoctor ? 'Doctor Name' : 'Full Name'} *
                      </label>
                      <input
                        type="text"
                        required
                        value={profileForm.name}
                        onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                        placeholder="e.g. Dr. Ramesh Sharma"
                      />
                    </div>

                    {/* Email */}
                    <div>
                      <label className="block text-xs font-extrabold text-slate-900 mb-1">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={profileForm.email}
                        onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                        placeholder="doctor@example.com"
                      />
                    </div>

                    {/* Phone */}
                    <div>
                      <label className="block text-xs font-extrabold text-slate-900 mb-1">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={profileForm.phone}
                        onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                        placeholder="+91 98765 43210"
                      />
                    </div>

                    {/* Doctor-Specific Fields */}
                    {isDoctor && (
                      <>
                        {/* Specialization */}
                        <div>
                          <label className="block text-xs font-extrabold text-slate-900 mb-1">
                            Medical Specialization *
                          </label>
                          <input
                            type="text"
                            required
                            value={profileForm.specialization}
                            onChange={(e) => setProfileForm({ ...profileForm, specialization: e.target.value })}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                            placeholder="e.g. General Physician, Cardiologist, Pediatrics"
                          />
                        </div>

                        {/* Room / Cabin */}
                        <div>
                          <label className="block text-xs font-extrabold text-slate-900 mb-1">
                            Assigned OPD Cabin / Room *
                          </label>
                          <input
                            type="text"
                            required
                            value={profileForm.room}
                            onChange={(e) => setProfileForm({ ...profileForm, room: e.target.value })}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                            placeholder="e.g. OPD-101, Cabin 3"
                          />
                        </div>

                        {/* Consultation Fee */}
                        <div>
                          <label className="block text-xs font-extrabold text-slate-900 mb-1">
                            Consultation Fee *
                          </label>
                          <input
                            type="text"
                            required
                            value={profileForm.consultation_fee}
                            onChange={(e) => setProfileForm({ ...profileForm, consultation_fee: e.target.value })}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                            placeholder="e.g. ₹500, ₹700, ₹1000"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  <div className="pt-3 flex justify-end">
                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#087E80] hover:bg-teal-700 text-white text-xs sm:text-sm font-black transition cursor-pointer disabled:opacity-50 shadow-sm"
                    >
                      <Save className="w-4 h-4 stroke-[2.5]" />
                      <span>{profileSaving ? 'Saving Changes...' : 'Save Profile Changes'}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Doctor Availability */}
        {activeTab === 'availability' && (
          <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-sm space-y-6">
            {availLoading && !doctorData ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3">
                <div className="w-10 h-10 border-4 border-[#087E80] border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-black text-slate-800">Loading Doctor Availability &amp; OPD Sessions...</p>
              </div>
            ) : (
              <>
                {/* Multi-Doctor Switcher for Admins */}
                {allDoctorsList.length > 1 && (user?.is_super_admin || (user?.role || '').toLowerCase() === 'super_admin' || (user?.role || '').toLowerCase() === 'clinic_admin') && (
                  <div className="bg-teal-50 border border-teal-200 p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <span className="font-black text-teal-950">Managing Availability For Doctor:</span>
                    <select
                      value={resolvedDoctorId || ''}
                      onChange={(e) => setResolvedDoctorId(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-teal-300 font-extrabold bg-white text-black focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      {allDoctorsList.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.specialization}) — {d.room}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Doctor Info & Real-Time Status Bar */}
                <div className="bg-gradient-to-r from-teal-50 to-slate-50 p-4 sm:p-5 rounded-2xl border border-teal-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-lg sm:text-xl font-extrabold text-black">
                        {doctorData?.name || user?.full_name || 'Dr. Doctor'}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-md bg-white border border-teal-300 text-teal-900 text-xs font-extrabold">
                        {doctorData?.specialization || 'Clinical Doctor'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-800">
                      <span className="flex items-center gap-1 text-[#087E80]">
                        <Building className="w-3.5 h-3.5 stroke-[2.5]" />
                        Cabin: {doctorData?.room || 'OPD-101'}
                      </span>
                      <span>•</span>
                      <span>Fee: {doctorData?.consultationFee || doctorData?.consultation_fee || '₹700'}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-600" />
                        Working Days: {(Array.isArray(doctorData?.working_days) ? doctorData.working_days : Array.isArray(doctorData?.workingDays) ? doctorData.workingDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']).join(', ')}
                      </span>
                    </div>
                  </div>

              {/* Real-time Status Buttons */}
              <div className="space-y-1.5 self-start md:self-auto">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 block">
                  1-Click Live Status Switcher
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleQuickStatusChange('Available')}
                    disabled={statusUpdating}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                      doctorStatus === 'Available'
                        ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-300'
                        : 'bg-white text-emerald-950 border border-emerald-300 hover:bg-emerald-50'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Available
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickStatusChange('In Consultation')}
                    disabled={statusUpdating}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                      doctorStatus === 'In Consultation'
                        ? 'bg-amber-600 text-white shadow-xs ring-2 ring-amber-300'
                        : 'bg-white text-amber-950 border border-amber-300 hover:bg-amber-50'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                    In Consultation
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickStatusChange('On Break')}
                    disabled={statusUpdating}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                      doctorStatus === 'On Break'
                        ? 'bg-orange-600 text-white shadow-xs ring-2 ring-orange-300'
                        : 'bg-white text-orange-950 border border-orange-300 hover:bg-orange-50'
                    }`}
                  >
                    <Coffee className="w-3.5 h-3.5" />
                    On Break
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickStatusChange('On Leave')}
                    disabled={statusUpdating}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                      doctorStatus === 'On Leave'
                        ? 'bg-rose-600 text-white shadow-xs ring-2 ring-rose-300'
                        : 'bg-white text-rose-950 border border-rose-300 hover:bg-rose-50'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-rose-400" />
                    On Leave
                  </button>
                </div>
              </div>
            </div>

            {/* Schedule Section Header & Save Button */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-base font-extrabold text-black flex items-center gap-2">
                  <CalendarClock className="w-5 h-5 text-[#087E80]" />
                  Weekly Consultation Sessions &amp; OPD Hours
                </h3>
                <p className="text-xs font-bold text-slate-800 mt-0.5">
                  Configure your weekly consultation slots. Receptionists and walk-in patients can book appointments within these published hours.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={saveAvailability}
                  disabled={availSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#087E80] text-white text-xs font-extrabold hover:bg-teal-700 transition cursor-pointer disabled:opacity-50 shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  {availSaving ? 'Saving Schedule...' : 'Save Schedule Changes'}
                </button>
              </div>
            </div>

            {availSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-extrabold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{availSuccess}</span>
              </div>
            )}

            {availError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-extrabold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                <span>{availError}</span>
              </div>
            )}

            {availConflicts.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-2">
                <div className="flex items-center gap-2 font-black text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>Existing Appointment Conflicts Detected</span>
                </div>
                <p className="text-xs text-amber-900 font-bold">
                  The following active appointments fall outside your updated consultation hours. They have been flagged for front desk rescheduling without silent cancellation:
                </p>
                <div className="divide-y divide-amber-300/60 max-h-40 overflow-y-auto">
                  {availConflicts.map((c) => (
                    <div key={c.appointment_id} className="py-1.5 flex items-center justify-between text-xs">
                      <span className="font-extrabold text-black">{c.patient_name || 'Patient'}</span>
                      <span className="font-mono font-bold text-slate-800">
                        {c.date} at {c.time || c.start_time}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Days Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-300 pb-3">
              <div className="flex flex-wrap gap-1.5">
                {WEEK_DAYS.map((d) => {
                  const cfg = daySlots[d.key] || { enabled: false, slots: [] };
                  const isSelected = activeDayTab === d.key;
                  return (
                    <button
                      key={d.key}
                      onClick={() => setActiveDayTab(d.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-teal-700 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-900 hover:bg-slate-200 border border-slate-300'
                      }`}
                    >
                      <span>{d.short}</span>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          cfg.enabled && (cfg.slots?.length || 0) > 0
                            ? isSelected ? 'bg-emerald-300' : 'bg-emerald-600'
                            : 'bg-slate-400'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <button
                onClick={copyToAll}
                className="text-xs text-[#087E80] hover:text-teal-900 font-extrabold flex items-center gap-1 transition cursor-pointer self-start sm:self-auto"
                title="Copy current day's sessions to all other weekdays"
              >
                <Copy className="w-3.5 h-3.5 stroke-[2.5]" />
                {copyFeedback ? 'Copied to all days!' : 'Apply to All Weekdays'}
              </button>
            </div>

            {/* Day Editor Panel */}
            <div className="p-4 rounded-xl border border-slate-300 bg-slate-50 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-black text-sm text-black">
                    {WEEK_DAYS.find((d) => d.key === activeDayTab)?.label} Consultation Schedule
                  </span>
                  <label className="flex items-center gap-2 text-xs font-black text-slate-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={currentDayConfig.enabled}
                      onChange={() => toggleDay(activeDayTab)}
                      className="w-4 h-4 text-[#087E80] rounded border-slate-400 focus:ring-teal-500"
                    />
                    <span>Working Day</span>
                  </label>
                </div>

                {currentDayConfig.enabled && (
                  <button
                    onClick={() => addSlot(activeDayTab)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-extrabold text-black hover:bg-slate-100 transition cursor-pointer shadow-xs self-start sm:self-auto"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#087E80] stroke-[2.5]" />
                    Add Session
                  </button>
                )}
              </div>

              {!currentDayConfig.enabled ? (
                <div className="py-8 text-center text-xs font-bold text-slate-700 bg-white rounded-xl border border-dashed border-slate-300">
                  This day is marked as <span className="font-black text-rose-700">Unavailable / Off Duty</span>.
                  Enable &apos;Working Day&apos; above to configure OPD consultation sessions.
                </div>
              ) : (currentDayConfig.slots || []).length === 0 ? (
                <div className="py-8 text-center text-xs font-bold text-slate-700 bg-white rounded-xl border border-dashed border-slate-300 space-y-2">
                  <p>No consultation sessions configured for this day yet.</p>
                  <button
                    type="button"
                    onClick={() => addSlot(activeDayTab)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#087E80] text-white text-xs font-bold hover:bg-teal-700 transition cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    Add Session
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {(currentDayConfig.slots || []).map((slot, sIdx) => (
                    <div
                      key={slot.id || sIdx}
                      className="p-3.5 bg-white rounded-xl border border-slate-300 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#087E80] shrink-0 stroke-[2.5]" />
                        <input
                          type="text"
                          value={slot.name || ''}
                          onChange={(e) =>
                            updateSlot(activeDayTab, sIdx, 'name', e.target.value)
                          }
                          placeholder="Session Name (e.g. Morning OPD)"
                          className="font-extrabold text-black border-b border-slate-300 hover:border-slate-500 focus:border-[#087E80] outline-hidden px-1.5 py-0.5 rounded text-xs"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-800 font-bold text-[11px]">Start:</span>
                          <input
                            type="text"
                            value={slot.startTime || slot.start_time || ''}
                            onChange={(e) =>
                              updateSlot(activeDayTab, sIdx, 'startTime', e.target.value)
                            }
                            placeholder="09:00 AM"
                            className="w-24 text-center font-mono font-bold text-xs border border-slate-300 rounded-md py-1 px-1 focus:ring-1 focus:ring-teal-500 outline-hidden text-black"
                          />
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-800 font-bold text-[11px]">End:</span>
                          <input
                            type="text"
                            value={slot.endTime || slot.end_time || ''}
                            onChange={(e) =>
                              updateSlot(activeDayTab, sIdx, 'endTime', e.target.value)
                            }
                            placeholder="01:00 PM"
                            className="w-24 text-center font-mono font-bold text-xs border border-slate-300 rounded-md py-1 px-1 focus:ring-1 focus:ring-teal-500 outline-hidden text-black"
                          />
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-800 font-bold text-[11px]">Max Patients:</span>
                          <input
                            type="number"
                            min="1"
                            max="50"
                            value={slot.maxCapacity || 10}
                            onChange={(e) =>
                              updateSlot(activeDayTab, sIdx, 'maxCapacity', e.target.value)
                            }
                            className="w-16 text-center font-mono font-bold text-xs border border-slate-300 rounded-md py-1 px-1 focus:ring-1 focus:ring-teal-500 outline-hidden text-black"
                          />
                        </div>

                        {(currentDayConfig.slots || []).length > 1 && (
                          <button
                            onClick={() => removeSlot(activeDayTab, sIdx)}
                            className="p-1 text-slate-500 hover:text-rose-600 rounded transition cursor-pointer"
                            title="Remove session"
                          >
                            <Trash2 className="w-4 h-4 stroke-[2]" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
              </>
            )}
          </div>
        )}

        {/* Tab 3: Security & Password Settings */}
        {activeTab === 'security' && (
          <div className="max-w-xl bg-white rounded-2xl border border-slate-300 p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-black flex items-center gap-2">
                <Lock className="w-5 h-5 text-[#087E80]" />
                Change Password
              </h3>
              <p className="text-xs font-bold text-slate-800 mt-1">
                Ensure your account is protected with a strong, distinct password.
              </p>
            </div>

            {pwdSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-extrabold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{pwdSuccess}</span>
              </div>
            )}

            {pwdError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-extrabold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                <span>{pwdError}</span>
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-extrabold text-black mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  value={pwdForm.current_password}
                  onChange={(e) =>
                    setPwdForm({ ...pwdForm, current_password: e.target.value })
                  }
                  required
                  placeholder="••••••••••••"
                  className="w-full text-xs font-bold px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] outline-hidden text-black"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-black mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  value={pwdForm.new_password}
                  onChange={(e) =>
                    setPwdForm({ ...pwdForm, new_password: e.target.value })
                  }
                  required
                  placeholder="Min 6 characters"
                  className="w-full text-xs font-bold px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] outline-hidden text-black"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-black mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={pwdForm.confirm_password}
                  onChange={(e) =>
                    setPwdForm({ ...pwdForm, confirm_password: e.target.value })
                  }
                  required
                  placeholder="Repeat new password"
                  className="w-full text-xs font-bold px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] outline-hidden text-black"
                />
              </div>

              <button
                type="submit"
                disabled={pwdLoading}
                className="w-full py-2.5 px-4 rounded-xl bg-[#087E80] text-white text-xs font-extrabold hover:bg-teal-700 transition cursor-pointer disabled:opacity-50 shadow-xs flex items-center justify-center gap-2"
              >
                <Key className="w-3.5 h-3.5" />
                {pwdLoading ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout>
          <div className="max-w-6xl mx-auto py-12 text-center text-slate-800 font-bold">
            Loading profile &amp; schedule settings...
          </div>
        </DashboardLayout>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
