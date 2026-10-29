'use client';

import React, { useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import KPICards from '@/components/KPICards';
import RevenueOverviewChart from '@/components/RevenueOverviewChart';
import JobDistributionChart from '@/components/JobDistributionChart';
import ScheduleTable from '@/components/ScheduleTable';
import LowStockAlerts from '@/components/LowStockAlerts';
import UpcomingActivities from '@/components/UpcomingActivities';
import NearExpiryAlerts from '@/components/NearExpiryAlerts';
import { useApp } from '@/context/AppContext';

export default function DashboardPage() {
  const { refreshDashboardData } = useApp();

  useEffect(() => {
    refreshDashboardData();
  }, [refreshDashboardData]);

  return (
    <DashboardLayout title="Dashboard">
      <div className="w-full min-w-0 space-y-4 sm:space-y-5">
        {/* Row 1: KPI Summary Cards (4 equal cards) */}
        <KPICards />

        {/* Row 2: Analytics Section (Two Columns) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8">
            <RevenueOverviewChart />
          </div>
          <div className="lg:col-span-4">
            <JobDistributionChart />
          </div>
        </div>

        {/* Row 3: Bottom Dashboard Section (Two Columns) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-8 space-y-4">
            <ScheduleTable />
            <UpcomingActivities />
          </div>
          <div className="lg:col-span-4 space-y-4">
            <LowStockAlerts />
            <NearExpiryAlerts />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
