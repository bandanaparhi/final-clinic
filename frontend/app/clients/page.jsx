'use client';

import React, { useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useApp } from '@/context/AppContext';
import ClientTabs from '@/components/clients/ClientTabs';
import ClientStats from '@/components/clients/ClientStats';
import ClientToolbar from '@/components/clients/ClientToolbar';
import ClientsTable from '@/components/clients/ClientsTable';
import NewClientRegistrationForm from '@/components/clients/NewClientRegistrationForm';
import ClientDetailsDrawer from '@/components/clients/ClientDetailsDrawer';
import EditClientDrawer from '@/components/clients/EditClientDrawer';
import DeleteClientDialog from '@/components/clients/DeleteClientDialog';
import DocPreviewModal from '@/components/clients/DocPreviewModal';

export default function ClientsPage() {
  const {
    clients,
    setActiveDocPreview,
    searchQuery,
  } = useApp();

  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'add'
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

  return (
    <DashboardLayout title={activeTab === 'add' ? 'New Patient Registration' : 'Patients'}>
      <div className="w-full min-w-0 max-w-[1536px] mx-auto">
        {/* Client Top Tabs: All Clients / Add Client */}
        <ClientTabs
          activeTab={activeTab}
          onTabChange={(tab) => setActiveTab(tab)}
        />

        {activeTab === 'all' ? (
          /* All Clients View matching screenshot */
          <div className="w-full min-w-0 space-y-4">
            {/* 3 Summary Cards */}
            <ClientStats />

            {/* Toolbar: Blank Form, Blank Agreement, Search, + New Client */}
            <ClientToolbar
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              onOpenNewClient={() => setActiveTab('add')}
              onOpenBlankForm={() => setActiveDocPreview('registration')}
              onOpenBlankAgreement={() => setActiveDocPreview('agreement')}
            />

            {/* Dense Clients Table */}
            <ClientsTable
              clients={filteredClients}
              onOpenNewClient={() => setActiveTab('add')}
            />
          </div>
        ) : (
          /* Add Client View — Full-Width Optimized Two-Column Registration Form */
          <NewClientRegistrationForm
            onCancel={() => setActiveTab('all')}
            onSuccess={() => setActiveTab('all')}
          />
        )}

        {/* Action Drawers and Dialogs */}
        <ClientDetailsDrawer />
        <EditClientDrawer />
        <DeleteClientDialog />
        <DocPreviewModal />
      </div>
    </DashboardLayout>
  );
}
