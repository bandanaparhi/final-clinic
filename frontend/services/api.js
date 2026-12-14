import { recordedUnits, lineQuantityText } from './pharmacyPricing';

export const getBaseApiUrl = () => {
  if (process.env.NEXT_PUBLIC_API_URL) {
    const sanitized = process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, '');
    return sanitized.endsWith('/api/v1') ? sanitized : `${sanitized}/api/v1`;
  }
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') {
      return 'http://127.0.0.1:8000/api/v1';
    }
    return 'https://new-life-clinic-backend.onrender.com/api/v1';
  }
  return process.env.NODE_ENV === 'production'
    ? 'https://new-life-clinic-backend.onrender.com/api/v1'
    : 'http://127.0.0.1:8000/api/v1';
};

const rawApiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://new-life-clinic-backend.onrender.com/api/v1';
const sanitizedApiUrl = rawApiUrl.replace(/\/+$/, '');
const API_BASE = sanitizedApiUrl.endsWith('/api/v1') ? sanitizedApiUrl : `${sanitizedApiUrl}/api/v1`;

export const getLocalTodayDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const calculateDaysLeft = (targetDateStr) => {
  if (!targetDateStr) {
    return {
      days: 0,
      text: 'No date',
      badgeColor: 'bg-slate-100 text-slate-800 border-slate-300',
      status: 'normal',
    };
  }
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const parts = String(targetDateStr).slice(0, 10).split('-');
  if (parts.length < 3) {
    return {
      days: 0,
      text: targetDateStr,
      badgeColor: 'bg-slate-100 text-slate-800 border-slate-300',
      status: 'normal',
    };
  }

  const target = new Date(
    parseInt(parts[0], 10),
    parseInt(parts[1], 10) - 1,
    parseInt(parts[2], 10)
  );
  target.setHours(0, 0, 0, 0);

  const diffTime = target.getTime() - now.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return {
      days: 0,
      text: 'Today',
      badgeColor: 'bg-emerald-600 text-white border-emerald-700',
      status: 'today',
    };
  }
  if (diffDays === 1) {
    return {
      days: 1,
      text: '1 day left',
      badgeColor: 'bg-teal-600 text-white border-teal-700',
      status: 'upcoming',
    };
  }
  if (diffDays > 1) {
    return {
      days: diffDays,
      text: `${diffDays} days left`,
      badgeColor: 'bg-[#087E80] text-white border-[#06696B]',
      status: 'upcoming',
    };
  }
  // Negative days -> Overdue
  const absDays = Math.abs(diffDays);
  return {
    days: diffDays,
    text: `${absDays} ${absDays === 1 ? 'day' : 'days'} overdue`,
    badgeColor: 'bg-rose-600 text-white border-rose-700',
    status: 'overdue',
  };
};

export const resolveLatestFollowUp = () => {
  if (typeof window === 'undefined') return null;
  try {
    const activeRaw = localStorage.getItem('clinic_active_follow_up');
    if (activeRaw) {
      const active = JSON.parse(activeRaw);
      if (active && active.followUpDate) {
        const daysInfo = calculateDaysLeft(active.followUpDate);
        return {
          ...active,
          daysLeft: daysInfo.days,
          daysLeftText: daysInfo.text,
          badgeColor: daysInfo.badgeColor,
          statusType: daysInfo.status,
        };
      }
    }

    const listRaw = localStorage.getItem('clinic_follow_ups');
    if (listRaw) {
      const list = JSON.parse(listRaw);
      if (Array.isArray(list) && list.length > 0) {
        const sorted = [...list].sort((a, b) => (a.followUpDate || '').localeCompare(b.followUpDate || ''));
        const upcoming =
          sorted.find((f) => {
            const info = calculateDaysLeft(f.followUpDate);
            return info.days >= 0 && f.status !== 'Cancelled' && f.status !== 'Completed';
          }) || sorted[0];

        if (upcoming && upcoming.followUpDate) {
          const daysInfo = calculateDaysLeft(upcoming.followUpDate);
          return {
            ...upcoming,
            daysLeft: daysInfo.days,
            daysLeftText: daysInfo.text,
            badgeColor: daysInfo.badgeColor,
            statusType: daysInfo.status,
          };
        }
      }
    }
  } catch (err) {
    console.warn('Error resolving latest follow up:', err);
  }
  return null;
};

const toWholeNumber = (value) => {
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? null : n;
};

export function normalizeAppointment(apt) {
  if (!apt) return null;
  const serial = apt.serial_no ?? apt.serialNo ?? 1;
  const token = apt.token || `#${serial}`;
  const startTime = apt.start_time ?? apt.startTime ?? '09:00 AM';
  const endTime = apt.end_time ?? apt.endTime ?? '09:30 AM';

  return {
    ...apt,
    id: apt.id,
    serialNo: serial,
    serial_no: serial,
    token: token,
    patientId: apt.patient_id ?? apt.patientId ?? null,
    patient_id: apt.patient_id ?? apt.patientId ?? null,
    patientName: apt.patient_name ?? apt.patientName ?? 'Walk-in Patient',
    patient_name: apt.patient_name ?? apt.patientName ?? 'Walk-in Patient',
    patientPhone: apt.patient_phone ?? apt.patientPhone ?? '',
    patient_phone: apt.patient_phone ?? apt.patientPhone ?? '',
    doctorId: apt.doctor_id ?? apt.doctorId ?? '',
    doctor_id: apt.doctor_id ?? apt.doctorId ?? '',
    doctorName: apt.doctor_name ?? apt.doctorName ?? '',
    doctor_name: apt.doctor_name ?? apt.doctorName ?? '',
    specialization: apt.specialization ?? 'General OPD',
    date: apt.date ? String(apt.date).slice(0, 10) : (apt.created_at ? String(apt.created_at).slice(0, 10) : ''),
    appointmentDate: apt.date ? String(apt.date).slice(0, 10) : (apt.created_at ? String(apt.created_at).slice(0, 10) : ''),
    startTime: startTime,
    start_time: startTime,
    endTime: endTime,
    end_time: endTime,
    startMinutes: apt.start_minutes ?? apt.startMinutes ?? 540,
    endMinutes: apt.end_minutes ?? apt.endMinutes ?? 570,
    status: apt.status || 'Scheduled',
    appointmentType: apt.appointment_type ?? apt.appointmentType ?? 'General Consultation',
    appointment_type: apt.appointment_type ?? apt.appointmentType ?? 'General Consultation',
    notes: apt.notes || '',
    bookedAt:
      apt.booked_at ||
      apt.bookedAt ||
      (apt.created_at
        ? new Date(apt.created_at).toLocaleString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : null),
    booked_at:
      apt.booked_at ||
      apt.bookedAt ||
      (apt.created_at
        ? new Date(apt.created_at).toLocaleString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : null),
    preferredTimeSlot:
      apt.preferred_time_slot ||
      apt.preferredTimeSlot ||
      startTime,
    preferred_time_slot:
      apt.preferred_time_slot ||
      apt.preferredTimeSlot ||
      startTime,
    createdAt: apt.created_at ?? apt.createdAt,
  };
}

export function toBackendPayload(apt) {
  const getActualNowTime = () =>
    new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  const preferredTime =
    apt.preferredTimeSlot ||
    apt.preferred_time_slot ||
    apt.startTime ||
    apt.start_time ||
    getActualNowTime();

  let startMinutes = 540;
  const sTime = preferredTime;
  const match = sTime.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (match) {
    let h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    const ampm = match[3].toUpperCase();
    if (ampm === 'PM' && h < 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
    startMinutes = h * 60 + m;
  }

  const todayStr = getLocalTodayDate();

  return {
    patient_name: apt.patientName || apt.patient_name || 'Patient',
    patient_phone: apt.patientPhone || apt.patient_phone || '',
    patient_id: apt.patientId || apt.patient_id || null,
    patient_dob: apt.patientDob || apt.patient_dob || apt.dob || null,
    patient_blood_group: apt.patientBloodGroup || apt.patient_blood_group || apt.bloodGroup || null,
    patient_gender: apt.patientGender || apt.patient_gender || apt.gender || null,
    patient_age: toWholeNumber(apt.patientAge ?? apt.patient_age ?? apt.age),
    patient_age_months: toWholeNumber(apt.patientAgeMonths ?? apt.patient_age_months),
    patient_email: apt.patientEmail || apt.patient_email || apt.email || null,
    patient_address: apt.patientAddress || apt.patient_address || apt.address || null,
    patient_allergies: apt.patientAllergies || apt.patient_allergies || apt.allergies || null,
    doctor_id: apt.doctorId || apt.doctor_id || undefined,
    doctor_name: apt.doctorName || apt.doctor_name || undefined,
    specialization: apt.specialization || 'General OPD',
    date: apt.date || todayStr,
    start_time: preferredTime,
    preferred_time_slot: preferredTime,
    end_time: apt.endTime || apt.end_time || '09:30 AM',
    start_minutes: startMinutes,
    end_minutes: startMinutes + 30,
    status: apt.status || 'Scheduled',
    appointment_type: apt.appointmentType || apt.appointment_type || 'General Consultation',
    notes: apt.notes || '',
    is_new_patient: Boolean(apt.isNewPatient ?? apt.is_new_patient),
    force_new_uhid: Boolean(apt.forceNewUhid ?? apt.force_new_uhid),
    booked_at:
      apt.bookedAt ||
      apt.booked_at ||
      new Date().toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
  };
}

export function formatApiErrorMessage(errData, fallbackMsg = 'Request failed.') {
  if (!errData) return fallbackMsg;
  if (typeof errData.detail === 'string') return errData.detail;
  if (Array.isArray(errData.detail)) {
    return errData.detail
      .map((item) => {
        if (typeof item === 'string') return item;
        const field = item.loc ? item.loc.filter((l) => l !== 'body').join('.') : '';
        const msg = item.msg || 'Invalid value';
        return field ? `${field}: ${msg}` : msg;
      })
      .join('; ');
  }
  if (errData.message && typeof errData.message === 'string') return errData.message;
  return fallbackMsg;
}

const apiInflightGets = new Map();
const apiPerformance = { requests: 0, responseBytes: 0, byEndpoint: {} };

function apiMetricEndpoint(endpoint) {
  return String(endpoint || '').split('?')[0]
    .replace(/\/(patients|appointments)\/[^/]+/gi, '/$1/:id')
    .replace(/\/doctors\/(?!me(?:\/|$))[^/]+/gi, '/doctors/:id')
    .replace(/\/billing\/(?!analytics(?:\/|$)|payments(?:\/|$)|services(?:\/|$))[^/]+/gi, '/billing/:id')
    .replace(/\/pharmacy\/medicines\/[^/]+/gi, '/pharmacy/medicines/:id');
}

function recordApiRequest(endpoint, response, startedAt) {
  const key = apiMetricEndpoint(endpoint);
  apiPerformance.requests += 1;
  const entry = apiPerformance.byEndpoint[key] || (apiPerformance.byEndpoint[key] = { requests: 0, responseBytes: 0, errors: 0, totalMs: 0 });
  entry.requests += 1;
  entry.totalMs += Date.now() - startedAt;
  if (!response.ok) entry.errors += 1;
  // Content-Length, when present, reflects the actual compressed transfer size.
  const contentLengthHeader = response.headers.get('content-length');
  const contentLength = Number(contentLengthHeader);
  if (contentLengthHeader !== null && Number.isFinite(contentLength) && contentLength >= 0) {
    entry.responseBytes += contentLength;
    apiPerformance.responseBytes += contentLength;
  } else {
    response.clone().arrayBuffer().then((body) => {
      entry.responseBytes += body.byteLength;
      apiPerformance.responseBytes += body.byteLength;
    }).catch(() => {});
  }
}

export function getApiPerformanceStats() {
  return JSON.parse(JSON.stringify(apiPerformance));
}

if (typeof window !== 'undefined') {
  window.__clinicApiPerformanceStats = getApiPerformanceStats;
}

export function resetApiPerformanceStats() {
  apiPerformance.requests = 0;
  apiPerformance.responseBytes = 0;
  apiPerformance.byEndpoint = {};
}

async function requestApiUnshared(endpoint, options = {}) {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  
  // Attach Authorization Bearer token from localStorage if present
  let authHeader = {};
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('arogya_access_token');
    if (token) {
      authHeader = { Authorization: `Bearer ${token}` };
    }
  }

  const baseBackend = getBaseApiUrl();
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname === '0.0.0.0');

  // Direct FastAPI is the default; the Vercel proxy and localhost fallback are opt-in by context.
  // Production API traffic should go straight to FastAPI. A Next.js rewrite
  // makes Vercel proxy every response and charges the same payload as origin
  // transfer. Keep it opt-in for deployments that explicitly need that proxy.
  const candidates = [`${baseBackend}${cleanEndpoint}`];
  if (process.env.NEXT_PUBLIC_USE_API_PROXY === 'true') {
    candidates.push(`/api/v1${cleanEndpoint}`);
  }
  if (isLocalhost) {
    candidates.push(`http://127.0.0.1:8000/api/v1${cleanEndpoint}`);
  }
  const urlsToTry = Array.from(new Set(candidates));

  const isStringBody = typeof options.body === 'string';
  const hasContentType = Object.keys(options.headers || {}).some(
    (k) => k.toLowerCase() === 'content-type'
  );
  const defaultHeaders = isStringBody && !hasContentType
    ? { 'Content-Type': 'application/json', 'Accept': 'application/json' }
    : {};

  const mergedHeaders = {
    ...defaultHeaders,
    ...authHeader,
    ...(typeof window !== 'undefined' ? { 'X-Client-Id': getApiClientId() } : {}),
    ...(options.headers || {}),
  };

  let lastError = null;
  let lastResponse = null;
  for (const url of urlsToTry) {
    try {
      const startedAt = Date.now();
      const controller = new AbortController();
      // Callers with legitimately slow endpoints pass `timeoutMs` (default 15s).
      const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs || 15000);
      // A caller's own signal (e.g. a newer search replaced this one) also aborts,
      // without disabling the timeout.
      const callerSignal = options.signal;
      const onCallerAbort = () => controller.abort();
      if (callerSignal) {
        if (callerSignal.aborted) controller.abort();
        else callerSignal.addEventListener('abort', onCallerAbort, { once: true });
      }
      let res;
      try {
        res = await fetch(url, {
          ...options,
          headers: mergedHeaders,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
        if (callerSignal) callerSignal.removeEventListener('abort', onCallerAbort);
      }
      recordApiRequest(endpoint, res, startedAt);
      lastResponse = res;

      // Handle 401 Unauthorized with silent refresh; if refresh fails, immediately log out user
      if (res.status === 401 && !options._isRetry && endpoint !== '/auth/login' && endpoint !== '/auth/refresh') {
        if (typeof window !== 'undefined') {
          const refreshToken = localStorage.getItem('arogya_refresh_token');
          let refreshSuccessful = false;
          if (refreshToken) {
            try {
              const refreshRes = await fetch(`${baseBackend}/auth/refresh`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refresh_token: refreshToken }),
              });
              if (refreshRes.ok) {
                const refreshed = await refreshRes.json();
                localStorage.setItem('arogya_access_token', refreshed.access_token);
                refreshSuccessful = true;
                return await requestApi(endpoint, {
                  ...options,
                  _isRetry: true,
                  headers: {
                    ...(options.headers || {}),
                    Authorization: `Bearer ${refreshed.access_token}`,
                  },
                });
              }
            } catch (_) {}
          }

          if (!refreshSuccessful) {
            // Immediate logout on auth failure: clear tokens and redirect to login
            localStorage.removeItem('arogya_access_token');
            localStorage.removeItem('arogya_refresh_token');
            localStorage.removeItem('arogya_user');
            if (window.location.pathname !== '/login') {
              window.location.href = '/login';
            }
          }
        }
      }

      // Check for Vercel 404 rewrite failure: {"error":{"code":"404","message":"The page could not be found"}}
      if (res.status === 404) {
        try {
          const clonedRes = res.clone();
          const bodyText = await clonedRes.text();
          if (bodyText.includes('"The page could not be found"') || bodyText.includes('page could not be found')) {
            console.warn(`Rewrite/proxy returned Vercel 404 for ${url}, trying fallback...`);
            continue;
          }
        } catch (_) {}
      }

      if (res.ok || res.status < 500) {
        return res;
      }
    } catch (err) {
      // Cancelled by the caller: stop here instead of trying the next URL.
      if (options.signal?.aborted) throw err;
      lastError = err;
    }
  }

  if (lastResponse) {
    return lastResponse;
  }

  throw lastError || new Error(`Failed to connect to API on ${endpoint}`);
}

