/**
 * Realtime Synchronization Engine for Clinic Management System
 * Supports:
 * 1. Server-Sent Events (SSE) from FastAPI backend
 * 2. Cross-tab BroadcastChannel for 0ms same-browser sync between Receptionist and Doctor
 * 3. window.storage fallback for cross-tab sync
 * 4. Custom DOM Event Dispatching for React components
 */

import { getBaseApiUrl, invalidateClientCache, invalidateClientCacheForResource, getApiClientId } from './api';

let sseConnection = null;
let broadcastChannel = null;
let reconnectTimer = null;
let sseHadError = false;
const listeners = new Set();

const BROADCAST_CHANNEL_NAME = 'clinic_realtime_events';
const STORAGE_SYNC_KEY = 'clinic_realtime_sync_event';

/**
 * Initialize Cross-tab BroadcastChannel
 */
function initBroadcastChannel() {
  if (typeof window === 'undefined') return;

  if ('BroadcastChannel' in window) {
    try {
      if (!broadcastChannel) {
        broadcastChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        broadcastChannel.onmessage = (event) => {
          if (event && event.data) {
            handleIncomingRealtimeMessage(event.data, false);
          }
        };
      }
    } catch (e) {
      console.warn('BroadcastChannel not supported or error:', e);
    }
  }

  // Fallback: storage event
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_SYNC_KEY && e.newValue) {
      try {
        const payload = JSON.parse(e.newValue);
        handleIncomingRealtimeMessage(payload, false);
      } catch (_) {}
    }
  });
}

/**
 * Initialize Server-Sent Events (SSE) Connection
 */
export function initRealtimeSSE() {
  if (typeof window === 'undefined') return;

  initBroadcastChannel();

  if (sseConnection) return;

  try {
    const apiBase = getBaseApiUrl();
    const sseUrl = `${apiBase}/realtime/events`;

    sseConnection = new EventSource(sseUrl);

    sseConnection.onopen = () => {
      // Clear any reconnect timer
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      // Changes made while we were disconnected were never announced to us:
      // resync once now instead of trusting cached data.
      if (sseHadError) {
        sseHadError = false;
        handleIncomingRealtimeMessage({ type: 'data_changed', data: { resource: '*', reason: 'reconnect' } }, false);
      }
    };

    sseConnection.onmessage = (event) => {
      if (!event.data) return;
      try {
        const parsed = JSON.parse(event.data);
        handleIncomingRealtimeMessage(parsed, true);
      } catch (err) {
        // Ping or non-JSON message
      }
    };

    sseConnection.onerror = () => {
      sseHadError = true;
      if (sseConnection) {
        sseConnection.close();
        sseConnection = null;
      }
      // Reconnect after 15 seconds
      if (!reconnectTimer) {
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          initRealtimeSSE();
        }, 15000);
      }
    };
  } catch (err) {
    console.warn('Could not establish SSE connection:', err);
  }
}

/**
 * Handle incoming message from SSE or BroadcastChannel
 */
function handleIncomingRealtimeMessage(payload, broadcastToTabs = false) {
  if (!payload || !payload.type) return;

  const eventType = payload.type;
  const eventData = payload.data || {};

  // The server announces every write, including this tab's own. Those were already
  // handled locally the moment the request succeeded, so skip the echo.
  if (eventType === 'data_changed' && broadcastToTabs && eventData.origin && eventData.origin === getApiClientId()) {
    return;
  }

  if (eventType === 'data_changed') {
    // Only the reads that section's writes can change (all of them for '*' or unknown).
    invalidateClientCacheForResource(eventData.resource);
  }

  // 1. Invalidate caches immediately
  if (
    eventType === 'appointment_created' ||
    eventType === 'appointment_updated' ||
    eventType === 'appointment_deleted'
  ) {
    invalidateClientCache('appointments');
    invalidateClientCache('dashboard');
  }

  if (eventType === 'consultation_saved') {
    invalidateClientCache('consultations');
    invalidateClientCache('appointments');
    invalidateClientCache('dashboard');
  }

  // 2. Dispatch custom DOM events for any React component listening
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(`clinic:${eventType}`, { detail: eventData })
    );
    window.dispatchEvent(
      new CustomEvent('clinic:realtime_sync', { detail: { type: eventType, data: eventData } })
    );

    // If this message came from SSE and we want to propagate it cross-tab:
    if (broadcastToTabs && broadcastChannel) {
      try {
        broadcastChannel.postMessage(payload);
      } catch (_) {}
    }
  }

  // 3. Notify internal registered subscriber callbacks
  listeners.forEach((callback) => {
    try {
      callback(eventType, eventData);
    } catch (e) {
      console.warn('Realtime subscriber error:', e);
    }
  });
}

