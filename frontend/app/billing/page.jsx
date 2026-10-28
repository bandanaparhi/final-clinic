'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Plus } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import BillingStats from '@/components/billing/BillingStats';
import InvoiceTabs from '@/components/billing/InvoiceTabs';
import InvoiceToolbar from '@/components/billing/InvoiceToolbar';
import InvoiceTable from '@/components/billing/InvoiceTable';
import QuickActions from '@/components/billing/QuickActions';
import PaymentMethodsChart from '@/components/billing/PaymentMethodsChart';
import RecentPayments from '@/components/billing/RecentPayments';
import InvoiceSummary from '@/components/billing/InvoiceSummary';
import CreateInvoiceDrawer from '@/components/billing/CreateInvoiceDrawer';
import InvoiceDetailsDrawer from '@/components/billing/InvoiceDetailsDrawer';
import RecordPaymentDrawer from '@/components/billing/RecordPaymentDrawer';
import CancelInvoiceDialog from '@/components/billing/CancelInvoiceDialog';
import RefundDialog from '@/components/billing/RefundDialog';
import ManagePaymentMethodsModal from '@/components/billing/ManagePaymentMethodsModal';

import {
  getInvoices,
  createInvoice,
  updateInvoice,
  recordInvoicePayment,
  cancelInvoice,
  refundInvoice,
  getBillingAnalytics,
  getBillingPayments,
} from '@/services/api';

