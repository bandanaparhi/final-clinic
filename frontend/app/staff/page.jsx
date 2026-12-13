'use client';

import React, { useState, useMemo, useEffect, useCallback, useDeferredValue } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import {
  Plus,
  Search,
  Stethoscope,
  Clock,
  Sun,
  Moon,
  Calendar,
  Eye,
  Edit,
  Trash2,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  Users,
  Award,
  Filter,
  Loader2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useAuth, useUI } from '@/context/AppContext';
import DeleteDoctorDialog from '@/components/doctors/DeleteDoctorDialog';
import {
  getDoctors,
  getDoctorById,
  createDoctor,
  updateDoctor,
  deleteDoctor,
  getCachedData,
} from '@/services/api';
import { formatDoctorScheduleSummary, WEEK_DAYS } from '@/data/doctorSlots';
import dynamic from 'next/dynamic';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const DoctorFormModal = dynamic(() => import('@/components/doctors/DoctorFormModal'), { ssr: false, loading: () => null });
const DoctorDetailsDrawer = dynamic(() => import('@/components/doctors/DoctorDetailsDrawer'), { ssr: false, loading: () => null });

export default function StaffPage() {
  const [doctors, setDoctors] = useState(() => (typeof window !== 'undefined' ? getCachedData('doctors:list') : null) || []);
  const [isLoading, setIsLoading] = useState(() => (typeof window !== 'undefined' ? !getCachedData('doctors:list') : true));
  const { user, hasPermission } = useAuth();
  const { searchQuery: globalSearchQuery } = useUI();
  const roleSlug = (user?.role || '').toLowerCase();
  const canAddDoctor = Boolean(hasPermission('staff:create') && roleSlug !== 'receptionist');
  const canEditDoctor = Boolean(hasPermission('staff:edit') && roleSlug !== 'receptionist');
  const canDeleteDoctor = Boolean(hasPermission('staff:delete') && roleSlug !== 'receptionist');

  const [localSearch, setLocalSearch] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const searchQuery = localSearch || globalSearchQuery || '';
  // Filtering may lag typing by a frame, so the input never stutters on long lists.
  const deferredSearchQuery = useDeferredValue(searchQuery);

  // Modals & Drawers state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [doctorToEdit, setDoctorToEdit] = useState(null);
  const [selectedDoctorForDetails, setSelectedDoctorForDetails] = useState(null);
  const [doctorToDelete, setDoctorToDelete] = useState(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const handleOpenAddDoctor = () => {
    if (!canAddDoctor) {
      showToast('Receptionists do not have permission to add doctors.');
      return;
    }
    setDoctorToEdit(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEditDoctor = async (doc) => {
    if (!canEditDoctor) {
      showToast('Receptionists do not have permission to edit doctors.');
      return;
    }
    const completeDoctor = await getDoctorById(doc.id).catch(() => null);
    setDoctorToEdit(completeDoctor || doc);
    setIsFormModalOpen(true);
  };

  const handleOpenDoctorDetails = async (doc) => {
    setSelectedDoctorForDetails(doc);
    const completeDoctor = await getDoctorById(doc.id).catch(() => null);
    if (completeDoctor) {
      setSelectedDoctorForDetails((current) => current?.id === doc.id ? completeDoctor : current);
    }
  };

  // Load doctors from PostgreSQL database on mount
  const refreshDoctors = useCallback(async () => {
    try {
      const data = await getDoctors();
      setDoctors(data);
    } catch (err) {
      console.error('Failed to load doctors:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshDoctors();
  }, [refreshDoctors]);

  // Specialties list for dropdown
  const uniqueSpecialties = useMemo(() => {
    const list = doctors.map((d) => d.specialization);
    return Array.from(new Set(list));
  }, [doctors]);

  // Filtered doctors list
  const filteredDoctors = useMemo(() => {
    return doctors.filter((doc) => {
      if (deferredSearchQuery) {
        const q = deferredSearchQuery.toLowerCase();
        const matchName = doc.name?.toLowerCase().includes(q);
        const matchSpec = doc.specialization?.toLowerCase().includes(q);
        const matchRoom = doc.room?.toLowerCase().includes(q);
        const matchPhone = doc.phone?.includes(q);
        if (!matchName && !matchSpec && !matchRoom && !matchPhone) return false;
      }
      if (specialtyFilter !== 'ALL' && doc.specialization !== specialtyFilter) {
        return false;
      }
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'Active' && doc.status !== 'Active') return false;
        if (statusFilter === 'On Leave' && doc.status !== 'On Leave') return false;
      }
      return true;
    });
  }, [doctors, deferredSearchQuery, specialtyFilter, statusFilter]);

  // CRUD Handlers
  const handleSaveDoctor = async (doctorData) => {
    try {
      if (doctorToEdit) {
        // Update existing doctor in database
        const updated = await updateDoctor(doctorData.id, doctorData);
        setDoctors((prev) =>
          prev.map((d) => (d.id === updated.id ? updated : d))
        );
        showToast(`Updated profile & day-wise slots for ${doctorData.name}`);
      } else {
        // Create new doctor in database
        const created = await createDoctor(doctorData);
        setDoctors((prev) => [created, ...prev]);
        showToast(`Registered new doctor: ${doctorData.name} with custom daily slots`);
      }
    } catch (err) {
      console.error('Failed to save doctor to database:', err);
      showToast(`Error: ${err.message || 'Could not save doctor to database'}`);
    }
  };

  const handleConfirmDelete = async (doctorId) => {
    const doc = doctors.find((d) => d.id === doctorId);
    setDoctors((prev) => prev.filter((d) => d.id !== doctorId));
    try {
      await deleteDoctor(doctorId);
      showToast(`Removed ${doc ? doc.name : 'doctor'} from database`);
    } catch (err) {
      console.error('Failed to delete doctor from database:', err);
      showToast(`Removed ${doc ? doc.name : 'doctor'} from registry`);
    }
  };

  const addDoctorButton = canAddDoctor ? (
    <button
      onClick={handleOpenAddDoctor}
      className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0 cursor-pointer"
    >
      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
      <span>+ Add Doctor</span>
    </button>
  ) : null;

  return (
    <DashboardLayout
      title="Doctor Availability & Staff"
      subtitle="Doctor availability rosters, OPD room allocations and daily consultation schedules"
      actionButton={addDoctorButton}
    >
      <div className="w-full min-w-0 space-y-4">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl border border-slate-800 text-xs flex items-center gap-2 animate-in slide-in-from-bottom-2 duration-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Doctor Management Main Table Card */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-card overflow-hidden">
          {/* Top Control Bar: Search, Filters & Action Button */}
          <div className="p-3 sm:p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0 w-full sm:w-auto">
              {/* Search */}
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder="Search doctor by name, specialty, room, or phone..."
                  className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setLocalSearch('')}
                    className="absolute right-2 top-2 p-0.5 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Specialty Filter */}
              <select
                value={specialtyFilter}
                onChange={(e) => setSpecialtyFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#087E80]"
              >
                <option value="ALL">All Specialties ({uniqueSpecialties.length})</option>
                {uniqueSpecialties.map((spec) => (
                  <option key={spec} value={spec}>
                    {spec}
                  </option>
                ))}
              </select>

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#087E80]"
              >
                <option value="ALL">All Statuses</option>
                <option value="Active">Active / On Duty</option>
                <option value="On Leave">On Leave</option>
              </select>
            </div>

            {/* Quick Actions & Count */}
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-800">
                Showing <strong className="text-black font-black">{filteredDoctors.length}</strong> doctors
              </span>
              {canAddDoctor && (
                <button
                  onClick={handleOpenAddDoctor}
                  className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-black shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  <span>Add Doctor</span>
                </button>
              )}
            </div>
          </div>

          {/* Doctors Table */}
          <div className="overflow-x-auto min-h-[400px]">
            {isLoading && doctors.length === 0 ? (
              <div className="py-20 text-center flex flex-col items-center justify-center">
                <Loader2 className="w-7 h-7 text-[#087E80] animate-spin mb-2" />
                <p className="text-xs text-black font-bold">Loading doctors registry...</p>
              </div>
            ) : (
              <table className="w-full min-w-[950px] text-left border-collapse text-xs font-bold text-black">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-100 text-xs uppercase font-black text-black tracking-wider">
                    <th className="py-3 px-4">Doctor / Clinician</th>
                    <th className="py-3 px-4">Specialty &amp; Room</th>
                    <th className="py-3 px-4">Custom Daily OPD Slots (By Day)</th>
                    <th className="py-3 px-4">Working Days</th>
                    <th className="py-3 px-4">Consultation Fee</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredDoctors.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-14 text-center text-black font-bold text-sm">
                        <Stethoscope className="w-8 h-8 mx-auto mb-2 text-slate-400 stroke-[2.5]" />
                        {canAddDoctor
                          ? 'No doctors registered yet. Click "+ Add Doctor" to set up a doctor and custom daily slots.'
                          : 'No doctors registered in the clinic roster.'}
                      </td>
                    </tr>
                  ) : (
                    filteredDoctors.map((doc) => {
                      const daySlots = doc.daySlots || doc.day_slots || doc.slot1?.day_slots;

                      return (
                        <tr
                          key={doc.id}
                          onClick={() => handleOpenDoctorDetails(doc)}
                          className="hover:bg-slate-50 transition-colors cursor-pointer group"
                        >
                          {/* Doctor Name & Avatar */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-9 h-9 rounded-full ${
                                  doc.avatarBg || 'bg-teal-600'
                                } text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs`}
                              >
                                {doc.avatar}
                              </div>
                              <div>
                                <Link
                                  href={`/staff/${doc.id}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="font-black text-black hover:text-[#087E80] hover:underline transition-colors block text-xs sm:text-sm"
                                >
                                  {doc.name}
                                </Link>
                                <div className="text-xs text-slate-800 font-bold mt-0.5">
                                  {doc.qualifications || 'MBBS, MD'} • {doc.phone || '+91 98765 43210'}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Specialty & Cabin */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-black text-black">
                              {doc.specialization}
                            </div>
                            <div className="text-xs text-slate-800 font-mono font-bold flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3.5 h-3.5 text-black stroke-[2.5]" />
                              <span>{doc.room || 'OPD-101'}</span>
                            </div>
                          </td>

                          {/* Day-by-Day Slots Badges */}
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap items-center gap-1.5 max-w-sm">
                              {WEEK_DAYS.map((day) => {
                                const cfg = daySlots ? daySlots[day.key] : null;
                                const isEnabled = cfg
                                  ? cfg.enabled && (cfg.slots?.length || 0) > 0
                                  : (doc.workingDays || []).includes(day.key);
                                const count = cfg?.slots?.length ?? (isEnabled ? 2 : 0);

                                return (
                                  <span
                                    key={day.key}
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                                      isEnabled
                                        ? 'bg-teal-50/70 text-teal-800 border-teal-200'
                                        : 'bg-slate-50 text-slate-400 border-slate-200'
                                    }`}
                                    title={
                                      isEnabled
                                        ? `${day.label}: ${count} slot(s) configured`
                                        : `${day.label}: Off`
                                    }
                                  >
                                    <span>{day.short}:</span>
                                    <span>{isEnabled ? `${count}s` : 'Off'}</span>
                                  </span>
                                );
                              })}
                            </div>
                          </td>

                          {/* Working Days count */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="font-black text-black">
                              {(doc.workingDays || []).length} days per week
                            </span>
                            <div className="text-xs text-slate-800 font-bold mt-0.5">
                              {(doc.workingDays || []).join(', ')}
                            </div>
                          </td>

                          {/* Fee */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-black text-black font-mono text-xs sm:text-sm">
                              {doc.consultationFee || '₹700'}
                            </div>
                            <div className="text-xs text-slate-800 font-bold mt-0.5">
                              Standard consultation
                            </div>
                          </td>

                          {/* Status */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black border ${
                                doc.status === 'Active'
                                  ? 'bg-emerald-100 text-emerald-950 border-emerald-300'
                                  : 'bg-amber-100 text-amber-950 border-amber-300'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  doc.status === 'Active' ? 'bg-emerald-500' : 'bg-amber-500'
                                }`}
                              />
                              {doc.status || 'Active'}
                            </span>
                          </td>

                        {/* Actions (CRUD) */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div
                            className="flex items-center justify-end gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {/* Read / View Full Profile */}
                            <Link
                              href={`/staff/${doc.id}`}
                              className="p-1.5 text-slate-400 hover:text-[#087E80] hover:bg-slate-100 rounded-md transition-colors"
                              title="View full doctor profile page"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Link>

                            {/* Update / Edit */}
                            {canEditDoctor && (
                              <button
                                onClick={() => handleOpenEditDoctor(doc)}
                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded-md transition-colors"
                                title="Edit doctor details & slot schedule"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {/* View in Calendar */}
                            <Link
                              href="/appointments"
                              className="p-1.5 text-slate-400 hover:text-teal-600 hover:bg-slate-100 rounded-md transition-colors"
                              title="View in OPD Calendar"
                            >
                              <Calendar className="w-3.5 h-3.5" />
                            </Link>

                            {/* Delete */}
                            {canDeleteDoctor && (
                              <button
                                onClick={() => setDoctorToDelete(doc)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                                title="Delete doctor"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            )}
          </div>
        </div>
      </div>

      {/* Drawers & Dialogs */}
      {/* 1. Add / Edit Doctor Modal */}
      <DoctorFormModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        doctorToEdit={doctorToEdit}
        onSaveDoctor={handleSaveDoctor}
      />

      {/* 2. Doctor Details Drawer */}
      <DoctorDetailsDrawer
        doctor={selectedDoctorForDetails}
        isOpen={Boolean(selectedDoctorForDetails)}
        onClose={() => setSelectedDoctorForDetails(null)}
        onEditDoctor={canEditDoctor ? handleOpenEditDoctor : null}
        onDeleteDoctor={canDeleteDoctor ? (doc) => setDoctorToDelete(doc) : null}
        canEdit={canEditDoctor}
        canDelete={canDeleteDoctor}
      />

      {/* 3. Delete Confirmation Dialog */}
      <DeleteDoctorDialog
        doctor={doctorToDelete}
        isOpen={Boolean(doctorToDelete)}
        onClose={() => setDoctorToDelete(null)}
        onConfirmDelete={handleConfirmDelete}
      />
    </DashboardLayout>
  );
}
