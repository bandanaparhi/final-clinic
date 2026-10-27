'use client';

import React, { createContext, useContext, useState, useMemo } from 'react';
import {
  initialStockAlerts,
  initialUpcomingActivities,
  revenueChartData,
  jobDistributionData,
} from '@/data/mockData';
import { initialCleaningJobs } from '@/data/mockJobs';
import { initialClients } from '@/data/mockClients';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [jobs, setJobs] = useState(initialCleaningJobs);
  const [clients, setClients] = useState(initialClients);
  const [stockAlerts, setStockAlerts] = useState(initialStockAlerts);
  const [upcomingActivities, setUpcomingActivities] = useState(initialUpcomingActivities);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isNewJobModalOpen, setIsNewJobModalOpen] = useState(false);
  const [revenuePeriod, setRevenuePeriod] = useState('Month');
  const [activeBranch, setActiveBranch] = useState('Arogya Skin Clinic');
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  // Appointments / Jobs Page States
  const [activeView, setActiveView] = useState('list'); // 'list' | 'board' | 'calendar'
  const [selectedDate, setSelectedDate] = useState('26/10/2026');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [serviceFilter, setServiceFilter] = useState('All services');
  const [searchKeyword, setSearchKeyword] = useState('');

  // Modals for Jobs
  const [selectedJobForDetails, setSelectedJobForDetails] = useState(null);
  const [selectedJobForEdit, setSelectedJobForEdit] = useState(null);
  const [selectedJobForAssign, setSelectedJobForAssign] = useState(null);
  const [selectedJobForDelete, setSelectedJobForDelete] = useState(null);

  // Modals / Drawers for Clients
  const [isNewClientDrawerOpen, setIsNewClientDrawerOpen] = useState(false);
  const [selectedClientForDetails, setSelectedClientForDetails] = useState(null);
  const [selectedClientForEdit, setSelectedClientForEdit] = useState(null);
  const [selectedClientForDelete, setSelectedClientForDelete] = useState(null);

  // Blank Form / Agreement Viewers
  const [activeDocPreview, setActiveDocPreview] = useState(null); // 'registration' | 'agreement' | null

  const [notifications, setNotifications] = useState([
    {
      id: 1,
      title: 'Pharmacy Stock Alert',
      message: 'Examination Gloves (Latex Free) below threshold: only 2 boxes remaining.',
      time: '10m ago',
      unread: true,
      type: 'warning',
    },
    {
      id: 2,
      title: 'Consultation Completed',
      message: 'Dr. Rohan Deshpande completed consultation for Rahul Aryan.',
      time: '25m ago',
      unread: true,
      type: 'success',
    },
    {
      id: 3,
      title: 'Follow-up Due',
      message: 'Ananya Sharma has a post-procedure review scheduled today at 10:30 AM.',
      time: '1h ago',
      unread: false,
      type: 'info',
    },
  ]);

  const addJob = (jobData) => {
    const initials = (jobData.client || 'NC')
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

    const colors = [
      'bg-purple-600',
      'bg-teal-600',
      'bg-amber-500',
      'bg-rose-500',
      'bg-indigo-600',
      'bg-emerald-600',
    ];
    const randomBg = colors[Math.floor(Math.random() * colors.length)];

    // Compute next sequential serial number (every newly created = serial + 1)
    const maxSerial = jobs.reduce((max, job) => {
      const match = (job.token || '').match(/\d+/);
      const tokenNum = match ? parseInt(match[0], 10) : 0;
      return Math.max(max, tokenNum, job.serialNo || 0);
    }, 0);
    const assignedSerial = maxSerial > 0 ? maxSerial + 1 : jobs.length + 1;

    const newJob = {
      id: `APT-${100 + assignedSerial}`,
      token: `#${assignedSerial}`,
      serialNo: assignedSerial,
      client: jobData.client || 'New Patient',
      clientAgeGender: jobData.clientAgeGender || '30y M',
      phone: jobData.phone || '+91 98450 12345',
      avatar: initials,
      avatarBg: randomBg,
      location: jobData.location || 'Cabin OPD-101',
      team: jobData.team || 'Dr. Rohan Deshpande',
      service: jobData.service || 'Dermatology Consultation',
      source: jobData.source || 'OPD Walk-in',
      paymentStatus: jobData.paymentStatus || 'Paid',
      status: jobData.status || 'Scheduled',
      statusColor:
        jobData.status === 'Completed'
          ? 'emerald'
          : jobData.status === 'In Progress'
          ? 'amber'
          : jobData.status === 'Cancelled'
          ? 'rose'
          : 'blue',
      price: jobData.price ? (jobData.price.startsWith('₹') ? jobData.price : `₹${jobData.price}`) : '₹800',
      date: jobData.date || '2026-10-26',
      time: jobData.time || '10:00 AM',
      formattedDateTime: `${jobData.date || '26 Oct 2026'} · ${jobData.time || '10:00 AM'}`,
      notes: jobData.notes || 'Routine consultation and clinical review.',
      checklist: [
        { task: 'Vital signs recording & triage', done: true },
        { task: 'Doctor clinical consultation', done: false },
        { task: 'Electronic prescription & diagnosis note', done: false },
        { task: 'Dispensing & next review scheduling', done: false },
      ],
    };

    setJobs((prev) => [newJob, ...prev]);

    setNotifications((prev) => [
      {
        id: Date.now(),
        title: 'New Consultation Booked',
        message: `${newJob.service} for ${newJob.client} with ${newJob.team}.`,
        time: 'Just now',
        unread: true,
        type: 'info',
      },
      ...prev,
    ]);
  };

  const updateJob = (updatedJob) => {
    setJobs((prev) => prev.map((j) => (j.id === updatedJob.id ? { ...j, ...updatedJob } : j)));
  };

  const deleteJob = (jobId) => {
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
  };

  const assignTeam = (jobId, newTeam) => {
    setJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, team: newTeam } : j))
    );
  };

  // Client Management Handlers
  const addClient = (clientData) => {
    const initials = (clientData.name || 'NC')
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

    const colors = [
      'bg-teal-600',
      'bg-purple-600',
      'bg-amber-600',
      'bg-rose-500',
      'bg-indigo-600',
      'bg-emerald-600',
      'bg-blue-600',
    ];
    const randomBg = colors[Math.floor(Math.random() * colors.length)];

    const newIdNum = 50 + clients.length;
    const newId = clientData.id || `UHID-2026-00${newIdNum}`;

    const newClient = {
      id: newId,
      name: clientData.name,
      avatar: initials,
      avatarBg: randomBg,
      type: clientData.type || 'General OPD',
      doctor: clientData.doctor || 'Dr. Rohan Deshpande',
      bloodGroup: clientData.bloodGroup || 'O+',
      diagnosis: clientData.diagnosis || 'Initial OPD Evaluation',
      allergies: clientData.allergies || 'None reported',
      mobile: clientData.mobile.replace(/[^0-9]/g, ''),
      formattedMobile: `+91 ${clientData.mobile.replace(/[^0-9]/g, '').slice(0, 5)} ${clientData.mobile.replace(/[^0-9]/g, '').slice(5)}`,
      email: clientData.email || '',
      city: clientData.city || '',
      pincode: clientData.pincode || '',
      address: clientData.address,
      jobsCount: clientData.jobsCount || 1,
      lastServiceDate: '26 Oct 2026',
      lastServiceType: clientData.lastServiceType || 'OPD Consultation',
      lastServiceTeam: clientData.doctor || 'Dr. Rohan Deshpande',
      notes: clientData.notes || 'Routine consultation and review.',
      gender: clientData.gender || 'Not Specified',
      patientCategory: clientData.patientCategory || 'General OPD',
      insurance: clientData.insurance || 'Self Pay',
      emergencyContact: clientData.emergencyContact || '—',
      altPhone: clientData.altPhone || '',
      taxId: newId,
    };

    setClients((prev) => [newClient, ...prev]);

    setNotifications((prev) => [
      {
        id: Date.now(),
        title: 'New Patient Registered',
        message: `${newClient.name} (${newClient.id}) registered into OPD successfully.`,
        time: 'Just now',
        unread: true,
        type: 'info',
      },
      ...prev,
    ]);
  };

  const updateClient = (updatedClient) => {
    setClients((prev) => prev.map((c) => (c.id === updatedClient.id ? { ...c, ...updatedClient } : c)));
  };

  const deleteClient = (clientId) => {
    setClients((prev) => prev.filter((c) => c.id !== clientId));
  };

  const toggleSidebar = () => {
    setIsSidebarCollapsed((prev) => !prev);
  };

  const toggleNotifications = () => {
    setIsNotificationsOpen((prev) => !prev);
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const nextJobSerial = useMemo(() => {
    const max = jobs.reduce((highest, job) => {
      const match = (job.token || '').match(/\d+/);
      const tokenNum = match ? parseInt(match[0], 10) : 0;
      return Math.max(highest, tokenNum, job.serialNo || 0);
    }, 0);
    return max > 0 ? max + 1 : jobs.length + 1;
  }, [jobs]);

  return (
    <AppContext.Provider
      value={{
        jobs,
        setJobs,
        nextJobSerial,
        addJob,
        updateJob,
        deleteJob,
        assignTeam,
        clients,
        setClients,
        addClient,
        updateClient,
        deleteClient,
        stockAlerts,
        upcomingActivities,
        searchQuery,
        setSearchQuery,
        isSidebarCollapsed,
        toggleSidebar,
        isNewJobModalOpen,
        setIsNewJobModalOpen,
        revenuePeriod,
        setRevenuePeriod,
        revenueChartData,
        jobDistributionData,
        activeBranch,
        setActiveBranch,
        isNotificationsOpen,
        setIsNotificationsOpen,
        toggleNotifications,
        notifications,
        markAllNotificationsRead,
        // Appointments view states
        activeView,
        setActiveView,
        selectedDate,
        setSelectedDate,
        statusFilter,
        setStatusFilter,
        serviceFilter,
        setServiceFilter,
        searchKeyword,
        setSearchKeyword,
        // Modal targets (Jobs)
        selectedJobForDetails,
        setSelectedJobForDetails,
        selectedJobForEdit,
        setSelectedJobForEdit,
        selectedJobForAssign,
        setSelectedJobForAssign,
        selectedJobForDelete,
        setSelectedJobForDelete,
        // Modal targets (Clients)
        isNewClientDrawerOpen,
        setIsNewClientDrawerOpen,
        selectedClientForDetails,
        setSelectedClientForDetails,
        selectedClientForEdit,
        setSelectedClientForEdit,
        selectedClientForDelete,
        setSelectedClientForDelete,
        activeDocPreview,
        setActiveDocPreview,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
