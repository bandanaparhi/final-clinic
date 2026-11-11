'use client';

import React, { useState } from 'react';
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
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');

  // Combined search filtering
  const activeSearch = searchTerm || searchQuery || '';

  const filteredClients = clients.filter((client) => {
    if (!activeSearch.trim()) return true;
    const q = activeSearch.toLowerCase();
    return (
      client.name.toLowerCase().includes(q) ||
      client.mobile.includes(q) ||
      client.id.toLowerCase().includes(q) ||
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

  return (
    <DashboardLayout title="Patients">
      <div className="w-full min-w-0 space-y-4">
        {/* 3 Summary Cards */}
        <ClientStats />

        {/* Toolbar: Search & Export */}
        <ClientToolbar
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          onExport={handleExportCSV}
        />

        {/* Dense Clients Table */}
        <ClientsTable clients={filteredClients} />

        {/* Action Drawers and Dialogs */}
        <ClientDetailsDrawer />
        <EditClientDrawer />
        <DeleteClientDialog />
      </div>
    </DashboardLayout>
  );
}
