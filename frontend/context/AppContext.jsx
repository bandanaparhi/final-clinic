'use client';

import React, { createContext, useContext, useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  initialUpcomingActivities,
  revenueChartData as fallbackRevenueChartData,
  jobDistributionData,
} from '@/data/mockData';
import { initialCleaningJobs } from '@/data/mockJobs';
import { initialClients } from '@/data/mockClients';
import { mockDoctors } from '@/data/mockDoctors';
import {
  getAppointments,
  invalidateClientCache,
  createAppointment,
  updateAppointment,
  deleteAppointment,
  getMedicines,
  getDashboardMetrics,
  getPatients,
  createPatient,
  updatePatient,
  deletePatient,
  getDoctors,
  getInvoices,
  getLocalTodayDate,
  calculateDaysLeft,
  resolveLatestFollowUp,
  loginUser,
  logoutUser,
  getAuthProfile,
  refreshAuthToken,
  changeUserPassword,
} from '@/services/api';
import { initRealtimeSSE, subscribeToRealtime } from '@/services/realtime';

const AppContext = createContext(null);

function appointmentToJob(apt) {
  const patientName = apt.patient_name || apt.patientName || 'Patient';
  const initials = patientName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const colors = [
    'bg-teal-600',
    'bg-purple-600',
    'bg-amber-500',
    'bg-rose-500',
    'bg-indigo-600',
    'bg-emerald-600',
  ];
  const serial = apt.serial_no || apt.serialNo || 1;
  const randomBg = colors[serial % colors.length];

  return {
    id: apt.id,
    token: apt.token || `#${serial}`,
    serialNo: serial,
    client: patientName,
    clientAgeGender: '28y M',
    phone: apt.patient_phone || apt.patientPhone || '+91 98450 12345',
    avatar: initials || 'PT',
    avatarBg: randomBg,
    location: 'OPD Cabin 101',
    team: apt.doctor_name || apt.doctorName || 'Unassigned Doctor',
    service: apt.appointment_type || apt.appointmentType || 'General Consultation',
    source: 'OPD Walk-in',
    paymentStatus: 'Paid',
    status: apt.status || 'Scheduled',
    statusColor:
      apt.status === 'Completed'
        ? 'emerald'
        : apt.status === 'In Progress' || apt.status === 'In Consultation'
        ? 'amber'
        : apt.status === 'Cancelled'
        ? 'rose'
        : 'blue',
    price: '₹800',
    date: apt.date || getLocalTodayDate(),
    time: apt.start_time || apt.startTime || '10:00 AM',
    formattedDateTime: `${apt.date || getLocalTodayDate()} · ${apt.start_time || apt.startTime || '10:00 AM'}`,
    notes: apt.notes || 'Routine consultation and clinical review.',
    checklist: [
      { task: 'Vital signs recording & triage', done: true },
      { task: 'Doctor clinical consultation', done: false },
      { task: 'Electronic prescription & diagnosis note', done: false },
      { task: 'Dispensing & next review scheduling', done: false },
    ],
  };
}

