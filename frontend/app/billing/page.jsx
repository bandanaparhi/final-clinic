'use client';

import React, { useState, useMemo } from 'react';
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

import { initialInvoices } from '@/data/mockInvoices';
import { initialPayments } from '@/data/mockPayments';
import { initialPaymentMethods } from '@/data/mockPaymentMethods';

export default function BillingPage() {
  // Main State
  const [invoices, setInvoices] = useState(initialInvoices);
  const [payments, setPayments] = useState(initialPayments);
  const [paymentMethods, setPaymentMethods] = useState(initialPaymentMethods);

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
        const matchesNum = inv.invoiceNumber.toLowerCase().includes(q);
        const matchesPatient = inv.patientName.toLowerCase().includes(q);
        const matchesPhone = inv.patientPhone?.toLowerCase().includes(q);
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

  // Create / Update Invoice handler
  const handleSaveInvoice = (invoiceRecord) => {
    setInvoices((prev) => {
      const exists = prev.some((i) => i.id === invoiceRecord.id);
      if (exists) {
        return prev.map((i) => (i.id === invoiceRecord.id ? invoiceRecord : i));
      }
      return [invoiceRecord, ...prev];
    });

    if (detailsInvoice && detailsInvoice.id === invoiceRecord.id) {
      setDetailsInvoice(invoiceRecord);
    }
    setEditingInvoice(null);

    // If created or updated as Paid, log to recent payments
    if (invoiceRecord.status === 'Paid' || (invoiceRecord.amountPaid && invoiceRecord.amountPaid > 0)) {
      const newPayment = {
        id: `PAY-${Date.now().toString().slice(-4)}`,
        invoiceId: invoiceRecord.id,
        invoiceNumber: invoiceRecord.invoiceNumber,
        patientName: invoiceRecord.patientName,
        patientAvatar: invoiceRecord.patientAvatar,
        amount: invoiceRecord.amountPaid || invoiceRecord.total,
        timeAgo: 'Just now',
        method: invoiceRecord.paymentMethod || 'UPI',
        date: '26 Oct 2026',
        status: 'Completed',
        transactionReference: invoiceRecord.transactionReference || 'INSTANT-REC',
      };
      setPayments((prev) => [newPayment, ...prev]);
    }
  };

  // Record Payment handler
  const handleSavePayment = (paymentData) => {
    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id === paymentData.invoiceId) {
          return {
            ...inv,
            amountPaid: paymentData.newAmountPaid,
            balanceDue: paymentData.newBalance,
            status: paymentData.newStatus,
            paymentMethod: paymentData.paymentMethod,
            transactionReference: paymentData.transactionReference,
            paymentDate: paymentData.date,
          };
        }
        return inv;
      })
    );

    // Append to Recent Payments
    const newPaymentEntry = {
      id: `PAY-${Date.now().toString().slice(-4)}`,
      invoiceId: paymentData.invoiceId,
      invoiceNumber: paymentData.invoiceId,
      patientName: paymentData.patientName,
      patientAvatar: paymentData.patientAvatar,
      amount: paymentData.paymentAmount,
      timeAgo: 'Just now',
      method: paymentData.paymentMethod,
      date: paymentData.date,
      status: 'Completed',
      transactionReference: paymentData.transactionReference,
    };
    setPayments((prev) => [newPaymentEntry, ...prev]);
  };

  // Cancel Invoice handler
  const handleConfirmCancel = (invoiceId, reason) => {
    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId
          ? { ...inv, status: 'Cancelled', notes: `${inv.notes || ''} [Cancelled: ${reason}]` }
          : inv
      )
    );
  };

  // Refund handler
  const handleConfirmRefund = ({ invoiceId, refundAmount, refundReason, refundMode }) => {
    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId
          ? { ...inv, status: 'Refunded', notes: `${inv.notes || ''} [Refunded ₹${refundAmount} via ${refundMode}: ${refundReason}]` }
          : inv
      )
    );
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

  // Primary Header Action Button
  const createInvoiceButton = (
    <button
      onClick={() => {
        setEditingInvoice(null);
        setIsCreateDrawerOpen(true);
      }}
      className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
    >
      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
      <span>+ Create Invoice</span>
    </button>
  );

  return (
    <DashboardLayout
      title="Billing & Invoicing"
      subtitle="Manage patient invoices, payments, refunds, and billing history."
      searchPlaceholder="Search patients by name, mobile or UHID..."
      actionButton={createInvoiceButton}
    >
      <div className="w-full min-w-0 max-w-[1536px] mx-auto space-y-4">
        {/* 1. Four Summary Cards */}
        <BillingStats invoices={invoices} />

        {/* 2. Horizontal Tabs */}
        <InvoiceTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          counts={counts}
        />

        {/* 3. Main Grid (Table & Right Column Widgets) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column (Table & Filters) - 8 or 9 cols */}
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

          {/* Right Column (Quick Actions, Donut Chart, Recent Payments, Invoice Summary) - 4 or 3 cols */}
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
              methods={paymentMethods}
              totalRevenue={124580}
            />

            {/* Recent Payments Feed */}
            <RecentPayments
              payments={payments}
              onSelectPayment={(pay) => {
                const matched = invoices.find((i) => i.id === pay.invoiceId);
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
          methods={paymentMethods}
          onSaveMethods={setPaymentMethods}
        />
      </div>
    </DashboardLayout>
  );
}
