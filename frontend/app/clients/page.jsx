'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Download, CalendarPlus, UserPlus } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth, useUI, useClinicData } from '@/context/AppContext';
import ClientStats from '@/components/clients/ClientStats';
import ClientToolbar from '@/components/clients/ClientToolbar';
import ClientsTable from '@/components/clients/ClientsTable';
import DeleteClientDialog from '@/components/clients/DeleteClientDialog';
import ClientsPagination from '@/components/clients/ClientsPagination';
import usePatientsPage from '@/components/clients/usePatientsPage';
import { getPatientsPage } from '@/services/api';
import dynamic from 'next/dynamic';
import { formatAge } from '@/services/age';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const ClientDetailsDrawer = dynamic(() => import('@/components/clients/ClientDetailsDrawer'), { ssr: false, loading: () => null });
const EditClientDrawer = dynamic(() => import('@/components/clients/EditClientDrawer'), { ssr: false, loading: () => null });

export default function ClientsPage() {
  const { user: currentUser } = useAuth();
  const { searchQuery } = useUI();
  const { clients, jobs } = useClinicData();

  const [searchTerm, setSearchTerm] = useState('');

  const isDoctor = (currentUser?.role || '').toLowerCase() === 'doctor';
  const doctorId = currentUser?.doctor_id;
  const doctorName = currentUser?.full_name || currentUser?.name || '';
  const cleanDocName = doctorName.replace(/^dr\.?\s*/i, '').trim().toLowerCase();

  // For Doctor Role: Strictly filter to patients who have consulted with this doctor
  const doctorPatients = React.useMemo(() => {
    if (!isDoctor) return clients;
    return (clients || []).filter((client) => {
      // 1. Direct doctor assigned on patient record
      const cDoc = (client.doctor || '').toLowerCase();
      if (cleanDocName && cDoc.includes(cleanDocName)) return true;
      if (doctorId && cDoc.includes(doctorId.toLowerCase())) return true;

      // 2. Patient has an appointment or consultation record with this doctor
      if (Array.isArray(jobs)) {
        const hasAptWithDoc = jobs.some((j) => {
          const jDocId = j.doctorId || j.doctor_id;
          const jDocName = (j.doctorName || j.doctor_name || '').toLowerCase();
          const jPtId = j.patientId || j.patient_id;
          const jPtName = (j.patientName || j.patient_name || '').toLowerCase();

          const docMatch = (doctorId && jDocId === doctorId) || (cleanDocName && jDocName.includes(cleanDocName));
          const ptMatch = (client.id && jPtId === client.id) || (client.name && jPtName === client.name.toLowerCase());
          return docMatch && ptMatch;
        });
        if (hasAptWithDoc) return true;
      }
      return false;
    });
  }, [clients, isDoctor, doctorId, cleanDocName, jobs]);

  // Summary cards use the shared list; the table is paged and searched on the server
  // (the server already limits a doctor to their own patients).
  const baseClients = isDoctor ? doctorPatients : clients;

  const activeSearch = searchTerm || searchQuery || '';
  const registry = usePatientsPage(activeSearch);
  const [isExporting, setIsExporting] = useState(false);

  // Export Patients to CSV
  // Exports every patient matching the search, not just the page on screen.
  const handleExportCSV = async () => {
    if (isExporting || registry.total === 0) return;
    setIsExporting(true);
    let filteredClients = [];
    try {
      for (let offset = 0; ; offset += 200) {
        const { items } = await getPatientsPage({ search: activeSearch, limit: 200, offset });
        filteredClients = filteredClients.concat(items);
        if (items.length < 200) break;
      }
    } catch (err) {
      console.error('Patient export failed:', err);
      alert("Couldn't export patients. Please try again.");
      return;
    } finally {
      setIsExporting(false);
    }
    if (filteredClients.length === 0) return;
    const headers = [
      'UHID',
      'Patient Name',
      'Age',
      'Gender',
      'Blood Group',
      'Mobile',
      'Specialty / Department',
      'Consulting Doctor',
      'Address',
      'Diagnosis',
      'Allergies',
    ];
    const rows = filteredClients.map((c) =>
      [
        `"${c.id || ''}"`,
        `"${(c.name || '').replace(/"/g, '""')}"`,
        `"${c.ageMonths != null ? formatAge(c.age, c.ageMonths) : c.age || ''}"`,
        `"${c.gender || ''}"`,
        `"${c.blood_group || c.bloodGroup || ''}"`,
        `"${c.mobile || ''}"`,
        `"${(c.type || c.department || 'General OPD').replace(/"/g, '""')}"`,
        `"${(c.doctor || '').replace(/"/g, '""')}"`,
        `"${(c.address || '').replace(/"/g, '""')}"`,
        `"${(c.diagnosis || '').replace(/"/g, '""')}"`,
        `"${(c.allergies || '').replace(/"/g, '""')}"`,
      ].join(',')
    );

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const todayStr = new Date().toISOString().slice(0, 10);
    link.setAttribute('download', `patients_directory_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const headerActionButtons = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={handleExportCSV}
        className="hidden sm:inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 hover:text-[#087E80] px-3 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer"
        title="Export patients directory to CSV"
      >
        <Download className="w-3.5 h-3.5 text-slate-500" />
        <span>Export CSV</span>
      </button>

      <Link
        href="/appointments/new"
        className="hidden md:inline-flex items-center gap-1.5 bg-teal-50 hover:bg-teal-100 border border-teal-300 text-[#087E80] px-3.5 py-1.5 rounded-lg text-xs font-black shadow-xs transition-colors shrink-0"
        title="Schedule a new clinic appointment"
      >
        <CalendarPlus className="w-3.5 h-3.5 stroke-[2.5]" />
        <span>Book Appointment</span>
      </Link>

      <Link
        href="/clients/create"
        className="inline-flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-black shadow-xs transition-colors shrink-0"
        title="Register a new patient"
      >
        <UserPlus className="w-3.5 h-3.5 stroke-[2.5]" />
        <span className="hidden xs:inline">+ New Patient</span>
        <span className="xs:hidden">+ New</span>
      </Link>
    </div>
  );

  return (
    <DashboardLayout
      title={isDoctor ? "My Patients" : "Patients"}
      subtitle={
        isDoctor
          ? "Patients who have consulted or scheduled clinical appointments with you"
          : "Patient directory, medical history & appointments"
      }
      searchPlaceholder={isDoctor ? "Search your consulted patients by name, mobile, or UHID..." : "Search patients by name, mobile, or UHID..."}
      actionButton={headerActionButtons}
    >
      <div className="w-full min-w-0 space-y-4">
        {/* 3 Summary Cards */}
        <ClientStats clients={baseClients} isDoctor={isDoctor} />

        {/* Toolbar: Search & Export */}
        <ClientToolbar
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          onExport={handleExportCSV}
        />

        {/* Dense Clients Table */}
        {registry.error ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            <span>Couldn&apos;t load patients · {registry.error}</span>
            <button type="button" onClick={registry.reload} className="font-bold underline cursor-pointer">
              Retry
            </button>
          </div>
        ) : registry.isLoading && registry.items.length === 0 ? (
          <div className="h-40 rounded-xl border border-slate-200 bg-white animate-pulse" />
        ) : (
          <ClientsTable clients={registry.items} isDoctor={isDoctor} />
        )}
        <ClientsPagination
          page={registry.page}
          pageCount={registry.pageCount}
          pageSize={registry.pageSize}
          total={registry.total}
          itemsOnPage={registry.items.length}
          onPageChange={registry.setPage}
          isLoading={registry.isLoading}
        />

        {/* Action Drawers and Dialogs */}
        <ClientDetailsDrawer />
        <EditClientDrawer />
        <DeleteClientDialog />
      </div>
    </DashboardLayout>
  );
}
