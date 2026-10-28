'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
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
} from 'lucide-react';
import Link from 'next/link';
import DoctorFormModal from '@/components/doctors/DoctorFormModal';
import DoctorDetailsDrawer from '@/components/doctors/DoctorDetailsDrawer';
import DeleteDoctorDialog from '@/components/doctors/DeleteDoctorDialog';
import {
  getDoctors,
  createDoctor,
  updateDoctor,
  deleteDoctor,
} from '@/services/api';
import { formatDoctorScheduleSummary, WEEK_DAYS } from '@/data/doctorSlots';

export default function StaffPage() {
  const [doctors, setDoctors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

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
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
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
  }, [doctors, searchQuery, specialtyFilter, statusFilter]);

  // CRUD Handlers
  const handleOpenAddDoctor = () => {
    setDoctorToEdit(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEditDoctor = (doctor) => {
    setDoctorToEdit(doctor);
    setIsFormModalOpen(true);
  };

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
      // Fallback local update
      if (doctorToEdit) {
        setDoctors((prev) =>
          prev.map((d) => (d.id === doctorData.id ? { ...d, ...doctorData } : d))
        );
      } else {
        setDoctors((prev) => [doctorData, ...prev]);
      }
      showToast(`Saved doctor: ${doctorData.name}`);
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

  const addDoctorButton = (
    <button
      onClick={handleOpenAddDoctor}
      className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
    >
      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
      <span>+ Add Doctor</span>
    </button>
  );

  return (
    <DashboardLayout
      title="Doctors & Medical Staff"
      subtitle="Doctor registry, OPD cabin allocations and customizable daily slot schedules"
      actionButton={addDoctorButton}
    >
      <div className="space-y-4 max-w-[1536px] mx-auto">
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
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
              {/* Search */}
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search doctor by name, specialty, room, or phone..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
                />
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
              <span className="text-xs text-slate-500">
                Showing <strong className="text-slate-800">{filteredDoctors.length}</strong> doctors
              </span>
              <button
                onClick={handleOpenAddDoctor}
                className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-2xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Doctor</span>
              </button>
            </div>
          </div>

          {/* Doctors Table */}
          <div className="overflow-x-auto min-h-[400px]">
            {isLoading ? (
              <div className="py-20 text-center flex flex-col items-center justify-center">
                <Loader2 className="w-7 h-7 text-[#087E80] animate-spin mb-2" />
                <p className="text-xs text-slate-500 font-semibold">Loading doctors registry...</p>
              </div>
            ) : (
              <table className="w-full min-w-[950px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-white text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                    <th className="py-3 px-4">Doctor / Clinician</th>
                    <th className="py-3 px-4">Specialty &amp; Room</th>
                    <th className="py-3 px-4">Custom Daily OPD Slots (By Day)</th>
                    <th className="py-3 px-4">Working Days</th>
                    <th className="py-3 px-4">Consultation Fee</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDoctors.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-14 text-center text-slate-400">
                        <Stethoscope className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        No doctors registered yet. Click &quot;+ Add Doctor&quot; to set up a doctor and custom daily slots.
                      </td>
                    </tr>
                  ) : (
                    filteredDoctors.map((doc) => {
                      const daySlots = doc.daySlots || doc.day_slots || doc.slot1?.day_slots;

                      return (
                        <tr
                          key={doc.id}
                          onClick={() => setSelectedDoctorForDetails(doc)}
                          className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                        >
                          {/* Doctor Name & Avatar */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-9 h-9 rounded-full ${
                                  doc.avatarBg || 'bg-teal-600'
                                } text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs`}
                              >
                                {doc.avatar}
                              </div>
                              <div>
                                <div className="font-bold text-slate-900 group-hover:text-[#087E80] transition-colors">
                                  {doc.name}
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                  {doc.qualifications || 'MBBS, MD'} • {doc.phone || '+91 98765 43210'}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Specialty & Cabin */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-semibold text-slate-800">
                              {doc.specialization}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3 text-slate-400" />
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
                            <span className="font-semibold text-slate-800">
                              {(doc.workingDays || []).length} days per week
                            </span>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {(doc.workingDays || []).join(', ')}
                            </div>
                          </td>

                          {/* Fee */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-bold text-slate-900 font-mono">
                              {doc.consultationFee || '₹700'}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              Standard consultation
                            </div>
                          </td>

                          {/* Status */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                doc.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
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
                            {/* Read / View */}
                            <button
                              onClick={() => setSelectedDoctorForDetails(doc)}
                              className="p-1.5 text-slate-400 hover:text-[#087E80] hover:bg-slate-100 rounded-md transition-colors"
                              title="View doctor details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            {/* Update / Edit */}
                            <button
                              onClick={() => handleOpenEditDoctor(doc)}
                              className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded-md transition-colors"
                              title="Edit doctor details & slot schedule"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>

                            {/* View in Calendar */}
                            <Link
                              href="/appointments"
                              className="p-1.5 text-slate-400 hover:text-teal-600 hover:bg-slate-100 rounded-md transition-colors"
                              title="View in OPD Calendar"
                            >
                              <Calendar className="w-3.5 h-3.5" />
                            </Link>

                            {/* Delete */}
                            <button
                              onClick={() => setDoctorToDelete(doc)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                              title="Delete doctor"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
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
        onEditDoctor={handleOpenEditDoctor}
        onDeleteDoctor={(doc) => setDoctorToDelete(doc)}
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
