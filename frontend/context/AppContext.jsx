'use client';

import React, { createContext, useContext, useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  loadDashboardSnapshotWithin,
  saveDashboardSnapshot,
  clearDashboardSnapshots,
} from '@/services/dashboardCache';
import {
  getAppointments,
  invalidateClientCache,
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
import { initRealtimeSSE, subscribeToRealtime, resourceOfEvent } from '@/services/realtime';

// Dashboard parts (keys of runDashboardSync) a write under each API section can change,
// following WRITE_INVALIDATES in backend/app/core/cache.py. After a pharmacy sale only
// metrics, medicines, invoices and patients are fetched again, not the appointment and
// doctor lists. A section not listed here (or '*') refreshes everything.
const ALL_DASHBOARD_KEYS = ['metrics', 'apts', 'pts', 'meds', 'docs', 'invs'];
const DASHBOARD_KEYS_FOR_RESOURCE = {
  appointments: ['metrics', 'apts', 'pts'],
  consultations: ['metrics', 'apts', 'pts'],
  billing: ['metrics', 'invs', 'pts', 'meds', 'apts'],
  invoices: ['metrics', 'invs', 'pts', 'meds', 'apts'],
  pharmacy: ['metrics', 'meds', 'invs', 'pts'],
  doctors: ['metrics', 'docs', 'apts'],
  users: ['metrics', 'docs'],
  services: ['metrics'],
  'lab-tests': ['metrics'],
};
// Named realtime events and the section they belong to (data_changed names its own).
const EVENT_SECTION = {
  invoice_created: 'billing',
  invoice_updated: 'billing',
  invoice_deleted: 'billing',
  payment_recorded: 'billing',
  patient_created: 'patients',
  patient_updated: 'patients',
};

/** Keys to refetch for a set of changed sections; null means all of them. */
function dashboardKeysFor(resources) {
  const keys = new Set();
  for (const resource of resources) {
    const forResource = DASHBOARD_KEYS_FOR_RESOURCE[resource];
    if (!forResource) return null;
    forResource.forEach((k) => keys.add(k));
  }
  return keys;
}

// Three contexts instead of one, so a component re-renders only when the part it
// reads changes: signing in/out (auth), layout and dialog state (ui), or clinic
// data from the server (data). A dashboard refresh no longer re-renders every
// component that only needs the current user.
const AuthContext = createContext(null);
const UIContext = createContext(null);
const ClinicDataContext = createContext(null);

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
  // Starts empty (never sample doctors); filled from the saved snapshot or the database.
  const [doctors, setDoctors] = useState([]);
  const [medicines, setMedicines] = useState([]);
  // Dashboard sync status for the UI: 'idle' | 'syncing' | 'synced' | 'error'.
  // lastSyncedAt = when the shown data was last confirmed against the database;
  // fromCache = what is shown came from the saved snapshot and is being refreshed.
  const [dashboardSync, setDashboardSync] = useState({ status: 'idle', lastSyncedAt: null, fromCache: false });
  const [stockAlerts, setStockAlerts] = useState([]);
  const [upcomingActivities, setUpcomingActivities] = useState([]);
  const [dashboardMetrics, setDashboardMetrics] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [revenuePeriod, setRevenuePeriod] = useState('Month');
  const [activeBranch, setActiveBranch] = useState('New Life Clinic');
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  // Modals / Drawers for Clients
  const [selectedClientForDetails, setSelectedClientForDetails] = useState(null);
  const [selectedClientForEdit, setSelectedClientForEdit] = useState(null);
  const [selectedClientForDelete, setSelectedClientForDelete] = useState(null);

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

  // Latest raw dashboard data (what gets persisted), and the signed-in user's id.
  const lastRawDashboardRef = useRef(null);
  const userIdRef = useRef(null);
  // pendingKeys: dashboard parts a queued follow-up sync must fetch (null = all).
  const refreshStateRef = useRef({ inFlight: null, pending: false, pendingKeys: new Set() });
  // Sections changed since the last scheduled refresh (coalesced over 350 ms).
  const scheduledResourcesRef = useRef(new Set());
  const lastSuccessfulSyncRef = useRef(0);
  const scheduledRefreshRef = useRef(null);
  const retryRef = useRef({ attempt: 0, timer: null });

  /**
   * Push raw dashboard data into React state. Used for both the saved snapshot
   * (instant first paint) and fresh database results, so both render identically.
   */
  const applyDashboardData = useCallback(({ metrics, apts, pts, meds, docs, invs } = {}) => {
      if (Array.isArray(docs)) {
        setDoctors(docs);
      }

      if (Array.isArray(invs)) {
        setInvoices(invs);
      }

      if (metrics) {
        setDashboardMetrics(metrics);
        if (Array.isArray(metrics.upcoming_activities)) {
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
            ageMonths: p.age_months ?? p.ageMonths ?? null,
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
        setMedicines(meds);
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
  }, []);

  /** Show the saved snapshot for this user, if any. Resolves true when one was applied. */
  const hydrateFromSnapshot = useCallback(async (userId) => {
    const snapshot = await loadDashboardSnapshotWithin(userId);
    if (!snapshot) return false;
    lastRawDashboardRef.current = snapshot.data;
    applyDashboardData(snapshot.data);
    setDashboardSync({ status: 'syncing', lastSyncedAt: snapshot.savedAt, fromCache: true });
    return true;
  }, [applyDashboardData]);

  /** One full fetch from the database. Failed parts keep their previous values. */
  const runDashboardSync = useCallback(async (force, onlyKeys = null) => {
    setDashboardSync((prev) => ({ ...prev, status: 'syncing' }));
    const opts = force ? { bypassCache: true, strict: true } : { strict: true };
    const fetchers = {
      metrics: () => getDashboardMetrics(opts),
      apts: () => getAppointments({}, opts),
      pts: () => getPatients(opts),
      meds: () => getMedicines(opts),
      docs: () => getDoctors(opts),
      invs: () => getInvoices(opts),
    };
    // A partial sync fetches only the parts a write changed and keeps the others; a part
    // never loaded yet is always fetched.
    const previous = lastRawDashboardRef.current || {};
    const keys = ALL_DASHBOARD_KEYS.filter((k) => !onlyKeys || onlyKeys.has(k) || previous[k] === undefined);
    const results = await Promise.allSettled(keys.map((k) => fetchers[k]()));

    const merged = { ...(lastRawDashboardRef.current || {}) };
    let failures = 0;
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') merged[keys[i]] = r.value;
      else {
        failures += 1;
        console.warn(`Dashboard sync: ${keys[i]} failed`, r.reason);
      }
    });
    const complete = failures === 0 && !merged.metrics?.stale;

    lastRawDashboardRef.current = merged;
    applyDashboardData(merged);

    if (complete) {
      retryRef.current.attempt = 0;
      const now = Date.now();
      lastSuccessfulSyncRef.current = now;
      setDashboardSync({ status: 'synced', lastSyncedAt: now, fromCache: false });
      // Only fully successful syncs are persisted, so a failed request can never
      // overwrite good saved data with blanks.
      if (userIdRef.current) saveDashboardSnapshot(userIdRef.current, merged);
    } else {
      setDashboardSync((prev) => ({ ...prev, status: 'error' }));
    }
    return complete;
  }, [applyDashboardData]);

  /**
   * Refresh dashboard data from the database.
   * Only one sync runs at a time. Calls arriving during a sync are not dropped:
   * they queue exactly one follow-up sync, which bypasses this tab's cache because
   * the data it reacts to may have changed after the running sync's requests left.
   * Accepts `true` or `{ force: true }` to bypass this tab's in-memory cache.
   */
  const refreshDashboardData = useCallback((arg) => {
    const force = arg === true || Boolean(arg && arg.force);
    // { only: Set of keys } refreshes just those parts; anything else refreshes all.
    const onlyKeys = arg && typeof arg === 'object' && arg.only instanceof Set ? arg.only : null;
    const state = refreshStateRef.current;
    if (state.inFlight) {
      state.pending = true;
      if (!onlyKeys) state.pendingKeys = null;
      else if (state.pendingKeys) onlyKeys.forEach((k) => state.pendingKeys.add(k));
      return state.inFlight;
    }
    const loop = async (useForce, keys) => {
      let complete = false;
      try {
        complete = await runDashboardSync(useForce, keys);
      } catch (err) {
        console.error('Error refreshing dashboard data in AppContext:', err);
        setDashboardSync((prev) => ({ ...prev, status: 'error' }));
      }
      if (state.pending) {
        state.pending = false;
        const nextKeys = state.pendingKeys;
        state.pendingKeys = new Set();
        await loop(true, nextKeys);
        return;
      }
      // Retry failed syncs automatically: 5s, 10s, 20s, 40s, then every 60s.
      const retry = retryRef.current;
      if (retry.timer) clearTimeout(retry.timer);
      retry.timer = null;
      if (!complete && userIdRef.current) {
        const delay = Math.min(60000, 5000 * 2 ** retry.attempt);
        retry.attempt += 1;
        retry.timer = setTimeout(() => {
          retry.timer = null;
          refreshDashboardData();
        }, delay);
      }
    };
    state.inFlight = loop(force, onlyKeys).finally(() => {
      state.inFlight = null;
    });
    return state.inFlight;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runDashboardSync]);

  /** Coalesce bursts of change events (e.g. local write + server echo) into one sync. */
  const scheduleDashboardRefresh = useCallback((resource = '*') => {
    scheduledResourcesRef.current.add(resource);
    if (scheduledRefreshRef.current) clearTimeout(scheduledRefreshRef.current);
    scheduledRefreshRef.current = setTimeout(() => {
      scheduledRefreshRef.current = null;
      const keys = dashboardKeysFor(scheduledResourcesRef.current);
      scheduledResourcesRef.current = new Set();
      refreshDashboardData(keys ? { only: keys } : undefined);
    }, 350);
  }, [refreshDashboardData]);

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
      userIdRef.current = data.user?.id || null;
      await hydrateFromSnapshot(userIdRef.current);
      setUser(data.user);
      setIsAuthenticated(true);
      return data.user;
    },
    [hydrateFromSnapshot]
  );

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch (_) {}
    invalidateClientCache();
    // Saved snapshots hold patient data: never leave them on a shared computer.
    await clearDashboardSnapshots();
    userIdRef.current = null;
    lastRawDashboardRef.current = null;
    if (retryRef.current.timer) clearTimeout(retryRef.current.timer);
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
                userIdRef.current = parsed?.id || null;
                // Load the saved dashboard before the first render so it never starts at zero.
                await hydrateFromSnapshot(userIdRef.current);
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

  useEffect(() => {
    if (user?.id) userIdRef.current = user.id;
  }, [user]);

  // Fetch clinical & dashboard data whenever authenticated & initialize realtime sync
  useEffect(() => {
    if (!isAuthenticated) return;

    refreshDashboardData();
    initRealtimeSSE();

    const unsubscribe = subscribeToRealtime((eventType, eventData) => {
      if (
        eventType === 'data_changed' ||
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
        scheduleDashboardRefresh(EVENT_SECTION[eventType] || resourceOfEvent(eventType, eventData));
      }
    });

    // Changes are pushed by events, so returning to the tab only needs a check when the
    // data may have been missed (events can't arrive while the device sleeps).
    const RESYNC_AFTER_HIDDEN_MS = 60000;
    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastSuccessfulSyncRef.current > RESYNC_AFTER_HIDDEN_MS
      ) {
        scheduleDashboardRefresh();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibility);
      if (scheduledRefreshRef.current) clearTimeout(scheduledRefreshRef.current);
    };
  }, [isAuthenticated, refreshDashboardData, scheduleDashboardRefresh]);


  // Client Management Handlers
  const addClient = useCallback((clientData) => {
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
  }, [clients, refreshDashboardData]);

  const updateClient = useCallback(async (updatedClient) => {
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
      refreshDashboardData();
    } catch (err) {
      console.error('Failed to update patient in database:', err);
      refreshDashboardData();
    }
  }, [refreshDashboardData]);

  const deleteClient = useCallback(async (clientId) => {
    // Optimistically update frontend state
    setClients((prev) => prev.filter((c) => c.id !== clientId));
    setJobs((prev) => prev.filter((j) => j.patientId !== clientId && j.id !== clientId));

    try {
      await deletePatient(clientId);
      // Dashboard counts resync in the background (the delete also emits a change
      // event); the caller doesn't wait for that full refresh.
    } catch (err) {
      console.error('Failed to delete patient from database:', err);
      refreshDashboardData(); // restore the optimistically removed rows
      throw err;
    }
  }, [refreshDashboardData]);

  const toggleSidebar = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setIsMobileSidebarOpen((prev) => !prev);
    } else {
      setIsSidebarCollapsed((prev) => !prev);
    }
  }, []);

  const closeMobileSidebar = useCallback(() => {
    setIsMobileSidebarOpen(false);
  }, []);

  const toggleNotifications = useCallback(() => {
    setIsNotificationsOpen((prev) => !prev);
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  }, []);

  const authValue = useMemo(
    () => ({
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
      permissions: user?.permissions || EMPTY_LIST,
    }),
    [user, isAuthenticated, isAuthLoading, login, logout, changePassword, hasPermission, hasRole, canAccess]
  );

  const uiValue = useMemo(
    () => ({
      searchQuery,
      setSearchQuery,
      isSidebarCollapsed,
      isMobileSidebarOpen,
      setIsMobileSidebarOpen,
      closeMobileSidebar,
      toggleSidebar,
      revenuePeriod,
      setRevenuePeriod,
      activeBranch,
      setActiveBranch,
      isNotificationsOpen,
      setIsNotificationsOpen,
      toggleNotifications,
      notifications,
      markAllNotificationsRead,
      selectedClientForDetails,
      setSelectedClientForDetails,
      selectedClientForEdit,
      setSelectedClientForEdit,
      selectedClientForDelete,
      setSelectedClientForDelete,
      // Follow-ups synchronization
      latestFollowUp,
      setLatestFollowUp,
      scheduleFollowUp,
      calculateDaysLeft,
    }),
    [
      searchQuery, isSidebarCollapsed, isMobileSidebarOpen, closeMobileSidebar, toggleSidebar,
      revenuePeriod, activeBranch, isNotificationsOpen, toggleNotifications, notifications,
      markAllNotificationsRead, selectedClientForDetails, selectedClientForEdit,
      selectedClientForDelete, latestFollowUp, scheduleFollowUp,
    ]
  );

  const dataValue = useMemo(
    () => ({
      // `jobs` = appointments in the shape the dashboard schedule widgets use.
      jobs,
      setJobs,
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
      dashboardMetrics,
      setDashboardMetrics,
      invoices,
      setInvoices,
      refreshDashboardData,
      dashboardSync,
      medicines,
    }),
    [
      jobs, doctors, clients, addClient, updateClient, deleteClient, stockAlerts,
      upcomingActivities, dashboardMetrics, invoices, refreshDashboardData, dashboardSync, medicines,
    ]
  );

  return (
    <AuthContext.Provider value={authValue}>
      <UIContext.Provider value={uiValue}>
        <ClinicDataContext.Provider value={dataValue}>{children}</ClinicDataContext.Provider>
      </UIContext.Provider>
    </AuthContext.Provider>
  );
}

const EMPTY_LIST = [];

function useRequiredContext(ctx, name) {
  const value = useContext(ctx);
  if (!value) throw new Error(`${name} must be used within an AppProvider`);
  return value;
}

/** Current user, sign-in state and permission checks. */
export function useAuth() {
  return useRequiredContext(AuthContext, 'useAuth');
}

/** Layout, search, dialog targets, chart period and follow-up banner state. */
export function useUI() {
  return useRequiredContext(UIContext, 'useUI');
}

/** Clinic data loaded from the server (dashboard metrics, patients, doctors, ...). */
export function useClinicData() {
  return useRequiredContext(ClinicDataContext, 'useClinicData');
}

/**
 * Everything at once. Re-renders on ANY change in auth, UI or data, so prefer
 * useAuth / useUI / useClinicData in components.
 */
export function useApp() {
  return { ...useAuth(), ...useUI(), ...useClinicData() };
}
