'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Plus } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import CalendarToolbar from '@/components/appointments/CalendarToolbar';
import DoctorSlotScheduleView from '@/components/appointments/DoctorSlotScheduleView';
import AppointmentListView from '@/components/appointments/AppointmentListView';
import AppointmentBoardView from '@/components/appointments/AppointmentBoardView';
import WeekScheduleView from '@/components/appointments/WeekScheduleView';
import MonthScheduleView from '@/components/appointments/MonthScheduleView';
import MiniCalendar from '@/components/appointments/MiniCalendar';
import DoctorFilterPanel from '@/components/appointments/DoctorFilterPanel';
import AppointmentStatusLegend from '@/components/appointments/AppointmentStatusLegend';
import AppointmentDetailsDrawer from '@/components/appointments/AppointmentDetailsDrawer';
import DoctorAvailabilityDrawer from '@/components/appointments/DoctorAvailabilityDrawer';
import NewAppointmentModal from '@/components/appointments/NewAppointmentModal';
import RescheduleAppointmentModal from '@/components/appointments/RescheduleAppointmentModal';
import CancelAppointmentDialog from '@/components/appointments/CancelAppointmentDialog';

import { mockDoctors } from '@/data/mockDoctors';
import { initialCalendarAppointments, generateAppointmentsForDate } from '@/data/mockAppointments';

export default function AppointmentsPage() {
  const [doctors, setDoctors] = useState(mockDoctors);
  const [appointments, setAppointments] = useState(initialCalendarAppointments);

  // Calendar Controls
  const [currentView, setCurrentView] = useState('Calendar'); // 'List' | 'Board' | 'Calendar'
  const [calendarMode, setCalendarMode] = useState('Day'); // 'Day' | 'Week' | 'Month'
  const [selectedDate, setSelectedDate] = useState('2026-10-26');
  const [doctorFilter, setDoctorFilter] = useState('All Doctors');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedDoctorIds, setSelectedDoctorIds] = useState(
    mockDoctors.map((d) => d.id)
  );

  // Auto-populate realistic appointments if a newly selected date has no records
  useEffect(() => {
    if (!selectedDate) return;
    setAppointments((prev) => {
      const exists = prev.some((a) => a.date === selectedDate);
      if (exists) return prev;
      const newForDate = generateAppointmentsForDate(selectedDate);
      if (!newForDate || newForDate.length === 0) return prev;
      return [...prev, ...newForDate];
    });
  }, [selectedDate]);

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

  // Actions
  const handleBookSlot = (doctor, timeSlot) => {
    setPrefilledDoctor(doctor);
    setPrefilledDate(selectedDate);
    setPrefilledTime(timeSlot);
    setIsNewAppointmentModalOpen(true);
  };

  const handleOpenGeneralNew = () => {
    setPrefilledDoctor(null);
    setPrefilledDate(selectedDate);
    setPrefilledTime('9:00 AM');
    setIsNewAppointmentModalOpen(true);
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

  const handleSaveNewAppointment = (newRecord) => {
    const serial = newRecord.serialNo || nextSerialNo;
    const formattedRecord = {
      ...newRecord,
      serialNo: serial,
      token: newRecord.token || `#${serial}`,
      id: newRecord.id || `APT-${500 + serial}`,
    };
    setAppointments((prev) => [...prev, formattedRecord]);
  };

  const handleMarkCompleted = (id) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: 'Completed' } : a))
    );
  };

  const handleSaveReschedule = (id, updates) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...updates } : a))
    );
  };

  const handleConfirmCancel = (id) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: 'Cancelled' } : a))
    );
  };

  const handleSaveAvailability = (doctorId, availabilityUpdates) => {
    setDoctors((prev) =>
      prev.map((d) => (d.id === doctorId ? { ...d, ...availabilityUpdates } : d))
    );
  };

  const newAppointmentButton = (
    <button
      onClick={handleOpenGeneralNew}
      className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
    >
      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
      <span>New Appointment</span>
    </button>
  );

  return (
    <DashboardLayout
      title="Appointments"
      subtitle="Arogya Skin Clinic · Clinic admin · Mon, 26 Oct 2026"
      searchPlaceholder="Search patients by name, mobile or UHID..."
      actionButton={newAppointmentButton}
    >
      <div className="w-full min-w-0 max-w-[1536px] mx-auto space-y-4">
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

        {/* 2. Board View (Kanban by status) */}
        {currentView === 'Board' && (
          <AppointmentBoardView
            appointments={filteredAppointments}
            selectedDate={selectedDate}
            onSelectAppointment={setSelectedAppointmentForDetails}
            onReschedule={(apt) => setSelectedAppointmentForReschedule(apt)}
            onOpenNewAppointment={handleOpenGeneralNew}
            onMarkCompleted={handleMarkCompleted}
          />
        )}

        {/* 3. Calendar View with uncluttered Doctor Slot Schedule */}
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

              {/* 3. Appointment Status Legend */}
              <AppointmentStatusLegend
                activeStatusFilter={statusFilter}
                onSelectStatus={setStatusFilter}
              />
            </div>
          </div>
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
          onSaveAppointment={handleSaveNewAppointment}
        />

        <RescheduleAppointmentModal
          appointment={selectedAppointmentForReschedule}
          isOpen={!!selectedAppointmentForReschedule}
          onClose={() => setSelectedAppointmentForReschedule(null)}
          onSaveReschedule={handleSaveReschedule}
        />

        <CancelAppointmentDialog
          appointment={selectedAppointmentForCancel}
          isOpen={!!selectedAppointmentForCancel}
          onClose={() => setSelectedAppointmentForCancel(null)}
          onConfirmCancel={handleConfirmCancel}
        />
      </div>
    </DashboardLayout>
  );
}
