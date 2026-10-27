'use client';

import React, { useState, useMemo } from 'react';
import { Plus } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import FollowUpStats from '@/components/follow-ups/FollowUpStats';
import FollowUpTabs from '@/components/follow-ups/FollowUpTabs';
import FollowUpToolbar from '@/components/follow-ups/FollowUpToolbar';
import FollowUpTable from '@/components/follow-ups/FollowUpTable';
import ScheduleFollowUpDrawer from '@/components/follow-ups/ScheduleFollowUpDrawer';
import FollowUpDetailsDrawer from '@/components/follow-ups/FollowUpDetailsDrawer';
import EditFollowUpModal from '@/components/follow-ups/EditFollowUpModal';
import RescheduleModal from '@/components/follow-ups/RescheduleModal';
import CancelFollowUpDialog from '@/components/follow-ups/CancelFollowUpDialog';
import { initialFollowUps } from '@/data/mockFollowUps';

export default function FollowUpsPage() {
  const [followUps, setFollowUps] = useState(initialFollowUps);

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
        (f) => f.followUpDate === '2026-10-26' && f.status !== 'Cancelled'
      ).length,
      upcoming: followUps.filter(
        (f) => f.followUpDate > '2026-10-26' && f.status !== 'Cancelled'
      ).length,
      overdue: followUps.filter(
        (f) =>
          f.followUpDate < '2026-10-26' &&
          f.status !== 'Completed' &&
          f.status !== 'Cancelled'
      ).length,
      completed: followUps.filter((f) => f.status === 'Completed').length,
    };
  }, [followUps]);

  // Combined Filter logic
  const filteredFollowUps = useMemo(() => {
    return followUps.filter((item) => {
      // 1. Tab filter
      if (activeTab === 'today') {
        if (item.followUpDate !== '2026-10-26' || item.status === 'Cancelled') {
          return false;
        }
      } else if (activeTab === 'upcoming') {
        if (item.followUpDate <= '2026-10-26' || item.status === 'Cancelled') {
          return false;
        }
      } else if (activeTab === 'overdue') {
        if (
          item.followUpDate >= '2026-10-26' ||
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
        const matchesPatient = item.patientName.toLowerCase().includes(q);
        const matchesPhone = item.patientPhone.includes(q);
        const matchesId = item.patientId.toLowerCase().includes(q);
        const matchesDoc = item.doctorName.toLowerCase().includes(q);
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
        if (dateFilter === 'Today' && item.followUpDate !== '2026-10-26') {
          return false;
        }
        if (dateFilter === 'Tomorrow' && item.followUpDate !== '2026-10-27') {
          return false;
        }
        if (
          dateFilter === 'This Week' &&
          (item.followUpDate < '2026-10-26' || item.followUpDate > '2026-11-01')
        ) {
          return false;
        }
        if (dateFilter === 'Overdue' && item.followUpDate >= '2026-10-26') {
          return false;
        }
        if (dateFilter === 'This Month' && !item.followUpDate.startsWith('2026-10')) {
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
      <div className="w-full min-w-0 max-w-[1536px] mx-auto space-y-4">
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