/** True for the error thrown when a request is cancelled (AbortController). */
export function isAbortError(err) {
  return err?.name === 'AbortError';
}

/** Resolve with `promise`, or reject with an AbortError as soon as `signal` aborts. */
function raceAbort(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(new DOMException('Request cancelled', 'AbortError'));
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Request cancelled', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (v) => { signal.removeEventListener('abort', onAbort); resolve(v); },
      (e) => { signal.removeEventListener('abort', onAbort); reject(e); }
    );
  });
}

// Identifies this browser tab to the server, so the `data_changed` event the server
// broadcasts for our own write can be recognised (we already refreshed locally).
let apiClientId = null;
export function getApiClientId() {
  if (!apiClientId) {
    apiClientId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  return apiClientId;
}

// Sections whose writes never change clinic data shown elsewhere (mirrors the backend).
const NON_DATA_WRITE_SECTIONS = new Set(['auth', 'realtime']);

/**
 * Called after every successful write. Drops all cached reads in this tab and tells
 * this tab, other tabs, and the AppContext to refetch from the database.
 */
function notifyDataChanged(endpoint) {
  if (typeof window === 'undefined') return;
  const path = String(endpoint || '').split('?')[0];
  const resource = path.replace(/^\/+/, '').split('/')[0] || 'unknown';
  invalidateClientCacheForResource(resource);
  try {
    const { broadcastLocalRealtimeEvent } = require('./realtime');
    broadcastLocalRealtimeEvent('data_changed', { resource });
  } catch (_) {}
}

async function requestApi(endpoint, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  if (method !== 'GET') {
    const res = await requestApiUnshared(endpoint, options);
    const section = String(endpoint || '').replace(/^\/+/, '').split(/[/?]/)[0];
    if (
      res.ok &&
      !NON_DATA_WRITE_SECTIONS.has(section) &&
      !String(endpoint).includes('preview_only=true')
    ) {
      notifyDataChanged(endpoint);
    }
    return res;
  }

  const token = typeof window !== 'undefined' ? localStorage.getItem('arogya_access_token') || '' : '';
  const key = `${token}:${endpoint}:${JSON.stringify(options.headers || {})}`;
  // Identical GETs share one network request. A caller's `signal` only cancels that
  // caller's wait; the shared request keeps going for everyone else.
  const { signal, ...sharedOptions } = options;
  const pending = apiInflightGets.get(key);
  if (pending) return (await raceAbort(pending, signal)).clone();

  const epochAtStart = clientCacheEpoch;
  const request = requestApiUnshared(endpoint, sharedOptions);
  apiInflightGets.set(key, request);
  let res;
  try {
    res = (await raceAbort(request, signal)).clone();
  } finally {
    if (apiInflightGets.get(key) === request) apiInflightGets.delete(key);
  }
  // Data changed while this read was in flight: its answer may predate the change and
  // would otherwise be cached as current. Read once more so the cache gets fresh data.
  if (epochAtStart !== clientCacheEpoch && !options._epochRetry) {
    return requestApi(endpoint, { ...options, _epochRetry: true });
  }
  return res;
}

/**
 * `strict` mode for list fetchers: callers that must not mistake a failed request
 * for "no data" (the persisted dashboard cache) get an exception instead of [].
 * 403 still means "this role has no access", which is a legitimate empty result.
 */
function strictFailure(res, strict, label) {
  if (strict && res.status !== 403) {
    throw new Error(`${label} failed: HTTP ${res.status}`);
  }
}

// ==========================================
// CLIENT-SIDE IN-MEMORY SWR CACHE
// ==========================================
const clientCache = new Map();
const DEFAULT_CLIENT_TTL = 30000; // 30 seconds
// Incremented on every invalidation; lets in-flight reads detect that they may be outdated.
let clientCacheEpoch = 0;

function scopedCacheKey(key) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('arogya_access_token') || 'anonymous' : 'server';
  return `${token}|${key}`;
}

export function getCachedData(key) {
  const entry = clientCache.get(scopedCacheKey(key));
  if (!entry) return null;
  if (Date.now() > entry.expiry) {
    clientCache.delete(scopedCacheKey(key));
    return null;
  }
  return entry.data;
}

export function setCachedData(key, data, ttlMs = DEFAULT_CLIENT_TTL) {
  clientCache.set(scopedCacheKey(key), {
    data,
    expiry: Date.now() + ttlMs,
  });
}

export function invalidateClientCache(prefix = '') {
  clientCacheEpoch += 1;
  // Requests already in flight may predate the change; don't let new callers join them.
  apiInflightGets.clear();
  if (!prefix) {
    clientCache.clear();
    return;
  }
  for (const key of Array.from(clientCache.keys())) {
    const logicalKey = key.slice(key.indexOf('|') + 1);
    if (logicalKey.startsWith(prefix)) {
      clientCache.delete(key);
    }
  }
}

// Which cached reads (key prefixes) a write under each API section can change: the
// browser copy of WRITE_INVALIDATES in backend/app/core/cache.py, keep the two in step.
// Reports and dashboard figures depend on everything. A section not listed here, a
// reconnect ('*') or an unknown one clears the whole cache, which is always safe.
const PHARMACY_READS = ['medicines', 'stock-movements', 'dispensing-history', 'pharmacy', 'inventory'];
const BILLING_READS = ['invoices', 'billing', 'invoice_layout_settings'];
const WRITE_INVALIDATES_CLIENT = {
  appointments: ['appointments', 'patients', 'consultations'],
  consultations: ['appointments', 'patients', 'consultations'],
  billing: [...BILLING_READS, 'patients', ...PHARMACY_READS, 'appointments'],
  invoices: [...BILLING_READS, 'patients', ...PHARMACY_READS, 'appointments'],
  pharmacy: [...PHARMACY_READS, ...BILLING_READS, 'patients'],
  doctors: ['doctors', 'users', 'appointments'],
  users: ['users', 'roles', 'doctors'],
  services: ['services'],
  'lab-tests': ['lab-tests'],
};

/** The cache prefixes a write under `resource` affects, or null for "everything". */
export function cachePrefixesForResource(resource) {
  const prefixes = WRITE_INVALIDATES_CLIENT[resource];
  return prefixes ? [...prefixes, 'dashboard', 'reports'] : null;
}

/** Drop only the cached reads a write under `resource` (an API section) can change. */
export function invalidateClientCacheForResource(resource) {
  const prefixes = cachePrefixesForResource(resource);
  if (!prefixes) {
    invalidateClientCache();
    return;
  }
  prefixes.forEach((prefix) => invalidateClientCache(prefix));
}

function invalidateInventoryQueries() {
  invalidateClientCache('medicines:');
  invalidateClientCache('stock-movements:');
  invalidateClientCache('dispensing-history:');
  invalidateClientCache('dashboard:');
  invalidateClientCache('pharmacy:');
  invalidateClientCache('inventory:');
}

/**
 * Fetch all appointments from the PostgreSQL database
 */
export async function getAppointmentById(appointmentId) {
  const res = await requestApi(`/appointments/${encodeURIComponent(appointmentId)}`);
  if (!res.ok) throw new Error(`Could not load the appointment (HTTP ${res.status}).`);
  return normalizeAppointment(await res.json());
}

export async function getAppointments(filters = {}, options = {}) {
  const bypass = options.bypassCache || filters.bypassCache || filters._bypassCache;
  const cacheFilters = { ...filters };
  delete cacheFilters.bypassCache;
  delete cacheFilters._bypassCache;

  const cacheKey = `appointments:${JSON.stringify(cacheFilters)}`;
  if (!bypass) {
    const cached = getCachedData(cacheKey);
    if (cached) return cached;
  }

  try {
    const params = new URLSearchParams();
    if (filters.date) params.append('date', filters.date);
    if (filters.doctor_id) params.append('doctor_id', filters.doctor_id);
    if (filters.status && filters.status !== 'All') params.append('status', filters.status);
    if (filters.search) params.append('search', filters.search);
    if (filters.limit) params.append('limit', String(filters.limit));
    if (filters.offset) params.append('offset', String(filters.offset));

    const queryString = params.toString() ? `?${params.toString()}` : '';
    const res = await requestApi(`/appointments/${queryString}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!res.ok) {
      strictFailure(res, options.strict, 'Appointments');
      console.error(`Failed to fetch appointments: ${res.status} ${res.statusText}`);
      return [];
    }

    const data = await res.json();
    const normalized = Array.isArray(data) ? data.map(normalizeAppointment) : [];
    setCachedData(cacheKey, normalized, 30000);
    return normalized;
  } catch (error) {
    if (options.strict) throw error;
    console.error('Network error fetching appointments:', error);
    return [];
  }
}

/**
 * Create and persist a new appointment permanently into PostgreSQL database
 */
export async function createAppointment(appointmentData) {
  try {
    const payload = toBackendPayload(appointmentData);
    const res = await requestApi('/appointments/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      let errorMsg = `Server returned ${res.status}`;
      try {
        const errJson = JSON.parse(errText);
        errorMsg = formatApiErrorMessage(errJson, errorMsg);
      } catch (_) {
        if (errText) errorMsg += `: ${errText}`;
      }
      console.error(`Failed to create appointment in database: ${res.status}`, errText);
      throw new Error(errorMsg);
    }

    const saved = await res.json();
    invalidateClientCache('appointments');
    invalidateClientCache('dashboard');
    invalidateClientCache('patients');
    const normalized = normalizeAppointment(saved);
    if (typeof window !== 'undefined') {
      try {
        const { broadcastLocalRealtimeEvent } = require('./realtime');
        broadcastLocalRealtimeEvent('appointment_created', normalized);
      } catch (_) {}
    }
    return normalized;
  } catch (error) {
    console.error('Error in createAppointment:', error);
    throw error;
  }
}

/**
 * Update an appointment in PostgreSQL database
 */
export async function updateAppointment(appointmentId, updates) {
  try {
    const backendUpdates = {};
    if (updates.status !== undefined) backendUpdates.status = updates.status;
    if (updates.date !== undefined) backendUpdates.date = updates.date;
    if (updates.startTime !== undefined || updates.start_time !== undefined) {
      backendUpdates.start_time = updates.startTime || updates.start_time;
    }
    if (updates.endTime !== undefined || updates.end_time !== undefined) {
      backendUpdates.end_time = updates.endTime || updates.end_time;
    }
    if (updates.doctorId !== undefined || updates.doctor_id !== undefined) {
      backendUpdates.doctor_id = updates.doctorId || updates.doctor_id;
    }
    if (updates.doctorName !== undefined || updates.doctor_name !== undefined) {
      backendUpdates.doctor_name = updates.doctorName || updates.doctor_name;
    }
    if (updates.notes !== undefined) backendUpdates.notes = updates.notes;
    if (updates.patientId !== undefined || updates.patient_id !== undefined) {
      backendUpdates.patient_id = updates.patientId || updates.patient_id;
    }
    if (updates.patientName !== undefined || updates.patient_name !== undefined) {
      backendUpdates.patient_name = updates.patientName || updates.patient_name;
    }
    if (updates.patientPhone !== undefined || updates.patient_phone !== undefined) {
      backendUpdates.patient_phone = updates.patientPhone || updates.patient_phone;
    }
    if (updates.patientGender !== undefined || updates.patient_gender !== undefined) {
      backendUpdates.patient_gender = updates.patientGender || updates.patient_gender;
    }
    if (updates.patientAge !== undefined || updates.patient_age !== undefined) {
      backendUpdates.patient_age = updates.patientAge ?? updates.patient_age;
    }
    // null clears an age recorded in months (the new age is in years).
    if (updates.patientAgeMonths !== undefined || updates.patient_age_months !== undefined) {
      backendUpdates.patient_age_months = toWholeNumber(updates.patientAgeMonths ?? updates.patient_age_months);
    }
    // Patient details kept on the patient record (edited from the appointment Edit dialog).
    if (updates.patientEmail !== undefined) backendUpdates.patient_email = updates.patientEmail;
    if (updates.patientAddress !== undefined) backendUpdates.patient_address = updates.patientAddress;
    // Why the appointment was edited; saved in its audit history.
    if (updates.editReason) backendUpdates.edit_reason = updates.editReason;

    const res = await requestApi(`/appointments/${appointmentId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(backendUpdates),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`Failed to update appointment: ${res.status}`, errText);
      let detail = '';
      try {
        const parsed = JSON.parse(errText);
        detail = typeof parsed?.detail === 'string' ? parsed.detail : '';
      } catch (_) {}
      const err = new Error(detail || `Server returned ${res.status}: ${errText}`);
      err.status = res.status;
      throw err;
    }

    const updated = await res.json();
    invalidateClientCache('appointments');
    invalidateClientCache('dashboard');
    const normalized = normalizeAppointment(updated);
    if (typeof window !== 'undefined') {
      try {
        const { broadcastLocalRealtimeEvent } = require('./realtime');
        broadcastLocalRealtimeEvent('appointment_updated', normalized);
      } catch (_) {}
    }
    return normalized;
  } catch (error) {
    console.error('Error in updateAppointment:', error);
    throw error;
  }
}

