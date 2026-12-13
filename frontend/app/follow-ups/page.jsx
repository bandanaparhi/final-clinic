'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Plus, CalendarClock } from 'lucide-react';
import { useUI } from '@/context/AppContext';
import DashboardLayout from '@/components/DashboardLayout';
import FollowUpStats from '@/components/follow-ups/FollowUpStats';
import FollowUpTabs from '@/components/follow-ups/FollowUpTabs';
import FollowUpToolbar from '@/components/follow-ups/FollowUpToolbar';
import FollowUpTable from '@/components/follow-ups/FollowUpTable';
import RescheduleModal from '@/components/follow-ups/RescheduleModal';
import CancelFollowUpDialog from '@/components/follow-ups/CancelFollowUpDialog';
import { getLocalTodayDate, getAppointments } from '@/services/api';
import dynamic from 'next/dynamic';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const ScheduleFollowUpDrawer = dynamic(() => import('@/components/follow-ups/ScheduleFollowUpDrawer'), { ssr: false, loading: () => null });
const FollowUpDetailsDrawer = dynamic(() => import('@/components/follow-ups/FollowUpDetailsDrawer'), { ssr: false, loading: () => null });
const EditFollowUpModal = dynamic(() => import('@/components/follow-ups/EditFollowUpModal'), { ssr: false, loading: () => null });

export default function FollowUpsPage() {
  const { latestFollowUp } = useUI();
  const todayIso = useMemo(() => getLocalTodayDate(), []);
  const [followUps, setFollowUps] = useState([]);

  // Sync with live database appointments and localStorage billing follow-ups
  useEffect(() => {
    let isMounted = true;

    const loadData = () => {
      getAppointments()
        .then((apts) => {
          if (!isMounted) return;
          const aptFollowUps = (apts || [])
            .filter(
              (a) =>
                (a.appointmentType || a.appointment_type || '').includes('Follow-up') ||
                (a.appointmentType || a.appointment_type || '').includes('Review')
            )
            .map((a) => ({
              id: a.id,
              patientName: a.patientName || a.patient_name || 'Patient',
              patientId: a.patientId || a.patient_id || '',
              patientPhone: a.patientPhone || a.patient_phone || '',
              doctorName: a.doctorName || a.doctor_name || '',
              specialization: a.specialization || 'General OPD',
              followUpType: a.appointmentType || a.appointment_type || 'Follow-up Review',
              followUpDate: (a.date || '').slice(0, 10),
              followUpTime: a.startTime || a.preferredTimeSlot || '10:30 AM',
              status: a.status || 'Scheduled',
              reason: a.notes || 'Follow-up consultation',
              duration: '20 mins',
            }));

          let localBillingFollowUps = [];
          let activeFollowUp = null;
          try {
            localBillingFollowUps = JSON.parse(localStorage.getItem('clinic_follow_ups') || '[]');
            const rawActive = localStorage.getItem('clinic_active_follow_up');
            if (rawActive) activeFollowUp = JSON.parse(rawActive);
          } catch (_) {}

          // Combine unique records by ID
          const combinedMap = new Map();
          [
            ...(activeFollowUp ? [activeFollowUp] : []),
            ...localBillingFollowUps,
            ...aptFollowUps,
          ].forEach((item) => {
            if (item && item.id && !combinedMap.has(item.id)) {
              combinedMap.set(item.id, item);
            }
          });
          setFollowUps(Array.from(combinedMap.values()));
        })
        .catch((err) => console.warn('Could not load appointment follow-ups:', err));
    };

    loadData();

    const handleUpdate = () => {
      loadData();
    };

    window.addEventListener('followUpsUpdated', handleUpdate);
    window.addEventListener('storage', handleUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener('followUpsUpdated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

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

  // Actions
  const handleSaveNewFollowUp = (newRecord) => {
    setFollowUps((prev) => [newRecord, ...prev]);
  };

  const handleUpdateFollowUp = (updatedRecord) => {
    setFollowUps((prev) =>
      prev.map((f) => (f.id === updatedRecord.id ? updatedRecord : f))
    );
  };

  const handleMarkCompleted = (id) => {
    setFollowUps((prev) =>
      prev.map((f) => (f.id === id ? { ...f, status: 'Completed' } : f))
    );
  };

  const handleSaveReschedule = (id, updates) => {
    setFollowUps((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...updates } : f))
    );
  };

  const handleConfirmCancel = (id) => {
    setFollowUps((prev) =>
      prev.map((f) => (f.id === id ? { ...f, status: 'Cancelled' } : f))
    );
  };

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
                  <span>Doctor: {latestFollowUp.doctorName || 'Dr. Abhishek Anand'}</span>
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
