'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import {
  ArrowLeft,
  Stethoscope,
  Phone,
  Mail,
  MapPin,
  Clock,
  Calendar,
  CalendarClock,
  Award,
  CheckCircle2,
  AlertCircle,
  Plus,
  Edit,
  ExternalLink,
  ChevronRight,
  User,
  Users,
  Search,
  Filter,
  Check,
  RotateCcw,
  Sun,
  Moon,
  Sparkles,
  Loader2,
  FileText,
  Activity,
  Heart,
  ShieldCheck,
  Briefcase,
} from 'lucide-react';
import {
  getDoctorById,
  getDoctors,
  updateDoctor,
  getAppointments,
  createAppointment,
  updateAppointment,
  getLocalTodayDate,
} from '@/services/api';
import { WEEK_DAYS, getDoctorSlotsForDay, getDayKeyFromDate } from '@/data/doctorSlots';
import { useAuth } from '@/context/AppContext';
import dynamic from 'next/dynamic';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const DoctorFormModal = dynamic(() => import('@/components/doctors/DoctorFormModal'), { ssr: false, loading: () => null });
const NewAppointmentModal = dynamic(() => import('@/components/appointments/NewAppointmentModal'), { ssr: false, loading: () => null });
const EditAppointmentModal = dynamic(() => import('@/components/appointments/EditAppointmentModal'), { ssr: false, loading: () => null });
const RescheduleAppointmentModal = dynamic(() => import('@/components/appointments/RescheduleAppointmentModal'), { ssr: false, loading: () => null });