/**
 * Delete / remove an appointment from PostgreSQL database
 */
export async function deleteAppointment(appointmentId) {
  try {
    const res = await requestApi(`/appointments/${appointmentId}`, {
      method: 'DELETE',
    });

    if (!res.ok && res.status !== 404) {
      console.error(`Failed to delete appointment: ${res.status}`);
      throw new Error(`Server returned ${res.status}`);
    }

    invalidateClientCache('appointments');
    invalidateClientCache('dashboard');
    if (typeof window !== 'undefined') {
      try {
        const { broadcastLocalRealtimeEvent } = require('./realtime');
        broadcastLocalRealtimeEvent('appointment_deleted', { id: appointmentId });
      } catch (_) {}
    }
    return true;
  } catch (error) {
    console.error('Error in deleteAppointment:', error);
    throw error;
  }
}

/**
 * Doctor helpers & API
 */
export function normalizeDoctor(doc) {
  if (!doc) return null;
  const daySlots = doc.day_slots || doc.daySlots || doc.slot1?.day_slots || null;
  return {
    ...doc,
    id: doc.id,
    name: doc.name,
    specialization: doc.specialization,
    avatar: doc.avatar || 'DR',
    avatarBg: doc.avatar_bg || doc.avatarBg || 'bg-teal-600',
    profile_photo: doc.profile_photo || doc.avatar_url || '',
    profilePhoto: doc.profile_photo || doc.avatar_url || '',
    letterhead_image: doc.letterhead_image || doc.letterheadImage || '',
    letterheadImage: doc.letterhead_image || doc.letterheadImage || '',
    gender: doc.gender || 'Male',
    dob: doc.dob || '',
    address: doc.address || '',
    emergency_contact: doc.emergency_contact || doc.emergencyContact || '',
    emergencyContact: doc.emergency_contact || doc.emergencyContact || '',
    qualifications: doc.qualifications || 'MBBS, MD',
    degrees: Array.isArray(doc.degrees) ? doc.degrees : [],
    experience_years: doc.experience_years || doc.experience || '8 yrs',
    experienceYears: doc.experience_years || doc.experience || '8 yrs',
    experience: doc.experience_years || doc.experience || '8 yrs',
    registration_number: doc.registration_number || doc.registrationNumber || 'DMC-12345',
    registrationNumber: doc.registration_number || doc.registrationNumber || 'DMC-12345',
    medical_council: doc.medical_council || doc.medicalCouncil || 'Medical Council of India',
    medicalCouncil: doc.medical_council || doc.medicalCouncil || 'Medical Council of India',
    languages: Array.isArray(doc.languages) ? doc.languages : ['English', 'Hindi'],
    bio: doc.bio || '',
    clinical_expertise: Array.isArray(doc.clinical_expertise) ? doc.clinical_expertise : [],
    clinicalExpertise: Array.isArray(doc.clinical_expertise) ? doc.clinical_expertise : [],
    areas_of_interest: Array.isArray(doc.areas_of_interest) ? doc.areas_of_interest : [],
    areasOfInterest: Array.isArray(doc.areas_of_interest) ? doc.areas_of_interest : [],
    procedures_offered: Array.isArray(doc.procedures_offered) ? doc.procedures_offered : [],
    proceduresOffered: Array.isArray(doc.procedures_offered) ? doc.procedures_offered : [],
    services_offered: Array.isArray(doc.services_offered) ? doc.services_offered : [],
    servicesOffered: Array.isArray(doc.services_offered) ? doc.services_offered : [],
    department: doc.department || 'General OPD',
    consultation_duration: doc.consultation_duration || doc.consultationDuration || 15,
    consultationDuration: doc.consultation_duration || doc.consultationDuration || 15,
    opd_guidelines: doc.opd_guidelines || '',
    patient_instructions: doc.patient_instructions || '',
    follow_up_instructions: doc.follow_up_instructions || '',
    quick_complaints: Array.isArray(doc.quick_complaints)
      ? doc.quick_complaints
      : typeof doc.quick_complaints === 'string'
      ? (() => { try { return JSON.parse(doc.quick_complaints); } catch (e) { return []; } })()
      : [],
    quick_advice: Array.isArray(doc.quick_advice)
      ? doc.quick_advice
      : typeof doc.quick_advice === 'string'
      ? (() => { try { return JSON.parse(doc.quick_advice); } catch (e) { return []; } })()
      : [],
    documents: Array.isArray(doc.documents) ? doc.documents : [],
    leaves: Array.isArray(doc.leaves) ? doc.leaves : [],
    special_availability: doc.special_availability || {},
    available: doc.available ?? true,
    status: doc.status || 'Active',
    room: doc.room || 'OPD-101',
    phone: doc.phone || '+91 98765 43210',
    email: doc.email || '',
    workingDays: doc.working_days || doc.workingDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    slot1: doc.slot1 || { name: 'Morning OPD', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 },
    slot2: doc.slot2 || { name: 'Evening OPD', startTime: '04:00 PM', endTime: '08:00 PM', maxCapacity: 10 },
    daySlots: daySlots,
    day_slots: daySlots,
    consultationFee: doc.consultationFee || doc.consultation_fee || '₹700',
    consultation_fee: doc.consultationFee || doc.consultation_fee || '₹700',
  };
}

export async function getDoctors(options = {}) {
  const cacheKey = 'doctors:list';
  if (!options?.bypassCache) {
    const cached = getCachedData(cacheKey);
    if (cached) return cached;
  }

  try {
    const res = await requestApi('/doctors/', {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    });
    if (!res.ok) {
      strictFailure(res, options?.strict, 'Doctors');
      return [];
    }
    const data = await res.json();
    const result = Array.isArray(data) ? data.map(normalizeDoctor) : [];
    setCachedData(cacheKey, result, 60000);
    return result;
  } catch (err) {
    if (options?.strict) throw err;
    console.error('Error fetching doctors:', err);
    return [];
  }
}