export default function BillingPage() {
  // Main Database State
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'pending' | 'paid' | 'cancelled' | 'refunded'
  const [searchQuery, setSearchQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');

  // Drawers and Modals
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [detailsInvoice, setDetailsInvoice] = useState(null);
  const [paymentTargetInvoice, setPaymentTargetInvoice] = useState(null);
  const [cancelTargetInvoice, setCancelTargetInvoice] = useState(null);
  const [refundTargetInvoice, setRefundTargetInvoice] = useState(null);
  const [isPaymentMethodsModalOpen, setIsPaymentMethodsModalOpen] = useState(false);

  // Fetch billing data directly from PostgreSQL database
  const loadBillingData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [invoicesData, analyticsData, paymentsData] = await Promise.all([
        getInvoices(),
        getBillingAnalytics(),
        getBillingPayments(),
      ]);

      setInvoices(invoicesData || []);
      setAnalytics(analyticsData || null);
      setPayments(paymentsData || []);
    } catch (err) {
      console.error('Failed to load billing data from database:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBillingData();
  }, [loadBillingData]);

  // Compute counts for tab badges
  const counts = useMemo(() => {
    return {
      all: invoices.length,
      pending: invoices.filter((i) => i.status === 'Pending' || i.status === 'Partially Paid').length,
      paid: invoices.filter((i) => i.status === 'Paid').length,
      cancelled: invoices.filter((i) => i.status === 'Cancelled').length,
      refunded: invoices.filter((i) => i.status === 'Refunded').length,
    };
  }, [invoices]);

  // Combined Filters Logic
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      // 1. Tab filter
      if (activeTab === 'pending' && inv.status !== 'Pending' && inv.status !== 'Partially Paid') return false;
      if (activeTab === 'paid' && inv.status !== 'Paid') return false;
      if (activeTab === 'cancelled' && inv.status !== 'Cancelled') return false;
      if (activeTab === 'refunded' && inv.status !== 'Refunded') return false;

      // 2. Search query (invoice number, patient name, phone)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesNum = (inv.invoiceNumber || '').toLowerCase().includes(q);
        const matchesPatient = (inv.patientName || '').toLowerCase().includes(q);
        const matchesPhone = (inv.patientPhone || '').toLowerCase().includes(q);
        if (!matchesNum && !matchesPatient && !matchesPhone) return false;
      }

      // 3. Status filter
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'Pending' && (inv.status !== 'Pending' && inv.status !== 'Partially Paid')) return false;
        if (statusFilter !== 'Pending' && inv.status !== statusFilter) return false;
      }

      // 4. Invoice Type filter
      if (typeFilter !== 'ALL' && inv.invoiceType !== typeFilter) {
        return false;
      }

      // 5. Date range
      if (fromDate) {
        const invDate = new Date(inv.date);
        const from = new Date(fromDate);
        if (!isNaN(invDate) && invDate < from) return false;
      }
      if (toDate) {
        const invDate = new Date(inv.date);
        const to = new Date(toDate);
        if (!isNaN(invDate) && invDate > to) return false;
      }

      return true;
    });
  }, [invoices, activeTab, searchQuery, statusFilter, typeFilter, fromDate, toDate]);

  // Create / Update Invoice handler (persists to PostgreSQL)
  const handleSaveInvoice = async (invoiceRecord) => {
    try {
      const exists = invoices.some((i) => i.id === invoiceRecord.id);
      if (editingInvoice || exists) {
        const updated = await updateInvoice(invoiceRecord.id, invoiceRecord);
        setInvoices((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
        if (detailsInvoice && detailsInvoice.id === updated.id) {
          setDetailsInvoice(updated);
        }
      } else {
        const created = await createInvoice(invoiceRecord);
        setInvoices((prev) => [created, ...prev]);
      }
      setEditingInvoice(null);
      await loadBillingData();
    } catch (err) {
      console.error('Error saving invoice to database:', err);
      alert(`Failed to save invoice: ${err.message || 'Server error'}`);
    }
  };

  // Record Payment handler (persists to PostgreSQL)
  const handleSavePayment = async (paymentData) => {
    try {
      const updated = await recordInvoicePayment(paymentData.invoiceId, paymentData);
      setInvoices((prev) => prev.map((inv) => (inv.id === updated.id ? updated : inv)));
      if (detailsInvoice && detailsInvoice.id === updated.id) {
        setDetailsInvoice(updated);
      }
      setPaymentTargetInvoice(null);
      await loadBillingData();
    } catch (err) {
      console.error('Error recording payment in database:', err);
      alert(`Failed to record payment: ${err.message || 'Server error'}`);
    }
  };

  // Cancel Invoice handler (persists to PostgreSQL)
  const handleConfirmCancel = async (invoiceId, reason) => {
    try {
      const updated = await cancelInvoice(invoiceId, reason);
      setInvoices((prev) => prev.map((inv) => (inv.id === updated.id ? updated : inv)));
      if (detailsInvoice && detailsInvoice.id === updated.id) {
        setDetailsInvoice(updated);
      }
      setCancelTargetInvoice(null);
      await loadBillingData();
    } catch (err) {
      console.error('Error cancelling invoice in database:', err);
      alert(`Failed to cancel invoice: ${err.message || 'Server error'}`);
    }
  };

  // Refund handler (persists to PostgreSQL)
  const handleConfirmRefund = async ({ invoiceId, refundAmount, refundReason, refundMode }) => {
    try {
      const updated = await refundInvoice(invoiceId, {
        refundAmount,
        refundReason,
        refundMode,
      });
      setInvoices((prev) => prev.map((inv) => (inv.id === updated.id ? updated : inv)));
      if (detailsInvoice && detailsInvoice.id === updated.id) {
        setDetailsInvoice(updated);
      }
      setRefundTargetInvoice(null);
      await loadBillingData();
    } catch (err) {
      console.error('Error processing refund in database:', err);
      alert(`Failed to process refund: ${err.message || 'Server error'}`);
    }
  };

  // Clear filters
  const handleClearFilters = () => {
    setSearchQuery('');
    setFromDate('');
    setToDate('');
    setStatusFilter('ALL');
    setTypeFilter('ALL');
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['Invoice No,Patient Name,Date,Time,Type,Amount,Status,Payment Method'];
    const rows = filteredInvoices.map(
      (i) =>
        `"${i.invoiceNumber}","${i.patientName}","${i.date}","${i.time || ''}","${i.invoiceType}",${i.total},"${i.status}","${i.paymentMethod || ''}"`
    );
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `clinic_invoices_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Create Invoice Button in Header
  const createInvoiceButton = (
    <button
      onClick={() => {
        setEditingInvoice(null);
        setIsCreateDrawerOpen(true);
      }}
      className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#087E80] hover:bg-[#066668] text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors shrink-0"
    >
      <Plus className="w-4 h-4" />
      <span>Create Invoice</span>
    </button>
  );

  return (
    <DashboardLayout
      title="Billing & Invoicing"
      subtitle="Comprehensive clinical OPD billing, itemized invoices, payment collections, and receipts."
      searchPlaceholder="Search patients by name, mobile or UHID..."
      actionButton={createInvoiceButton}
    >
      <div className="w-full min-w-0 max-w-[1536px] mx-auto space-y-4">
        {/* 1. Four Summary Cards */}
        <BillingStats invoices={invoices} analytics={analytics} />

        {/* 2. Horizontal Tabs */}
        <InvoiceTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          counts={counts}
        />

        {/* 3. Main Grid (Table & Right Column Widgets) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column (Table & Filters) */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-3.5 min-w-0">
            {/* Toolbar */}
            <InvoiceToolbar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              fromDate={fromDate}
              onFromDateChange={setFromDate}
              toDate={toDate}
              onToDateChange={setToDate}
              statusFilter={statusFilter}
              onStatusChange={setStatusFilter}
              typeFilter={typeFilter}
              onTypeChange={setTypeFilter}
              onClearFilters={handleClearFilters}
              onExport={handleExportCSV}
              resultCount={filteredInvoices.length}
            />

            {/* Invoices Table */}
            <InvoiceTable
              invoices={filteredInvoices}
              onViewInvoice={setDetailsInvoice}
              onPrintInvoice={setDetailsInvoice}
              onRecordPayment={setPaymentTargetInvoice}
              onEditInvoice={(inv) => {
                setEditingInvoice(inv);
                setIsCreateDrawerOpen(true);
              }}
              onCancelInvoice={setCancelTargetInvoice}
              onRefundInvoice={setRefundTargetInvoice}
            />
          </div>

          {/* Right Column (Quick Actions, Donut Chart, Recent Payments, Invoice Summary) */}
          <div className="lg:col-span-4 xl:col-span-3 space-y-4">
            {/* Quick Actions */}
            <QuickActions
              onCreateInvoice={() => {
                setEditingInvoice(null);
                setIsCreateDrawerOpen(true);
              }}
              onGenerateReceipt={() => {
                if (filteredInvoices.length > 0) {
                  setDetailsInvoice(filteredInvoices[0]);
                }
              }}
              onProcessRefund={() => {
                const paidInv = invoices.find((i) => i.status === 'Paid');
                if (paidInv) setRefundTargetInvoice(paidInv);
              }}
              onViewReports={() => {
                setActiveTab('all');
              }}
              onManagePaymentMethods={() => setIsPaymentMethodsModalOpen(true)}
              onAddMedicineBill={() => {
                setEditingInvoice(null);
                setIsCreateDrawerOpen(true);
              }}
            />

            {/* Payment Methods Donut Chart */}
            <PaymentMethodsChart
              methods={analytics?.payment_methods || []}
              totalRevenue={analytics?.total_revenue || 0}
            />

            {/* Recent Payments Feed */}
            <RecentPayments
              payments={payments}
              onSelectPayment={(pay) => {
                const matched = invoices.find((i) => i.id === pay.invoiceId || i.invoiceNumber === pay.invoiceNumber);
                if (matched) setDetailsInvoice(matched);
              }}
            />

            {/* Monthly Invoice Summary */}
            <InvoiceSummary invoices={invoices} />
          </div>
        </div>

        {/* 4. Drawers and Modals */}
        <CreateInvoiceDrawer
          isOpen={isCreateDrawerOpen}
          onClose={() => {
            setIsCreateDrawerOpen(false);
            setEditingInvoice(null);
          }}
          initialData={editingInvoice}
          onSaveInvoice={handleSaveInvoice}
        />

        <InvoiceDetailsDrawer
          isOpen={!!detailsInvoice}
          onClose={() => setDetailsInvoice(null)}
          invoice={detailsInvoice}
          onRecordPayment={(inv) => {
            setPaymentTargetInvoice(inv);
          }}
          onUpdateInvoice={handleSaveInvoice}
        />

        <RecordPaymentDrawer
          isOpen={!!paymentTargetInvoice}
          onClose={() => setPaymentTargetInvoice(null)}
          invoice={paymentTargetInvoice}
          onSavePayment={handleSavePayment}
        />

        <CancelInvoiceDialog
          isOpen={!!cancelTargetInvoice}
          onClose={() => setCancelTargetInvoice(null)}
          invoice={cancelTargetInvoice}
          onConfirmCancel={handleConfirmCancel}
        />

        <RefundDialog
          isOpen={!!refundTargetInvoice}
          onClose={() => setRefundTargetInvoice(null)}
          invoice={refundTargetInvoice}
          onConfirmRefund={handleConfirmRefund}
        />

        <ManagePaymentMethodsModal
          isOpen={isPaymentMethodsModalOpen}
          onClose={() => setIsPaymentMethodsModalOpen(false)}
          methods={analytics?.payment_methods || []}
          onSaveMethods={() => {
            setIsPaymentMethodsModalOpen(false);
          }}
        />
      </div>
    </DashboardLayout>
  );
}
