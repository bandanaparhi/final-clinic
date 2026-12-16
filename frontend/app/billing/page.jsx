'use client';

import React, { useState, useMemo, useEffect, useCallback, useDeferredValue } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { Plus, Banknote, QrCode, Receipt, CalendarDays, History, Download, Stethoscope, Pill, Layers, Sliders } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import BillingStats from '@/components/billing/BillingStats';
import InvoiceTabs from '@/components/billing/InvoiceTabs';
import InvoiceToolbar from '@/components/billing/InvoiceToolbar';
import InvoiceTable from '@/components/billing/InvoiceTable';
import CancelInvoiceDialog from '@/components/billing/CancelInvoiceDialog';
import DeleteInvoiceDialog from '@/components/billing/DeleteInvoiceDialog';
import ManagePaymentMethodsModal from '@/components/billing/ManagePaymentMethodsModal';
import InvoiceLayoutConfigModal from '@/components/billing/InvoiceLayoutConfigModal';
import { useAuth, useClinicData } from '@/context/AppContext';

import {
  getInvoices,
  createInvoice,
  updateInvoice,
  recordInvoicePayment,
  cancelInvoice,
  deleteInvoice,
  refundInvoice,
  getBillingAnalytics,
  getBillingPayments,
  getClinicalServices,
  getLocalTodayDate,
} from '@/services/api';
import dynamic from 'next/dynamic';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
import NewInvoiceButton from '@/components/billing/NewInvoiceButton';
const CreateInvoiceDrawer = dynamic(() => import('@/components/billing/CreateInvoiceDrawer'), { ssr: false, loading: () => null });
const InvoiceDetailsDrawer = dynamic(() => import('@/components/billing/InvoiceDetailsDrawer'), { ssr: false, loading: () => null });
const RecordPaymentDrawer = dynamic(() => import('@/components/billing/RecordPaymentDrawer'), { ssr: false, loading: () => null });
const RefundDialog = dynamic(() => import('@/components/billing/RefundDialog'), { ssr: false, loading: () => null });
const ExportInvoicesModal = dynamic(() => import('@/components/billing/ExportInvoicesModal'), { ssr: false, loading: () => null });
const ReceiptModal = dynamic(() => import('@/components/billing/ReceiptModal'), { ssr: false, loading: () => null });