export async function getDoctorById(doctorId, options = {}) {
  try {
    if (!doctorId) return null;
    const res = await requestApi(`/doctors/${doctorId}`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return normalizeDoctor(data);
  } catch (err) {
    console.error(`Error fetching doctor by id ${doctorId}:`, err);
    return null;
  }
}

export async function getDoctorAvailability(doctorId) {
  try {
    if (!doctorId) return null;
    const res = await requestApi(`/doctors/${doctorId}/availability`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error(`Error fetching doctor availability ${doctorId}:`, err);
    return null;
  }
}

export function normalizePatient(p) {
  if (!p) return null;
  const rawMobile = p.mobile || p.phone || '';
  const phone = p.formatted_mobile || rawMobile;
  const vitals = typeof p.vitals === 'object' && p.vitals !== null ? p.vitals : {};
  const weight = p.weight || vitals.weight || '';
  return {
    ...p,
    id: p.id,
    patientId: p.id,
    name: p.name,
    client: p.name,
    patientName: p.name,
    phone: phone,
    patientPhone: phone,
    mobile: rawMobile,
    formattedMobile: phone,
    formatted_mobile: phone,
    dob: p.dob || '',
    weight: weight,
    gender: p.gender || 'Unknown',
    age: p.age ?? 30,
    ageMonths: p.age_months ?? p.ageMonths ?? null,
    bloodGroup: p.blood_group || p.bloodGroup || 'O+',
    blood_group: p.blood_group || p.bloodGroup || 'O+',
    doctor: p.doctor || '',
    type: p.type || 'General OPD',
    department: p.type || 'General OPD',
    diagnosis: p.diagnosis || '',
    allergies: p.allergies || '',
    vitals: { ...vitals, weight: weight },
    notes: p.notes || '',
    email: p.email || '',
    address: p.address || '',
    avatar: p.avatar,
    avatarBg: p.avatar_bg || p.avatarBg || 'bg-teal-600',
  };
}

export async function getPatients(param = '') {
  let searchStr = '';
  let limit = 100;
  let offset = 0;
  const bypass = Boolean(param && typeof param === 'object' && param.bypassCache);
  const strict = Boolean(param && typeof param === 'object' && param.strict);
  // Optional AbortSignal: a newer search cancels the older one.
  const signal = param && typeof param === 'object' ? param.signal : undefined;
  if (typeof param === 'string') {
    searchStr = param.trim();
  } else if (param && typeof param === 'object') {
    searchStr = (param.search || '').trim();
    if (param.limit) limit = param.limit;
    if (param.offset) offset = param.offset;
  }

  const cacheKey = `patients:${searchStr}:${limit}:${offset}`;
  const cached = bypass ? null : getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const sp = new URLSearchParams();
    if (searchStr) sp.set('search', searchStr);
    sp.set('limit', String(limit));
    if (offset) sp.set('offset', String(offset));
    const qs = sp.toString() ? `?${sp.toString()}` : '';

    const res = await requestApi(`/patients/${qs}`, signal ? { signal } : {});
    if (!res.ok) {
      strictFailure(res, strict, 'Patients');
      return [];
    }
    const data = await res.json();
    const result = Array.isArray(data) ? data.map(normalizePatient) : [];
    if (!bypass) setCachedData(cacheKey, result, 15000);
    return result;
  } catch (err) {
    if (strict || isAbortError(err)) throw err;
    console.error('Error fetching patients:', err);
    return [];
  }
}

/**
 * One page of the patient registry, searched and paged on the server.
 * Returns { items, total }. `total` is the number of patients matching `search`.
 * Throws on failure (and on cancellation, see isAbortError) so the screen can show it.
 */
export async function getPatientsPage({ search = '', limit = 50, offset = 0, signal } = {}) {
  const sp = new URLSearchParams();
  const q = String(search || '').trim();
  if (q) sp.set('search', q);
  sp.set('limit', String(limit));
  if (offset) sp.set('offset', String(offset));
  sp.set('with_total', 'true');
  const res = await requestApi(`/patients/?${sp.toString()}`, signal ? { signal } : {});
  if (!res.ok) throw new Error(`Couldn't load patients (HTTP ${res.status})`);
  const data = await res.json();
  const items = Array.isArray(data) ? data.map(normalizePatient) : [];
  const header = Number(res.headers.get('X-Total-Count'));
  return { items, total: Number.isFinite(header) && res.headers.has('X-Total-Count') ? header : offset + items.length };
}

export async function getPatient(patientId) {
  try {
    const res = await requestApi(`/patients/${encodeURIComponent(patientId)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return normalizePatient(data);
  } catch (err) {
    console.error(`Error fetching patient ${patientId}:`, err);
    return null;
  }
}

/** Profile, appointments and consultations of one patient, in one request. */
export async function getPatientRecord(patientId) {
  const res = await requestApi(`/patients/${encodeURIComponent(patientId)}/record`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Could not load the patient record (HTTP ${res.status}).`);
  }
  const data = await res.json();
  return {
    // The raw row: normalizePatient() fills placeholder age, gender and blood group,
    // which a medical record must not show.
    patient: data.patient,
    appointments: (data.appointments || []).map(normalizeAppointment),
    consultations: data.consultations || [],
    clinicalAccess: Boolean(data.clinical_access),
  };
}

export async function createPatient(patientData) {
  try {
    const rawMobile = patientData.mobile ? patientData.mobile.replace(/[^0-9]/g, '').slice(-10) : '';
    const weightVal = patientData.weight || (patientData.vitals && patientData.vitals.weight) || null;
    const vitalsObj = patientData.vitals ? { ...patientData.vitals } : {};
    if (weightVal) vitalsObj.weight = weightVal;

    const payload = {
      id: patientData.id || undefined,
      name: patientData.name || patientData.client,
      mobile: rawMobile || patientData.mobile,
      age: patientData.age ? parseInt(patientData.age, 10) : null,
      age_months: patientData.ageMonths ?? undefined,
      dob: patientData.dob || null,
      weight: weightVal,
      gender: patientData.gender || null,
      blood_group: patientData.bloodGroup || patientData.blood_group || null,
      type: patientData.type || patientData.department || 'General OPD',
      email: patientData.email || null,
      address: patientData.address || null,
      doctor: patientData.doctor || null,
      diagnosis: patientData.diagnosis || null,
      allergies: patientData.allergies || null,
      vitals: vitalsObj,
      notes: patientData.notes || null,
    };
    const res = await requestApi('/patients/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    invalidateClientCache('patients');
    invalidateClientCache('dashboard');
    return normalizePatient(data);
  } catch (err) {
    console.error('Error creating patient:', err);
    throw err;
  }
}

export async function updatePatient(patientId, patientData) {
  try {
    const rawMobile = patientData.mobile ? patientData.mobile.replace(/[^0-9]/g, '').slice(-10) : undefined;
    const weightVal = patientData.weight || (patientData.vitals && patientData.vitals.weight) || undefined;
    const vitalsObj = patientData.vitals ? { ...patientData.vitals } : {};
    if (weightVal) {
      vitalsObj.weight = weightVal;
    }

    const payload = {
      name: patientData.name || patientData.client,
      mobile: rawMobile,
      age: patientData.age ? parseInt(patientData.age, 10) : undefined,
      dob: patientData.dob || undefined,
      weight: weightVal,
      gender: patientData.gender || undefined,
      blood_group: patientData.bloodGroup || patientData.blood_group || undefined,
      type: patientData.type || patientData.department || undefined,
      email: patientData.email || undefined,
      address: patientData.address || undefined,
      doctor: patientData.doctor || undefined,
      diagnosis: patientData.diagnosis || undefined,
      allergies: patientData.allergies || undefined,
      vitals: Object.keys(vitalsObj).length > 0 ? vitalsObj : undefined,
      notes: patientData.notes || undefined,
    };

    // Remove undefined keys
    Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);

    const res = await requestApi(`/patients/${encodeURIComponent(patientId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    invalidateClientCache('patients');
    invalidateClientCache('dashboard');
    return normalizePatient(data);
  } catch (err) {
    console.error(`Error updating patient ${patientId}:`, err);
    throw err;
  }
}

export async function deletePatient(patientId) {
  try {
    const res = await requestApi(`/patients/${encodeURIComponent(patientId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.detail || `HTTP ${res.status}`);
    }
    invalidateClientCache('patients');
    invalidateClientCache('dashboard');
    invalidateClientCache('appointments');
    invalidateClientCache('consultations');
    return await res.json();
  } catch (err) {
    console.error('Error deleting patient:', err);
    throw err;
  }
}


export async function createDoctor(doctorData) {
  try {
    const payload = {
      name: doctorData.name,
      specialization: doctorData.specialization,
      avatar: doctorData.avatar || 'DR',
      avatar_bg: doctorData.avatarBg || doctorData.avatar_bg || 'bg-teal-600',
      available: doctorData.status === 'Active',
      status: doctorData.status || 'Active',
      room: doctorData.room || 'OPD-101',
      phone: doctorData.phone || '+91 98765 43210',
      email: doctorData.email || '',
      working_days: doctorData.workingDays || doctorData.working_days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      slot1: doctorData.slot1,
      slot2: doctorData.slot2,
      day_slots: doctorData.daySlots || doctorData.day_slots,
      consultation_fee: doctorData.consultationFee || doctorData.consultation_fee || '₹700',
    };
    if (doctorData.id) payload.id = doctorData.id;

    const res = await requestApi('/doctors/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Server returned ${res.status}: ${errText}`);
    }

    const saved = await res.json();
    invalidateClientCache('doctors');
    invalidateClientCache('dashboard');
    return normalizeDoctor(saved);
  } catch (err) {
    console.error('Error creating doctor:', err);
    throw err;
  }
}

export async function updateDoctor(doctorId, doctorData) {
  try {
    const isAvail =
      doctorData.available !== undefined
        ? Boolean(doctorData.available)
        : doctorData.status === 'Active' || doctorData.status === 'Available';

    const payload = {
      ...doctorData,
      name: doctorData.name,
      specialization: doctorData.specialization,
      status: doctorData.status || (isAvail ? 'Available' : 'On Leave'),
      available: isAvail,
      room: doctorData.room,
      phone: doctorData.phone,
      email: doctorData.email,
      working_days: doctorData.workingDays || doctorData.working_days,
      slot1: doctorData.slot1,
      slot2: doctorData.slot2,
      day_slots: doctorData.daySlots || doctorData.day_slots,
      consultation_fee: doctorData.consultationFee || doctorData.consultation_fee,
    };
    if (doctorData.quick_complaints !== undefined) {
      payload.quick_complaints = doctorData.quick_complaints;
    }
    if (doctorData.quick_advice !== undefined) {
      payload.quick_advice = doctorData.quick_advice;
    }

    const res = await requestApi(`/doctors/${doctorId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Server returned ${res.status}: ${errText}`);
    }

    const updated = await res.json();
    invalidateClientCache('doctors');
    invalidateClientCache('dashboard');
    const normalized = normalizeDoctor(updated);
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('clinic:doctor_updated', { detail: normalized }));
      } catch (_) {}
    }
    return normalized;
  } catch (err) {
    console.error('Error updating doctor:', err);
    throw err;
  }
}

export async function updateDoctorStatus(doctorId, status, available) {
  try {
    const isAvail =
      available !== undefined
        ? Boolean(available)
        : status === 'Active' || status === 'Available';

    const res = await requestApi(`/doctors/${doctorId}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({ status, available: isAvail }),
    });

    if (!res.ok) {
      // Fallback to updateDoctor
      return await updateDoctor(doctorId, { status, available: isAvail });
    }

    const updated = await res.json();
    invalidateClientCache('doctors');
    invalidateClientCache('dashboard');
    const normalized = normalizeDoctor(updated);
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('clinic:doctor_updated', { detail: normalized }));
      } catch (_) {}
    }
    return normalized;
  } catch (err) {
    console.error(`Error updating doctor status ${doctorId}:`, err);
    throw err;
  }
}

export async function deleteDoctor(doctorId) {
  try {
    const res = await requestApi(`/doctors/${doctorId}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch (err) {
    console.error('Error deleting doctor:', err);
    throw err;
  }
}

export async function getDoctorProfileHistory(doctorId) {
  try {
    const res = await requestApi(`/doctors/${doctorId}/history`);
    if (!res.ok) return [];
    return await res.json();
  } catch (err) {
    console.error('Error fetching doctor profile history:', err);
    return [];
  }
}

export async function uploadDoctorPhoto(doctorId, photo) {
  try {
    const res = await requestApi(`/doctors/${doctorId}/upload-photo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({ photo }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(formatApiErrorMessage(errData, 'Failed to upload photo'));
    }
    const updated = await res.json();
    invalidateClientCache('doctors');
    invalidateClientCache('dashboard');
    const normalized = normalizeDoctor(updated);
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('clinic:doctor_updated', { detail: normalized }));
      } catch (_) {}
    }
    return normalized;
  } catch (err) {
    console.error('Error uploading doctor photo:', err);
    throw err;
  }
}

export async function uploadDoctorLetterhead(doctorId, letterhead) {
  try {
    const res = await requestApi(`/doctors/${doctorId}/upload-letterhead`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({ letterhead }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(formatApiErrorMessage(errData, 'Failed to upload letterhead image'));
    }
    const updated = await res.json();
    invalidateClientCache('doctors');
    invalidateClientCache('dashboard');
    const normalized = normalizeDoctor(updated);
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('clinic:doctor_updated', { detail: normalized }));
      } catch (_) {}
    }
    return normalized;
  } catch (err) {
    console.error('Error uploading doctor letterhead:', err);
    throw err;
  }
}

export async function removeDoctorLetterhead(doctorId) {
  try {
    const res = await requestApi(`/doctors/${doctorId}/letterhead`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(formatApiErrorMessage(errData, 'Failed to remove custom letterhead'));
    }
    const updated = await res.json();
    invalidateClientCache('doctors');
    invalidateClientCache('dashboard');
    const normalized = normalizeDoctor(updated);
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('clinic:doctor_updated', { detail: normalized }));
      } catch (_) {}
    }
    return normalized;
  } catch (err) {
    console.error('Error removing doctor letterhead:', err);
    throw err;
  }
}

export async function addDoctorDocument(doctorId, docData) {
  try {
    const res = await requestApi(`/doctors/${doctorId}/documents`, {
      method: 'POST',
      body: JSON.stringify(docData),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Failed to add document');
    }
    const updated = await res.json();
    invalidateClientCache('doctors');
    return normalizeDoctor(updated);
  } catch (err) {
    console.error('Error adding doctor document:', err);
    throw err;
  }
}

export async function setDoctorAccountStatus(doctorId, status) {
  try {
    const res = await requestApi(`/doctors/${doctorId}/account-status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Failed to update account status');
    }
    const updated = await res.json();
    invalidateClientCache('doctors');
    invalidateClientCache('users');
    invalidateClientCache('dashboard');
    return normalizeDoctor(updated);
  } catch (err) {
    console.error('Error updating doctor account status:', err);
    throw err;
  }
}

// ==========================================
// PHARMACY & INVENTORY SERVICES
// ==========================================

export function normalizeMedicine(m) {
  if (!m) return null;
  const stockQty = m.stock_qty ?? m.stockQuantity ?? 0;
  const freeQty = m.free_qty ?? m.freeQuantity ?? 0;
  const reorder = m.min_stock_level ?? m.reorder_level ?? m.reorderLevel ?? m.minimumStock ?? 20;
  let status = m.status;
  if (!status) {
    if (stockQty <= 0) status = 'Out of Stock';
    else if (stockQty <= reorder) status = 'Low Stock';
    else status = 'In Stock';
  }

  return {
    ...m,
    id: m.id,
    name: m.name,
    genericName: m.generic_name || m.genericName || '',
    brandName: m.name,
    category: m.category || 'General',
    itemCode: m.item_code || m.itemCode || '',
    hsnCode: m.hsn_code || m.hsnCode || '',
    dosageForm: m.dosage_form || m.dosageForm || 'Tablet',
    strength: m.strength || '',
    packSize: m.pack_size ?? m.packSize ?? 10,
    stockQuantity: stockQty,
    stock_qty: stockQty,
    freeQuantity: freeQty,
    free_qty: freeQty,
    reorderLevel: reorder,
    reorder_level: reorder,
    minimumStock: reorder,
    min_stock_level: reorder,
    unitPrice: m.unit_price ?? m.unitPrice ?? m.selling_price ?? m.sellingPrice ?? 0,
    unit_price: m.unit_price ?? m.unitPrice ?? m.selling_price ?? m.sellingPrice ?? 0,
    sellingPrice: m.selling_price ?? m.sellingPrice ?? m.unit_price ?? m.unitPrice ?? 0,
    selling_price: m.selling_price ?? m.sellingPrice ?? m.unit_price ?? m.unitPrice ?? 0,
    costPrice: m.cost_price ?? m.costPrice ?? m.purchase_price ?? m.purchasePrice ?? 0,
    cost_price: m.cost_price ?? m.costPrice ?? m.purchase_price ?? m.purchasePrice ?? 0,
    purchasePrice: m.purchase_price ?? m.purchasePrice ?? m.cost_price ?? m.costPrice ?? 0,
    purchase_price: m.purchase_price ?? m.purchasePrice ?? m.cost_price ?? m.costPrice ?? 0,
    mrp: m.mrp ?? m.unit_price ?? m.unitPrice ?? 0,
    cgstPercent: m.cgst_percent ?? m.cgstPercent ?? 0,
    sgstPercent: m.sgst_percent ?? m.sgstPercent ?? 0,
    igstPercent: m.igst_percent ?? m.igstPercent ?? 0,
    gstPercent: m.gst_percent ?? m.gstPercent ?? 12,
    batchNumber: m.batch_no || m.batchNumber || '',
    batch_no: m.batch_no || m.batchNumber || '',
    expiryDate: m.expiry_date || m.expiryDate || '',
    expiry_date: m.expiry_date || m.expiryDate || '',
    manufacturingDate: m.manufacturing_date || m.manufacturingDate || null,
    manufacturing_date: m.manufacturing_date || m.manufacturingDate || null,
    manufacturer: m.manufacturer || '',
    rackLocation: m.rack_location || m.rackLocation || '',
    status: status,
    sku: m.sku || m.id,
    batches: m.batches || [],
    purchaseValue: m.purchase_value ?? m.purchaseValue ?? (stockQty * (m.cost_price ?? m.purchase_price ?? 0)),
    purchase_value: m.purchase_value ?? m.purchaseValue ?? (stockQty * (m.cost_price ?? m.purchase_price ?? 0)),
    retailValue: m.retail_value ?? m.retailValue ?? (stockQty * (m.unit_price ?? m.selling_price ?? 0)),
    retail_value: m.retail_value ?? m.retailValue ?? (stockQty * (m.unit_price ?? m.selling_price ?? 0)),
    grossMargin: m.gross_margin ?? m.grossMargin ?? Math.max(0, (m.retail_value ?? (stockQty * (m.unit_price ?? 0))) - (m.purchase_value ?? (stockQty * (m.cost_price ?? 0)))),
    gross_margin: m.gross_margin ?? m.grossMargin ?? Math.max(0, (m.retail_value ?? (stockQty * (m.unit_price ?? 0))) - (m.purchase_value ?? (stockQty * (m.cost_price ?? 0)))),
    marginPercent: m.margin_percent ?? m.marginPercent ?? 0,
    margin_percent: m.margin_percent ?? m.marginPercent ?? 0,
    sNo: m.s_no ?? m.sNo ?? null,
    s_no: m.s_no ?? m.sNo ?? null,
    packagingBreakdown: m.packaging_breakdown || m.packagingBreakdown || m.packaging || '',
    packaging_breakdown: m.packaging_breakdown || m.packagingBreakdown || m.packaging || '',
    totalCost: m.total_cost ?? m.totalCost ?? (stockQty * (m.cost_price ?? m.purchase_price ?? 0)),
    total_cost: m.total_cost ?? m.totalCost ?? (stockQty * (m.cost_price ?? m.purchase_price ?? 0)),
    totalMrp: m.total_mrp ?? m.totalMrp ?? (stockQty * (m.unit_price ?? m.selling_price ?? 0)),
    total_mrp: m.total_mrp ?? m.totalMrp ?? (stockQty * (m.unit_price ?? m.selling_price ?? 0)),
    gstRate: m.gst_rate ?? m.gstRate ?? (m.gst_percent ?? 12),
    gst_rate: m.gst_rate ?? m.gstRate ?? (m.gst_percent ?? 12),
  };
}

export async function getMedicines(params = {}) {
  const { bypassCache = false, strict = false, ...filters } = params || {};
  const cacheKey = `medicines:${JSON.stringify(filters)}`;
  const cached = bypassCache ? null : getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const query = new URLSearchParams();
    if (filters.category && filters.category !== 'ALL') query.set('category', filters.category);
    if (filters.search) query.set('search', filters.search);
    if (filters.lowStock) query.set('low_stock', 'true');
    if (filters.limit) query.set('limit', String(filters.limit));
    if (filters.offset) query.set('offset', String(filters.offset));
    const qs = query.toString() ? `?${query.toString()}` : '';

    const res = await requestApi(`/pharmacy/medicines${qs}`);
    if (!res.ok) {
      strictFailure(res, strict, 'Medicines');
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    const result = (data || []).map(normalizeMedicine);
    if (!bypassCache) setCachedData(cacheKey, result, 30000);
    return result;
  } catch (err) {
    if (strict) throw err;
    console.error('Error fetching medicines:', err);
    return [];
  }
}

/** The server's `detail` message, readable (FastAPI sends a string or a list of field errors). */
async function apiError(res) {
  let message = `Server returned ${res.status}`;
  try {
    const { detail } = await res.json();
    if (typeof detail === 'string') message = detail;
    else if (Array.isArray(detail)) message = detail.map((d) => `${(d.loc || []).slice(1).join('.')}: ${d.msg}`).join('; ');
  } catch { /* not JSON: keep the status */ }
  const error = new Error(message);
  error.status = res.status;
  return error;
}

/** Drop empty values, so the server never receives a placeholder for something not entered. */
const entered = (payload) =>
  Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== undefined && v !== null && v !== '' && !Number.isNaN(v)));
