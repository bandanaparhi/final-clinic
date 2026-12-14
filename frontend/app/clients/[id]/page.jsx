'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import PatientRecord from '@/components/clients/PatientRecord';

export default function PatientRecordPage() {
  const { id } = useParams();
  const patientId = decodeURIComponent(String(id || ''));

  return (
    <DashboardLayout title="Patient Record" backUrl="/clients">
      <PatientRecord patientId={patientId} />
    </DashboardLayout>
  );
}