export default function BillingPage() {
  const router = useRouter();
  const pathname = usePathname();
  const isInvoicePage = Boolean(pathname && pathname.startsWith('/invoices'));
  const { user } = useAuth();
  const { refreshDashboardData } = useClinicData();
  const roleSlug = (user?.role || '').toLowerCase();
  const isPharmacist = roleSlug === 'pharmacist';
  const isReceptionist = roleSlug === 'receptionist';
  const isDoctor = roleSlug === 'doctor';
  const isSuperAdmin = Boolean(
    user?.is_super_admin ||
    roleSlug === 'super_admin' ||
    roleSlug === 'admin' ||
    roleSlug === 'clinic_admin'
  );
  // A super admin chooses Doctor or Pharmacy when creating an invoice.
  const canChooseInvoiceType = Boolean(user?.is_super_admin || roleSlug === 'super_admin');
  const todayStr = useMemo(() => getLocalTodayDate(), []);

  const doctorId = user?.doctor_id || user?.doctorId;
  const doctorName = (user?.full_name || user?.name || '').replace(/dr\.?/i, '').trim().toLowerCase();

  // Classification helper for pharmacy vs receptionist bills
  const isPharmacyInvoice = useCallback((inv) => {
    if (!inv) return false;
    const type = (inv.invoiceType || inv.invoice_type || '').toLowerCase();
    const role = (inv.created_by_role || inv.createdByRole || '').toLowerCase();
    const name = (inv.created_by_name || inv.createdByName || '').toLowerCase();
    const received = (inv.received_by || inv.receivedBy || '').toLowerCase();

    if (type === 'pharmacy' || type === 'medicines') return true;
    if (role === 'pharmacist') return true;
    if (name.includes('pharmacist') || name.includes('suresh')) return true;
    if (received.includes('pharmacist')) return true;

    if (Array.isArray(inv.items) && inv.items.length > 0) {
      const hasMed = inv.items.some((it) => {
        const c = String(it.category || '').toLowerCase();
        return c.includes('pharm') || c.includes('med');
      });
      const hasConsult = inv.items.some((it) => {
        const c = String(it.category || '').toLowerCase();
        const d = String(it.description || '').toLowerCase();
        return c.includes('consult') || c.includes('doctor') || d.includes('consult');
      });
      if (hasMed && !hasConsult) return true;
    }
    return false;
  }, []);

  // Main Database State
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [clinicalServices, setClinicalServices] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Strict role scoping of invoices:
  // - Receptionist bills and invoices can ONLY be seen by Receptionist and Super Admin.
  // - Pharmacist bills and invoices can ONLY be seen by Pharmacist and Super Admin.
  // - Doctor can view their specific personalized consultation bills processed by the receptionist.
  const scopedInvoices = useMemo(() => {
    if (isPharmacist) {
      return invoices.filter((inv) => isPharmacyInvoice(inv));
    }
    if (isReceptionist) {
      return invoices.filter((inv) => !isPharmacyInvoice(inv));
    }
    if (isDoctor) {
      return invoices.filter((inv) => {
        if (isPharmacyInvoice(inv)) return false;
        const invDocId = inv.doctorId || inv.doctor_id;
        const invDocName = (inv.doctorName || inv.doctor_name || '').toLowerCase();
        return (doctorId && invDocId === doctorId) || (doctorName && invDocName.includes(doctorName));
      });
    }
    if (isSuperAdmin) {
      return invoices;
    }
    return [];
  }, [invoices, isPharmacist, isReceptionist, isDoctor, doctorId, doctorName, isSuperAdmin, isPharmacyInvoice]);

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'pending' | 'paid' | 'cancelled' | 'refunded'
  const [searchQuery, setSearchQuery] = useState('');
  // Filtering may lag typing by a frame, so the input never stutters on long lists.
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [fromDate, setFromDate] = useState(() => (isPharmacist ? todayStr : ''));
  const [toDate, setToDate] = useState(() => (isPharmacist ? todayStr : ''));
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('ALL');
  const [serviceFilter, setServiceFilter] = useState('ALL');

  // For Pharmacist, default to today's date to show current day all billings
  useEffect(() => {
    if (isPharmacist) {
      setFromDate((prev) => prev || todayStr);
      setToDate((prev) => prev || todayStr);
    }
  }, [isPharmacist, todayStr]);

  // Drawers and Modals
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [detailsInvoice, setDetailsInvoice] = useState(null);
  const [receiptTargetInvoice, setReceiptTargetInvoice] = useState(null);
  const [paymentTargetInvoice, setPaymentTargetInvoice] = useState(null);
  const [cancelTargetInvoice, setCancelTargetInvoice] = useState(null);
  const [deleteTargetInvoice, setDeleteTargetInvoice] = useState(null);
  const [refundTargetInvoice, setRefundTargetInvoice] = useState(null);
  const [isPaymentMethodsModalOpen, setIsPaymentMethodsModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isLayoutConfigOpen, setIsLayoutConfigOpen] = useState(false);

  // Fetch billing data directly from PostgreSQL database
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'payments' || tab === 'receipts' || tab === 'payment-history') {
        setActiveTab('payments');
      } else if (tab === 'receptionist_bills' || tab === 'receptionist-bills' || tab === 'receptionist') {
        setActiveTab('receptionist_bills');
      } else if (tab === 'pharmacist_bills' || tab === 'pharmacist-bills' || tab === 'pharmacist' || tab === 'pharmacy') {
        setActiveTab('pharmacist_bills');
      } else if (tab === 'paid') {
        setActiveTab('paid');
      } else if (tab === 'pending') {
        setActiveTab('pending');
      } else if (tab === 'receptionist_cash' || tab === 'receptionist-cash' || tab === 'cash') {
        setActiveTab('receptionist_cash');
      } else if (tab === 'receptionist_upi' || tab === 'receptionist-upi' || tab === 'upi') {
        setActiveTab('receptionist_upi');
      }
    }
  }, []);

  const loadBillingData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [invoicesData, analyticsData, paymentsData, servicesData] = await Promise.all([
        getInvoices(),
        getBillingAnalytics(),
        getBillingPayments(),
        getClinicalServices(),
      ]);

      setInvoices(invoicesData || []);
      setAnalytics(analyticsData || null);
      setPayments(paymentsData || []);
      setClinicalServices(servicesData || []);

      // If receiptId or viewId is passed in URL, auto-open Receipt modal
      if (typeof window !== 'undefined') {
        const p = new URLSearchParams(window.location.search);
        const targetId = p.get('receiptId') || p.get('invoiceId');
        if (targetId && Array.isArray(invoicesData)) {
          const matched = invoicesData.find((i) => i.id === targetId || i.invoiceNumber === targetId);
          if (matched) setReceiptTargetInvoice(matched);
        }
      }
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
    const isCashInv = (i) => {
      const mode = (i.paymentMethod || i.payment_method || '').toLowerCase();
      return mode.includes('cash') && (i.status === 'Paid' || (i.amountPaid || 0) > 0);
    };

    const isUpiInv = (i) => {
      const mode = (i.paymentMethod || i.payment_method || '').toLowerCase();
      return mode.includes('upi') && (i.status === 'Paid' || (i.amountPaid || 0) > 0);
    };

    return {
      all: scopedInvoices.length,
      receptionistBills: scopedInvoices.filter((i) => !isPharmacyInvoice(i)).length,
      pharmacistBills: scopedInvoices.filter((i) => isPharmacyInvoice(i)).length,
      payments: scopedInvoices.filter((i) => i.status === 'Paid' || (i.amountPaid || 0) > 0).length,
      receptionistCash: scopedInvoices.filter(isCashInv).length,
      receptionistUpi: scopedInvoices.filter(isUpiInv).length,
      receipts: scopedInvoices.filter((i) => i.status === 'Paid' || (i.amountPaid || 0) > 0).length,
      pending: scopedInvoices.filter((i) => i.status === 'Pending' || i.status === 'Partially Paid').length,
      paid: scopedInvoices.filter((i) => i.status === 'Paid').length,
      cancelled: scopedInvoices.filter((i) => i.status === 'Cancelled').length,
      refunded: scopedInvoices.filter((i) => i.status === 'Refunded').length,
    };
  }, [scopedInvoices, isPharmacyInvoice]);

  // Available unique clinical services that patients pay for
  const serviceOptions = useMemo(() => {
    const set = new Set();
    // 1. From catalog services
    (clinicalServices || []).forEach((s) => {
      if (s.name) set.add(s.name.trim());
    });
    // 2. From actual invoices and invoice items
    (scopedInvoices || []).forEach((inv) => {
      if (inv.summaryService) set.add(inv.summaryService.trim());
      if (inv.summary_service) set.add(inv.summary_service.trim());
      if (Array.isArray(inv.items)) {
        inv.items.forEach((it) => {
          const desc = it.description || it.name;
          if (desc && !String(it.category || '').toLowerCase().includes('pharm')) {
            set.add(desc.trim());
          }
        });
      }
      if (Array.isArray(inv.services)) {
        inv.services.forEach((s) => {
          const name = s.name || s.description;
          if (name) set.add(name.trim());
        });
      }
    });
    return Array.from(set).sort();
  }, [clinicalServices, scopedInvoices]);

  // Combined Filters Logic
  const filteredInvoices = useMemo(() => {
    return scopedInvoices.filter((inv) => {
      // 1. Tab filter
      if (activeTab === 'receptionist_bills' || activeTab === 'receptionist-bills') {
        if (isPharmacyInvoice(inv)) return false;
      }
      if (activeTab === 'pharmacist_bills' || activeTab === 'pharmacist-bills' || activeTab === 'pharmacy_bills') {
        if (!isPharmacyInvoice(inv)) return false;
      }
      if (activeTab === 'receptionist_cash' || activeTab === 'receptionist-cash') {
        const mode = (inv.paymentMethod || inv.payment_method || '').toLowerCase();
        if (!mode.includes('cash')) return false;
        if (inv.status !== 'Paid' && (inv.amountPaid || 0) <= 0) return false;
      }
      if (activeTab === 'receptionist_upi' || activeTab === 'receptionist-upi') {
        const mode = (inv.paymentMethod || inv.payment_method || '').toLowerCase();
        if (!mode.includes('upi')) return false;
        if (inv.status !== 'Paid' && (inv.amountPaid || 0) <= 0) return false;
      }
      if ((activeTab === 'payments' || activeTab === 'receipts') && inv.status !== 'Paid' && (inv.amountPaid || 0) <= 0) return false;
      if (activeTab === 'pending' && inv.status !== 'Pending' && inv.status !== 'Partially Paid') return false;
      if (activeTab === 'paid' && inv.status !== 'Paid') return false;
      if (activeTab === 'cancelled' && inv.status !== 'Cancelled') return false;
      if (activeTab === 'refunded' && inv.status !== 'Refunded') return false;

      // 2. Search query (invoice number, patient name, phone, uhid, doctor)
      if (deferredSearchQuery.trim()) {
        const q = deferredSearchQuery.toLowerCase();
        const matchesNum = (inv.invoiceNumber || inv.id || '').toLowerCase().includes(q);
        const matchesPatient = (inv.patientName || inv.patient_name || '').toLowerCase().includes(q);
        const matchesPhone = (inv.patientPhone || inv.patient_phone || '').toLowerCase().includes(q);
        const matchesUhid = (inv.patientId || inv.patient_id || '').toLowerCase().includes(q);
        const matchesDoctor = (inv.doctorName || inv.doctor_name || '').toLowerCase().includes(q);
        if (!matchesNum && !matchesPatient && !matchesPhone && !matchesUhid && !matchesDoctor) return false;
      }

      // 3. Status filter
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'Pending' && (inv.status !== 'Pending' && inv.status !== 'Partially Paid')) return false;
        if (statusFilter !== 'Pending' && inv.status !== statusFilter) return false;
      }

      // 4. Invoice Type filter (Doctor Consultation vs Medicine)
      if (typeFilter !== 'ALL') {
        if (typeFilter === 'Consultation') {
          const isConsult =
            inv.invoiceType === 'Consultation' ||
            inv.invoice_type === 'Consultation' ||
            inv.items?.some((it) => {
              const c = String(it.category || '').toLowerCase();
              const d = String(it.description || '').toLowerCase();
              return (
                c.includes('consult') ||
                c.includes('doctor') ||
                c.includes('opd') ||
                d.includes('consult') ||
                d.includes('doctor')
              );
            });
          if (!isConsult) return false;
        } else if (typeFilter === 'Medicines') {
          const isMed =
            inv.invoiceType === 'Pharmacy' ||
            inv.invoice_type === 'Pharmacy' ||
            inv.invoiceType === 'Medicines' ||
            (Number(inv.subtotalMedicines) || 0) > 0 ||
            (Number(inv.subtotal_medicines) || 0) > 0 ||
            inv.items?.some((it) => {
              const c = String(it.category || '').toLowerCase();
              return c.includes('med') || c.includes('pharm');
            });
          if (!isMed) return false;
        } else if (inv.invoiceType !== typeFilter && inv.invoice_type !== typeFilter) {
          return false;
        }
      }

      // 5. Payment Method filter
      if (paymentMethodFilter !== 'ALL') {
        const mode = (inv.paymentMethod || inv.payment_mode || '').toLowerCase();
        if (paymentMethodFilter === 'Cash' && !mode.includes('cash')) return false;
        if (paymentMethodFilter === 'UPI' && !mode.includes('upi')) return false;
      }

      // 6. Service Paid filter (matches the exact clinical service patient paid for)
      if (serviceFilter !== 'ALL') {
        const sf = serviceFilter.toLowerCase();
        const matchesSummary =
          (inv.summaryService || '').toLowerCase() === sf ||
          (inv.summary_service || '').toLowerCase() === sf;
        const matchesItems = inv.items?.some((it) => {
          const d = String(it.description || '').toLowerCase();
          const n = String(it.name || '').toLowerCase();
          return d === sf || n === sf;
        });
        const matchesServices = inv.services?.some((s) => {
          const d = String(s.name || s.description || '').toLowerCase();
          return d === sf;
        });
        if (!matchesSummary && !matchesItems && !matchesServices) return false;
      }

      // 6. Date range (robust string comparison for YYYY-MM-DD)
      const invDateStr = (() => {
        const raw = inv.date || inv.created_at || inv.createdAt;
        if (!raw) return '';
        if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
          return raw.slice(0, 10);
        }
        try {
          const d = new Date(raw);
          if (isNaN(d.getTime())) return '';
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${y}-${m}-${day}`;
        } catch {
          return '';
        }
      })();

      if (fromDate && invDateStr && invDateStr < fromDate) return false;
      if (toDate && invDateStr && invDateStr > toDate) return false;

      return true;
    });
  }, [scopedInvoices, activeTab, deferredSearchQuery, statusFilter, typeFilter, paymentMethodFilter, serviceFilter, fromDate, toDate]);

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
      if (typeof refreshDashboardData === 'function') {
        try {
          refreshDashboardData();
        } catch (_) {}
      }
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
      if (typeof refreshDashboardData === 'function') {
        try {
          refreshDashboardData();
        } catch (_) {}
      }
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

  // Delete Invoice handler (restores deducted medicine stock and deletes from database)
  const handleConfirmDelete = async (invoiceId) => {
    try {
      await deleteInvoice(invoiceId);
      setInvoices((prev) => prev.filter((inv) => inv.id !== invoiceId && inv.invoiceNumber !== invoiceId));
      if (detailsInvoice && (detailsInvoice.id === invoiceId || detailsInvoice.invoiceNumber === invoiceId)) {
        setDetailsInvoice(null);
      }
      setDeleteTargetInvoice(null);
      await loadBillingData();
      if (typeof refreshDashboardData === 'function') {
        try {
          refreshDashboardData();
        } catch (_) {}
      }
    } catch (err) {
      console.error('Error deleting invoice from database:', err);
      alert(`Failed to delete invoice: ${err.message || 'Server error'}`);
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
  // Calculation of date ranges for Period breakdown (Per Day, Per Week, Per Month, Specific Date, All)
  const periodRanges = useMemo(() => {
    const now = new Date();
    const today = todayStr;

    // Monday to Sunday of current week
    const dayOfWeek = now.getDay();
    const diffToMonday = (dayOfWeek === 0 ? -6 : 1) - dayOfWeek;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    // 1st to last day of current month
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const fmt = (d) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    return {
      today,
      weekFrom: fmt(monday),
      weekTo: fmt(sunday),
      monthFrom: fmt(firstDay),
      monthTo: fmt(lastDay),
    };
  }, [todayStr]);

  const activePeriod = useMemo(() => {
    if (!fromDate && !toDate) return 'all';
    if (fromDate === periodRanges.today && toDate === periodRanges.today) return 'day';
    if (fromDate === periodRanges.weekFrom && toDate === periodRanges.weekTo) return 'week';
    if (fromDate === periodRanges.monthFrom && toDate === periodRanges.monthTo) return 'month';
    if (fromDate === toDate && fromDate) return 'specific';
    return 'custom';
  }, [fromDate, toDate, periodRanges]);

  // Summary aggregation for Payment History
  const paymentHistorySummary = useMemo(() => {
    let totalCollected = 0;
    let cashCollected = 0;
    let upiCollected = 0;
    let otherCollected = 0;

    filteredInvoices.forEach((inv) => {
      const amt = Number(inv.amountPaid || inv.total || inv.net_payable || 0);
      totalCollected += amt;
      const mode = (inv.paymentMethod || inv.payment_method || inv.payment_mode || '').toLowerCase();
      if (mode.includes('cash')) {
        cashCollected += amt;
      } else if (mode.includes('upi')) {
        upiCollected += amt;
      } else {
        otherCollected += amt;
      }
    });

    return {
      totalCollected: Math.round(totalCollected * 100) / 100,
      cashCollected: Math.round(cashCollected * 100) / 100,
      upiCollected: Math.round(upiCollected * 100) / 100,
      otherCollected: Math.round(otherCollected * 100) / 100,
      count: filteredInvoices.length,
    };
  }, [filteredInvoices]);

  const handleClearFilters = () => {
    setSearchQuery('');
    setFromDate(isPharmacist ? todayStr : '');
    setToDate(isPharmacist ? todayStr : '');
    setStatusFilter('ALL');
    setTypeFilter('ALL');
    setPaymentMethodFilter('ALL');
    setServiceFilter('ALL');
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
    <NewInvoiceButton
      isSuperAdmin={canChooseInvoiceType}
      className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#087E80] hover:bg-[#066668] text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors shrink-0"
    >
      <Plus className="w-4 h-4" />
      <span className="hidden sm:inline">Create Invoice</span>
    </NewInvoiceButton>
  );

  const headerActionButtons = (
    <div className="flex items-center gap-2">
      {isSuperAdmin && (
        <button
          type="button"
          onClick={() => setIsLayoutConfigOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg shadow-2xs transition-colors shrink-0 cursor-pointer"
          title="Customize Bill Layout (Super Admin)"
        >
          <Sliders className="w-4 h-4 text-[#087E80]" />
          <span className="hidden xl:inline">Bill Layout</span>
        </button>
      )}
      {!isDoctor && createInvoiceButton}
    </div>
  );

  return (
    <DashboardLayout
      title={
        isPharmacist
          ? 'Pharmacy Dispensing & Billing'
          : isReceptionist
          ? 'Receptionist Billing & Cash Desk'
          : isDoctor
          ? 'My Consultation Invoices'
          : isInvoicePage
          ? 'Invoices & Receipts'
          : 'Billing & Invoicing'
      }
      subtitle={
        isPharmacist
          ? 'Independent pharmacy register for prescription medicines, batch dispensing sales, and payment collections.'
          : isReceptionist
          ? 'Front desk billing register for patient consultations, OPD fees, and payments received.'
          : isDoctor
          ? 'Personalized register of consultation fees and patient bills processed by the receptionist.'
          : isInvoicePage
          ? 'Comprehensive register of all patient invoices, consultation fees, medicines, and clinical services.'
          : 'Comprehensive clinical OPD billing, itemized invoices, payment collections, and receipts.'
      }
      searchPlaceholder={
        isPharmacist
          ? 'Search pharmacy bills by invoice, patient name, UHID or medicine...'
          : isDoctor
          ? 'Search consultation invoices by patient, bill number, or UHID...'
          : 'Search patients by name, mobile, doctor or UHID...'
      }
      actionButton={headerActionButtons}
    >
      <div className="w-full min-w-0 space-y-4">
        {/* 1. Summary Cards (4/5 Revenue categories) */}
        <BillingStats
          invoices={scopedInvoices}
          analytics={analytics}
          isDoctor={isDoctor}
        />

        {/* 2. Horizontal Tabs */}
        <InvoiceTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          counts={counts}
          isPharmacist={isPharmacist}
          isReceptionist={isReceptionist}
          isDoctor={isDoctor}
          isSuperAdmin={isSuperAdmin}
        />

        {/* Super Admin: All Invoices (Together) Banner */}
        {isSuperAdmin && activeTab === 'all' && (
          <div className="bg-slate-50 border border-slate-300 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#087E80] text-white flex items-center justify-center shrink-0 shadow-xs">
                <Layers className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-black text-black flex items-center gap-2">
                  <span>Super Admin Unified Billing Desk</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-[#087E80] border border-teal-300">
                    All Bills Together ({counts.all})
                  </span>
                </p>
                <p className="text-[11px] font-bold text-slate-700 mt-0.5">
                  Showing all clinic invoices combined: Receptionist OPD consultations ({counts.receptionistBills}) and Pharmacist medicine dispensing ({counts.pharmacistBills}).
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTab('receptionist_bills')}
                className="px-3 py-1.5 rounded-lg border border-teal-300 bg-white hover:bg-teal-50 text-[#087E80] text-xs font-black transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
              >
                <Stethoscope className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Receptionist Only ({counts.receptionistBills})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('pharmacist_bills')}
                className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-950 text-xs font-black transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
              >
                <Pill className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Pharmacist Only ({counts.pharmacistBills})</span>
              </button>
            </div>
          </div>
        )}

        {/* Super Admin: Separate Receptionist Bills Banner */}
        {isSuperAdmin && (activeTab === 'receptionist_bills' || activeTab === 'receptionist-bills') && (
          <div className="bg-teal-50 border border-teal-300 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-200 text-[#087E80] flex items-center justify-center shrink-0 border border-teal-300">
                <Stethoscope className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-black text-teal-950 flex items-center gap-2">
                  <span>Receptionist OPD &amp; Consultation Invoices</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-200 text-teal-950 border border-teal-400">
                    Separate Receptionist View
                  </span>
                </p>
                <p className="text-[11px] font-bold text-teal-900 mt-0.5">
                  Showing only doctor consultations, OPD token fees, and clinic procedure bills processed by the receptionist.
                  Total billed:{' '}
                  <span className="underline font-black text-slate-950">
                    ₹{filteredInvoices.reduce((s, i) => s + Number(i.total || i.net_payable || i.amountPaid || 0), 0).toLocaleString()}
                  </span>{' '}
                  across {filteredInvoices.length} invoice{filteredInvoices.length === 1 ? '' : 's'}.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className="px-3 py-1.5 rounded-lg border border-teal-300 bg-white hover:bg-teal-100 text-teal-950 text-xs font-bold transition-colors cursor-pointer shadow-2xs"
              >
                View All Bills (Together)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('pharmacist_bills')}
                className="px-3 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
              >
                <Pill className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Switch to Pharmacist Bills</span>
              </button>
            </div>
          </div>
        )}

        {/* Super Admin: Separate Pharmacist Bills Banner */}
        {isSuperAdmin && (activeTab === 'pharmacist_bills' || activeTab === 'pharmacist-bills' || activeTab === 'pharmacy_bills') && (
          <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-200 text-emerald-950 flex items-center justify-center shrink-0 border border-emerald-300">
                <Pill className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-black text-emerald-950 flex items-center gap-2">
                  <span>Pharmacist Medicine &amp; Dispensing Invoices</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-950 border border-emerald-400">
                    Separate Pharmacist View
                  </span>
                </p>
                <p className="text-[11px] font-bold text-emerald-900 mt-0.5">
                  Showing only pharmacy counter dispensing sales, prescription drugs, and medicine invoices billed by the pharmacist.
                  Total billed:{' '}
                  <span className="underline font-black text-slate-950">
                    ₹{filteredInvoices.reduce((s, i) => s + Number(i.total || i.net_payable || i.amountPaid || 0), 0).toLocaleString()}
                  </span>{' '}
                  across {filteredInvoices.length} invoice{filteredInvoices.length === 1 ? '' : 's'}.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-100 text-emerald-950 text-xs font-bold transition-colors cursor-pointer shadow-2xs"
              >
                View All Bills (Together)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('receptionist_bills')}
                className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
              >
                <Stethoscope className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Switch to Receptionist Bills</span>
              </button>
            </div>
          </div>
        )}

        {/* Receptionist Cash Reconciliation Banner (Strictly Receptionist & Super Admin Only) */}
        {(isReceptionist || isSuperAdmin) && (activeTab === 'receptionist_cash' || activeTab === 'receptionist-cash') && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-200 text-amber-900 flex items-center justify-center shrink-0 border border-amber-300">
                <Banknote className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-black text-amber-950 flex items-center gap-2">
                  <span>Front Desk Receptionist Cash Drawer</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 border border-amber-400">
                    Physical Cash Register
                  </span>
                </p>
                <p className="text-[11px] font-bold text-amber-900 mt-0.5">
                  Showing cash collected by front desk receptionist ({analytics?.receptionist_name || 'Unattributed'}).
                  Total cash collected:{' '}
                  <span className="underline font-black text-slate-950">
                    ₹{filteredInvoices.reduce((s, i) => s + (Number(i.amountPaid || i.total || 0)), 0).toLocaleString()}
                  </span>{' '}
                  across {filteredInvoices.length} receipt{filteredInvoices.length === 1 ? '' : 's'}.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
              <button
                type="button"
                onClick={() => {
                  const headers = ['Invoice No,Patient,Date,Amount,Payment Method,Received By'];
                  const rows = filteredInvoices.map(
                    (i) =>
                      `"${i.invoiceNumber}","${i.patientName}","${i.date}",${i.amountPaid || i.total},"Cash","${
                        i.receivedBy || i.createdByName || 'Unattributed'
                      }"`
                  );
                  const csv = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
                  const a = document.createElement('a');
                  a.href = encodeURI(csv);
                  a.download = `receptionist_cash_register_${Date.now()}.csv`;
                  a.click();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-black transition-colors cursor-pointer shadow-xs"
              >
                Export Cash Ledger (CSV)
              </button>
            </div>
          </div>
        )}

        {/* Receptionist UPI Reconciliation Banner (Strictly Receptionist & Super Admin Only) */}
        {(isReceptionist || isSuperAdmin) && (activeTab === 'receptionist_upi' || activeTab === 'receptionist-upi') && (
          <div className="bg-blue-50 border border-blue-300 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-200 text-blue-900 flex items-center justify-center shrink-0 border border-blue-300">
                <QrCode className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-black text-blue-950 flex items-center gap-2">
                  <span>Front Desk UPI &amp; Digital Collections</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-200 text-blue-950 border border-blue-400">
                    UPI / QR Register
                  </span>
                </p>
                <p className="text-[11px] font-bold text-blue-900 mt-0.5">
                  Showing all UPI / online payments received at the front desk.
                  Total UPI received:{' '}
                  <span className="underline font-black text-slate-950">
                    ₹{filteredInvoices.reduce((s, i) => s + Number(i.amountPaid || i.total || 0), 0).toLocaleString()}
                  </span>{' '}
                  across {filteredInvoices.length} receipt{filteredInvoices.length === 1 ? '' : 's'}.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
              <button
                type="button"
                onClick={() => {
                  const headers = ['Invoice No,Patient,Date,Amount,Payment Method,Received By'];
                  const rows = filteredInvoices.map(
                    (i) =>
                      `"${i.invoiceNumber}","${i.patientName}","${i.date}",${i.amountPaid || i.total},"UPI","${
                        i.receivedBy || i.createdByName || 'Front Desk (Receptionist)'
                      }"`
                  );
                  const csv = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
                  const a = document.createElement('a');
                  a.href = encodeURI(csv);
                  a.download = `receptionist_upi_register_${Date.now()}.csv`;
                  a.click();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-colors cursor-pointer shadow-xs"
              >
                Export UPI Ledger (CSV)
              </button>
            </div>
          </div>
        )}

        {/* Payment History Period Breakdown & Collections Ledger Banner */}
        {(activeTab === 'payments' || activeTab === 'receipts') && (
          <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 text-white rounded-xl p-4 shadow-sm border border-teal-800/40 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-teal-500/20 text-teal-300 flex items-center justify-center shrink-0 border border-teal-500/30">
                  <History className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-black text-white tracking-wide">
                      Payment History &amp; Collections Ledger
                    </h3>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-400/30 uppercase tracking-wider">
                      {activePeriod === 'day' && `Per Day (Today: ${periodRanges.today})`}
                      {activePeriod === 'week' && `Per Week (${periodRanges.weekFrom} to ${periodRanges.weekTo})`}
                      {activePeriod === 'month' && `Per Month (${periodRanges.monthFrom} to ${periodRanges.monthTo})`}
                      {activePeriod === 'specific' && `Specific Date: ${fromDate}`}
                      {activePeriod === 'all' && 'All Historical Dates'}
                      {activePeriod === 'custom' && `Custom Range: ${fromDate} to ${toDate}`}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-slate-300 mt-0.5">
                    Showing all settled patient payments &amp; billings filtered by your chosen period.
                  </p>
                </div>
              </div>

              {/* Period Quick Select Pills & Export */}
              <div className="flex items-center gap-1.5 flex-wrap self-start sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setFromDate(periodRanges.today);
                    setToDate(periodRanges.today);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activePeriod === 'day'
                      ? 'bg-teal-500 text-white shadow-xs'
                      : 'bg-white/10 hover:bg-white/20 text-slate-200 border border-white/10'
                  }`}
                  title="Filter to today's payments only"
                >
                  Per Day
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFromDate(periodRanges.weekFrom);
                    setToDate(periodRanges.weekTo);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activePeriod === 'week'
                      ? 'bg-teal-500 text-white shadow-xs'
                      : 'bg-white/10 hover:bg-white/20 text-slate-200 border border-white/10'
                  }`}
                  title="Filter to this week's payments"
                >
                  Per Week
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFromDate(periodRanges.monthFrom);
                    setToDate(periodRanges.monthTo);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activePeriod === 'month'
                      ? 'bg-teal-500 text-white shadow-xs'
                      : 'bg-white/10 hover:bg-white/20 text-slate-200 border border-white/10'
                  }`}
                  title="Filter to this month's payments"
                >
                  Per Month
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activePeriod === 'all'
                      ? 'bg-teal-500 text-white shadow-xs'
                      : 'bg-white/10 hover:bg-white/20 text-slate-200 border border-white/10'
                  }`}
                  title="View all payments across all dates"
                >
                  All Dates
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const headers = ['Invoice No,Patient Name,Date,Time,Payment Method,Total Amount,Paid Amount,Status,Doctor'];
                    const rows = filteredInvoices.map(
                      (i) =>
                        `"${i.invoiceNumber}","${i.patientName}","${i.date}","${i.time || ''}","${i.paymentMethod || ''}",${i.total},${i.amountPaid || i.total},"${i.status}","${i.doctorName || ''}"`
                    );
                    const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
                    const link = document.createElement('a');
                    link.href = encodeURI(csvContent);
                    link.download = `payment_history_${activePeriod}_${Date.now()}.csv`;
                    link.click();
                  }}
                  className="px-3 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-black transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            {/* Metric Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 border-t border-white/10 text-xs">
              <div className="bg-white/5 border border-white/10 rounded-lg p-2.5">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Collections</span>
                <span className="text-base font-black text-emerald-400">
                  ₹{paymentHistorySummary.totalCollected.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Across {paymentHistorySummary.count} bill{paymentHistorySummary.count === 1 ? '' : 's'}
                </span>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-lg p-2.5">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Cash Received</span>
                <span className="text-base font-black text-amber-300">
                  ₹{paymentHistorySummary.cashCollected.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Physical Counter Cash</span>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-lg p-2.5">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">UPI / QR Received</span>
                <span className="text-base font-black text-cyan-300">
                  ₹{paymentHistorySummary.upiCollected.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Instant Digital Payments</span>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-lg p-2.5">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Period Scope</span>
                <span className="text-sm font-black text-white truncate block">
                  {activePeriod === 'day' ? 'Today' : activePeriod === 'week' ? 'This Week' : activePeriod === 'month' ? 'This Month' : activePeriod === 'specific' ? fromDate : 'All History'}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5 truncate">
                  {fromDate ? (toDate ? `${fromDate} → ${toDate}` : fromDate) : 'Full Database'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Pharmacist Daily Billings Reconciliation Banner */}
        {isPharmacist && activeTab !== 'payments' && activeTab !== 'receipts' && (
          <div className="bg-teal-50 border border-teal-300 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-200 text-[#087E80] flex items-center justify-center shrink-0 border border-teal-300">
                <Receipt className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-black text-teal-950 flex items-center gap-2">
                  <span>Pharmacist Daily Billing Register</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-200 text-teal-950 border border-teal-400">
                    {fromDate === todayStr && toDate === todayStr ? "Today's Billings" : 'Date Filter Active'}
                  </span>
                </p>
                <p className="text-[11px] font-bold text-teal-900 mt-0.5">
                  Showing all clinical &amp; medicine billings for today ({todayStr}). Total billed:{' '}
                  <span className="underline font-black text-slate-950">
                    ₹{filteredInvoices.reduce((s, i) => s + Number(i.total || i.net_payable || i.amountPaid || 0), 0).toLocaleString()}
                  </span>{' '}
                  across {filteredInvoices.length} billing invoice{filteredInvoices.length === 1 ? '' : 's'}.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 flex-wrap">
              {fromDate === todayStr && toDate === todayStr ? (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-teal-300 bg-white hover:bg-teal-100 text-teal-950 text-xs font-bold transition-colors cursor-pointer"
                >
                  View All Dates
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate(todayStr);
                    setToDate(todayStr);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Back to Today ({todayStr})
                </button>
              )}
              <NewInvoiceButton
                isSuperAdmin={canChooseInvoiceType}
                className="px-3.5 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-black transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                <span>+ New Invoice</span>
              </NewInvoiceButton>
            </div>
          </div>
        )}

        {/* 3. Main Full-Width Table & Toolbar */}
        <div className="space-y-3.5 min-w-0 w-full">
          {/* Toolbar */}
          <InvoiceToolbar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            fromDate={fromDate}
            onFromDateChange={setFromDate}
            toDate={toDate}
            onToDateChange={setToDate}
            typeFilter={typeFilter}
            onTypeChange={setTypeFilter}
            paymentMethodFilter={paymentMethodFilter}
            onPaymentMethodChange={setPaymentMethodFilter}
            serviceFilter={serviceFilter}
            onServiceChange={setServiceFilter}
            services={serviceOptions}
            onClearFilters={handleClearFilters}
            onExport={() => setIsExportModalOpen(true)}
            resultCount={filteredInvoices.length}
          />

          {/* Invoices Table */}
          <InvoiceTable
            invoices={filteredInvoices}
            isSuperAdmin={isSuperAdmin}
            canChooseInvoiceType={canChooseInvoiceType}
            isPharmacyInvoice={isPharmacyInvoice}
            onViewInvoice={setDetailsInvoice}
            onPrintInvoice={setDetailsInvoice}
            onOpenReceipt={setReceiptTargetInvoice}
            onRecordPayment={setPaymentTargetInvoice}
            onEditInvoice={(inv) => {
              setEditingInvoice(inv);
              setIsCreateDrawerOpen(true);
            }}
            onCancelInvoice={setCancelTargetInvoice}
            onRefundInvoice={setRefundTargetInvoice}
            onDeleteInvoice={setDeleteTargetInvoice}
          />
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
          onOpenReceipt={setReceiptTargetInvoice}
          onRecordPayment={(inv) => {
            setPaymentTargetInvoice(inv);
          }}
          onUpdateInvoice={handleSaveInvoice}
          onDeleteInvoice={setDeleteTargetInvoice}
        />

        {/* Official Payment Receipt Modal */}
        <ReceiptModal
          isOpen={!!receiptTargetInvoice}
          onClose={() => setReceiptTargetInvoice(null)}
          invoice={receiptTargetInvoice}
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

        <DeleteInvoiceDialog
          isOpen={!!deleteTargetInvoice}
          onClose={() => setDeleteTargetInvoice(null)}
          invoice={deleteTargetInvoice}
          onConfirmDelete={handleConfirmDelete}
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

        <ExportInvoicesModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          invoices={invoices}
        />

        <InvoiceLayoutConfigModal
          isOpen={isLayoutConfigOpen}
          onClose={() => setIsLayoutConfigOpen(false)}
          onSaveSuccess={() => loadBillingData()}
        />
      </div>
    </DashboardLayout>
  );
}