const num = (value) => (value === undefined || value === null || value === '' ? undefined : Number(value));

export async function createMedicine(medData) {
  try {
    // Prices are per pack; quantities are units. Nothing missing is filled in here.
    const payload = entered({
      name: medData.name,
      generic_name: medData.genericName || medData.generic_name,
      category: medData.category,
      item_code: medData.itemCode || medData.item_code,
      hsn_code: medData.hsnCode || medData.hsn_code,
      dosage_form: medData.dosageForm || medData.dosage_form,
      strength: medData.strength,
      pack_size: num(medData.packSize ?? medData.pack_size),
      quantity: num(medData.stockQuantity),
      free_quantity: num(medData.freeQuantity),
      min_stock_level: num(medData.minimumStock),
      reorder_level: num(medData.minimumStock),
      purchase_price: num(medData.purchasePrice),
      mrp: num(medData.mrp),
      selling_price: num(medData.sellingPrice),
      gst_rate: num(medData.gstRate),
      batch_number: medData.batchNumber,
      expiry_date: medData.expiryDate,
      manufacturing_date: medData.manufacturingDate,
      manufacturer: medData.manufacturer,
      rack_location: medData.rackLocation,
      sku: medData.sku,
      supplier_name: medData.supplierName,
      invoice_no: medData.invoiceNumber,
      remarks: medData.notes,
      client_txn_id: medData.clientTxnId,
      allow_duplicate: medData.allowDuplicate || undefined,
    });

    const res = await requestApi('/pharmacy/medicines', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw await apiError(res);

    const created = await res.json();
    invalidateInventoryQueries();
    return normalizeMedicine(created);
  } catch (err) {
    console.error('Error creating medicine:', err);
    throw err;
  }
}

export async function updateMedicine(medId, medData) {
  try {
    const payload = {
      name: medData.name,
      generic_name: medData.genericName || medData.generic_name,
      category: medData.category,
      item_code: medData.itemCode || medData.item_code,
      hsn_code: medData.hsnCode || medData.hsn_code,
      dosage_form: medData.dosageForm || medData.dosage_form,
      strength: medData.strength,
      pack_size: medData.packSize !== undefined ? parseInt(medData.packSize, 10) : undefined,
      stock_qty: medData.stockQuantity !== undefined ? parseInt(medData.stockQuantity, 10) : (medData.stock_qty !== undefined ? parseInt(medData.stock_qty, 10) : undefined),
      free_qty: medData.freeQuantity !== undefined ? parseInt(medData.freeQuantity, 10) : (medData.free_qty !== undefined ? parseInt(medData.free_qty, 10) : undefined),
      min_stock_level: medData.minimumStock !== undefined ? parseInt(medData.minimumStock, 10) : (medData.min_stock_level !== undefined ? parseInt(medData.min_stock_level, 10) : undefined),
      reorder_level: medData.minimumStock !== undefined ? parseInt(medData.minimumStock, 10) : (medData.reorder_level !== undefined ? parseInt(medData.reorder_level, 10) : undefined),
      unit_price: medData.sellingPrice !== undefined ? parseFloat(medData.sellingPrice) : (medData.unitPrice !== undefined ? parseFloat(medData.unitPrice) : undefined),
      selling_price: medData.sellingPrice !== undefined ? parseFloat(medData.sellingPrice) : (medData.unitPrice !== undefined ? parseFloat(medData.unitPrice) : undefined),
      cost_price: medData.purchasePrice !== undefined ? parseFloat(medData.purchasePrice) : (medData.costPrice !== undefined ? parseFloat(medData.costPrice) : undefined),
      purchase_price: medData.purchasePrice !== undefined ? parseFloat(medData.purchasePrice) : (medData.costPrice !== undefined ? parseFloat(medData.costPrice) : undefined),
      mrp: medData.mrp !== undefined ? parseFloat(medData.mrp) : undefined,
      cgst_percent: medData.cgstPercent !== undefined ? parseFloat(medData.cgstPercent) : undefined,
      sgst_percent: medData.sgstPercent !== undefined ? parseFloat(medData.sgstPercent) : undefined,
      igst_percent: medData.igstPercent !== undefined ? parseFloat(medData.igstPercent) : undefined,
      gst_percent: medData.gstRate !== undefined ? parseFloat(medData.gstRate) : (medData.gstPercent !== undefined ? parseFloat(medData.gstPercent) : undefined),
      gst_rate: medData.gstRate !== undefined ? parseFloat(medData.gstRate) : (medData.gst_rate !== undefined ? parseFloat(medData.gst_rate) : undefined),
      packaging_breakdown: medData.packagingBreakdown || medData.packaging_breakdown,
      batch_no: medData.batchNumber || medData.batch_no,
      batch_id: medData.batchId || medData.batch_id,
      expiry_date: medData.expiryDate || medData.expiry_date,
      manufacturing_date: medData.manufacturingDate || medData.manufacturing_date,
      manufacturer: medData.manufacturer,
      rack_location: medData.rackLocation || medData.rack_location,
      status: medData.status,
      reason: medData.reason,
    };

    const res = await requestApi(`/pharmacy/medicines/${medId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Server returned ${res.status}: ${err}`);
    }
    const updated = await res.json();
    invalidateInventoryQueries();
    return normalizeMedicine(updated);
  } catch (err) {
    console.error('Error updating medicine:', err);
    throw err;
  }
}

export async function getMedicineBatches(medId) {
  try {
    const res = await requestApi(`/pharmacy/medicines/${medId}/batches`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching medicine batches:', err);
    return [];
  }
}

export async function addMedicineBatch(medId, batchData) {
  try {
    const res = await requestApi(`/pharmacy/medicines/${medId}/batches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(batchData),
    });
    if (!res.ok) throw await apiError(res);
    const result = await res.json();
    invalidateInventoryQueries();
    return result;
  } catch (err) {
    console.error('Error adding batch:', err);
    throw err;
  }
}

export async function deleteMedicine(medId, permanent = false) {
  try {
    const res = await requestApi(`/pharmacy/medicines/${medId}?permanent=${permanent ? 'true' : 'false'}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Server returned ${res.status}: ${err}`);
    }
    const result = await res.json().catch(() => ({ success: true }));
    invalidateInventoryQueries();
    return result;
  } catch (err) {
    console.error('Error deleting/archiving medicine:', err);
    throw err;
  }
}

export async function restoreMedicine(medId) {
  try {
    const res = await requestApi(`/pharmacy/medicines/${medId}/restore`, {
      method: 'POST',
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Server returned ${res.status}: ${err}`);
    }
    const restored = await res.json();
    invalidateInventoryQueries();
    return normalizeMedicine(restored);
  } catch (err) {
    console.error('Error restoring medicine:', err);
    throw err;
  }
}

export async function deleteMedicineBatch(medId, batchId, permanent = false) {
  try {
    const res = await requestApi(`/pharmacy/medicines/${medId}/batches/${batchId}?permanent=${permanent ? 'true' : 'false'}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Server returned ${res.status}: ${err}`);
    }
    const result = await res.json().catch(() => ({ success: true }));
    invalidateInventoryQueries();
    return result;
  } catch (err) {
    console.error('Error deleting batch:', err);
    throw err;
  }
}

