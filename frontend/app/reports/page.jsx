'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { onClinicDataChange } from '@/services/realtime';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/context/AppContext';
import {
  BarChart3,
  TrendingUp,
  DollarSign,
  Users,
  CalendarCheck,
  Pill,
  PackageCheck,
  Stethoscope,
  Download,
  Printer,
  Sparkles,
  ShieldAlert,
} from 'lucide-react';

import ReportFilters from '@/components/reports/ReportFilters';
import ReportExportModal from '@/components/reports/ReportExportModal';

import {
  getReportFilters,
  getReportsOverview,
  getFinancialReports,
  getPatientReports,
  getAppointmentReports,
  getPharmacyReports,
  getDoctorPerformanceReports,
  getCachedData,
} from '@/services/api';
import dynamic from 'next/dynamic';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const OverviewTab = dynamic(() => import('@/components/reports/OverviewTab'), { ssr: false, loading: () => <div className="h-full min-h-[220px] rounded-xl border border-slate-200 bg-white animate-pulse" /> });
const FinancialTab = dynamic(() => import('@/components/reports/FinancialTab'), { ssr: false, loading: () => <div className="h-full min-h-[220px] rounded-xl border border-slate-200 bg-white animate-pulse" /> });
const PatientTab = dynamic(() => import('@/components/reports/PatientTab'), { ssr: false, loading: () => <div className="h-full min-h-[220px] rounded-xl border border-slate-200 bg-white animate-pulse" /> });
const AppointmentTab = dynamic(() => import('@/components/reports/AppointmentTab'), { ssr: false, loading: () => <div className="h-full min-h-[220px] rounded-xl border border-slate-200 bg-white animate-pulse" /> });
const PharmacyTab = dynamic(() => import('@/components/reports/PharmacyTab'), { ssr: false, loading: () => <div className="h-full min-h-[220px] rounded-xl border border-slate-200 bg-white animate-pulse" /> });
const InventoryTab = dynamic(() => import('@/components/reports/InventoryTab'), { ssr: false, loading: () => <div className="h-full min-h-[220px] rounded-xl border border-slate-200 bg-white animate-pulse" /> });
const DoctorPerformanceTab = dynamic(() => import('@/components/reports/DoctorPerformanceTab'), { ssr: false, loading: () => <div className="h-full min-h-[220px] rounded-xl border border-slate-200 bg-white animate-pulse" /> });
const InvoiceDetailsDrawer = dynamic(() => import('@/components/billing/InvoiceDetailsDrawer'), { ssr: false, loading: () => null });

