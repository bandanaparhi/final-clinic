'use client';

import React, { useState, useMemo, useEffect, Suspense, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Plus, HelpCircle, X, CheckCircle2, Loader2 } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import CalendarToolbar from '@/components/appointments/CalendarToolbar';
import DoctorSlotScheduleView from '@/components/appointments/DoctorSlotScheduleView';
import AppointmentListView from '@/components/appointments/AppointmentListView';
import WeekScheduleView from '@/components/appointments/WeekScheduleView';
import MonthScheduleView from '@/components/appointments/MonthScheduleView';
import MiniCalendar from '@/components/appointments/MiniCalendar';
import DoctorFilterPanel from '@/components/appointments/DoctorFilterPanel';
import TodayAvailableDoctors from '@/components/appointments/TodayAvailableDoctors';
import AppointmentDetailsDrawer from '@/components/appointments/AppointmentDetailsDrawer';
import DoctorAvailabilityDrawer from '@/components/appointments/DoctorAvailabilityDrawer';
import NewAppointmentModal from '@/components/appointments/NewAppointmentModal';
import RescheduleAppointmentModal from '@/components/appointments/RescheduleAppointmentModal';
import CancelAppointmentDialog from '@/components/appointments/CancelAppointmentDialog';
import WelcomeEmptyState from '@/components/appointments/WelcomeEmptyState';

import {
  getAppointments,
  createAppointment,
  updateAppointment,
  getDoctors,
  updateDoctor,
} from '@/services/api';

function AppointmentsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const viewParam = searchParams?.get('view');

  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  // Calendar Controls: check URL view parameter (e.g. ?view=list)
  const [currentView, setCurrentView] = useState(() => {
    if (viewParam && viewParam.toLowerCase() === 'list') return 'List';
    return 'Calendar';
  });
  const [calendarMode, setCalendarMode] = useState('Day'); // 'Day' | 'Week' | 'Month'
  const [selectedDate, setSelectedDate] = useState('2026-10-26');
  const [doctorFilter, setDoctorFilter] = useState('All Doctors');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedDoctorIds, setSelectedDoctorIds] = useState([]);

  // Onboarding tip bar (dismissible)
  const [showTipBar, setShowTipBar] = useState(true);

  // Sync view if searchParams change
  useEffect(() => {
    if (viewParam) {
      if (viewParam.toLowerCase() === 'list') setCurrentView('List');
      else if (viewParam.toLowerCase() === 'calendar') setCurrentView('Calendar');
    }
  }, [viewParam]);

  // Fetch appointments and doctors from PostgreSQL database on component mount
  const refreshAppointmentsFromDb = useCallback(async () => {
    try {
      const [appointmentsData, dbDoctors] = await Promise.all([
        getAppointments(),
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
  }, [refreshAppointmentsFromDb]);

  // Modals & Drawers
  const [isNewAppointmentModalOpen, setIsNewAppointmentModalOpen] = useState(false);
  const [prefilledDoctor, setPrefilledDoctor] = useState(null);
  const [prefilledDate, setPrefilledDate] = useState(null);
  const [prefilledTime, setPrefilledTime] = useState(null);

  const [selectedAppointmentForDetails, setSelectedAppointmentForDetails] = useState(null);
  const [selectedAppointmentForReschedule, setSelectedAppointmentForReschedule] = useState(null);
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
      // Doctor filter from toolbar
      if (doctorFilter !== 'All Doctors' && apt.doctorId !== doctorFilter) {
        return false;
      }
      // Status filter
      if (statusFilter !== 'All' && apt.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [appointments, statusFilter, doctorFilter]);

  // Determine if this is a "fresh" setup (no doctors + no appointments)
  const isEmptyState = doctors.length === 0 && appointments.length === 0;

  // Actions
  const handleBookSlot = (doctor, timeSlot) => {
    router.push(
      `/appointments/new?doctorId=${encodeURIComponent(doctor.id)}&time=${encodeURIComponent(timeSlot)}&date=${encodeURIComponent(selectedDate)}`
    );
  };

  const handleOpenGeneralNew = () => {
    router.push(`/appointments/new?date=${encodeURIComponent(selectedDate)}`);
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

  // Permanently save new appointment to PostgreSQL database
  const handleSaveNewAppointment = async (newRecord) => {
    try {
      const savedRecord = await createAppointment(newRecord);
      setAppointments((prev) => [...prev, savedRecord]);
      showToast(`Appointment ${savedRecord.token || ''} saved to database permanently!`);
      // Refresh to ensure all database-computed serials, tokens and patients are in sync
      refreshAppointmentsFromDb();
    } catch (err) {
      console.error('Failed to save appointment to database:', err);
      showToast(err.message || 'Failed to save appointment to database.');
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

  return (
    <DashboardLayout
      title="Appointments"
      subtitle="Arogya Skin Clinic · Clinic admin · Mon, 26 Oct 2026"
      searchPlaceholder="Search patients by name, mobile or UHID..."
      actionButton={newAppointmentButton}
    >
      <div className="w-full min-w-0 space-y-4">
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

        {/* Loading from database or Empty State or Calendar */}
        {isLoading ? (
          <div className="bg-white rounded-xl border border-slate-200/80 p-12 text-center shadow-card flex flex-col items-center justify-center my-8">
            <Loader2 className="w-8 h-8 text-[#087E80] animate-spin mb-3" />
            <h3 className="text-sm font-semibold text-slate-800">Connecting to Database...</h3>
            <p className="text-xs text-slate-400 mt-1">Fetching your clinic appointments and schedule</p>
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
            {/* Today's Available Doctors on Head */}
            <TodayAvailableDoctors
              doctors={doctors}
              selectedDate={selectedDate}
              selectedDoctorId={doctorFilter}
              onSelectDoctor={(docId) => {
                setDoctorFilter((prev) => (prev === docId ? 'All Doctors' : docId));
              }}
              onManageAvailability={setDoctorForAvailability}
            />

            {/* Top Calendar Toolbar */}
            <CalendarToolbar
              currentView={currentView}
              setCurrentView={setCurrentView}
              calendarMode={calendarMode}
              setCalendarMode={setCalendarMode}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              onTodayClick={() => setSelectedDate('2026-10-26')}
              onResetDate={() => setSelectedDate('2026-10-26')}
              doctorFilter={doctorFilter}
              setDoctorFilter={setDoctorFilter}
              doctors={doctors}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
            />

            {/* 1. List View (Matching Goclinicbox screenshot) */}
            {currentView === 'List' && (
              <AppointmentListView
                appointments={filteredAppointments}
                selectedDate={selectedDate}
                onSelectAppointment={setSelectedAppointmentForDetails}
                onReschedule={(apt) => setSelectedAppointmentForReschedule(apt)}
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
          onEdit={() => {}}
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