export async function getMedicineAuditTrail(medId) {
  try {
    const res = await requestApi(`/pharmacy/medicines/${medId}/audit-trail`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching audit trail:', err);
    return [];
  }
}

export async function recordStockAdjustment(adjData) {
  try {
    const res = await requestApi('/pharmacy/stock-adjustment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(adjData),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Server returned ${res.status}: ${err}`);
    }
    const result = await res.json();
    invalidateInventoryQueries();
    return result;
  } catch (err) {
    console.error('Error recording stock adjustment:', err);
    throw err;
  }
}

export async function importMedicines(file, previewOnly = false) {
  try {
    const formData = new FormData();
    formData.append('file', file);
    const qs = previewOnly ? '?preview_only=true' : '';
    const res = await requestApi(`/pharmacy/import${qs}`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Import failed: ${err}`);
    }
    const data = await res.json();
    if (!previewOnly) invalidateInventoryQueries();
    return data;
  } catch (err) {
    console.error('Error importing medicines:', err);
    throw err;
  }
}

export async function receiveStockIn(stockInData) {
  try {
    const payload = entered({
      medicine_id: stockInData.medicineId || stockInData.medicine_id,
      quantity: num(stockInData.quantity),
      free_quantity: num(stockInData.freeQuantity),
      batch_no: stockInData.batchNumber,
      expiry_date: stockInData.expiryDate,
      manufacturing_date: stockInData.manufacturingDate,
      purchase_price: num(stockInData.purchasePrice),
      selling_price: num(stockInData.sellingPrice),
      mrp: num(stockInData.mrp),
      gst_rate: num(stockInData.gstRate),
      supplier_name: stockInData.supplierName,
      invoice_no: stockInData.invoiceNumber,
      remarks: stockInData.notes,
      client_txn_id: stockInData.clientTxnId,
    });

    const res = await requestApi('/pharmacy/stock-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw await apiError(res);
    const result = await res.json();
    invalidateInventoryQueries();
    return result;
  } catch (err) {
    console.error('Error receiving stock in:', err);
    throw err;
  }
}

export async function adjustStock(adjData) {
  try {
    const payload = {
      medicine_id: adjData.medicineId || adjData.medicine_id,
      quantity_change: parseInt(adjData.quantityChange || adjData.quantity_change, 10),
      reason: adjData.reason || 'Audit Adjustment',
      reference_no: adjData.referenceNo || adjData.reference_no,
      notes: adjData.notes,
      performed_by: adjData.performedBy || 'Pharmacist',
    };

    const res = await requestApi('/pharmacy/stock-adjustment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const result = await res.json();
    invalidateInventoryQueries();
    return result;
  } catch (err) {
    console.error('Error adjusting stock:', err);
    throw err;
  }
}

export async function dispenseMedicines(dispenseData) {
  try {
    const payload = {
      patient_id: dispenseData.patientId || dispenseData.patient_id || 'WALK-IN',
      patient_name: dispenseData.patientName || dispenseData.patient_name || 'Walk-in Customer',
      doctor_name: dispenseData.doctorName || dispenseData.doctor_name || 'OTC / Walk-in',
      items: (dispenseData.items || []).map((item) => ({
        medicine_id: item.medicineId || item.medicine_id,
        // Whole packs + loose units (total = packs x pack size + loose, computed by the server),
        // or the older quantity + unit_type form.
        ...(item.packQuantity !== undefined || item.unitQuantity !== undefined
          ? { pack_quantity: Number(item.packQuantity) || 0, unit_quantity: Number(item.unitQuantity) || 0 }
          : { quantity: Number(item.quantity), unit_type: item.unitType || item.unit_type || 'unit' }),
        pack_price: item.packPrice !== undefined && item.packPrice !== null && item.packPrice !== '' ? Number(item.packPrice) : undefined,
        batch_id: item.batchId || item.batch_id || undefined,
        batch_no: item.batchId || item.batch_id ? undefined : item.batchNumber || item.batch_no || item.batch_number || undefined,
      })),
      discount_amount: Number(dispenseData.discountAmount ?? dispenseData.discount ?? 0) || 0,
      payment_mode: dispenseData.paymentMode || 'Cash',
      notes: dispenseData.notes,
      client_txn_id: dispenseData.clientTxnId || undefined,
    };

    const res = await requestApi('/pharmacy/dispense', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      let detail = '';
      try {
        const parsed = JSON.parse(errText);
        detail = typeof parsed?.detail === 'string' ? parsed.detail : '';
      } catch (_) {}
      throw new Error(detail || `Server returned ${res.status}: ${errText}`);
    }

    invalidateClientCache('invoices');
    invalidateClientCache('billing');
    invalidateInventoryQueries();

    return await res.json();
  } catch (err) {
    console.error('Error dispensing medicines:', err);
    throw err;
  }
}

function normalizeStockMovement(m) {
  const raw = m.movement_type || '';
  const type = raw.startsWith('Stock In') || raw.includes('Batch Stock In') || raw === 'Initial Stock Entry'
    ? 'Stock In'
    : raw.startsWith('Dispens') ? 'Dispensed'
    : raw.includes('Adjustment') ? 'Adjustment'
    : raw.includes('Return') ? 'Return'
    : raw;
  // API timestamps are naive UTC.
  const at = m.created_at ? new Date(/Z|[+-]\d\d:?\d\d$/.test(m.created_at) ? m.created_at : `${m.created_at}Z`) : null;
  return {
    ...m,
    type,
    // "Manual Entry" or "Purchase Bill" for stock typed in; '' for other movements.
    source: raw.match(/\((Manual Entry|Purchase Bill)\)/)?.[1] || '',
    date: at ? at.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '',
    medicineName: m.medicine_name || '',
    batchNumber: m.batch_no || '',
    quantity: m.quantity_change,
    reference: m.reference_no || '',
    performedBy: m.performed_by || '',
  };
}

export async function getStockMovements(medicineId = null, options = {}) {
  const limit = options.limit || 100;
  const offset = options.offset || 0;
  const cacheKey = `stock-movements:${medicineId || ''}:${limit}:${offset}`;
  const cached = options.bypassCache ? null : getCachedData(cacheKey);
  if (cached) return cached;
  try {
    const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (medicineId) query.set('medicine_id', medicineId);
    const qs = `?${query.toString()}`;
    const res = await requestApi(`/pharmacy/movements${qs}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()).map(normalizeStockMovement);
    if (!options.bypassCache) setCachedData(cacheKey, data, 15000);
    return data;
  } catch (err) {
    console.error('Error fetching stock movements:', err);
    return [];
  }
}

export function normalizeDispensingRecord(rec) {
  if (!rec) return null;
  const items = Array.isArray(rec.items) ? rec.items : [];

  // Extract medicine names, batch numbers, total quantities
  const medNames = items.map((it) => it.name || it.medicine_name || it.medicineName).filter(Boolean);
  const medicineName = medNames.length > 0 ? medNames.join(', ') : (rec.medicineName || rec.medicine_name || 'Dispensed Medicine');

  const batchNos = items.map((it) => it.batch_no || it.batchNumber || it.batch).filter(Boolean);
  const batchNumber = batchNos.length > 0 ? batchNos.join(', ') : (rec.batchNumber || rec.batch_no || '—');

  // Total in stock units (strips and loose tablets can't be added to each other).
  const totalQty = items.reduce((sum, it) => sum + (recordedUnits(it) ?? (Number(it.quantity) || 0)), 0) || Number(rec.quantity) || 0;
  const quantityText = items.length === 1 ? lineQuantityText(items[0]) : `${totalQty} units`;
  const unitPrice = items[0]?.unit_price || items[0]?.unitPrice || rec.unitPrice || rec.unit_price || 0;

  const totalAmount = Number(rec.net_paid ?? rec.total_amount ?? rec.total ?? 0);
  const grossAmount = Number(rec.total_amount ?? rec.gross_total ?? totalAmount);
  const discount = Number(rec.discount_amount ?? rec.discount ?? 0);

  // Exact date & time calculation formatted in user's local timezone
  let formattedDate = '';
  let formattedTime = '';
  let exactDateTime = '';

  const timestamp = rec.created_at || rec.createdAt || rec.date;
  if (timestamp) {
    const d = new Date(timestamp);
    if (!isNaN(d.getTime())) {
      formattedDate = d.toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
      });
      formattedTime = d.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
      exactDateTime = `${formattedDate} ${formattedTime}`;
    }
  }

  if (!formattedDate) {
    formattedDate = rec.date || new Date().toISOString().slice(0, 10);
  }
  if (!formattedTime) {
    formattedTime = rec.time || new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  }

  const patientName = rec.patient_name || rec.patientName || 'Walk-in Patient';
  const patientId = rec.patient_id || rec.patientId || 'WALK-IN';
  const doctorName = rec.doctor_name || rec.doctorName || 'Consulting Doctor';
  const dispensedBy = rec.dispensed_by || rec.dispensedBy || 'Staff Pharmacist';

  return {
    ...rec,
    id: rec.id,
    patientId,
    patient_id: patientId,
    patientName,
    patient_name: patientName,
    doctorName,
    doctor_name: doctorName,
    medicineName,
    medicine_name: medicineName,
    batchNumber,
    batch_no: batchNumber,
    quantity: totalQty,
    quantityText,
    unitPrice: Number(unitPrice),
    items: items.map((it) => ({
      ...it,
      name: it.name || it.medicine_name || it.medicineName || 'Medicine',
      quantity: Number(it.quantity) || 1,
      unitPrice: Number(it.unit_price ?? it.unitPrice ?? 0),
      totalPrice: Number(it.total_price ?? it.totalPrice ?? (Number(it.quantity || 1) * Number(it.unit_price || 0))),
      batchNumber: it.batch_no || it.batchNumber || batchNumber,
    })),
    total: totalAmount,
    totalAmount,
    total_amount: grossAmount,
    discountAmount: discount,
    discount_amount: discount,
    netPaid: totalAmount,
    net_paid: totalAmount,
    paymentMode: rec.payment_mode || rec.paymentMode || 'Cash',
    payment_mode: rec.payment_mode || rec.paymentMode || 'Cash',
    date: formattedDate,
    time: formattedTime,
    exactDateTime: exactDateTime || `${formattedDate} ${formattedTime}`,
    dispensedBy,
    dispensed_by: dispensedBy,
    notes: rec.notes || 'Prescription dispensed at OPD pharmacy counter',
  };
}

export async function getDispensingHistory(options = {}) {
  const limit = options.limit || 100;
  const offset = options.offset || 0;
  const cacheKey = `dispensing-history:${limit}:${offset}`;
  const cached = options.bypassCache ? null : getCachedData(cacheKey);
  if (cached) return cached;
  try {
    const res = await requestApi(`/pharmacy/dispensing?limit=${limit}&offset=${offset}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const result = Array.isArray(data) ? data.map(normalizeDispensingRecord) : [];
    if (!options.bypassCache) setCachedData(cacheKey, result, 15000);
    return result;
  } catch (err) {
    console.error('Error fetching dispensing history:', err);
    return [];
  }
}

export async function getPharmacyAnalytics() {
  try {
    const res = await requestApi('/pharmacy/analytics');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching pharmacy analytics:', err);
    return null;
  }
}

// ==========================================
// BILLING & INVOICE API
// ==========================================

export function normalizeInvoice(inv) {
  if (!inv) return null;
  const total = Math.round(Number(inv.total ?? inv.net_payable ?? 0) * 100) / 100;
  const subtotal = Math.round(Number(inv.subtotal ?? inv.gross_total ?? total) * 100) / 100;
  const discount = Math.round(Number(inv.discount ?? 0) * 100) / 100;
  const amountPaid = Math.round(Number(inv.amount_paid ?? inv.amountPaid ?? (inv.status === 'Paid' || inv.payment_status === 'Paid' ? total : 0)) * 100) / 100;
  const balanceDue = Math.max(0, Math.round(Number(inv.balance_due ?? inv.balanceDue ?? (total - amountPaid)) * 100) / 100);
  const status = inv.payment_status || inv.status || (balanceDue <= 0.01 ? 'Paid' : amountPaid > 0 ? 'Partially Paid' : 'Pending');
  const paymentMethod = inv.payment_method || inv.paymentMethod || inv.payment_mode || 'Cash';
  const invoiceNumber = inv.invoice_number || inv.invoiceNumber || inv.id;

  let invoiceTime = inv.time;
  if (!invoiceTime && inv.created_at) {
    const d = new Date(inv.created_at);
    if (!isNaN(d.getTime())) {
      invoiceTime = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    }
  }
  if (!invoiceTime) invoiceTime = '10:30 AM';

  return {
    ...inv,
    id: inv.id,
    invoiceNumber: invoiceNumber,
    invoice_number: invoiceNumber,
    date: inv.date,
    time: invoiceTime,
    dueDate: inv.due_date || inv.dueDate || inv.date,
    due_date: inv.due_date || inv.dueDate || inv.date,
    invoiceType: inv.invoice_type || inv.invoiceType || 'Consultation',
    invoice_type: inv.invoice_type || inv.invoiceType || 'Consultation',
    patientId: inv.patient_id || inv.patientId || '',
    patient_id: inv.patient_id || inv.patientId || '',
    patientName: inv.patient_name || inv.patientName || 'Patient',
    patient_name: inv.patient_name || inv.patientName || 'Patient',
    patientPhone: inv.patient_phone || inv.patientPhone || '',
    patient_phone: inv.patient_phone || inv.patientPhone || '',
    doctorId: inv.doctor_id || inv.doctorId || '',
    doctor_id: inv.doctor_id || inv.doctorId || '',
    doctorName: inv.doctor_name || inv.doctorName || '',
    doctor_name: inv.doctor_name || inv.doctorName || '',
    doctorSpecialty: inv.doctor_specialty || inv.doctorSpecialty || 'General OPD',
    doctor_specialty: inv.doctor_specialty || inv.doctorSpecialty || 'General OPD',
    items: Array.isArray(inv.items) ? inv.items : [],
    services: Array.isArray(inv.services) ? inv.services : [],
    medicines: Array.isArray(inv.medicines) ? inv.medicines : [],
    subtotal: subtotal,
    discount: discount,
    taxPercentage: Number(inv.tax_percentage ?? inv.taxPercentage ?? 0),
    tax: Number(inv.tax ?? inv.tax_total ?? 0),
    total: total,
    netPayable: total,
    amountPaid: amountPaid,
    amount_paid: amountPaid,
    balanceDue: balanceDue,
    balance_due: balanceDue,
    status: status,
    paymentStatus: status,
    payment_status: status,
    paymentMethod: paymentMethod,
    payment_method: paymentMethod,
    payment_mode: paymentMethod,
    transactionReference: inv.transaction_reference || inv.transactionReference || '',
    transaction_reference: inv.transaction_reference || inv.transactionReference || '',
    paymentDate: inv.payment_date || inv.paymentDate || inv.date,
    summaryService: inv.summary_service || inv.summaryService || (inv.items?.[0]?.description || 'General Consultation'),
    summaryItems: inv.summary_items || inv.summaryItems || `${(inv.items || []).length} items`,
    receivedBy: inv.received_by || inv.receivedBy || (inv.created_by_name ? `${inv.created_by_name} (${(inv.created_by_role || 'Staff').replace('_', ' ')})` : ''),
    received_by: inv.received_by || inv.receivedBy || (inv.created_by_name ? `${inv.created_by_name} (${(inv.created_by_role || 'Staff').replace('_', ' ')})` : ''),
    // Real values only: an invoice with no recorded staff member shows none.
    createdByName: inv.created_by_name || inv.createdByName || '',
    createdByRole: inv.created_by_role || inv.createdByRole || '',
    createdById: inv.created_by_id || inv.createdById || '',
    notes: inv.notes || '',
    createdAt: inv.created_at || inv.createdAt,
  };
}

export async function getInvoices(params = {}) {
  const { bypassCache = false, strict = false, ...filters } = params || {};
  const cacheKey = `invoices:${JSON.stringify(filters)}`;
  const cached = bypassCache ? null : getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const query = new URLSearchParams();
    if (filters.date) query.set('date', filters.date);
    if (filters.fromDate) query.set('from_date', filters.fromDate);
    if (filters.toDate) query.set('to_date', filters.toDate);
    if (filters.patientName) query.set('patient_name', filters.patientName);
    if (filters.status && filters.status !== 'ALL') query.set('payment_status', filters.status);
    if (filters.invoiceType && filters.invoiceType !== 'ALL') query.set('invoice_type', filters.invoiceType);
    if (filters.search) query.set('search', filters.search);
    if (filters.limit) query.set('limit', String(filters.limit));
    if (filters.offset) query.set('offset', String(filters.offset));

    const qs = query.toString() ? `?${query.toString()}` : '';
    const res = await requestApi(`/billing/${qs}`);
    if (!res.ok) {
      strictFailure(res, strict, 'Invoices');
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    const result = (data || []).map(normalizeInvoice);
    if (!bypassCache) setCachedData(cacheKey, result, 30000);
    return result;
  } catch (err) {
    if (strict) throw err;
    console.error('Error fetching invoices:', err);
    return [];
  }
}

export async function getInvoiceById(invoiceId) {
  try {
    const res = await requestApi(`/billing/${invoiceId}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return normalizeInvoice(data);
  } catch (err) {
    console.error(`Error fetching invoice ${invoiceId}:`, err);
    return null;
  }
}

export async function createInvoice(invoiceData) {
  try {
    const payload = {
      id: invoiceData.id || invoiceData.invoiceNumber || invoiceData.invoice_number || undefined,
      invoice_number: invoiceData.invoice_number || invoiceData.invoiceNumber || invoiceData.id || undefined,
      date: invoiceData.date || new Date().toISOString().split('T')[0],
      time: invoiceData.time || '10:30 AM',
      due_date: invoiceData.dueDate || invoiceData.due_date || invoiceData.date,
      invoice_type: invoiceData.invoiceType || invoiceData.invoice_type || invoiceData.type || 'Consultation',
      invoiceType: invoiceData.invoiceType || invoiceData.invoice_type || invoiceData.type || 'Consultation',
      type: invoiceData.invoiceType || invoiceData.invoice_type || invoiceData.type || 'Consultation',
      patient_id: invoiceData.patientId || invoiceData.patient_id,
      patient_name: invoiceData.patientName || invoiceData.patient_name,
      patient_phone: invoiceData.patientPhone || invoiceData.patient_phone,
      doctor_id: invoiceData.doctorId || invoiceData.doctor_id,
      doctor_name: invoiceData.doctorName || invoiceData.doctor_name,
      doctor_specialty: invoiceData.doctorSpecialty || invoiceData.doctor_specialty,
      items: invoiceData.items || [],
      subtotal: invoiceData.subtotal !== undefined ? Number(invoiceData.subtotal) : undefined,
      discount: invoiceData.discount !== undefined ? Number(invoiceData.discount) : undefined,
      tax_percentage: invoiceData.taxPercentage !== undefined ? Number(invoiceData.taxPercentage) : undefined,
      tax: invoiceData.tax !== undefined ? Number(invoiceData.tax) : undefined,
      total: invoiceData.total !== undefined ? Number(invoiceData.total) : undefined,
      amount_paid: invoiceData.amountPaid !== undefined ? Number(invoiceData.amountPaid) : undefined,
      payment_method: invoiceData.paymentMethod || invoiceData.payment_mode || 'Cash',
      payment_status: invoiceData.status || invoiceData.paymentStatus || 'Paid',
      transaction_reference: invoiceData.transactionReference || invoiceData.transaction_reference,
      notes: invoiceData.notes,
    };

    const res = await requestApi('/billing/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Server returned ${res.status}: ${err}`);
    }

    const created = await res.json();
    invalidateClientCache('invoices');
    invalidateClientCache('dashboard');
    invalidateClientCache('patients');
    invalidateClientCache('appointments');
    return normalizeInvoice(created);
  } catch (err) {
    console.error('Error creating invoice:', err);
    throw err;
  }
}

export async function updateInvoice(invoiceId, invoiceData) {
  try {
    const payload = {
      items: invoiceData.items,
      subtotal: invoiceData.subtotal !== undefined ? Number(invoiceData.subtotal) : undefined,
      discount: invoiceData.discount !== undefined ? Number(invoiceData.discount) : undefined,
      tax: invoiceData.tax !== undefined ? Number(invoiceData.tax) : undefined,
      total: invoiceData.total !== undefined ? Number(invoiceData.total) : undefined,
      amount_paid: invoiceData.amountPaid !== undefined ? Number(invoiceData.amountPaid) : undefined,
      payment_status: invoiceData.status || invoiceData.paymentStatus,
      payment_method: invoiceData.paymentMethod || invoiceData.payment_mode,
      notes: invoiceData.notes,
      transaction_reference: invoiceData.transactionReference,
    };

    const res = await requestApi(`/billing/${invoiceId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Server returned ${res.status}: ${err}`);
    }

    const updated = await res.json();
    invalidateClientCache('invoices');
    invalidateClientCache('dashboard');
    invalidateClientCache('patients');
    invalidateClientCache('appointments');
    return normalizeInvoice(updated);
  } catch (err) {
    console.error('Error updating invoice:', err);
    throw err;
  }
}