export default function DoctorProfilePage() {
  const params = useParams();
  const router = useRouter();
  const doctorId = params?.id ? decodeURIComponent(params.id) : '';
  const { user, hasPermission } = useAuth();
  const roleSlug = (user?.role || '').toLowerCase();
  const canEditDoctor = Boolean(hasPermission && hasPermission('staff:edit') && roleSlug !== 'receptionist');

  const [doctor, setDoctor] = useState(null);
  const [allDoctors, setAllDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'schedule' | 'appointments'
  const [toastMessage, setToastMessage] = useState(null);

  // Modals
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [rescheduleAppointment, setRescheduleAppointment] = useState(null);
  const [editAppointment, setEditAppointment] = useState(null);

  // Appointments filter in Tab 3
  const [aptSearch, setAptSearch] = useState('');
  const [aptStatusFilter, setAptStatusFilter] = useState('ALL');

  const todayStr = useMemo(() => getLocalTodayDate(), []);
  const todayDayKey = useMemo(() => getDayKeyFromDate(todayStr), [todayStr]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Fetch doctor data and associated appointments
  const loadDoctorProfile = useCallback(async () => {
    if (!doctorId) return;
    setIsLoading(true);
    try {
      const [singleDoc, docsList, allApts] = await Promise.all([
        getDoctorById(doctorId),
        getDoctors(),
        getAppointments(),
      ]);

      setAllDoctors(docsList || []);

      let matchedDoctor = singleDoc;
      if (!matchedDoctor && docsList && docsList.length > 0) {
        matchedDoctor = docsList.find(
          (d) =>
            d.id === doctorId ||
            d.name?.toLowerCase() === doctorId.toLowerCase() ||
            d.id?.toLowerCase() === doctorId.toLowerCase()
        );
      }

      setDoctor(matchedDoctor || null);

      if (allApts && Array.isArray(allApts)) {
        const docName = matchedDoctor?.name?.toLowerCase();
        const docId = matchedDoctor?.id;

        const filtered = allApts.filter((a) => {
          const matchId = docId && (a.doctorId === docId || a.doctor_id === docId);
          const matchName = docName && (a.doctorName?.toLowerCase() === docName || a.doctor_name?.toLowerCase() === docName);
          return matchId || matchName;
        });
        setAppointments(filtered);
      }
    } catch (err) {
      console.error('Failed to load doctor profile:', err);
    } finally {
      setIsLoading(false);
    }
  }, [doctorId]);

  useEffect(() => {
    loadDoctorProfile();
  }, [loadDoctorProfile]);

  // Handle doctor update from modal
  const handleSaveDoctor = async (doctorData) => {
    try {
      const updated = await updateDoctor(doctorData.id, doctorData);
      setDoctor(updated);
      showToast(`Profile & OPD schedules updated for ${updated.name}`);
      setIsEditModalOpen(false);
    } catch (err) {
      console.error('Failed to update doctor:', err);
      setDoctor((prev) => ({ ...prev, ...doctorData }));
      showToast(`Updated profile for ${doctorData.name}`);
      setIsEditModalOpen(false);
    }
  };

  // Handle appointment booking from modal
  const handleSaveAppointment = async (newApt) => {
    try {
      const saved = await createAppointment(newApt);
      setAppointments((prev) => [saved, ...prev]);
      showToast(`Appointment booked successfully! Daily Queue Token: ${saved.token || '#1'}`);
      setIsBookModalOpen(false);
    } catch (err) {
      console.error('Failed to save appointment:', err);
      showToast(err.message || 'Failed to save appointment to database.');
    }
  };

  // Edit dialog: waits for the server so a refused change is shown in the dialog.
  const handleSaveEdit = async (aptId, updates) => {
    const updated = await updateAppointment(aptId, updates);
    setAppointments((prev) => prev.map((a) => (a.id === aptId ? { ...a, ...updated } : a)));
    showToast(`Appointment ${aptId} updated.`);
    return updated;
  };

  // Handle reschedule
  const handleSaveReschedule = async (aptId, updates) => {
    try {
      const updated = await updateAppointment(aptId, updates);
      setAppointments((prev) =>
        prev.map((a) => (a.id === aptId ? { ...a, ...updated, ...updates } : a))
      );
      showToast('Appointment rescheduled successfully!');
      setRescheduleAppointment(null);
    } catch (err) {
      console.error('Failed to reschedule:', err);
      showToast(err.message || 'Failed to reschedule appointment.');
    }
  };

  // Mark appointment completed
  const handleMarkCompleted = async (aptId) => {
    try {
      await updateAppointment(aptId, { status: 'Completed' });
      setAppointments((prev) =>
        prev.map((a) => (a.id === aptId ? { ...a, status: 'Completed' } : a))
      );
      showToast('Appointment marked as Completed.');
    } catch (err) {
      console.error('Failed to mark completed:', err);
    }
  };

  // Doctor metrics calculations
  const totalConsultations = appointments.length;
  const todayAppointments = useMemo(() => {
    return appointments.filter((a) => (a.date || '').slice(0, 10) === todayStr);
  }, [appointments, todayStr]);

  const completedCount = useMemo(() => {
    return appointments.filter((a) => a.status === 'Completed').length;
  }, [appointments]);

  const scheduledCount = useMemo(() => {
    return appointments.filter((a) => a.status === 'Scheduled').length;
  }, [appointments]);

  // Working days resolution
  const workingDaysList = doctor?.workingDays || doctor?.working_days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const daySlotsConfig = doctor?.daySlots || doctor?.day_slots || doctor?.slot1?.day_slots;

  // Check if doctor is available today
  const isAvailableToday = useMemo(() => {
    if (!doctor) return false;
    const slots = getDoctorSlotsForDay(doctor, todayStr);
    return slots.length > 0 && doctor.status === 'Active';
  }, [doctor, todayStr]);

  // Filtered appointments for Tab 3
  const filteredAppointments = useMemo(() => {
    return appointments.filter((a) => {
      if (aptStatusFilter !== 'ALL' && a.status !== aptStatusFilter) return false;
      if (aptSearch.trim()) {
        const q = aptSearch.toLowerCase();
        const pName = (a.patientName || a.patient_name || '').toLowerCase();
        const pId = (a.patientId || a.patient_id || '').toLowerCase();
        const aptNum = (a.id || '').toLowerCase();
        if (!pName.includes(q) && !pId.includes(q) && !aptNum.includes(q)) return false;
      }
      return true;
    });
  }, [appointments, aptStatusFilter, aptSearch]);

  // Specialty procedures mapping
  const proceduresList = useMemo(() => {
    const spec = (doctor?.specialization || '').toLowerCase();
    if (spec.includes('derma') || spec.includes('skin')) {
      return [
        'Acne & Scar Laser Treatment',
        'Chemical Peeling & Glycolic Exfoliation',
        'PRP Hair Restoration Therapy',
        'Skin Biopsy & Histopathology',
        'Radiofrequency Mole & Wart Excision',
        'Vitiligo & Psoriasis Management',
        'Pigmentation & Melasma Therapy',
        'Pediatric Dermatology Consultation',
      ];
    }
    if (spec.includes('cardio')) {
      return [
        '12-Lead Electrocardiogram (ECG)',
        '2D Echocardiography & Color Doppler',
        'Treadmill Stress Test (TMT)',
        'Hypertension Screening & Management',
        'Holter Heart Monitoring (24h/48h)',
        'Lipid Profile & Atherosclerosis Prevention',
        'Post-Angioplasty Care & Rehabilitation',
        'Cardiac Risk Assessment & Dietetics',
      ];
    }
    if (spec.includes('pedia') || spec.includes('child')) {
      return [
        'Newborn & Infant Health Assessment',
        'Childhood Immunization & Vaccine Schedule',
        'Growth, Height & Weight Percentile Tracking',
        'Pediatric Asthma & Allergy Management',
        'Nutritional Deficiencies & Rickets Care',
        'Developmental Milestones Evaluation',
        'Acute Pediatric Infection & Fever OPD',
        'Adolescent Health Guidance',
      ];
    }
    if (spec.includes('ortho')) {
      return [
        'Joint Pain & Arthritis Care',
        'Fracture Reduction & Plaster Splinting',
        'Intra-articular Knee Injections',
        'Spine, Cervical & Lumbar Evaluation',
        'Sports Injury & Ligament Strain Care',
        'Osteoporosis DEXA Scan Review',
        'Physiotherapy Plan Formulation',
        'Tendonitis & Carpal Tunnel Treatment',
      ];
    }
    return [
      'Comprehensive Physical Examination',
      'Chronic Disease Management (Diabetes/HTN)',
      'Acute Infectious Illness Consultation',
      'Diagnostic Lab & Imaging Workup',
      'Preventive Health Checkups',
      'Vaccinations & Prophylaxis',
      'Dietary & Lifestyle Counseling',
      'Referral & Specialized Care Coordination',
    ];
  }, [doctor?.specialization]);

  if (isLoading) {
    return (
      <DashboardLayout
        title="Doctor Profile"
        subtitle="Loading doctor registry and clinical schedules..."
      >
        <div className="py-24 text-center flex flex-col items-center justify-center">
          <Loader2 className="w-8 h-8 text-[#087E80] animate-spin mb-3" />
          <p className="text-xs text-slate-500 font-semibold">
            Fetching clinician profile and appointment records...
          </p>
        </div>
      </DashboardLayout>
    );
  }

  if (!doctor) {
    return (
      <DashboardLayout
        title="Doctor Not Found"
        subtitle="The requested doctor could not be found in the registry."
      >
        <div className="py-20 text-center max-w-md mx-auto">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3 border border-rose-200">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900 mb-1">Doctor Not Found</h2>
          <p className="text-xs text-slate-500 mb-6">
            We could not find a doctor with ID &quot;{doctorId}&quot; in the clinic database.
          </p>
          <Link
            href="/staff"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#087E80] hover:bg-[#06696B] text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Doctors &amp; Staff</span>
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const topActionButton = (
    <div className="flex items-center gap-2">
      <Link
        href="/staff"
        className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">All Doctors</span>
      </Link>
      {canEditDoctor && (
        <button
          onClick={() => setIsEditModalOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
        >
          <Edit className="w-3.5 h-3.5 text-blue-600" />
          <span>Edit Profile</span>
        </button>
      )}
      <button
        onClick={() => setIsBookModalOpen(true)}
        className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
        <span>Book Consultation</span>
      </button>
    </div>
  );

  return (
    <DashboardLayout
      title={`${doctor.name} — Profile`}
      subtitle={`${doctor.specialization} • Cabin ${doctor.room || 'OPD-101'} • ${doctor.id}`}
      actionButton={topActionButton}
    >
      <div className="w-full max-w-6xl mx-auto space-y-5 pb-12">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl border border-slate-800 text-xs flex items-center gap-2 animate-in slide-in-from-bottom-2 duration-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* 1. Hero Doctor Card */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-card p-5 sm:p-6 overflow-hidden relative">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            {/* Left: Avatar + Details */}
            <div className="flex items-start sm:items-center gap-4">
              <div
                className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl ${
                  doctor.avatarBg || 'bg-teal-600'
                } text-white font-bold text-xl sm:text-2xl flex items-center justify-center shrink-0 shadow-md ring-4 ring-slate-50 overflow-hidden`}
              >
                {doctor.profile_photo || doctor.profilePhoto ? (
                  <img
                    src={doctor.profile_photo || doctor.profilePhoto}
                    alt={doctor.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  doctor.avatar || 'DR'
                )}
              </div>

              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                    {doctor.name}
                  </h1>
                  <span className="font-mono text-xs font-bold text-[#087E80] bg-teal-50 px-2 py-0.5 rounded border border-teal-100">
                    {doctor.id}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                      doctor.status === 'Active'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        doctor.status === 'Active' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                      }`}
                    />
                    {doctor.status || 'Active'}
                  </span>

                  {isAvailableToday && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-[#087E80] border border-teal-200">
                      <Sparkles className="w-3 h-3 text-[#087E80]" />
                      In OPD Today
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-600 mt-1 flex-wrap">
                  <span className="font-semibold text-[#087E80]">
                    {doctor.specialization}
                  </span>
                  <span>•</span>
                  <span>{doctor.qualifications || 'MBBS, MD'}</span>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-mono text-slate-700">
                    <MapPin className="w-3 h-3 text-rose-500" />
                    {doctor.room || 'Cabin 101'}
                  </span>
                  <span>•</span>
                  <span className="font-semibold text-emerald-700">
                    Fee: {doctor.consultationFee || '₹700'}
                  </span>
                </div>

                {/* Direct Contact Links */}
                <div className="flex items-center gap-3 sm:gap-4 text-xs text-slate-500 mt-3 flex-wrap">
                  {doctor.phone && (
                    <a
                      href={`tel:${doctor.phone}`}
                      className="inline-flex items-center gap-1.5 text-slate-700 hover:text-[#087E80] font-medium transition-colors"
                      title="Call Doctor"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{doctor.phone}</span>
                    </a>
                  )}
                  {doctor.email && (
                    <a
                      href={`mailto:${doctor.email}`}
                      className="inline-flex items-center gap-1.5 text-slate-700 hover:text-[#087E80] font-medium transition-colors"
                      title="Email Doctor"
                    >
                      <Mail className="w-3.5 h-3.5 text-blue-600" />
                      <span>{doctor.email}</span>
                    </a>
                  )}
                  <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
                    <Award className="w-3.5 h-3.5 text-amber-500" />
                    <span>{doctor.experience || '8+ Years'} Experience</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Quick Action Buttons */}
            <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0 justify-start md:justify-end border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
              <Link
                href={`/appointments?doctor=${encodeURIComponent(doctor.name)}`}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
              >
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <span>View OPD Calendar</span>
              </Link>
              <button
                type="button"
                onClick={() => setIsBookModalOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Book Patient</span>
              </button>
            </div>
          </div>
        </div>

        {/* 2. Key Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-card">
            <div className="flex items-center justify-between text-slate-500 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                Total Consultations
              </span>
              <Users className="w-4 h-4 text-teal-600" />
            </div>
            <div className="text-xl sm:text-2xl font-bold text-slate-900 font-mono">
              {totalConsultations}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">All recorded visits</p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-card">
            <div className="flex items-center justify-between text-slate-500 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                Today&apos;s OPD Queue
              </span>
              <CalendarClock className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-xl sm:text-2xl font-bold text-slate-900 font-mono">
              {todayAppointments.length}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isAvailableToday ? 'Active OPD session' : 'Not on duty today'}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-card">
            <div className="flex items-center justify-between text-slate-500 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                Completed
              </span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-xl sm:text-2xl font-bold text-emerald-700 font-mono">
              {completedCount}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">Successfully served</p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-card">
            <div className="flex items-center justify-between text-slate-500 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                Working Days
              </span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-xl sm:text-2xl font-bold text-slate-900 font-mono">
              {workingDaysList.length} <span className="text-xs font-normal text-slate-400">/ 7</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">Active schedule</p>
          </div>
        </div>

        {/* 3. Navigation Tabs */}
        <div className="border-b border-slate-200 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`pb-3 px-3 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === 'overview'
                ? 'border-[#087E80] text-[#087E80]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Overview &amp; Clinical Bio
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`pb-3 px-3 text-xs font-semibold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'schedule'
                ? 'border-[#087E80] text-[#087E80]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>OPD Weekly Schedule</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-slate-100 text-slate-600">
              {workingDaysList.length}d
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('appointments')}
            className={`pb-3 px-3 text-xs font-semibold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'appointments'
                ? 'border-[#087E80] text-[#087E80]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Patient Consultations</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-teal-50 text-[#087E80] font-bold">
              {appointments.length}
            </span>
          </button>
        </div>

        {/* 4. Tab Content */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Left 2 Cols: Clinical Specialty, Bio & Procedures */}
            <div className="md:col-span-2 space-y-5">
              {/* Procedures & Clinical Focus */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-card space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Stethoscope className="w-4 h-4 text-[#087E80]" />
                    <span>Clinical Procedures &amp; Services Offered</span>
                  </h3>
                  <span className="text-[11px] text-slate-400 font-medium">
                    Department of {doctor.specialization}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {proceduresList.map((proc, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/60 hover:bg-teal-50/40 hover:border-teal-200 transition-colors flex items-center gap-2.5 text-xs text-slate-700"
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-[#087E80] shrink-0" />
                      <span className="font-medium">{proc}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Professional Background & Bio */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-card space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-blue-600" />
                  <span>About &amp; Clinical Credentials</span>
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {doctor.bio || `${doctor.name} is a leading specialist in ${doctor.specialization} at New Life Clinic with over ${doctor.experience || '8 years'} of clinical practice. Recognized for precision diagnostics, empathetic patient communication, and comprehensive treatment plans for both acute conditions and long-term wellness.`}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs border-t border-slate-100">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">
                      Qualifications
                    </span>
                    <span className="font-semibold text-slate-800">
                      {doctor.qualifications || 'MBBS, MD'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">
                      Medical Registration
                    </span>
                    <span className="font-semibold text-slate-800 font-mono">
                      {doctor.registration_number || doctor.registrationNumber || 'MCI / State Council'}
                      {doctor.medical_council || doctor.medicalCouncil ? ` (${doctor.medical_council || doctor.medicalCouncil})` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">
                      Consultation Duration
                    </span>
                    <span className="font-semibold text-slate-800">
                      {doctor.consultation_duration || doctor.consultationDuration || 15} mins per patient
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">
                      Department
                    </span>
                    <span className="font-semibold text-slate-800">
                      {doctor.department || 'General OPD'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">
                      Languages Spoken
                    </span>
                    <span className="font-semibold text-slate-800">
                      {Array.isArray(doctor.languages) ? doctor.languages.join(', ') : (doctor.languages || 'English, Hindi')}
                    </span>
                  </div>
                  {doctor.clinical_expertise && (
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">
                        Areas of Expertise
                      </span>
                      <span className="font-semibold text-slate-800">
                        {Array.isArray(doctor.clinical_expertise) ? doctor.clinical_expertise.join(', ') : doctor.clinical_expertise}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right 1 Col: Cabin, Contact & Consultation Policies */}
            <div className="space-y-5">
              {/* Cabin & Facility Info */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-card space-y-3.5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-rose-500" />
                  <span>OPD Cabin &amp; Clinic Wing</span>
                </h3>
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Cabin Number</span>
                    <span className="font-bold text-slate-900 font-mono">
                      {doctor.room || 'OPD-101'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Floor &amp; Wing</span>
                    <span className="font-medium text-slate-800">1st Floor, OPD Wing A</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Consultation Fee</span>
                    <span className="font-bold text-emerald-700">
                      {doctor.consultationFee || '₹700'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Queue Token Type</span>
                    <span className="font-semibold text-[#087E80]">
                      Daily Sequential Token
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Emergency On-Call</span>
                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Available
                    </span>
                  </div>
                </div>
              </div>

              {/* Prescription Letterhead Pad Status */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-card space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#087E80]" />
                    <span>Prescription Letterhead</span>
                  </h4>
                  {doctor.letterhead_image || doctor.letterheadImage ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                      Custom Active
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                      Default Normal
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600">
                  {doctor.letterhead_image || doctor.letterheadImage
                    ? 'Unique letterhead image configured for this doctor.'
                    : 'Using clinic default normal letterhead for consultations.'}
                </p>
                {(doctor.letterhead_image || doctor.letterheadImage) && (
                  <div className="relative w-full aspect-[210/100] rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
                    <img
                      src={doctor.letterhead_image || doctor.letterheadImage}
                      alt="Doctor Letterhead"
                      className="w-full h-full object-cover"
                      style={{
                        imageRendering: '-webkit-optimize-contrast',
                      }}
                    />
                  </div>
                )}
                <Link
                  href="/profile?tab=letterhead"
                  className="block text-center py-1.5 px-2 bg-teal-50 hover:bg-teal-100 text-[#087E80] text-[11px] font-bold rounded-lg border border-teal-200 transition"
                >
                  Manage in Profile →
                </Link>
              </div>

              {/* Consultation Guidelines */}
              <div className="bg-gradient-to-br from-teal-50/60 to-white rounded-xl border border-teal-100 p-4 space-y-2.5 text-xs">
                <h4 className="font-bold text-[#087E80] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>OPD Consultation Guidelines</span>
                </h4>
                <ul className="space-y-1.5 text-slate-600 text-[11px] list-disc list-inside">
                  <li>Patients are called in order of daily queue token number.</li>
                  <li>Emergency and follow-up reviews receive expedited entry.</li>
                  <li>Past day appointments cannot be booked.</li>
                  <li>Online rescheduling is available up to 1 hour before slot start.</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Weekly OPD Schedule & Slot Timings */}
        {activeTab === 'schedule' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200/90 shadow-card p-5">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-[#087E80]" />
                    <span>Weekly OPD Consultation Timings</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Day-by-day morning &amp; evening OPD slots configured for {doctor.name}
                  </p>
                </div>
                {canEditDoctor && (
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(true)}
                    className="flex items-center gap-1.5 text-xs text-[#087E80] font-semibold hover:underline cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span>Modify Working Days &amp; Slots</span>
                  </button>
                )}
              </div>

              {/* 7 Days Schedule Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 pt-4">
                {WEEK_DAYS.map((day) => {
                  const dayConfig = daySlotsConfig ? daySlotsConfig[day.key] : null;
                  const isWorking = dayConfig
                    ? dayConfig.enabled && (dayConfig.slots?.length || 0) > 0
                    : workingDaysList.includes(day.key);

                  const slots = dayConfig?.slots || (isWorking ? [
                    doctor.slot1 || { name: 'Morning OPD', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 },
                    doctor.slot2 || { name: 'Evening OPD', startTime: '04:00 PM', endTime: '08:00 PM', maxCapacity: 10 },
                  ] : []);

                  const isTodayCard = day.key === todayDayKey;

                  return (
                    <div
                      key={day.key}
                      className={`rounded-xl border p-4 transition-all ${
                        isTodayCard
                          ? 'border-[#087E80] ring-2 ring-teal-100 bg-white'
                          : isWorking
                          ? 'border-slate-200 bg-white'
                          : 'border-slate-200/60 bg-slate-50/50 opacity-70'
                      }`}
                    >
                      {/* Day Header */}
                      <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">
                            {day.label}
                          </span>
                          {isTodayCard && (
                            <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-[#087E80] text-white">
                              Today
                            </span>
                          )}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            isWorking
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-400 border-slate-200'
                          }`}
                        >
                          {isWorking ? 'Active' : 'Off'}
                        </span>
                      </div>

                      {/* Slot Timings */}
                      {isWorking && slots.length > 0 ? (
                        <div className="space-y-2">
                          {slots.map((s, idx) => (
                            <div
                              key={idx}
                              className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between font-semibold text-slate-800">
                                <span className="flex items-center gap-1">
                                  {idx === 0 ? (
                                    <Sun className="w-3 h-3 text-amber-500" />
                                  ) : (
                                    <Moon className="w-3 h-3 text-indigo-500" />
                                  )}
                                  <span>{s.name || `Slot ${idx + 1}`}</span>
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  Cap: {s.maxCapacity || 10}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-600 font-mono flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-400" />
                                <span>{s.startTime} – {s.endTime}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="py-4 text-center text-slate-400 text-xs italic">
                          No OPD sessions scheduled
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Patient Appointments & Queue */}
        {activeTab === 'appointments' && (
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-card overflow-hidden space-y-0">
            {/* Toolbar */}
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
              <div className="flex items-center gap-2.5 flex-1 min-w-[260px] max-w-md">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    value={aptSearch}
                    onChange={(e) => setAptSearch(e.target.value)}
                    placeholder="Search patients by name or UHID..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                  />
                </div>
              </div>

              {/* Status Filter Tabs */}
              <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200">
                {['ALL', 'Scheduled', 'Completed'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setAptStatusFilter(st)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
                      aptStatusFilter === st
                        ? 'bg-[#087E80] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    {st === 'ALL' ? 'All Visits' : st}
                  </button>
                ))}
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto min-h-[300px]">
              {filteredAppointments.length === 0 ? (
                <div className="py-16 text-center text-slate-400">
                  <Calendar className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p className="text-xs font-semibold text-slate-600">
                    No consultations found for this doctor.
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 mb-4">
                    Book an appointment to queue patients with {doctor.name}.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsBookModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#087E80] text-white text-xs font-semibold shadow-xs hover:bg-[#06696B] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Book First Consultation</span>
                  </button>
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-white text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                      <th className="py-3 px-4">Queue Token</th>
                      <th className="py-3 px-4">Patient Name &amp; UHID</th>
                      <th className="py-3 px-4">Date &amp; Time Slot</th>
                      <th className="py-3 px-4">Consultation Type</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAppointments.map((apt) => {
                      const isTodayApt = (apt.date || '').slice(0, 10) === todayStr;

                      return (
                        <tr key={apt.id} className="hover:bg-slate-50/70 transition-colors">
                          {/* Token */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-teal-50 text-[#087E80] border border-teal-200">
                              {apt.token || apt.id}
                            </span>
                          </td>

                          {/* Patient */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-bold text-slate-900">
                              {apt.patientName || apt.patient_name || 'Patient'}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                              {apt.patientId || apt.patient_id || 'UHID-2026-XXXX'}
                            </div>
                          </td>

                          {/* Date & Time */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                              <span>{apt.date ? String(apt.date).slice(0, 10) : 'Today'}</span>
                              {isTodayApt && (
                                <span className="w-1.5 h-1.5 rounded-full bg-[#087E80] animate-pulse" title="Today's Appointment" />
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono mt-0.5 flex items-center gap-1">
                              <Clock className="w-3 h-3 text-slate-400" />
                              <span>{apt.startTime || apt.preferredTimeSlot || '09:00 AM'}</span>
                            </div>
                          </td>

                          {/* Type */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="text-slate-700 font-medium">
                              {apt.appointmentType || 'General Consultation'}
                            </span>
                          </td>

                          {/* Status */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                apt.status === 'Completed'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-blue-50 text-blue-700 border-blue-200'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  apt.status === 'Completed' ? 'bg-emerald-500' : 'bg-blue-500'
                                }`}
                              />
                              {apt.status || 'Scheduled'}
                            </span>
                          </td>

                          {/* Actions */}
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {apt.status !== 'Completed' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleMarkCompleted(apt.id)}
                                    className="px-2 py-1 rounded text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors"
                                    title="Mark Done"
                                  >
                                    Done
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setRescheduleAppointment(apt)}
                                    className="px-2 py-1 rounded text-[11px] font-semibold text-blue-600 hover:bg-blue-50 transition-colors"
                                    title="Reschedule Date/Slot"
                                  >
                                    Reschedule
                                  </button>
                                </>
                              )}
                              {hasPermission && hasPermission('appointments:edit') && (
                                <button
                                  type="button"
                                  onClick={() => setEditAppointment(apt)}
                                  className="px-2 py-1 rounded text-[11px] font-semibold text-[#087E80] hover:bg-teal-50 transition-colors"
                                  title="Edit appointment details"
                                >
                                  Edit
                                </button>
                              )}
                              <Link
                                href={`/appointments?date=${encodeURIComponent(apt.date || todayStr)}`}
                                className="p-1 text-slate-400 hover:text-[#087E80] transition-colors"
                                title="Open in Calendar"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* Doctor Edit Profile Modal */}
        <DoctorFormModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          doctorToEdit={doctor}
          onSaveDoctor={handleSaveDoctor}
        />

        {/* Book Appointment with this Doctor Modal */}
        <NewAppointmentModal
          isOpen={isBookModalOpen}
          onClose={() => setIsBookModalOpen(false)}
          onSaveAppointment={handleSaveAppointment}
          prefilledDoctor={doctor}
          doctors={allDoctors.length > 0 ? allDoctors : [doctor]}
        />

        {editAppointment && (
          <EditAppointmentModal
            isOpen={Boolean(editAppointment)}
            onClose={() => setEditAppointment(null)}
            appointment={editAppointment}
            onSave={handleSaveEdit}
            doctors={allDoctors.length > 0 ? allDoctors : [doctor]}
          />
        )}

        {/* Reschedule Modal */}
        {rescheduleAppointment && (
          <RescheduleAppointmentModal
            isOpen={Boolean(rescheduleAppointment)}
            onClose={() => setRescheduleAppointment(null)}
            appointment={rescheduleAppointment}
            onSaveReschedule={handleSaveReschedule}
            doctors={allDoctors.length > 0 ? allDoctors : [doctor]}
          />
        )}
      </div>
    </DashboardLayout>
  );
}