/**
 * Broadcast an event from this tab to all other browser tabs immediately
 */
export function broadcastLocalRealtimeEvent(eventType, eventData = {}) {
  const payload = {
    type: eventType,
    data: eventData,
    timestamp: Date.now(),
  };

  // 1. Invalidate local cache
  if (eventType === 'data_changed') {
    invalidateClientCacheForResource(eventData.resource);
  }
  if (
    eventType === 'appointment_created' ||
    eventType === 'appointment_updated' ||
    eventType === 'appointment_deleted'
  ) {
    invalidateClientCache('appointments');
    invalidateClientCache('dashboard');
  }

  // 2. Broadcast via BroadcastChannel
  if (typeof window !== 'undefined') {
    initBroadcastChannel();

    if (broadcastChannel) {
      try {
        broadcastChannel.postMessage(payload);
      } catch (_) {}
    }

    // 3. Fallback via localStorage
    try {
      localStorage.setItem(STORAGE_SYNC_KEY, JSON.stringify(payload));
      setTimeout(() => {
        try {
          localStorage.removeItem(STORAGE_SYNC_KEY);
        } catch (_) {}
      }, 500);
    } catch (_) {}

    // 4. Dispatch local event in current tab too
    window.dispatchEvent(
      new CustomEvent(`clinic:${eventType}`, { detail: eventData })
    );
    window.dispatchEvent(
      new CustomEvent('clinic:realtime_sync', { detail: { type: eventType, data: eventData } })
    );
  }

  // 5. Notify local listeners
  listeners.forEach((cb) => {
    try {
      cb(eventType, eventData);
    } catch (_) {}
  });
}

/**
 * React hook or helper to subscribe to realtime events
 */
export function subscribeToRealtime(callback) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}


// Every event that means "clinic data may have changed". `data_changed` is emitted
// for every successful write (by the server and by this browser), so listening to
// it replaces timed polling.
const DATA_CHANGE_EVENTS = [
  'data_changed',
  'appointment_created',
  'appointment_updated',
  'appointment_deleted',
  'consultation_saved',
  'doctor_updated',
];

// The API section each named event belongs to (data_changed carries its own).
const EVENT_RESOURCE = {
  appointment_created: 'appointments',
  appointment_updated: 'appointments',
  appointment_deleted: 'appointments',
  consultation_saved: 'consultations',
  doctor_updated: 'doctors',
};

/** The API section an event is about: 'pharmacy', 'billing'..., or '*' when unknown. */
export function resourceOfEvent(type, detail) {
  if (type === 'data_changed') return (detail && detail.resource) || '*';
  return EVENT_RESOURCE[type] || '*';
}

/**
 * Run `callback` whenever clinic data changes anywhere (this tab, another tab, or
 * another device), coalescing bursts (a write plus its server echo) into one call.
 * The callback receives the list of API sections that changed ('*' = unknown/all).
 * Pass `{ resources: ['pharmacy', ...] }` to be called only for writes under those
 * sections (a '*' change always calls). Returns an unsubscribe function. Use this
 * instead of setInterval polling.
 */
export function onClinicDataChange(callback, wait = 300, options = {}) {
  if (typeof window === 'undefined') return () => {};
  const only = options.resources ? new Set(options.resources) : null;
  let timer = null;
  let changed = new Set();
  const handler = (event) => {
    const resource = resourceOfEvent(event.type.replace(/^clinic:/, ''), event.detail);
    if (only && resource !== '*' && !only.has(resource)) return;
    changed.add(resource);
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      const resources = Array.from(changed);
      changed = new Set();
      callback(resources);
    }, wait);
  };
  DATA_CHANGE_EVENTS.forEach((t) => window.addEventListener(`clinic:${t}`, handler));
  return () => {
    if (timer) clearTimeout(timer);
    DATA_CHANGE_EVENTS.forEach((t) => window.removeEventListener(`clinic:${t}`, handler));
  };
}