export async function recordInvoicePayment(invoiceId, paymentData) {
  try {
    const payload = {
      invoice_id: invoiceId,
      payment_amount: Number(paymentData.paymentAmount || paymentData.amount),
      payment_method: paymentData.paymentMethod || paymentData.method || 'UPI',
      transaction_reference: paymentData.transactionReference || paymentData.transaction_reference,
      date: paymentData.date || new Date().toISOString().split('T')[0],
      notes: paymentData.notes,
    };

    const res = await requestApi(`/billing/${invoiceId}/payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Server returned ${res.status}: ${err}`);
    }

    const updated = await res.json();
    invalidateClientCache('invoices');
    invalidateClientCache('dashboard');
    invalidateClientCache('patients');
    invalidateClientCache('appointments');
    return normalizeInvoice(updated);
  } catch (err) {
    console.error('Error recording payment:', err);
    throw err;
  }
}

export async function cancelInvoice(invoiceId, reason) {
  try {
    const res = await requestApi(`/billing/${invoiceId}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: reason || 'Patient requested cancellation' }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const updated = await res.json();
    invalidateClientCache('invoices');
    invalidateClientCache('dashboard');
    invalidateClientCache('patients');
    invalidateClientCache('appointments');
    return normalizeInvoice(updated);
  } catch (err) {
    console.error('Error cancelling invoice:', err);
    throw err;
  }
}

export async function deleteInvoice(invoiceId) {
  try {
    const res = await requestApi(`/billing/${encodeURIComponent(invoiceId)}`, {
      method: 'DELETE',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `HTTP ${res.status}`);
    }
    const data = await res.json();
    invalidateClientCache('invoices');
    invalidateClientCache('billing');
    invalidateClientCache('dashboard');
    invalidateClientCache('pharmacy');
    invalidateClientCache('inventory');
    invalidateClientCache('patients');
    invalidateClientCache('appointments');
    return data;
  } catch (err) {
    console.error('Error deleting invoice:', err);
    throw err;
  }
}

export async function refundInvoice(invoiceId, refundData) {
  try {
    const payload = {
      refund_amount: Number(refundData.refundAmount || refundData.amount),
      refund_reason: refundData.refundReason || 'Treatment cancelled or overbilled',
      refund_mode: refundData.refundMode || refundData.mode || 'UPI',
    };

    const res = await requestApi(`/billing/${invoiceId}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const updated = await res.json();
    invalidateClientCache('invoices');
    invalidateClientCache('dashboard');
    invalidateClientCache('patients');
    invalidateClientCache('appointments');
    return normalizeInvoice(updated);
  } catch (err) {
    console.error('Error refunding invoice:', err);
    throw err;
  }
}

export async function getBillingAnalytics() {
  try {
    const res = await requestApi('/billing/analytics');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching billing analytics:', err);
    return null;
  }
}

export async function getReceptionistCashReport(params = {}) {
  try {
    const sp = new URLSearchParams();
    if (params.date) sp.set('date', params.date);
    if (params.from_date) sp.set('from_date', params.from_date);
    if (params.to_date) sp.set('to_date', params.to_date);
    if (params.receptionist_id) sp.set('receptionist_id', params.receptionist_id);
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    const res = await requestApi(`/billing/receptionist-cash${qs}`);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error('Error fetching receptionist cash report:', err);
    return null;
  }
}

export async function getBillingPayments() {
  try {
    const res = await requestApi('/billing/payments');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching billing payments:', err);
    return [];
  }
}

export const DEFAULT_INVOICE_LAYOUT = {
  pharmacy_name: 'New Life Pharmacy',
  pharmacy_subtitle: 'Speciality Pharmacy & Outpatient Prescription Dispensary',
  pharmacy_heading: 'New Life Clinic · Pharmacy & Dispensary',
  clinic_name: 'Dr. Abhisek Anand',
  clinic_subheading: 'New Life Clinic · Pediatric Surgery',
  clinic_subtitle: 'Speciality Dermatology, Trichology & Family Care',
  address: '14/B, Healthcare Boulevard, Sector 4, New Delhi - 110001',
  phone: '+91 (800) 246-CLINIC',
  email: 'accounts@clinic.newlife.com',
  dl_number: 'DL-DL2026-9988',
  gstin: '07AAAAA0000A1Z5',
  logo_url: '/logo.png',
  terms_note: 'Computer-generated invoice. Goods once sold are not returnable without valid batch receipt.',
};

export async function getInvoiceLayoutSettings() {
  const cacheKey = 'invoice_layout_settings';
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const res = await requestApi('/billing/layout-settings');
    if (res.ok) {
      const data = await res.json();
      const merged = { ...DEFAULT_INVOICE_LAYOUT, ...(data || {}) };
      setCachedData(cacheKey, merged, 60000);
      return merged;
    }
  } catch (err) {
    console.warn('Error fetching invoice layout settings from backend, using defaults:', err);
  }
  return DEFAULT_INVOICE_LAYOUT;
}

export async function updateInvoiceLayoutSettings(payload) {
  try {
    const res = await requestApi('/billing/layout-settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `HTTP ${res.status}`);
    }
    const data = await res.json();
    invalidateClientCache('invoice_layout_settings');
    return { ...DEFAULT_INVOICE_LAYOUT, ...(data || {}) };
  } catch (err) {
    console.error('Error updating invoice layout settings:', err);
    throw err;
  }
}

export async function resetInvoiceLayoutSettings() {
  try {
    const res = await requestApi('/billing/layout-settings/reset', {
      method: 'POST',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `HTTP ${res.status}`);
    }
    const data = await res.json();
    invalidateClientCache('invoice_layout_settings');
    return { ...DEFAULT_INVOICE_LAYOUT, ...(data || {}) };
  } catch (err) {
    console.error('Error resetting invoice layout settings:', err);
    throw err;
  }
}


export async function getClinicalServices(params = {}) {
  try {
    const queryParams = new URLSearchParams();
    if (params.category && params.category !== 'All' && params.category !== 'ALL') queryParams.append('category', params.category);
    if (params.department && params.department !== 'All') queryParams.append('department', params.department);
    if (params.status) queryParams.append('status', params.status);
    if (params.search) queryParams.append('search', params.search);
    if (params.include_archived) queryParams.append('include_archived', 'true');

    const qs = queryParams.toString();
    const endpoint = qs ? `/services?${qs}` : '/services';
    const res = await requestApi(endpoint);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching clinical services:', err);
    return [];
  }
}

