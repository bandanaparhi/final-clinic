'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Plus, CalendarClock } from 'lucide-react';
import { useUI } from '@/context/AppContext';
import DashboardLayout from '@/components/DashboardLayout';
import FollowUpStats from '@/components/follow-ups/FollowUpStats';
import FollowUpTabs from '@/components/follow-ups/FollowUpTabs';
import FollowUpToolbar from '@/components/follow-ups/FollowUpToolbar';
import FollowUpTable from '@/components/follow-ups/FollowUpTable';
import RescheduleModal from '@/components/follow-ups/RescheduleModal';
import CancelFollowUpDialog from '@/components/follow-ups/CancelFollowUpDialog';
import { getLocalTodayDate, getAppointments, createAppointment, updateAppointment } from '@/services/api';
import { onClinicDataChange } from '@/services/realtime';
import dynamic from 'next/dynamic';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const ScheduleFollowUpDrawer = dynamic(() => import('@/components/follow-ups/ScheduleFollowUpDrawer'), { ssr: false, loading: () => null });
const FollowUpDetailsDrawer = dynamic(() => import('@/components/follow-ups/FollowUpDetailsDrawer'), { ssr: false, loading: () => null });
const EditFollowUpModal = dynamic(() => import('@/components/follow-ups/EditFollowUpModal'), { ssr: false, loading: () => null });

