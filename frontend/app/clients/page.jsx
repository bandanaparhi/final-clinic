'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Download, CalendarPlus, UserPlus } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { useApp } from '@/context/AppContext';
import ClientStats from '@/components/clients/ClientStats';
import ClientToolbar from '@/components/clients/ClientToolbar';
import ClientsTable from '@/components/clients/ClientsTable';
import ClientDetailsDrawer from '@/components/clients/ClientDetailsDrawer';
import EditClientDrawer from '@/components/clients/EditClientDrawer';
import DeleteClientDialog from '@/components/clients/DeleteClientDialog';

export default function ClientsPage() {
  const {
    clients,
    searchQuery,
    user: currentUser,
    jobs,
  } = useApp();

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

  const baseClients = isDoctor ? doctorPatients : clients;

  // Combined search filtering
  const activeSearch = searchTerm || searchQuery || '';

  const filteredClients = baseClients.filter((client) => {
    if (!activeSearch.trim()) return true;
    const q = activeSearch.toLowerCase();
    return (
      (client.name && client.name.toLowerCase().includes(q)) ||
      (client.mobile && client.mobile.includes(q)) ||
      (client.id && client.id.toLowerCase().includes(q)) ||
      (client.department && client.department.toLowerCase().includes(q)) ||
      (client.type && client.type.toLowerCase().includes(q)) ||
      (client.doctor && client.doctor.toLowerCase().includes(q)) ||
      (client.address && client.address.toLowerCase().includes(q))
    );
  });

  // Export Patients to CSV
  const handleExportCSV = () => {
    if (!filteredClients || filteredClients.length === 0) return;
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
        `"${c.age || ''}"`,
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
        <ClientsTable clients={filteredClients} isDoctor={isDoctor} />

        {/* Action Drawers and Dialogs */}
        <ClientDetailsDrawer />
        <EditClientDrawer />
        <DeleteClientDialog />
      </div>
    </DashboardLayout>
  );
}