export async function getClinicalServiceById(serviceId) {
  try {
    const res = await requestApi(`/services/${serviceId}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error(`Error fetching clinical service ${serviceId}:`, err);
    throw err;
  }
}

export async function createClinicalService(payload) {
  try {
    const res = await requestApi('/services/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error('Error creating clinical service:', err);
    throw err;
  }
}

export async function updateClinicalService(serviceId, payload) {
  try {
    const res = await requestApi(`/services/${serviceId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error(`Error updating clinical service ${serviceId}:`, err);
    throw err;
  }
}

export async function toggleClinicalServiceActive(serviceId) {
  try {
    const res = await requestApi(`/services/${serviceId}/toggle-active`, {
      method: 'POST',
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error(`Error toggling clinical service active state ${serviceId}:`, err);
    throw err;
  }
}

export async function archiveClinicalService(serviceId) {
  try {
    const res = await requestApi(`/services/${serviceId}/archive`, {
      method: 'POST',
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error(`Error archiving clinical service ${serviceId}:`, err);
    throw err;
  }
}

export async function restoreClinicalService(serviceId) {
  try {
    const res = await requestApi(`/services/${serviceId}/restore`, {
      method: 'POST',
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error(`Error restoring clinical service ${serviceId}:`, err);
    throw err;
  }
}

export async function deleteClinicalService(serviceId) {
  try {
    const res = await requestApi(`/services/${serviceId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error(`Error deleting clinical service ${serviceId}:`, err);
    throw err;
  }
}

export async function getClinicalServiceCategories() {
  try {
    const res = await requestApi('/services/categories');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching clinical service categories:', err);
    return [];
  }
}

export async function createClinicalServiceCategory(payload) {
  try {
    const res = await requestApi('/services/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error('Error creating clinical service category:', err);
    throw err;
  }
}

// ============================================================================
// LAB TESTS & DIAGNOSTICS APIS
// ============================================================================

export async function getLabTests(params = {}) {
  try {
    const queryParams = new URLSearchParams();
    if (params.category && params.category !== 'All' && params.category !== 'ALL') queryParams.append('category', params.category);
    if (params.status && params.status !== 'all') queryParams.append('status', params.status);
    if (params.search) queryParams.append('search', params.search);
    if (params.sort_by) queryParams.append('sort_by', params.sort_by);
    if (params.min_price !== undefined) queryParams.append('min_price', params.min_price);
    if (params.max_price !== undefined) queryParams.append('max_price', params.max_price);

    const qs = queryParams.toString();
    const endpoint = qs ? `/lab-tests?${qs}` : '/lab-tests';
    const res = await requestApi(endpoint);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching lab tests:', err);
    return [];
  }
}

export async function getLabTestStats() {
  try {
    const res = await requestApi('/lab-tests/stats/summary');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching lab test stats:', err);
    return null;
  }
}

export async function getLabTestCategories() {
  try {
    const res = await requestApi('/lab-tests/categories');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching lab test categories:', err);
    return [];
  }
}

export async function getLabTestById(testId) {
  try {
    const res = await requestApi(`/lab-tests/${testId}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error(`Error fetching lab test ${testId}:`, err);
    throw err;
  }
}

export async function createLabTest(payload) {
  try {
    const res = await requestApi('/lab-tests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error('Error creating lab test:', err);
    throw err;
  }
}

export async function updateLabTest(testId, payload) {
  try {
    const res = await requestApi(`/lab-tests/${testId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error(`Error updating lab test ${testId}:`, err);
    throw err;
  }
}

export async function toggleLabTestStatus(testId) {
  try {
    const res = await requestApi(`/lab-tests/${testId}/status`, {
      method: 'PATCH',
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error(`Error toggling lab test status ${testId}:`, err);
    throw err;
  }
}

export async function deleteLabTest(testId) {
  try {
    const res = await requestApi(`/lab-tests/${testId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error(`Error deleting lab test ${testId}:`, err);
    throw err;
  }
}

export async function getClinicalServiceAuditLogs(serviceId) {
  try {
    const res = await requestApi(`/services/${serviceId}/audit-logs`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error(`Error fetching audit logs for clinical service ${serviceId}:`, err);
    return [];
  }
}

/**
 * Dashboard metrics.
 * - `bypassCache` skips this tab's in-memory cache only. The server's own cache is
 *   cleared on every write, so it is always current and safe to use.
 * - `serverRecompute` forces the server to recalculate (explicit manual refresh only;
 *   it costs several seconds of database work).
 * - `strict` throws on failure instead of returning null.
 */
export async function getDashboardMetrics(options = {}) {
  const cacheKey = 'dashboard:metrics';
  const bypass = Boolean(options && (options.bypassCache || options.forceRefresh));
  const strict = Boolean(options && options.strict);
  if (!bypass) {
    const cached = getCachedData(cacheKey);
    if (cached) return cached;
  }

  try {
    const endpoint = options?.serverRecompute ? '/dashboard/metrics?nocache=true' : '/dashboard/metrics';
    // A cold server-side calculation can take 10s+ against the remote database;
    // the default 15s timeout would abort it and the dashboard would show nothing.
    const res = await requestApi(endpoint, { timeoutMs: 60000 });
    if (res.status === 403) return null;
    if (!res.ok) throw new Error(`Dashboard metrics failed: HTTP ${res.status}`);
    const data = await res.json();
    // A stale (last-known-good) server answer is shown but never cached as fresh.
    if (!data?.stale) setCachedData(cacheKey, data, 30000);
    return data;
  } catch (err) {
    if (strict) throw err;
    console.error('Error fetching dashboard metrics:', err);
    return null;
  }
}

export function invalidateDashboardCache() {
  invalidateClientCache('dashboard');
}

// ==========================================
// Authentication & Session Management APIs
// ==========================================

export async function loginUser(credentials) {
  const res = await requestApi('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Login failed. Please verify credentials.');
  }
  return await res.json();
}

export async function refreshAuthToken(refreshToken) {
  const res = await requestApi('/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Session refresh failed.');
  }
  return await res.json();
}

export async function getAuthProfile() {
  const res = await requestApi('/auth/me');
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to fetch user profile.');
  }
  return await res.json();
}

export async function logoutUser() {
  try {
    await requestApi('/auth/logout', { method: 'POST' });
  } catch (e) {
    console.warn('Backend logout call failed or offline:', e);
  }
  if (typeof window !== 'undefined') {
    localStorage.removeItem('arogya_access_token');
    localStorage.removeItem('arogya_refresh_token');
    localStorage.removeItem('arogya_user');
  }
}

export async function changeUserPassword(payload) {
  const res = await requestApi('/auth/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to update password.');
  }
  return await res.json();
}

export async function setupSuperAdmin(payload) {
  const res = await requestApi('/auth/setup-super-admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Super Admin setup failed.');
  }
  return await res.json();
}

// ==========================================
// RBAC & User Management APIs
// ==========================================

export async function getUsersList(params = {}) {
  const cacheKey = `users:${JSON.stringify(params)}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  const qs = new URLSearchParams();
  if (params.search) qs.append('search', params.search);
  if (params.role) qs.append('role', params.role);
  if (params.is_active !== undefined) qs.append('is_active', params.is_active);

  const query = qs.toString() ? `?${qs.toString()}` : '';
  const res = await requestApi(`/users/${query}`);
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to load user list.');
  }
  const data = await res.json();
  setCachedData(cacheKey, data, 30000);
  return data;
}

export async function getUserById(userId) {
  const res = await requestApi(`/users/${encodeURIComponent(userId)}`);
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to fetch user details.');
  }
  return await res.json();
}

export async function createUserAccount(payload) {
  const res = await requestApi('/users/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(formatApiErrorMessage(errData, 'Failed to create user account.'));
  }
  invalidateClientCache('users');
  return await res.json();
}

export async function updateUserAccount(userId, payload) {
  const res = await requestApi(`/users/${encodeURIComponent(userId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(formatApiErrorMessage(errData, 'Failed to update user account.'));
  }
  invalidateClientCache('users');
  return await res.json();
}

export async function deleteUserAccount(userId) {
  const res = await requestApi(`/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(formatApiErrorMessage(errData, 'Failed to delete user account.'));
  }
  invalidateClientCache('users');
  return await res.json();
}

export async function adminResetPassword(userId, newPassword) {
  const res = await requestApi(`/users/${encodeURIComponent(userId)}/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ new_password: newPassword }),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(formatApiErrorMessage(errData, 'Failed to reset password.'));
  }
  invalidateClientCache('users');
  return await res.json();
}

export async function getAvailableRoles() {
  const cacheKey = 'roles:list';
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  const res = await requestApi('/users/roles');
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to fetch roles.');
  }
  const data = await res.json();
  setCachedData(cacheKey, data, 60000);
  return data;
}

export async function getAvailablePermissions() {
  const res = await requestApi('/users/permissions');
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to fetch permissions.');
  }
  return await res.json();
}

export async function getAuditLogs(params = {}) {
  const qs = new URLSearchParams();
  if (params.search) qs.append('search', params.search);
  if (params.user_id) qs.append('user_id', params.user_id);
  if (params.action) qs.append('action', params.action);
  if (params.limit) qs.append('limit', params.limit);

  const query = qs.toString() ? `?${qs.toString()}` : '';
  const res = await requestApi(`/users/audit-logs${query}`);
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to fetch audit logs.');
  }
  return await res.json();
}

// ==========================================
// DIGITAL CONSULTATION & E-PRESCRIPTION SERVICES
// ==========================================

export async function getConsultations(params = {}) {
  try {
    const qs = new URLSearchParams();
    if (params.doctor_id) qs.append('doctor_id', params.doctor_id);
    if (params.patient_id) qs.append('patient_id', params.patient_id);
    if (params.appointment_id) qs.append('appointment_id', params.appointment_id);
    if (params.status) qs.append('status', params.status);
    if (params.date) qs.append('date', params.date);
    if (params.search) qs.append('search', params.search);
    if (params.limit) qs.append('limit', params.limit);

    const query = qs.toString() ? `?${qs.toString()}` : '';
    const res = await requestApi(`/consultations${query}`);
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Failed to fetch consultations.');
    }
    return await res.json();
  } catch (err) {
    console.error('Error fetching consultations:', err);
    throw err;
  }
}

export async function getConsultationById(id) {
  try {
    const res = await requestApi(`/consultations/${encodeURIComponent(id)}`);
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Failed to fetch consultation.');
    }
    return await res.json();
  } catch (err) {
    console.error(`Error fetching consultation ${id}:`, err);
    throw err;
  }
}

export async function getPatientConsultationHistory(patientId) {
  try {
    const res = await requestApi(`/consultations/patient/${encodeURIComponent(patientId)}/history`);
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Failed to fetch patient consultation history.');
    }
    return await res.json();
  } catch (err) {
    console.error('Error fetching patient history:', err);
    return [];
  }
}

export async function createConsultation(payload) {
  try {
    const res = await requestApi('/consultations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Failed to save consultation.');
    }
    invalidateClientCache('consultations');
    invalidateClientCache('appointments');
    invalidateClientCache('patients');
    invalidateClientCache('dashboard');
    return await res.json();
  } catch (err) {
    console.error('Error saving consultation:', err);
    throw err;
  }
}

export async function updateConsultation(id, payload) {
  try {
    const res = await requestApi(`/consultations/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Failed to update consultation.');
    }
    invalidateClientCache('consultations');
    invalidateClientCache('appointments');
    invalidateClientCache('patients');
    invalidateClientCache('dashboard');
    return await res.json();
  } catch (err) {
    console.error(`Error updating consultation ${id}:`, err);
    throw err;
  }
}

/**
 * Edit history of one appointment or consultation, newest first:
 * [{ edited_at, username, edited_by_name, edited_by_role, reason, changes: [{ field, previous, new }] }]
 */
export async function getAppointmentEditHistory(appointmentId) {
  const res = await requestApi(`/appointments/${encodeURIComponent(appointmentId)}/edit-history`);
  if (!res.ok) throw new Error('Could not load the appointment edit history.');
  return res.json();
}

export async function getConsultationEditHistory(consultationId) {
  const res = await requestApi(`/consultations/${encodeURIComponent(consultationId)}/edit-history`);
  if (!res.ok) throw new Error('Could not load the consultation edit history.');
  return res.json();
}

export async function completeConsultation(id) {
  try {
    const res = await requestApi(`/consultations/${encodeURIComponent(id)}/complete`, {
      method: 'POST',
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Failed to complete consultation.');
    }
    invalidateClientCache('consultations');
    invalidateClientCache('appointments');
    invalidateClientCache('patients');
    invalidateClientCache('dashboard');
    return await res.json();
  } catch (err) {
    console.error(`Error completing consultation ${id}:`, err);
    throw err;
  }
}

export async function changeConsultationPatient(id, newPatientId, notes = '') {
  try {
    const res = await requestApi(`/consultations/${encodeURIComponent(id)}/change-patient`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        new_patient_id: newPatientId,
        notes: notes,
      }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Failed to change patient.');
    }
    invalidateClientCache('consultations');
    invalidateClientCache('appointments');
    invalidateClientCache('patients');
    invalidateClientCache('dashboard');
    return await res.json();
  } catch (err) {
    console.error(`Error changing patient for consultation ${id}:`, err);
    throw err;
  }
}

// -------------------------------------------------------------
// REPORTS & ANALYTICS API CLIENTS
// -------------------------------------------------------------

function buildQueryString(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 'All') {
      query.append(key, value);
    }
  });
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

export async function getReportFilters() {
  const cacheKey = 'reports:filters';
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const res = await requestApi('/reports/filters');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    setCachedData(cacheKey, data, 120000);
    return data;
  } catch (err) {
    console.error('Error fetching report filters:', err);
    throw err;
  }
}

export async function getReportsOverview(params = {}) {
  const qs = buildQueryString(params);
  const cacheKey = `reports:overview:${qs}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const res = await requestApi(`/reports/overview${qs}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    setCachedData(cacheKey, data, 60000);
    return data;
  } catch (err) {
    console.error('Error fetching reports overview:', err);
    throw err;
  }
}

export async function getFinancialReports(params = {}) {
  const qs = buildQueryString(params);
  const cacheKey = `reports:financial:${qs}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const res = await requestApi(`/reports/financial${qs}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    setCachedData(cacheKey, data, 60000);
    return data;
  } catch (err) {
    console.error('Error fetching financial reports:', err);
    throw err;
  }
}

export async function getPatientReports(params = {}) {
  const qs = buildQueryString(params);
  const cacheKey = `reports:patients:${qs}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const res = await requestApi(`/reports/patients${qs}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    setCachedData(cacheKey, data, 60000);
    return data;
  } catch (err) {
    console.error('Error fetching patient reports:', err);
    throw err;
  }
}

export async function getAppointmentReports(params = {}) {
  const qs = buildQueryString(params);
  const cacheKey = `reports:appointments:${qs}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const res = await requestApi(`/reports/appointments${qs}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    setCachedData(cacheKey, data, 60000);
    return data;
  } catch (err) {
    console.error('Error fetching appointment reports:', err);
    throw err;
  }
}

export async function getPharmacyReports(params = {}) {
  const qs = buildQueryString(params);
  const cacheKey = `reports:pharmacy:${qs}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const res = await requestApi(`/reports/pharmacy${qs}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    setCachedData(cacheKey, data, 60000);
    return data;
  } catch (err) {
    console.error('Error fetching pharmacy reports:', err);
    throw err;
  }
}

export async function getDoctorPerformanceReports(params = {}) {
  const qs = buildQueryString(params);
  const cacheKey = `reports:doctor-performance:${qs}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const res = await requestApi(`/reports/doctor-performance${qs}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    setCachedData(cacheKey, data, 60000);
    return data;
  } catch (err) {
    console.error('Error fetching doctor performance reports:', err);
    throw err;
  }
}

export async function exportReportCsv(reportType = 'overview', params = {}) {
  try {
    const queryParams = { report_type: reportType, ...params };
    const qs = buildQueryString(queryParams);
    const res = await requestApi(`/reports/export${qs}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Goclinicbox_${reportType}_report.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
    return true;
  } catch (err) {
    console.error('Error exporting report CSV:', err);
    throw err;
  }
}