export default function FollowUpsPage() {
  const { latestFollowUp } = useUI();
  const todayIso = useMemo(() => getLocalTodayDate(), []);
  const [followUps, setFollowUps] = useState([]);

  // Follow-ups are appointments of a follow-up or review type, read from the database.
  const loadData = useCallback(() => {
    getAppointments()
      .then((apts) => {
        setFollowUps(
          (apts || [])
            .filter((a) => /follow-up|review/i.test(a.appointmentType || a.appointment_type || ''))
            .map((a) => ({
              id: a.id,
              patientName: a.patientName || a.patient_name || '',
              patientId: a.patientId || a.patient_id || '',
              patientPhone: a.patientPhone || a.patient_phone || '',
              doctorId: a.doctorId || a.doctor_id || '',
              doctorName: a.doctorName || a.doctor_name || '',
              specialization: a.specialization || '',
              followUpType: a.appointmentType || a.appointment_type,
              followUpDate: (a.date || '').slice(0, 10),
              followUpTime: a.startTime || a.preferredTimeSlot || '',
              status: a.status || 'Scheduled',
              reason: a.notes || '',
            }))
        );
      })
      .catch((err) => console.warn('Could not load follow-ups:', err));
  }, []);

  useEffect(() => {
    loadData();
    return onClinicDataChange(loadData, 300, { resources: ['appointments', 'consultations'] });
  }, [loadData]);

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'today' | 'upcoming' | 'overdue' | 'completed'
  const [searchQuery, setSearchQuery] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('All Doctors');
  const [typeFilter, setTypeFilter] = useState('All Types');
  const [dateFilter, setDateFilter] = useState('All Dates');
  const [statusFilter, setStatusFilter] = useState('All Statuses');

  // Modals & Drawers
  const [isScheduleDrawerOpen, setIsScheduleDrawerOpen] = useState(false);
  const [selectedForDetails, setSelectedForDetails] = useState(null);
  const [selectedForEdit, setSelectedForEdit] = useState(null);
  const [selectedForReschedule, setSelectedForReschedule] = useState(null);
  const [selectedForCancel, setSelectedForCancel] = useState(null);

  // Compute counts for tab badges
  const counts = useMemo(() => {
    return {
      all: followUps.length,
      today: followUps.filter(
        (f) => f.followUpDate === todayIso && f.status !== 'Cancelled'
      ).length,
      upcoming: followUps.filter(
        (f) => f.followUpDate > todayIso && f.status !== 'Cancelled'
      ).length,
      overdue: followUps.filter(
        (f) =>
          f.followUpDate < todayIso &&
          f.status !== 'Completed' &&
          f.status !== 'Cancelled'
      ).length,
      completed: followUps.filter((f) => f.status === 'Completed').length,
    };
  }, [followUps, todayIso]);

  // Combined Filter logic
  const filteredFollowUps = useMemo(() => {
    return followUps.filter((item) => {
      // 1. Tab filter
      if (activeTab === 'today') {
        if (item.followUpDate !== todayIso || item.status === 'Cancelled') {
          return false;
        }
      } else if (activeTab === 'upcoming') {
        if (item.followUpDate <= todayIso || item.status === 'Cancelled') {
          return false;
        }
      } else if (activeTab === 'overdue') {
        if (
          item.followUpDate >= todayIso ||
          item.status === 'Completed' ||
          item.status === 'Cancelled'
        ) {
          return false;
        }
      } else if (activeTab === 'completed') {
        if (item.status !== 'Completed') {
          return false;
        }
      }

      // 2. Search query filter
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchesPatient = (item.patientName || '').toLowerCase().includes(q);
        const matchesPhone = (item.patientPhone || '').includes(q);
        const matchesId = (item.patientId || '').toLowerCase().includes(q);
        const matchesDoc = (item.doctorName || '').toLowerCase().includes(q);
        const matchesReason = (item.reason || '').toLowerCase().includes(q);
        if (!matchesPatient && !matchesPhone && !matchesId && !matchesDoc && !matchesReason) {
          return false;
        }
      }

      // 3. Doctor dropdown filter
      if (doctorFilter !== 'All Doctors' && item.doctorName !== doctorFilter) {
        return false;
      }

      // 4. Type dropdown filter
      if (typeFilter !== 'All Types' && item.followUpType !== typeFilter) {
        return false;
      }

      // 5. Date filter
      if (dateFilter !== 'All Dates') {
        if (dateFilter === 'Today' && item.followUpDate !== todayIso) {
          return false;
        }
        if (dateFilter === 'Tomorrow') {
          const d = new Date();
          d.setDate(d.getDate() + 1);
          const tomorrowIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          if (item.followUpDate !== tomorrowIso) {
            return false;
          }
        }
        if (dateFilter === 'Overdue' && item.followUpDate >= todayIso) {
          return false;
        }
      }

      // 6. Status filter
      if (statusFilter !== 'All Statuses' && item.status !== statusFilter) {
        return false;
      }

      return true;
    });
  }, [
    followUps,
    activeTab,
    searchQuery,
    doctorFilter,
    typeFilter,
    dateFilter,
    statusFilter,
    todayIso,
  ]);

  // The list shows appointments whose type says follow-up or review, so a type that
  // says neither is saved with a prefix.
  const asFollowUpType = (type) => (/follow-up|review/i.test(type) ? type : `Follow-up: ${type}`);

  // Actions: each one is saved to the appointment in the database, then the list is re-read.
  const save = async (action) => {
    try {
      await action();
    } catch (err) {
      window.alert(err?.message || 'Could not save the follow-up.');
    }
    loadData();
  };

  const handleSaveNewFollowUp = (r) =>
    save(() =>
      createAppointment({
        patient_name: r.patientName,
        patient_phone: r.patientPhone || undefined,
        patient_id: r.patientId || undefined,
        doctor_id: r.doctorId || undefined,
        doctor_name: r.doctorName || undefined,
        specialization: r.specialization || undefined,
        date: r.followUpDate,
        start_time: r.followUpTime,
        preferred_time_slot: r.followUpTime,
        appointment_type: asFollowUpType(r.followUpType),
        status: r.status,
        notes: [r.reason, r.notes].filter(Boolean).join(' · ') || undefined,
      })
    );

  const handleUpdateFollowUp = (r) => {
    const old = followUps.find((f) => f.id === r.id) || {};
    const updates = {};
    if (r.followUpDate !== old.followUpDate) updates.date = r.followUpDate;
    if (r.followUpTime !== old.followUpTime) updates.startTime = r.followUpTime;
    if (r.status !== old.status) updates.status = r.status;
    if (r.doctorId !== old.doctorId) updates.doctorId = r.doctorId;
    if (r.followUpType !== old.followUpType) updates.appointmentType = asFollowUpType(r.followUpType);
    // An appointment has one notes field: the reason, plus anything typed under Doctor's Notes.
    const notes = [r.reason, r.notes].filter(Boolean).join(' · ');
    if (notes !== (old.reason || '')) updates.notes = notes;
    if (Object.keys(updates).length === 0) return;
    save(() => updateAppointment(r.id, updates));
  };

  const handleMarkCompleted = (id) => save(() => updateAppointment(id, { status: 'Completed' }));

  const handleSaveReschedule = (id, r) =>
    save(() => updateAppointment(id, { date: r.followUpDate, startTime: r.followUpTime, editReason: r.reason }));

  const handleConfirmCancel = (id) => save(() => updateAppointment(id, { status: 'Cancelled' }));

  const handleClearFilters = () => {
    setSearchQuery('');
    setDoctorFilter('All Doctors');
    setTypeFilter('All Types');
    setDateFilter('All Dates');
    setStatusFilter('All Statuses');
  };

  const scheduleButton = (
    <button
      onClick={() => setIsScheduleDrawerOpen(true)}
      className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
    >
      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
      <span>Schedule Follow-up</span>
    </button>
  );

  return (
    <DashboardLayout
      title="Follow-ups"
      subtitle="Track upcoming patient follow-ups, overdue visits, and scheduled reviews"
      searchPlaceholder="Search patients by name, phone, or ID..."
      actionButton={scheduleButton}
    >
      <div className="w-full min-w-0 space-y-4">
        {/* Latest Active Follow-up Banner */}
        {latestFollowUp && (
          <div className="p-3.5 bg-teal-50 border border-teal-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#087E80] text-white flex items-center justify-center shrink-0 shadow-2xs">
                <CalendarClock className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <div className="text-xs font-black text-black flex items-center gap-2 flex-wrap">
                  <span>
                    Scheduled Follow-up:{' '}
                    <strong className="text-teal-950 font-black">
                      {latestFollowUp.patientName}
                    </strong>
                  </span>
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-full border shadow-2xs ${
                      latestFollowUp.badgeColor || 'bg-[#087E80] text-white'
                    }`}
                  >
                    {latestFollowUp.daysLeftText}
                  </span>
                </div>
                <div className="text-[11px] font-bold text-teal-800 flex items-center gap-2 mt-0.5 flex-wrap">
                  <span>
                    Exact Follow-up Date:{' '}
                    <strong className="font-mono text-black">
                      {latestFollowUp.followUpDate}
                    </strong>
                  </span>
                  <span>·</span>
                  <span>Doctor: {latestFollowUp.doctorName || '—'}</span>
                  {latestFollowUp.reason && (
                    <>
                      <span>·</span>
                      <span className="truncate max-w-[240px] text-slate-700">
                        {latestFollowUp.reason}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="text-xs font-bold text-teal-900 bg-white/80 border border-teal-200 px-3 py-1 rounded-lg shrink-0 self-start sm:self-auto">
              Live in Navbar
            </div>
          </div>
        )}

        {/* 1. Four Summary Cards */}
        <FollowUpStats followUps={followUps} />

        {/* 2. Horizontal Tab Bar */}
        <FollowUpTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          counts={counts}
        />

        {/* 3. Search and Filters Toolbar */}
        <FollowUpToolbar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          doctorFilter={doctorFilter}
          setDoctorFilter={setDoctorFilter}
          typeFilter={typeFilter}
          setTypeFilter={setTypeFilter}
          dateFilter={dateFilter}
          setDateFilter={setDateFilter}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          onClearFilters={handleClearFilters}
          onSearchSubmit={() => {}}
          filteredCount={filteredFollowUps.length}
        />

        {/* 4. Full-Width Follow-ups Table */}
        <FollowUpTable
          followUps={filteredFollowUps}
          onViewDetails={setSelectedForDetails}
          onEditFollowUp={setSelectedForEdit}
          onMarkCompleted={handleMarkCompleted}
          onReschedule={setSelectedForReschedule}
          onCancelFollowUp={setSelectedForCancel}
          onResetFilters={handleClearFilters}
        />

        {/* Drawers and Dialogs */}
        <ScheduleFollowUpDrawer
          isOpen={isScheduleDrawerOpen}
          onClose={() => setIsScheduleDrawerOpen(false)}
          onSaveFollowUp={handleSaveNewFollowUp}
        />

        <FollowUpDetailsDrawer
          followUp={selectedForDetails}
          onClose={() => setSelectedForDetails(null)}
          onEdit={(f) => setSelectedForEdit(f)}
          onMarkCompleted={handleMarkCompleted}
          onReschedule={(f) => setSelectedForReschedule(f)}
          onCancel={(f) => setSelectedForCancel(f)}
        />

        <EditFollowUpModal
          followUp={selectedForEdit}
          isOpen={!!selectedForEdit}
          onClose={() => setSelectedForEdit(null)}
          onSave={handleUpdateFollowUp}
        />

        <RescheduleModal
          followUp={selectedForReschedule}
          isOpen={!!selectedForReschedule}
          onClose={() => setSelectedForReschedule(null)}
          onSaveReschedule={handleSaveReschedule}
        />

        <CancelFollowUpDialog
          followUp={selectedForCancel}
          isOpen={!!selectedForCancel}
          onClose={() => setSelectedForCancel(null)}
          onConfirmCancel={handleConfirmCancel}
        />
      </div>
    </DashboardLayout>
  );
}