export function AppProvider({ children }) {
  // Authentication & RBAC State
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const [jobs, setJobs] = useState([]);
  const [clients, setClients] = useState([]);
  const [doctors, setDoctors] = useState(mockDoctors);
  const [stockAlerts, setStockAlerts] = useState([]);
  const [upcomingActivities, setUpcomingActivities] = useState([]);
  const [dashboardMetrics, setDashboardMetrics] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [revenueChartData, setRevenueChartData] = useState(fallbackRevenueChartData);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isNewJobModalOpen, setIsNewJobModalOpen] = useState(false);
  const [revenuePeriod, setRevenuePeriod] = useState('Month');
  const [activeBranch, setActiveBranch] = useState('New Life Clinic');
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  // Appointments / Jobs Page States
  const [activeView, setActiveView] = useState('list'); // 'list' | 'calendar'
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

  const [notifications, setNotifications] = useState([]);

  // Latest Scheduled Follow-Up (Synchronized across Header, Sidebar, Consultation, Follow-ups)
  const [latestFollowUp, setLatestFollowUp] = useState(null);

  useEffect(() => {
    // Initial sync
    const initial = resolveLatestFollowUp();
    if (initial) {
      setLatestFollowUp(initial);
    }

    const handleFollowUpEvent = (e) => {
      if (e?.detail) {
        const daysInfo = calculateDaysLeft(e.detail.followUpDate);
        setLatestFollowUp({
          ...e.detail,
          daysLeft: daysInfo.days,
          daysLeftText: daysInfo.text,
          badgeColor: daysInfo.badgeColor,
          statusType: daysInfo.status,
        });
      } else {
        const updated = resolveLatestFollowUp();
        if (updated) setLatestFollowUp(updated);
      }
    };

    window.addEventListener('followUpsUpdated', handleFollowUpEvent);
    window.addEventListener('storage', handleFollowUpEvent);

    return () => {
      window.removeEventListener('followUpsUpdated', handleFollowUpEvent);
      window.removeEventListener('storage', handleFollowUpEvent);
    };
  }, []);

  const scheduleFollowUp = useCallback((data) => {
    if (!data || !data.followUpDate) return;
    const daysInfo = calculateDaysLeft(data.followUpDate);
    const record = {
      id: data.id || `FOL-${Date.now()}`,
      patientName: data.patientName || 'Patient',
      patientId: data.patientId || '',
      patientPhone: data.patientPhone || '',
      doctorName: data.doctorName || 'Dr. Abhishek Anand',
      specialization: data.specialization || 'Pediatric Surgery',
      followUpType: data.followUpType || 'Follow-up Review',
      followUpDate: data.followUpDate,
      followUpTime: data.followUpTime || '10:30 AM',
      status: data.status || 'Scheduled',
      reason: data.reason || 'Post-consultation follow-up review',
      daysLeftText: daysInfo.text,
      daysLeft: daysInfo.days,
      badgeColor: daysInfo.badgeColor,
      statusType: daysInfo.status,
      updatedAt: new Date().toISOString(),
    };

    setLatestFollowUp(record);

    try {
      localStorage.setItem('clinic_active_follow_up', JSON.stringify(record));
      const existing = JSON.parse(localStorage.getItem('clinic_follow_ups') || '[]');
      const filtered = existing.filter((f) => f.id !== record.id && f.patientName !== record.patientName);
      localStorage.setItem('clinic_follow_ups', JSON.stringify([record, ...filtered]));
    } catch (e) {
      console.warn('Failed to save follow-up to localStorage:', e);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('followUpsUpdated', { detail: record }));
    }
  }, []);

  const refreshStockAlerts = () => {
    getMedicines()
      .then((data) => {
        if (Array.isArray(data)) {
          const alerts = data
            .filter((m) => (m.stockQuantity ?? 0) <= (m.minimumStock ?? 10))
            .map((m) => ({
              id: m.id,
              name: m.name,
              current: m.stockQuantity ?? 0,
              min: m.minimumStock ?? 10,
              severity:
                (m.stockQuantity ?? 0) <= (m.minimumStock ?? 10) * 0.25
                  ? 'critical'
                  : 'warning',
            }));
          setStockAlerts(alerts);
        }
      })
      .catch((err) => {
        console.error('Failed to load stock alerts into AppContext:', err);
      });
  };

  const isRefreshingDashboardRef = useRef(false);

  const refreshDashboardData = useCallback(async (forceRefresh = false) => {
    if (isRefreshingDashboardRef.current) return;
    isRefreshingDashboardRef.current = true;
    try {
      const opts = forceRefresh ? { bypassCache: true } : {};
      const [metrics, apts, pts, meds, docs, invs] = await Promise.all([
        getDashboardMetrics(opts),
        getAppointments(opts, opts),
        getPatients(opts),
        getMedicines(opts),
        getDoctors(opts),
        getInvoices(opts),
      ]);

      if (Array.isArray(docs) && docs.length > 0) {
        setDoctors(docs);
      }

      if (Array.isArray(invs)) {
        setInvoices(invs);
      }

      if (metrics) {
        setDashboardMetrics(metrics);
        if (metrics.revenue_chart_data) {
          setRevenueChartData(metrics.revenue_chart_data);
        }
        if (Array.isArray(metrics.upcoming_activities) && metrics.upcoming_activities.length > 0) {
          setUpcomingActivities(metrics.upcoming_activities);
        }
      }

      if (Array.isArray(apts)) {
        setJobs(apts.map(appointmentToJob));
      }

      if (Array.isArray(pts)) {
        const clientList = pts.map((p) => {
          const ptWeight = p.weight || p.vitals?.weight || '';
          const patientApts = Array.isArray(apts)
            ? apts.filter(
                (a) =>
                  (a.patient_id && a.patient_id === p.id) ||
                  (a.patient_name && a.patient_name === p.name)
              )
            : [];

          let lastServiceDate = '';
          let lastServiceType = '';
          if (patientApts.length > 0) {
            const sorted = [...patientApts].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
            const latest = sorted[0];
            if (latest.date) {
              const parts = latest.date.split('-');
              if (parts.length === 3) {
                const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
                lastServiceDate = dt.toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                });
              } else {
                lastServiceDate = latest.date;
              }
            }
            lastServiceType =
              latest.appointment_type || latest.appointmentType || latest.specialization || '';
          }

          return {
            id: p.id,
            name: p.name,
            client: p.name,
            mobile: p.mobile || p.phone,
            phone: p.mobile || p.phone,
            age: p.age,
            dob: p.dob || '',
            weight: ptWeight,
            gender: p.gender,
            bloodGroup: p.blood_group || p.bloodGroup,
            doctor: p.doctor,
            type: p.type || 'General OPD',
            diagnosis: p.diagnosis || '',
            allergies: p.allergies || '',
            vitals: { ...(p.vitals || {}), ...(ptWeight ? { weight: ptWeight } : {}) },
            avatar: p.avatar || 'PT',
            avatarBg: p.avatar_bg || 'bg-teal-600',
            email: p.email || '',
            address: p.address || '',
            jobsCount: patientApts.length,
            lastServiceDate: lastServiceDate,
            lastServiceType: lastServiceType || p.diagnosis || '',
          };
        });

        // Deduplicate clients so no patient appears twice
        const uniqueClients = [];
        const seenClients = new Set();
        for (const c of clientList) {
          const normKey = `${(c.name || '').trim().toLowerCase()}_${(c.mobile || '').replace(/\D/g, '').slice(-10)}`;
          if (!seenClients.has(normKey) && !seenClients.has(c.id)) {
            seenClients.add(normKey);
            seenClients.add(c.id);
            uniqueClients.push(c);
          }
        }
        setClients(uniqueClients);
      }

      if (Array.isArray(meds)) {
        const alerts = meds
          .filter((m) => (m.stockQuantity ?? 0) <= (m.minimumStock ?? 10))
          .map((m) => ({
            id: m.id,
            name: m.name,
            current: m.stockQuantity ?? 0,
            min: m.minimumStock ?? 10,
            severity:
              (m.stockQuantity ?? 0) <= (m.minimumStock ?? 10) * 0.25
                ? 'critical'
                : 'warning',
          }));
        setStockAlerts(alerts);
      }
    } catch (err) {
      console.error('Error refreshing dashboard data in AppContext:', err);
    } finally {
      isRefreshingDashboardRef.current = false;
    }
  }, []);

  // RBAC Permission & Role Checkers
  const hasPermission = useCallback(
    (permCode) => {
      if (!user) return false;
      if (user.is_super_admin || user.role === 'super_admin') return true;
      const perms = user.permissions || [];
      if (perms.includes('*:*') || perms.includes(permCode)) return true;
      const module = permCode.includes(':') ? permCode.split(':')[0] : '';
      if (module && (perms.includes(`${module}:manage`) || perms.includes(`${module}:*`))) return true;
      return false;
    },
    [user]
  );

  const hasRole = useCallback(
    (roleOrRoles) => {
      if (!user) return false;
      if (user.is_super_admin || user.role === 'super_admin') return true;
      const roles = Array.isArray(roleOrRoles) ? roleOrRoles : [roleOrRoles];
      return roles.includes(user.role);
    },
    [user]
  );

  const canAccess = useCallback(
    (module) => {
      if (!user) return false;
      if (user.is_super_admin || user.role === 'super_admin') return true;
      const perms = user.permissions || [];
      if (perms.includes('*:*')) return true;
      if (perms.some((p) => p.startsWith(`${module}:`))) return true;
      return false;
    },
    [user]
  );

  const login = useCallback(
    async (credentials) => {
      const data = await loginUser(credentials);
      invalidateClientCache();
      if (typeof window !== 'undefined') {
        localStorage.setItem('arogya_access_token', data.access_token);
        localStorage.setItem('arogya_refresh_token', data.refresh_token);
        localStorage.setItem('arogya_user', JSON.stringify(data.user));
      }
      setUser(data.user);
      setIsAuthenticated(true);
      return data.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch (_) {}
    invalidateClientCache();
    setUser(null);
    setIsAuthenticated(false);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('arogya_access_token');
      localStorage.removeItem('arogya_refresh_token');
      localStorage.removeItem('arogya_user');
      window.location.href = '/login';
    }
  }, []);

  const changePassword = useCallback(async (currentPassword, newPassword) => {
    return await changeUserPassword({
      current_password: currentPassword,
      new_password: newPassword,
    });
  }, []);

  // Check auth session on client mount
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof window !== 'undefined') {
          const token = localStorage.getItem('arogya_access_token');
          if (token) {
            const cachedUser = localStorage.getItem('arogya_user');
            if (cachedUser) {
              try {
                const parsed = JSON.parse(cachedUser);
                setUser(parsed);
                setIsAuthenticated(true);
                // Immediately render app with cached session to eliminate time-consuming loading screen
                setIsAuthLoading(false);
              } catch (_) {}
            }
            try {
              const freshUser = await getAuthProfile();
              setUser(freshUser);
              setIsAuthenticated(true);
              localStorage.setItem('arogya_user', JSON.stringify(freshUser));
            } catch (err) {
              const refreshToken = localStorage.getItem('arogya_refresh_token');
              if (refreshToken) {
                try {
                  const refreshed = await refreshAuthToken(refreshToken);
                  localStorage.setItem('arogya_access_token', refreshed.access_token);
                  const freshUser = await getAuthProfile();
                  setUser(freshUser);
                  setIsAuthenticated(true);
                  localStorage.setItem('arogya_user', JSON.stringify(freshUser));
                } catch (rErr) {
                  await logoutUser();
                  setUser(null);
                  setIsAuthenticated(false);
                }
              } else {
                await logoutUser();
                setUser(null);
                setIsAuthenticated(false);
              }
            }
          } else {
            setUser(null);
            setIsAuthenticated(false);
          }
        }
      } finally {
        setIsAuthLoading(false);
      }
    };

    initAuth();
  }, []);

  // Fetch clinical & dashboard data whenever authenticated & initialize realtime sync
  useEffect(() => {
    if (!isAuthenticated) return;

    refreshDashboardData();
    initRealtimeSSE();

    const unsubscribe = subscribeToRealtime((eventType) => {
      if (
        eventType === 'appointment_created' ||
        eventType === 'appointment_updated' ||
        eventType === 'appointment_deleted' ||
        eventType === 'consultation_saved' ||
        eventType === 'invoice_created' ||
        eventType === 'invoice_updated' ||
        eventType === 'invoice_deleted' ||
        eventType === 'payment_recorded' ||
        eventType === 'patient_created' ||
        eventType === 'patient_updated' ||
        eventType === 'doctor_updated'
      ) {
        refreshDashboardData();
      }
    });

    const handleFocus = () => {
      refreshDashboardData();
    };

    window.addEventListener('focus', handleFocus);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshDashboardData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      unsubscribe();
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isAuthenticated, refreshDashboardData]);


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
      team: jobData.team || 'Unassigned Doctor',
      service: jobData.service || 'OPD Consultation',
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
      date: jobData.date || getLocalTodayDate(),
      time: jobData.time || '10:00 AM',
      formattedDateTime: `${jobData.date || getLocalTodayDate()} · ${jobData.time || '10:00 AM'}`,
      notes: jobData.notes || 'Routine consultation and clinical review.',
      checklist: [
        { task: 'Vital signs recording & triage', done: true },
        { task: 'Doctor clinical consultation', done: false },
        { task: 'Electronic prescription & diagnosis note', done: false },
        { task: 'Dispensing & next review scheduling', done: false },
      ],
    };

    setJobs((prev) => [newJob, ...prev]);

    // Persist permanently to PostgreSQL database
    createAppointment({
      patientName: jobData.client,
      patientPhone: jobData.phone,
      doctorName: jobData.team,
      date: jobData.date,
      startTime: jobData.time,
      appointmentType: jobData.service,
      notes: jobData.notes,
      status: jobData.status || 'Scheduled',
    })
      .then((saved) => {
        if (saved && saved.id) {
          setJobs((prev) =>
            prev.map((j) =>
              j.id === newJob.id ? { ...j, id: saved.id, token: saved.token } : j
            )
          );
        }
      })
      .catch((err) => {
        console.error('Failed to persist job to database:', err);
      });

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
    updateAppointment(updatedJob.id, {
      status: updatedJob.status,
      date: updatedJob.date,
      startTime: updatedJob.time,
      notes: updatedJob.notes,
    }).catch((err) => {
      console.error('Failed to update job in database:', err);
    });
  };

  const deleteJob = (jobId) => {
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
    deleteAppointment(jobId).catch((err) => {
      console.error('Failed to delete job from database:', err);
    });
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

    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const dailyCount = clients.filter((c) => c.id && c.id.startsWith(`UHID-${todayStr}-`)).length + 1;
    const fallbackId = `UHID-${todayStr}-${String(dailyCount).padStart(3, '0')}`;
    const newId = (clientData.id && /^UHID-\d{8}-\d{3,}$/.test(clientData.id)) ? clientData.id : fallbackId;

    const newClient = {
      id: newId,
      name: clientData.name,
      avatar: initials,
      avatarBg: randomBg,
      type: clientData.type || 'General OPD',
      doctor: clientData.doctor || '',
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
      lastServiceTeam: clientData.doctor || '',
      notes: clientData.notes || 'Routine consultation and review.',
      gender: clientData.gender || 'Not Specified',
      patientCategory: clientData.patientCategory || 'General OPD',
      insurance: clientData.insurance || 'Self Pay',
      emergencyContact: clientData.emergencyContact || '—',
      altPhone: clientData.altPhone || '',
      taxId: newId,
      dob: clientData.dob || '',
      weight: clientData.weight || '',
    };

    setClients((prev) => [newClient, ...prev]);

    // Persist new patient to PostgreSQL database
    createPatient({
      id: (clientData.id && /^UHID-\d{8}-\d{3,}$/.test(clientData.id)) ? clientData.id : undefined,
      name: newClient.name,
      mobile: newClient.mobile || newClient.phone,
      type: newClient.type,
      doctor: newClient.doctor,
      age: clientData.age ? parseInt(clientData.age, 10) : null,
      dob: clientData.dob || null,
      weight: clientData.weight || null,
      gender: clientData.gender || null,
      blood_group: clientData.bloodGroup || null,
      email: clientData.email || null,
      address: clientData.address || null,
      diagnosis: clientData.diagnosis || null,
      allergies: clientData.allergies || null,
      notes: clientData.notes || null,
    })
      .then((persisted) => {
        if (persisted && persisted.id && persisted.id !== newId) {
          setClients((prev) => prev.map((c) => (c.id === newId ? { ...c, id: persisted.id, taxId: persisted.id } : c)));
        }
        refreshDashboardData();
      })
      .catch((err) => console.error('Failed to persist new patient to database:', err));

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

  const updateClient = async (updatedClient) => {
    // Optimistic UI update
    setClients((prev) => prev.map((c) => (c.id === updatedClient.id ? { ...c, ...updatedClient } : c)));

    try {
      await updatePatient(updatedClient.id, {
        name: updatedClient.name,
        mobile: updatedClient.mobile,
        age: updatedClient.age ? parseInt(updatedClient.age, 10) : null,
        dob: updatedClient.dob || null,
        weight: updatedClient.weight || null,
        gender: updatedClient.gender || null,
        blood_group: updatedClient.bloodGroup || updatedClient.blood_group || null,
        doctor: updatedClient.doctor || null,
        type: updatedClient.type || null,
        diagnosis: updatedClient.diagnosis || null,
        allergies: updatedClient.allergies || null,
        notes: updatedClient.notes || null,
        email: updatedClient.email || null,
        address: updatedClient.address || null,
      });
      await refreshDashboardData();
    } catch (err) {
      console.error('Failed to update patient in database:', err);
      refreshDashboardData();
    }
  };

  const deleteClient = async (clientId) => {
    // Optimistically update frontend state
    setClients((prev) => prev.filter((c) => c.id !== clientId));
    setJobs((prev) => prev.filter((j) => j.patientId !== clientId && j.id !== clientId));

    try {
      await deletePatient(clientId);
      // Synchronize dashboard counts and metric cards with database
      await refreshDashboardData();
    } catch (err) {
      console.error('Failed to delete patient from database:', err);
      await refreshDashboardData();
      throw err;
    }
  };

  const toggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setIsMobileSidebarOpen((prev) => !prev);
    } else {
      setIsSidebarCollapsed((prev) => !prev);
    }
  };

  const closeMobileSidebar = () => {
    setIsMobileSidebarOpen(false);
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
        doctors,
        setDoctors,
        clients,
        setClients,
        addClient,
        updateClient,
        deleteClient,
        deletePatient: deleteClient,
        stockAlerts,
        upcomingActivities,
        searchQuery,
        setSearchQuery,
        isSidebarCollapsed,
        isMobileSidebarOpen,
        setIsMobileSidebarOpen,
        closeMobileSidebar,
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
        // Auth & RBAC
        user,
        setUser,
        isAuthenticated,
        isAuthLoading,
        login,
        logout,
        changePassword,
        hasPermission,
        hasRole,
        canAccess,
        role: user?.role,
        permissions: user?.permissions || [],
        refreshStockAlerts,
        dashboardMetrics,
        setDashboardMetrics,
        invoices,
        setInvoices,
        refreshDashboardData,
        // Follow-ups Synchronization
        latestFollowUp,
        setLatestFollowUp,
        scheduleFollowUp,
        calculateDaysLeft,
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
