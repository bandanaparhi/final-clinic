'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import ClientTabs from '@/components/clients/ClientTabs';
import NewClientRegistrationForm from '@/components/clients/NewClientRegistrationForm';

export default function CreateClientPage() {
  const router = useRouter();

  return (
    <DashboardLayout title="New Client">
      <div className="w-full min-w-0 max-w-[1536px] mx-auto space-y-4">
        {/* Tabs */}
        <ClientTabs
          activeTab="add"
          onTabChange={(tab) => {
            if (tab === 'all') router.push('/clients');
          }}
        />

        {/* Full-width Registration Form */}
        <NewClientRegistrationForm
          onCancel={() => router.push('/clients')}
          onSuccess={() => router.push('/clients')}
        />
      </div>
    </DashboardLayout>
  );
}
