'use client';

import React from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import KPICards from '@/components/KPICards';
import RevenueOverviewChart from '@/components/RevenueOverviewChart';
import JobDistributionChart from '@/components/JobDistributionChart';
import ScheduleTable from '@/components/ScheduleTable';
import LowStockAlerts from '@/components/LowStockAlerts';
import UpcomingActivities from '@/components/UpcomingActivities';

export default function DashboardPage() {
  return (
    <DashboardLayout title="Dashboard">
      <div className="space-y-4 sm:space-y-5 max-w-[1536px] mx-auto">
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8">
            <ScheduleTable />
          </div>
          <div className="lg:col-span-4 flex flex-col">
            <LowStockAlerts />
            <UpcomingActivities />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