export default function ReportsPage() {
  const { user, role, hasRole } = useAuth();

  const [activeTab, setActiveTab] = useState('overview');
  const [filterOptions, setFilterOptions] = useState(() => (typeof window !== 'undefined' ? getCachedData('reports:filters') : null) || {});
  const [activeFilters, setActiveFilters] = useState({
    preset: 'this_month',
    doctor_id: 'All',
    specialty: 'All',
    payment_method: 'All',
    invoice_status: 'All',
    appointment_status: 'All',
    category: 'All',
    start_date: '',
    end_date: '',
  });

  // Data states
  const [overviewData, setOverviewData] = useState(() => (typeof window !== 'undefined' ? getCachedData('reports:overview:?preset=this_month') : null));
  const [financialData, setFinancialData] = useState(null);
  const [patientData, setPatientData] = useState(null);
  const [appointmentData, setAppointmentData] = useState(null);
  const [pharmacyData, setPharmacyData] = useState(null);
  const [doctorPerformanceData, setDoctorPerformanceData] = useState(null);

  const [isLoading, setIsLoading] = useState(() => (typeof window !== 'undefined' ? !getCachedData('reports:overview:?preset=this_month') : true));
  const [errorMsg, setErrorMsg] = useState('');

  // Modals & Drawers
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [isInvoiceDrawerOpen, setIsInvoiceDrawerOpen] = useState(false);

  // 1. Fetch initial filter options
  useEffect(() => {
    async function loadFilters() {
      try {
        const filters = await getReportFilters();
        setFilterOptions(filters);
      } catch (err) {
        console.error('Failed to load filters:', err);
      }
    }
    loadFilters();
  }, []);

  // 2. Fetch Report Data based on active tab & filters
  const fetchReportData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');

    try {
      const params = { ...activeFilters };

      if (activeTab === 'overview') {
        const data = await getReportsOverview(params);
        setOverviewData(data);
      } else if (activeTab === 'financial') {
        const data = await getFinancialReports(params);
        setFinancialData(data);
      } else if (activeTab === 'patients') {
        const data = await getPatientReports(params);
        setPatientData(data);
      } else if (activeTab === 'appointments') {
        const data = await getAppointmentReports(params);
        setAppointmentData(data);
      } else if (activeTab === 'pharmacy') {
        const data = await getPharmacyReports(params);
        setPharmacyData(data);
      } else if (activeTab === 'inventory') {
        const data = await getPharmacyReports(params);
        setPharmacyData(data);
      } else if (activeTab === 'doctor_performance') {
        const data = await getDoctorPerformanceReports(params);
        setDoctorPerformanceData(data);
      }
    } catch (err) {
      console.error('Error fetching report data:', err);
      setErrorMsg(err.message || 'Failed to load report data from server.');
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, activeFilters]);

  useEffect(() => {
    fetchReportData();
    // New sales, payments and stock changes refresh the open report (no polling).
    return onClinicDataChange(() => fetchReportData());
  }, [fetchReportData]);

  // Handle Filter Changes
  const handleFilterChange = (key, value) => {
    setActiveFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleResetFilters = () => {
    setActiveFilters({
      preset: 'this_month',
      doctor_id: 'All',
      specialty: 'All',
      payment_method: 'All',
      invoice_status: 'All',
      appointment_status: 'All',
      category: 'All',
      start_date: '',
      end_date: '',
    });
  };

  // Open Invoice Drawer
  const handleViewInvoice = (inv) => {
    setSelectedInvoice(inv);
    setIsInvoiceDrawerOpen(true);
  };

  // Pagination & Search in Sub-Tabs
  const handleSearchInvoices = async (searchTerm) => {
    setIsLoading(true);
    try {
      const data = await getFinancialReports({ ...activeFilters, search: searchTerm, page: 1 });
      setFinancialData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInvoicePageChange = async (newPage) => {
    setIsLoading(true);
    try {
      const data = await getFinancialReports({ ...activeFilters, page: newPage });
      setFinancialData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearchPatients = async (searchTerm) => {
    setIsLoading(true);
    try {
      const data = await getPatientReports({ ...activeFilters, search: searchTerm, page: 1 });
      setPatientData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePatientPageChange = async (newPage) => {
    setIsLoading(true);
    try {
      const data = await getPatientReports({ ...activeFilters, page: newPage });
      setPatientData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  // Role-based visible tabs configuration
  const allTabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3, roles: ['super_admin', 'clinic_admin', 'doctor', 'receptionist', 'pharmacist', 'billing_staff'] },
    { id: 'financial', label: 'Financial Reports', icon: DollarSign, roles: ['super_admin', 'clinic_admin', 'billing_staff'] },
    { id: 'patients', label: 'Patient Reports', icon: Users, roles: ['super_admin', 'clinic_admin', 'receptionist', 'doctor'] },
    { id: 'appointments', label: 'Appointment Reports', icon: CalendarCheck, roles: ['super_admin', 'clinic_admin', 'receptionist', 'doctor'] },
    { id: 'pharmacy', label: 'Pharmacy Reports', icon: Pill, roles: ['super_admin', 'clinic_admin', 'pharmacist'] },
    { id: 'inventory', label: 'Inventory Reports', icon: PackageCheck, roles: ['super_admin', 'clinic_admin', 'pharmacist'] },
    { id: 'doctor_performance', label: 'Doctor Performance', icon: Stethoscope, roles: ['super_admin', 'clinic_admin', 'doctor'] },
  ];

  const visibleTabs = allTabs.filter((t) => {
    if (!role || role === 'super_admin' || role === 'clinic_admin' || user?.is_super_admin) return true;
    return t.roles.includes(role);
  });

  return (
    <DashboardLayout title="Reports & Financials">
      <div className="space-y-5 max-w-[1536px] mx-auto pb-12">
        {/* Print Only Clinic Branding Header */}
        <div className="hidden print:block pb-4 mb-4 border-b-2 border-slate-900 text-center">
          <h1 className="text-2xl font-black text-slate-950 tracking-wide uppercase">AROGYA CLINIC / GOCLINICBOX</h1>
          <p className="text-xs font-bold text-slate-700">Official Clinical Operations &amp; Financial Analytics Report</p>
          <div className="text-[11px] font-semibold text-slate-600 mt-1">
            Generated by: {user?.full_name || 'Admin'} ({role || 'Super Admin'}) • Date: {new Date().toLocaleString()}
          </div>
        </div>

        {/* Top Header Banner */}
        <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 print:hidden">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black text-slate-950 tracking-tight">
                Reports &amp; Analytics Console
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-teal-100 text-[#087E80] border border-teal-200">
                Live DB Metrics
              </span>
            </div>
            <p className="text-xs font-semibold text-slate-600 mt-0.5">
              Accurate clinical, operational, inventory, and revenue analytics directly from database ledgers
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              onClick={() => setIsExportOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-bold shadow-sm transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>
        </div>

        {/* Global Filter Toolbar */}
        <ReportFilters
          filterOptions={filterOptions}
          activeFilters={activeFilters}
          onChangeFilter={handleFilterChange}
          onApplyFilters={fetchReportData}
          onResetFilters={handleResetFilters}
          onOpenExport={() => setIsExportOpen(true)}
          isLoading={isLoading}
        />

        {/* Primary Report Category Tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-300 overflow-x-auto pb-1 scrollbar-none print:hidden">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-t-xl text-xs font-black transition-all border-b-2 shrink-0 ${
                  isActive
                    ? 'border-[#087E80] text-[#087E80] bg-white shadow-xs'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#087E80]' : 'text-slate-500'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-300 rounded-xl text-rose-800 text-xs font-bold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* TAB CONTENTS */}
        <div className="mt-2">
          {activeTab === 'overview' && (
            <OverviewTab
              overviewData={overviewData}
              onNavigateTab={(tabKey) => setActiveTab(tabKey)}
              onViewInvoice={handleViewInvoice}
              isLoading={isLoading}
            />
          )}

          {activeTab === 'financial' && (
            <FinancialTab
              financialData={financialData}
              onViewInvoice={handleViewInvoice}
              onSearchInvoices={handleSearchInvoices}
              onPageChange={handleInvoicePageChange}
              isLoading={isLoading}
            />
          )}

          {activeTab === 'patients' && (
            <PatientTab
              patientData={patientData}
              onSearchPatients={handleSearchPatients}
              onPageChange={handlePatientPageChange}
              isLoading={isLoading}
            />
          )}

          {activeTab === 'appointments' && (
            <AppointmentTab
              appointmentData={appointmentData}
              isLoading={isLoading}
            />
          )}

          {activeTab === 'pharmacy' && (
            <PharmacyTab
              pharmacyData={pharmacyData}
              isLoading={isLoading}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryTab
              pharmacyData={pharmacyData}
              isLoading={isLoading}
            />
          )}

          {activeTab === 'doctor_performance' && (
            <DoctorPerformanceTab
              performanceData={doctorPerformanceData}
              isLoading={isLoading}
            />
          )}
        </div>

        {/* Export Modal */}
        <ReportExportModal
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
          activeTab={activeTab}
          activeFilters={activeFilters}
          overviewData={overviewData}
        />

        {/* Invoice Details Drawer */}
        <InvoiceDetailsDrawer
          isOpen={isInvoiceDrawerOpen}
          onClose={() => setIsInvoiceDrawerOpen(false)}
          invoice={selectedInvoice}
        />
      </div>
    </DashboardLayout>
  );
}
