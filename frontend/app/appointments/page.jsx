'use client';

import React, { useState, useMemo, useEffect, Suspense, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Plus, HelpCircle, X, CheckCircle2, Loader2, ArrowRight, Calendar as CalendarIcon } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import CalendarToolbar from '@/components/appointments/CalendarToolbar';
import DoctorSlotScheduleView from '@/components/appointments/DoctorSlotScheduleView';
import AppointmentListView from '@/components/appointments/AppointmentListView';
import WeekScheduleView from '@/components/appointments/WeekScheduleView';
import MonthScheduleView from '@/components/appointments/MonthScheduleView';
import MiniCalendar from '@/components/appointments/MiniCalendar';
import DoctorFilterPanel from '@/components/appointments/DoctorFilterPanel';
import TodayAvailableDoctors from '@/components/appointments/TodayAvailableDoctors';
import CancelAppointmentDialog from '@/components/appointments/CancelAppointmentDialog';
import WelcomeEmptyState from '@/components/appointments/WelcomeEmptyState';

import {
  getAppointments,
  createAppointment,
  updateAppointment,
  getDoctors,
  updateDoctor,
  getCachedData,
} from '@/services/api';

import { onClinicDataChange } from '@/services/realtime';
import { useAuth } from '@/context/AppContext';
import dynamic from 'next/dynamic';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const AppointmentDetailsDrawer = dynamic(() => import('@/components/appointments/AppointmentDetailsDrawer'), { ssr: false, loading: () => null });
const DoctorAvailabilityDrawer = dynamic(() => import('@/components/appointments/DoctorAvailabilityDrawer'), { ssr: false, loading: () => null });
const NewAppointmentModal = dynamic(() => import('@/components/appointments/NewAppointmentModal'), { ssr: false, loading: () => null });
const EditAppointmentModal = dynamic(() => import('@/components/appointments/EditAppointmentModal'), { ssr: false, loading: () => null });
const RescheduleAppointmentModal = dynamic(() => import('@/components/appointments/RescheduleAppointmentModal'), { ssr: false, loading: () => null });
export function getLocalTodayDate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function AppointmentsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const viewParam = searchParams?.get('view');
  const dateParam = searchParams?.get('date');

  const [doctors, setDoctors] = useState(() => (typeof window !== 'undefined' ? getCachedData('doctors:list') : null) || []);
  const [appointments, setAppointments] = useState(() => (typeof window !== 'undefined' ? getCachedData('appointments:{}') : null) || []);
  const [isLoading, setIsLoading] = useState(() => (typeof window !== 'undefined' ? !getCachedData('doctors:list') : true));
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  const todayDate = useMemo(() => getLocalTodayDate(), []);

  // View Controls: List view is selected by default unless ?view=calendar is explicitly requested
  const [currentView, setCurrentView] = useState(() => {
    if (viewParam && viewParam.toLowerCase() === 'calendar') return 'Calendar';
    return 'List';
  });
  const [calendarMode, setCalendarMode] = useState('Day'); // 'Day' | 'Week' | 'Month'
  const [selectedDate, setSelectedDate] = useState(() => {
    return dateParam || getLocalTodayDate();
  });
  const [doctorFilter, setDoctorFilter] = useState('All Doctors');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedDoctorIds, setSelectedDoctorIds] = useState([]);

  // Check whether currently selected date is today's date
  const isToday = selectedDate === todayDate;
  const isPast = selectedDate < todayDate;

  // Onboarding tip bar (dismissible)
  const [showTipBar, setShowTipBar] = useState(false);

  // Sync view if searchParams change
  useEffect(() => {
    if (viewParam) {
      if (viewParam.toLowerCase() === 'list') setCurrentView('List');
      else if (viewParam.toLowerCase() === 'calendar') setCurrentView('Calendar');
    }
  }, [viewParam]);

  // Fetch appointments and doctors from PostgreSQL database on component mount
  const refreshAppointmentsFromDb = useCallback(async (force = false) => {
    try {
      const opts = force ? { bypassCache: true } : {};
      const [appointmentsData, dbDoctors] = await Promise.all([
        getAppointments(opts, opts),
        getDoctors(),
      ]);

      setAppointments(appointmentsData || []);
      setDoctors(dbDoctors || []);
      setSelectedDoctorIds((dbDoctors || []).map((d) => d.id));
    } catch (err) {
      console.error('Failed to load appointments/doctors from database:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAppointmentsFromDb();

    // Pushed on every change anywhere: no polling needed.
    const unsubscribe = onClinicDataChange(() => refreshAppointmentsFromDb(true));

    // Returning to the tab: cheap check (served from cache unless something changed).
    const handleVisible = () => {
      if (document.visibilityState === 'visible') refreshAppointmentsFromDb();
    };
    document.addEventListener('visibilitychange', handleVisible);

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', handleVisible);
    };
  }, [refreshAppointmentsFromDb]);

  // Modals & Drawers
  const [isNewAppointmentModalOpen, setIsNewAppointmentModalOpen] = useState(false);
  const [prefilledDoctor, setPrefilledDoctor] = useState(null);
  const [prefilledDate, setPrefilledDate] = useState(null);
  const [prefilledTime, setPrefilledTime] = useState(null);

  const [selectedAppointmentForDetails, setSelectedAppointmentForDetails] = useState(null);
  const [selectedAppointmentForReschedule, setSelectedAppointmentForReschedule] = useState(null);
  const [selectedAppointmentForEdit, setSelectedAppointmentForEdit] = useState(null);
  const { hasPermission } = useAuth();
  // Edit actions show only for users who may edit appointments (the server enforces it too).
  const openEdit = hasPermission('appointments:edit') ? setSelectedAppointmentForEdit : undefined;
  const [selectedAppointmentForCancel, setSelectedAppointmentForCancel] = useState(null);
  const [doctorForAvailability, setDoctorForAvailability] = useState(null);

  // Filtered Doctors list
  const visibleDoctors = useMemo(() => {
    return doctors.filter((doc) => {
      // Checklist filter
      if (!selectedDoctorIds.includes(doc.id)) return false;
      // Dropdown filter
      if (doctorFilter !== 'All Doctors' && doc.id !== doctorFilter) return false;
      return true;
    });
  }, [doctors, selectedDoctorIds, doctorFilter]);

  // Filtered Appointments
  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      const docId = apt.doctorId || apt.doctor_id;
      // Doctor filter from toolbar dropdown or doctor card
      if (doctorFilter !== 'All Doctors') {
        const docObj = doctors.find((d) => d.id === doctorFilter);
        const docName = docObj ? (docObj.name || '').toLowerCase().trim() : '';
        const aptDocName = (apt.doctorName || apt.doctor_name || apt.doctor || '').toLowerCase().trim();
        const matchesId = docId === doctorFilter;
        const matchesName = docName && aptDocName === docName;
        if (!matchesId && !matchesName) {
          return false;
        }
      }
      // Doctor checklist filter from side panel
      if (selectedDoctorIds.length > 0 && docId && !selectedDoctorIds.includes(docId)) {
        return false;
      }
      // Status filter
      if (statusFilter !== 'All' && apt.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [appointments, statusFilter, doctorFilter, selectedDoctorIds, doctors]);

  // Determine if this is a "fresh" setup (no doctors + no appointments)
  const isEmptyState = doctors.length === 0 && appointments.length === 0;

  // Actions
  const handleBookSlot = (doctor, timeSlot) => {
    const bookingDate = isPast ? todayDate : selectedDate;
    router.push(
      `/appointments/new?doctorId=${encodeURIComponent(doctor.id)}&time=${encodeURIComponent(timeSlot)}&date=${encodeURIComponent(bookingDate)}`
    );
  };

  const handleOpenGeneralNew = () => {
    const bookingDate = isPast ? todayDate : selectedDate;
    router.push(`/appointments/new?date=${encodeURIComponent(bookingDate)}`);
  };

  // Sequential serial calculation: every newly created gets serial + 1
  const nextSerialNo = useMemo(() => {
    const maxSerial = appointments.reduce((max, apt) => {
      const match = (apt.token || '').match(/\d+/);
      const tokenNum = match ? parseInt(match[0], 10) : 0;
      return Math.max(max, tokenNum, apt.serialNo || 0);
    }, 0);
    return maxSerial > 0 ? maxSerial + 1 : appointments.length + 1;
  }, [appointments]);

  // Prepares appointment for billing; permanently saves in DB only after payment is complete
  const handleSaveNewAppointment = (newRecord) => {
    try {
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('pending_appointment_booking', JSON.stringify(newRecord));
      }
      setIsNewAppointmentModalOpen(false);
      showToast('Appointment details saved! Redirecting to collect consultation fee...');

      const pId = newRecord.patientId || newRecord.patient_id || '';
      const pName = newRecord.patientName || newRecord.patient_name || '';
      const pPhone = newRecord.patientPhone || newRecord.patient_phone || '';
      const dId = newRecord.doctorId || newRecord.doctor_id || '';
      const dName = newRecord.doctorName || newRecord.doctor_name || '';
      const dSpec = newRecord.specialization || '';
      const fee = newRecord.consultationFee || 500;

      setTimeout(() => {
        const dest = `/invoices/new?patientId=${encodeURIComponent(pId)}&patientName=${encodeURIComponent(pName)}&patientPhone=${encodeURIComponent(pPhone)}&doctorId=${encodeURIComponent(dId)}&doctorName=${encodeURIComponent(dName)}&doctorSpecialty=${encodeURIComponent(dSpec)}&fee=${encodeURIComponent(fee)}&pendingAppointment=true&type=Consultation`;
        try {
          router.push(dest);
        } catch (_) {
          if (typeof window !== 'undefined') {
            window.location.assign(dest);
          }
        }
      }, 500);
    } catch (err) {
      console.error('Failed to prepare appointment for payment:', err);
      showToast(err.message || 'Failed to prepare appointment.');
    }
  };

  const handleMarkCompleted = async (id) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: 'Completed' } : a))
    );
    try {
      await updateAppointment(id, { status: 'Completed' });
      showToast('Appointment marked as Completed in database.');
    } catch (err) {
      console.error('Failed to update status in database:', err);
    }
  };

  const handleSaveReschedule = async (id, updates) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...updates } : a))
    );
    try {
      await updateAppointment(id, updates);
      showToast('Appointment rescheduled in database.');
    } catch (err) {
      console.error('Failed to reschedule in database:', err);
    }
  };

  // Edit dialog: waits for the server so a refused change (slot taken, doctor off) is shown in the dialog.
  const handleSaveEdit = async (id, updates) => {
    const updated = await updateAppointment(id, updates);
    setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, ...updated } : a)));
    showToast(`Appointment ${id} updated.`);
    return updated;
  };

  const handleConfirmCancel = async (id) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: 'Cancelled' } : a))
    );
    try {
      await updateAppointment(id, { status: 'Cancelled' });
      showToast('Appointment cancelled in database.');
    } catch (err) {
      console.error('Failed to cancel appointment in database:', err);
    }
  };

  const handleSaveAvailability = async (doctorId, availabilityUpdates) => {
    setDoctors((prev) =>
      prev.map((d) => (d.id === doctorId ? { ...d, ...availabilityUpdates } : d))
    );
    try {
      await updateDoctor(doctorId, availabilityUpdates);
      showToast('Doctor schedule & daily slots updated permanently in database!');
    } catch (err) {
      console.error('Failed to update doctor availability in database:', err);
    }
  };

  const newAppointmentButton = (
    <Link
      href="/appointments/new"
      className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
    >
      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
      <span>New Appointment</span>
    </Link>
  );

  const pageSubtitle = useMemo(() => {
    const d = new Date();
    const formatted = d.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return `New Life Clinic · Clinic admin · Today: ${formatted}`;
  }, []);

  return (
    <DashboardLayout
      title={currentView === 'List' ? 'OPD Queue & Token Monitor' : 'Appointments'}
      subtitle={
        currentView === 'List'
          ? `Live Doctor OPD Queue · ${pageSubtitle}`
          : pageSubtitle
      }
      searchPlaceholder="Search by patient, doctor, mobile, or token..."
      actionButton={newAppointmentButton}
    >
      <div className="w-full min-w-0 space-y-4">
        {/* Top View Toolbar (List/Calendar switcher, Date picker, Doctor dropdown, Filters) */}
        <CalendarToolbar
          currentView={currentView}
          setCurrentView={setCurrentView}
          calendarMode={calendarMode}
          setCalendarMode={setCalendarMode}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          onTodayClick={() => setSelectedDate(todayDate)}
          onResetDate={() => setSelectedDate(todayDate)}
          doctorFilter={doctorFilter}
          setDoctorFilter={setDoctorFilter}
          doctors={doctors}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
        />

        {/* Date Alert Banner: Explicitly checks and informs whether date is Today or not */}
        {!isToday && (
          <div className="bg-amber-50 border border-amber-200/90 text-amber-900 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 shadow-2xs animate-in fade-in slide-in-from-top-1 duration-200">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
              <p className="text-xs">
                You are currently viewing appointments for{' '}
                <strong className="font-semibold underline decoration-amber-400">
                  {selectedDate} ({isPast ? 'Past Date' : 'Future Date'})
                </strong>
                , which is <strong>not today</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate(todayDate)}
              className="px-3 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors shrink-0 cursor-pointer"
            >
              <span>Back to Today</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Contextual Tip Bar for new users — dismissible */}
        {showTipBar && !isEmptyState && (
          <div className="bg-gradient-to-r from-teal-50 via-white to-amber-50/30 border border-teal-200/60 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 shadow-2xs animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-6 h-6 rounded-lg bg-teal-100 text-[#087E80] flex items-center justify-center shrink-0">
                <HelpCircle className="w-3.5 h-3.5" />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                <strong className="text-slate-800">Tip:</strong> Use{' '}
                <strong className="text-[#087E80]">Calendar</strong> view to see doctor OPD slots, or{' '}
                <strong className="text-[#087E80]">List</strong> view for a searchable table.
                Click <strong className="text-[#087E80]">&quot;New Appointment&quot;</strong> to book a patient.
              </p>
            </div>
            <button
              onClick={() => setShowTipBar(false)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
              title="Dismiss tip"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Loading skeleton only if absolutely no cached data */}
        {isLoading && doctors.length === 0 && appointments.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-300 p-8 text-center shadow-xs space-y-4 animate-pulse my-6">
            <div className="h-6 bg-slate-200 rounded w-1/4 mx-auto"></div>
            <div className="h-20 bg-slate-100 rounded-lg"></div>
            <div className="h-40 bg-slate-100 rounded-lg"></div>
          </div>
        ) : isEmptyState ? (
          <WelcomeEmptyState
            hasDoctors={doctors.length > 0}
            hasAppointments={appointments.length > 0}
            onOpenNewAppointment={handleOpenGeneralNew}
            onSwitchToList={() => setCurrentView('List')}
          />
        ) : (
          <>
            {/* Today's Available Doctors & OPD Queue Monitor */}
            <TodayAvailableDoctors
              doctors={doctors}
              appointments={appointments}
              selectedDate={selectedDate}
              selectedDoctorId={doctorFilter}
              isQueueView={currentView === 'List'}
              onSelectDoctor={(docId, timeSlot = null) => {
                if (currentView === 'List') {
                  setDoctorFilter((prev) => (prev === docId ? 'All Doctors' : docId));
                } else {
                  const bookingDate = isPast ? todayDate : selectedDate;
                  let url = `/appointments/new?doctorId=${encodeURIComponent(docId)}&date=${encodeURIComponent(bookingDate)}`;
                  if (timeSlot) {
                    url += `&time=${encodeURIComponent(timeSlot)}`;
                  }
                  router.push(url);
                }
              }}
              onBookDoctor={(doc, timeSlot = null) => {
                const bookingDate = isPast ? todayDate : selectedDate;
                let url = `/appointments/new?doctorId=${encodeURIComponent(doc.id)}&date=${encodeURIComponent(bookingDate)}`;
                if (timeSlot) {
                  url += `&time=${encodeURIComponent(timeSlot)}`;
                }
                router.push(url);
              }}
              onFilterDoctor={(docId) => {
                setDoctorFilter((prev) => (prev === docId ? 'All Doctors' : docId));
              }}
              onManageAvailability={setDoctorForAvailability}
            />

            {/* Active Doctor Filter Pill Banner */}
            {currentView === 'List' && doctorFilter !== 'All Doctors' && (
              <div className="bg-teal-50 border border-teal-200 text-teal-900 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 shadow-2xs animate-in fade-in slide-in-from-top-1 duration-200">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#087E80]" />
                  <p className="text-xs font-medium">
                    Filtered OPD Queue for{' '}
                    <strong className="font-bold text-slate-900">
                      {doctors.find((d) => d.id === doctorFilter)?.name || doctorFilter}
                    </strong>
                    {' '}— showing {filteredAppointments.length} appointment{filteredAppointments.length === 1 ? '' : 's'}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDoctorFilter('All Doctors')}
                  className="px-2.5 py-1 rounded-lg bg-white border border-teal-300 hover:bg-teal-100 text-[#087E80] text-xs font-bold flex items-center gap-1 shadow-2xs transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Show All Doctors</span>
                </button>
              </div>
            )}

            {/* 1. List View (Matching Goclinicbox screenshot) */}
            {currentView === 'List' && (
              <AppointmentListView
                appointments={filteredAppointments}
                selectedDate={selectedDate}
                doctors={doctors}
                doctorFilter={doctorFilter}
                setDoctorFilter={setDoctorFilter}
                onSelectAppointment={setSelectedAppointmentForDetails}
                onReschedule={(apt) => setSelectedAppointmentForReschedule(apt)}
                onEdit={openEdit}
                onCancel={(apt) => setSelectedAppointmentForCancel(apt)}
                onOpenNewAppointment={handleOpenGeneralNew}
                onMarkCompleted={handleMarkCompleted}
              />
            )}

            {/* 2. Calendar View with uncluttered Doctor Slot Schedule */}
            {currentView === 'Calendar' && (
              <div className="flex flex-col lg:flex-row items-start gap-4">
                {/* Main Scheduling Area */}
                <div className="flex-1 min-w-0 w-full space-y-4">
                  {calendarMode === 'Day' && (
                    <DoctorSlotScheduleView
                      doctors={visibleDoctors}
                      appointments={filteredAppointments}
                      selectedDate={selectedDate}
                      onSelectAppointment={setSelectedAppointmentForDetails}
                      onBookSlot={handleBookSlot}
                      onManageAvailability={setDoctorForAvailability}
                      onReschedule={(apt) => setSelectedAppointmentForReschedule(apt)}
                      onEdit={openEdit}
                      onMarkCompleted={handleMarkCompleted}
                    />
                  )}

                  {calendarMode === 'Week' && (
                    <WeekScheduleView
                      selectedDate={selectedDate}
                      appointments={filteredAppointments}
                      doctors={visibleDoctors}
                      onSelectAppointment={setSelectedAppointmentForDetails}
                      onSelectDate={setSelectedDate}
                    />
                  )}

                  {calendarMode === 'Month' && (
                    <MonthScheduleView
                      selectedDate={selectedDate}
                      appointments={filteredAppointments}
                      onSelectDate={setSelectedDate}
                      onSwitchToDayView={() => setCalendarMode('Day')}
                    />
                  )}
                </div>

                {/* Right-Side Utility Panels */}
                <div className="w-full lg:w-[280px] xl:w-[290px] shrink-0 space-y-4">
                  {/* 1. Monthly Mini-Calendar */}
                  <MiniCalendar
                    selectedDate={selectedDate}
                    onSelectDate={setSelectedDate}
                    appointments={appointments}
                  />

                  {/* 2. Doctor Filter Panel */}
                  <DoctorFilterPanel
                    doctors={doctors}
                    selectedDoctorIds={selectedDoctorIds}
                    setSelectedDoctorIds={setSelectedDoctorIds}
                    onManageAvailability={setDoctorForAvailability}
                  />
                </div>
              </div>
            )}
          </>
        )}

        {/* Drawers & Dialogs */}
        <AppointmentDetailsDrawer
          appointment={selectedAppointmentForDetails}
          onClose={() => setSelectedAppointmentForDetails(null)}
          onEdit={openEdit}
          onReschedule={(apt) => setSelectedAppointmentForReschedule(apt)}
          onCancel={(apt) => setSelectedAppointmentForCancel(apt)}
          onMarkCompleted={handleMarkCompleted}
        />

        <DoctorAvailabilityDrawer
          doctor={doctorForAvailability}
          isOpen={!!doctorForAvailability}
          onClose={() => setDoctorForAvailability(null)}
          onSaveAvailability={handleSaveAvailability}
        />

        <NewAppointmentModal
          isOpen={isNewAppointmentModalOpen}
          onClose={() => setIsNewAppointmentModalOpen(false)}
          prefilledDoctor={prefilledDoctor}
          prefilledDate={prefilledDate}
          prefilledTime={prefilledTime}
          nextSerialNo={nextSerialNo}
          doctors={doctors}
          onSaveAppointment={handleSaveNewAppointment}
        />

        <RescheduleAppointmentModal
          appointment={selectedAppointmentForReschedule}
          isOpen={!!selectedAppointmentForReschedule}
          onClose={() => setSelectedAppointmentForReschedule(null)}
          onSaveReschedule={handleSaveReschedule}
          doctors={doctors}
        />

        <EditAppointmentModal
          appointment={selectedAppointmentForEdit}
          isOpen={!!selectedAppointmentForEdit}
          onClose={() => setSelectedAppointmentForEdit(null)}
          onSave={handleSaveEdit}
          doctors={doctors}
        />

        <CancelAppointmentDialog
          appointment={selectedAppointmentForCancel}
          isOpen={!!selectedAppointmentForCancel}
          onClose={() => setSelectedAppointmentForCancel(null)}
          onConfirmCancel={handleConfirmCancel}
        />
        {/* Feedback Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs px-4 py-2.5 rounded-lg shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-medium">{toastMessage}</span>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default function AppointmentsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400">Loading appointments...</div>}>
      <AppointmentsContent />
    </Suspense>
  );
}
