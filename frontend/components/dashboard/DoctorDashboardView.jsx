'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Stethoscope,
  Users,
  Clock,
  Calendar,
  CheckCircle2,
  CalendarClock,
  ArrowRight,
  Search,
  Phone,
  Sparkles,
  AlertCircle,
  Activity,
  Plus,
  Building,
  Coffee,
  Check,
  ExternalLink,
  UserCog,
  X,
  Save,
} from 'lucide-react';
import {
  getAppointments,
  getLocalTodayDate,
  getDoctors,
  getDoctorById,
  getDoctorAvailability,
  updateDoctorStatus,
  updateDoctor,
  updateUserAccount,
} from '@/services/api';

export default function DoctorDashboardView({ user }) {
  const router = useRouter();
  const [appointments, setAppointments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('queue'); // 'queue' | 'upcoming' | 'completed' | 'followups'
  const [searchQuery, setSearchQuery] = useState('');

  // Doctor Availability & OPD State
  const [doctorInfo, setDoctorInfo] = useState(null);
  const [resolvedDoctorId, setResolvedDoctorId] = useState(user?.doctor_id || null);
  const [doctorStatus, setDoctorStatus] = useState('Available');
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [statusToast, setStatusToast] = useState(null);

  // Doctor Quick Edit Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
    specialization: 'General OPD',
    room: 'OPD-101',
    consultation_fee: '₹700',
  });
  const [editSaving, setEditSaving] = useState(false);
  const [editSuccess, setEditSuccess] = useState(null);
  const [editError, setEditError] = useState(null);

  const handleOpenEdit = () => {
    setEditForm({
      name: doctorInfo?.name || user?.full_name || '',
      email: doctorInfo?.email || user?.email || '',
      phone: doctorInfo?.phone || user?.phone || '',
      specialization: doctorInfo?.specialization || 'General OPD',
      room: doctorInfo?.room || 'OPD-101',
      consultation_fee: doctorInfo?.consultation_fee || doctorInfo?.consultationFee || '₹700',
    });
    setEditSuccess(null);
    setEditError(null);
    setShowEditModal(true);
  };

  const handleSaveDoctorDetails = async (e) => {
    e.preventDefault();
    if (!resolvedDoctorId) return;
    setEditSaving(true);
    setEditSuccess(null);
    setEditError(null);

    try {
      const updated = await updateDoctor(resolvedDoctorId, {
        name: editForm.name.trim(),
        email: editForm.email.trim(),
        phone: editForm.phone.trim(),
        specialization: editForm.specialization.trim(),
        room: editForm.room.trim(),
        consultation_fee: editForm.consultation_fee.trim(),
        consultationFee: editForm.consultation_fee.trim(),
      });

      if (user?.id) {
        await updateUserAccount(user.id, {
          full_name: editForm.name.trim(),
          email: editForm.email.trim(),
          phone: editForm.phone.trim(),
        }).catch(() => {});
      }

      setDoctorInfo(updated);
      setEditSuccess('Doctor details updated successfully!');
      setTimeout(() => {
        setShowEditModal(false);
        setEditSuccess(null);
      }, 1000);
    } catch (err) {
      console.error('Failed to update doctor details:', err);
      setEditError(err.message || 'Failed to update doctor details.');
    } finally {
      setEditSaving(false);
    }
  };

  const todayIso = useMemo(() => getLocalTodayDate(), []);

  // Resolve Doctor ID
  useEffect(() => {
    if (user?.doctor_id) {
      setResolvedDoctorId(user.doctor_id);
      return;
    }

    let isMounted = true;
    async function resolveDoctor() {
      try {
        const allDocs = await getDoctors();
        if (!isMounted || !Array.isArray(allDocs) || allDocs.length === 0) return;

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

        const chosenId = matched ? matched.id : allDocs[0].id;
        setResolvedDoctorId(chosenId);
      } catch (err) {
        console.error('Failed to resolve doctor id for dashboard:', err);
      }
    }

    resolveDoctor();
    return () => {
      isMounted = false;
    };
  }, [user]);

  // Load Doctor Profile & Availability
  useEffect(() => {
    if (!resolvedDoctorId) return;

    let isMounted = true;
    async function loadDoctorData() {
      try {
        const [doc, avail] = await Promise.all([
          getDoctorById(resolvedDoctorId),
          getDoctorAvailability(resolvedDoctorId),
        ]);

        if (!isMounted) return;

        if (doc) {
          setDoctorInfo(doc);
          setDoctorStatus(doc.status || (doc.available ? 'Available' : 'On Leave'));
        }
      } catch (err) {
        console.error('Failed to load doctor info for dashboard:', err);
      }
    }

    loadDoctorData();
    return () => {
      isMounted = false;
    };
  }, [resolvedDoctorId]);

  // Quick 1-Click Status Switcher
  const handleStatusToggle = async (newStatus) => {
    if (!resolvedDoctorId || statusUpdating) return;
    setStatusUpdating(true);
    setStatusToast(null);

    const isAvail = newStatus === 'Available' || newStatus === 'Active';

    try {
      const updated = await updateDoctorStatus(resolvedDoctorId, newStatus, isAvail);
      setDoctorStatus(newStatus);
      if (updated) {
        setDoctorInfo(updated);
      }
      setStatusToast(`Status updated to "${newStatus}".`);
      setTimeout(() => setStatusToast(null), 3000);
    } catch (err) {
      console.error('Failed to update doctor availability status:', err);
      setStatusToast(`Failed to update status: ${err.message}`);
      setTimeout(() => setStatusToast(null), 4000);
    } finally {
      setStatusUpdating(false);
    }
  };

  // Fetch Doctor Appointments (with Realtime & Cache Bypass)
  const fetchDoctorAppointments = useCallback(async (force = false) => {
    try {
      const opts = force ? { bypassCache: true } : {};
      const data = await getAppointments(opts, opts);
      const doctorId = user?.doctor_id || resolvedDoctorId;
      const doctorName = user?.full_name || user?.username || '';

      const relevant = (data || []).filter((apt) => {
        if (!doctorId && !doctorName) return true;
        const matchId = doctorId && (apt.doctorId === doctorId || apt.doctor_id === doctorId);
        const matchName =
          doctorName &&
          (apt.doctorName || apt.doctor_name || '')
            .toLowerCase()
            .includes(doctorName.toLowerCase().replace('dr. ', ''));
        return matchId || matchName || true;
      });

      setAppointments(relevant);
    } catch (err) {
      console.error('Failed to load doctor appointments:', err);
    } finally {
      setIsLoading(false);
    }
  }, [user, resolvedDoctorId]);

  useEffect(() => {
    fetchDoctorAppointments();

    const handleRealtime = () => {
      fetchDoctorAppointments(true);
    };

    window.addEventListener('clinic:appointment_created', handleRealtime);
    window.addEventListener('clinic:appointment_updated', handleRealtime);
    window.addEventListener('clinic:appointment_deleted', handleRealtime);
    window.addEventListener('clinic:consultation_saved', handleRealtime);

    // SSE handles normal updates; keep a low-frequency foreground fallback.
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') fetchDoctorAppointments();
    }, 30000);

    const handleFocus = () => {
      if (document.visibilityState === 'visible') fetchDoctorAppointments();
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);

    return () => {
      window.removeEventListener('clinic:appointment_created', handleRealtime);
      window.removeEventListener('clinic:appointment_updated', handleRealtime);
      window.removeEventListener('clinic:appointment_deleted', handleRealtime);
      window.removeEventListener('clinic:consultation_saved', handleRealtime);
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [fetchDoctorAppointments]);

  // Metric counts
  const todayAppointments = useMemo(() => {
    return appointments.filter((a) => (a.date || '').slice(0, 10) === todayIso);
  }, [appointments, todayIso]);

  const waitingPatients = useMemo(() => {
    return todayAppointments.filter(
      (a) => a.status === 'Scheduled' || a.status === 'Waiting'
    );
  }, [todayAppointments]);

  const inConsultation = useMemo(() => {
    return todayAppointments.filter(
      (a) => a.status === 'In Consultation' || a.status === 'In Progress'
    );
  }, [todayAppointments]);

  const completedToday = useMemo(() => {
    return todayAppointments.filter((a) => a.status === 'Completed');
  }, [todayAppointments]);

  const followUpPatients = useMemo(() => {
    return appointments.filter(
      (a) =>
        (a.appointmentType || a.appointment_type || '').includes('Follow-up') ||
        (a.appointmentType || a.appointment_type || '').includes('Review')
    );
  }, [appointments]);

  // Tab Filtering
  const displayedAppointments = useMemo(() => {
    let list = [];
    if (activeTab === 'all') {
      list = appointments;
    } else if (activeTab === 'queue') {
      list = todayAppointments.filter((a) => a.status !== 'Completed' && a.status !== 'Cancelled');
    } else if (activeTab === 'upcoming') {
      list = appointments.filter((a) => (a.date || '').slice(0, 10) > todayIso);
    } else if (activeTab === 'completed') {
      list = todayAppointments.filter((a) => a.status === 'Completed');
    } else if (activeTab === 'followups') {
      list = followUpPatients;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (a) =>
          (a.patientName || a.patient_name || '').toLowerCase().includes(q) ||
          (a.patientId || a.patient_id || '').toLowerCase().includes(q) ||
          (a.token || a.id || '').toLowerCase().includes(q) ||
          (a.patientPhone || a.patient_phone || '').includes(q)
      );
    }

    return list;
  }, [activeTab, todayAppointments, appointments, followUpPatients, todayIso, searchQuery]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-950 border border-emerald-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            Completed
          </span>
        );
      case 'In Consultation':
      case 'In Progress':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-100 text-amber-950 border border-amber-300">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse" />
            In Consultation
          </span>
        );
      case 'Scheduled':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-blue-100 text-blue-950 border border-blue-300">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
            Waiting
          </span>
        );
    }
  };

  // Helper for today's session summary
  const sessionSummary = useMemo(() => {
    if (!doctorInfo) return '09:00 AM – 01:00 PM, 04:00 PM – 08:00 PM';
    const s1 = doctorInfo.slot1;
    const s2 = doctorInfo.slot2;
    const times = [];
    if (s1 && s1.startTime) times.push(`${s1.startTime} – ${s1.endTime}`);
    if (s2 && s2.startTime) times.push(`${s2.startTime} – ${s2.endTime}`);
    return times.length > 0 ? times.join(' · ') : '09:00 AM – 01:00 PM';
  }, [doctorInfo]);

  return (
    <div className="space-y-4">
      {/* Doctor Availability & OPD Cabin Status Card */}
      <div className="bg-gradient-to-r from-teal-50 via-white to-slate-50 rounded-2xl border border-teal-300 p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Doctor Info & Cabin */}
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#087E80] text-white flex items-center justify-center font-black text-lg shadow-sm shrink-0">
              {(doctorInfo?.name || user?.full_name || 'DR')
                .replace('Dr. ', '')
                .replace('Dr.', '')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-black">
                  {doctorInfo?.name || user?.full_name || 'Dr. Doctor'}
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-white border border-teal-300 text-teal-950 font-extrabold text-xs">
                  {doctorInfo?.specialization || 'General OPD'}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-teal-100 text-teal-950 border border-teal-300 text-xs font-black">
                  <Building className="w-3.5 h-3.5 text-[#087E80] stroke-[2.5]" />
                  Cabin: {doctorInfo?.room || 'OPD-101'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-800 mt-1">
                <span>Working Days: {(doctorInfo?.working_days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']).join(', ')}</span>
                <span>•</span>
                <span>Sessions: {sessionSummary}</span>
              </div>
            </div>
          </div>

          {/* Live Status Switcher Buttons */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="space-y-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 block">
                Doctor OPD Status
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleStatusToggle('Available')}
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
                  onClick={() => handleStatusToggle('In Consultation')}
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
                  onClick={() => handleStatusToggle('On Break')}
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
                  onClick={() => handleStatusToggle('On Leave')}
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

            <div className="flex items-center gap-2 self-start sm:self-end">
              <button
                type="button"
                onClick={handleOpenEdit}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-teal-50 text-[#087E80] border border-teal-300 text-xs font-black transition cursor-pointer shadow-xs"
              >
                <UserCog className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Change Details</span>
              </button>

              <Link
                href="/profile?tab=availability"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#087E80] hover:bg-teal-700 text-white text-xs font-black transition cursor-pointer shadow-xs"
              >
                <CalendarClock className="w-3.5 h-3.5" />
                <span>Manage Schedule</span>
                <ArrowRight className="w-3 h-3 stroke-[3]" />
              </Link>
            </div>
          </div>
        </div>

        {statusToast && (
          <div className="p-2.5 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-950 text-xs font-extrabold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{statusToast}</span>
          </div>
        )}
      </div>

      {/* Doctor KPI Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {/* Today's Appointments */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-300 shadow-sm flex flex-col justify-between">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
            Today&apos;s Total
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl sm:text-3xl font-extrabold text-black">
              {todayAppointments.length}
            </span>
            <span className="text-xs text-slate-700 font-bold">Appointments</span>
          </div>
        </div>

        {/* Waiting Patients */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-300 shadow-sm flex flex-col justify-between">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
            Waiting in Queue
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl sm:text-3xl font-extrabold text-blue-900">
              {waitingPatients.length}
            </span>
            <span className="text-xs text-blue-800 font-extrabold">Next up</span>
          </div>
        </div>

        {/* In Consultation */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-300 shadow-sm flex flex-col justify-between">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
            In Consultation
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl sm:text-3xl font-extrabold text-amber-900">
              {inConsultation.length}
            </span>
            <span className="text-xs text-amber-800 font-extrabold">Active Now</span>
          </div>
        </div>

        {/* Completed */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-300 shadow-sm flex flex-col justify-between">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
            Completed Today
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl sm:text-3xl font-extrabold text-emerald-900">
              {completedToday.length}
            </span>
            <span className="text-xs text-emerald-800 font-extrabold">Done</span>
          </div>
        </div>

        {/* Follow-up Patients */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-300 shadow-sm flex flex-col justify-between col-span-2 sm:col-span-1">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
            Follow-Up Reviews
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl sm:text-3xl font-extrabold text-indigo-900">
              {followUpPatients.length}
            </span>
            <span className="text-xs text-indigo-800 font-extrabold">Scheduled</span>
          </div>
        </div>
      </div>

      {/* Main Appointments & Queue Console */}
      <div className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
        {/* Navigation Tabs & Search Filter Header */}
        <div className="p-3.5 sm:p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Tabs */}
          <div className="flex items-center gap-1 bg-slate-200 p-1 rounded-xl self-start overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'all'
                  ? 'bg-white text-black shadow-xs'
                  : 'text-slate-800 hover:text-black'
              }`}
            >
              All Consultations ({appointments.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('queue')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'queue'
                  ? 'bg-white text-black shadow-xs'
                  : 'text-slate-800 hover:text-black'
              }`}
            >
              Today&apos;s OPD Queue ({todayAppointments.filter((a) => a.status !== 'Completed').length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('upcoming')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'upcoming'
                  ? 'bg-white text-black shadow-xs'
                  : 'text-slate-800 hover:text-black'
              }`}
            >
              Upcoming ({appointments.filter((a) => (a.date || '').slice(0, 10) > todayIso).length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('completed')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'completed'
                  ? 'bg-white text-black shadow-xs'
                  : 'text-slate-800 hover:text-black'
              }`}
            >
              Completed ({completedToday.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('followups')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'followups'
                  ? 'bg-white text-black shadow-xs'
                  : 'text-slate-800 hover:text-black'
              }`}
            >
              Follow-ups ({followUpPatients.length})
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-700 absolute left-3 top-1/2 -translate-y-1/2 stroke-[2.5]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search patient, token, mobile..."
              className="w-full text-xs font-bold text-black pl-9 pr-3 py-2 border border-slate-300 rounded-xl focus:border-[#087E80] focus:ring-1 focus:ring-teal-500 outline-hidden bg-white"
            />
          </div>
        </div>

        {/* Appointment Table */}
        <div className="overflow-x-auto">
          {displayedAppointments.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h4 className="text-sm font-black text-black">No appointments found</h4>
              <p className="text-xs text-slate-700 font-bold mt-1">
                {activeTab === 'completed'
                  ? 'All patient consultations for today have been completed.'
                  : 'No scheduled appointments in this category.'}
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs font-bold text-black min-w-[700px]">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-black font-black uppercase text-xs tracking-wider">
                  <th className="py-3 px-4">Queue Token</th>
                  <th className="py-3 px-4">Patient Name &amp; UHID</th>
                  <th className="py-3 px-4">Appointment Time</th>
                  <th className="py-3 px-4">Consultation Type</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Consultation Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {displayedAppointments.map((apt, index) => {
                  const tokenNumber = apt.token || (apt.serialNo ? `#${apt.serialNo}` : `#${index + 1}`);
                  const patientName = apt.patientName || apt.patient_name || 'Patient';
                  const patientId = apt.patientId || apt.patient_id || 'UHID-2026-XXXX';
                  const time = apt.startTime || apt.preferredTimeSlot || '10:00 AM';
                  const type = apt.appointmentType || apt.appointment_type || 'General OPD';
                  const isDone = apt.status === 'Completed';

                  return (
                    <tr key={apt.id} className="hover:bg-teal-50/50 transition-colors">
                      {/* Token */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-teal-50 text-[#087E80] border border-teal-300">
                          {tokenNumber}
                        </span>
                      </td>

                      {/* Patient */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-slate-200 text-black border border-slate-300 flex items-center justify-center font-black text-xs shrink-0">
                            {patientName.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-black text-black text-xs sm:text-sm">
                              {patientName}
                            </div>
                            <div className="font-mono text-xs text-slate-700 font-bold">
                              {patientId} {apt.patientPhone ? `· ${apt.patientPhone}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Time */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-mono font-bold text-black">
                          <Clock className="w-3.5 h-3.5 text-slate-700" />
                          <span>{time}</span>
                        </div>
                        <div className="text-[11px] font-bold text-slate-600 mt-0.5">
                          {apt.date || todayIso}
                        </div>
                      </td>

                      {/* Type */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="text-slate-900 font-bold text-xs">{type}</span>
                        {apt.notes && (
                          <span className="block text-[11px] font-medium text-slate-600 truncate max-w-xs">
                            {apt.notes}
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {getStatusBadge(apt.status)}
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <Link
                          href={`/consultation?appointment_id=${encodeURIComponent(apt.id)}&patient_id=${encodeURIComponent(patientId)}`}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black shadow-xs transition-all cursor-pointer ${
                            isDone
                              ? 'bg-slate-100 hover:bg-slate-200 text-black border border-slate-300'
                              : 'bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white shadow-teal-700/20'
                          }`}
                        >
                          <Stethoscope className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>{isDone ? 'Review Prescription' : 'Start Consultation'}</span>
                          <ArrowRight className="w-3 h-3 stroke-[3]" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Quick Edit Doctor Details Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl border-2 border-teal-600/30 w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 bg-gradient-to-r from-teal-50 to-slate-50 border-b border-teal-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#087E80] text-white flex items-center justify-center shadow-xs">
                  <UserCog className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-black">
                    Change Doctor Details
                  </h3>
                  <p className="text-xs font-bold text-slate-700">
                    Update your practitioner details and clinical settings
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-200 flex items-center justify-center text-slate-700 transition cursor-pointer"
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSaveDoctorDetails} className="p-5 sm:p-6 space-y-4">
              {editSuccess && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-black flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{editSuccess}</span>
                </div>
              )}

              {editError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-black flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                {/* Doctor Name */}
                <div className="sm:col-span-2">
                  <label className="block font-black text-slate-900 mb-1">
                    Doctor Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. Dr. Ramesh Sharma"
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="block font-black text-slate-900 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="doctor@clinic.com"
                  />
                </div>

                {/* Phone */}
                <div>
                  <label className="block font-black text-slate-900 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="+91 98765 43210"
                  />
                </div>

                {/* Specialization */}
                <div>
                  <label className="block font-black text-slate-900 mb-1">
                    Specialization *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.specialization}
                    onChange={(e) => setEditForm({ ...editForm, specialization: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. General OPD, Cardiologist"
                  />
                </div>

                {/* Cabin / Room */}
                <div>
                  <label className="block font-black text-slate-900 mb-1">
                    Assigned Cabin / Room *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.room}
                    onChange={(e) => setEditForm({ ...editForm, room: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. OPD-101"
                  />
                </div>

                {/* Consultation Fee */}
                <div className="sm:col-span-2">
                  <label className="block font-black text-slate-900 mb-1">
                    Consultation Fee *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.consultation_fee}
                    onChange={(e) => setEditForm({ ...editForm, consultation_fee: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. ₹500, ₹700, ₹1000"
                  />
                </div>
              </div>

              {/* Schedule Link Helper */}
              <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-between text-xs">
                <span className="font-bold text-teal-950">
                  Configure working days and session hours?
                </span>
                <Link
                  href="/profile?tab=availability"
                  onClick={() => setShowEditModal(false)}
                  className="font-black text-[#087E80] hover:underline flex items-center gap-1"
                >
                  <span>Manage Schedule</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Actions */}
              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 font-bold text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="inline-flex items-center gap-1.5 px-4.5 py-2 rounded-xl bg-[#087E80] hover:bg-teal-700 text-white font-black text-xs transition cursor-pointer shadow-xs disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>{editSaving ? 'Saving...' : 'Save Doctor Details'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
