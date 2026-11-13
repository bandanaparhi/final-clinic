/**
 * Realtime Synchronization Engine for Clinic Management System
 * Supports:
 * 1. Server-Sent Events (SSE) from FastAPI backend
 * 2. Cross-tab BroadcastChannel for 0ms same-browser sync between Receptionist and Doctor
 * 3. window.storage fallback for cross-tab sync
 * 4. Custom DOM Event Dispatching for React components
 */

import { invalidateClientCache } from './api';

let sseConnection = null;
let broadcastChannel = null;
let reconnectTimer = null;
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
    const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api/v1';
    const sseUrl = `${apiBase}/realtime/events`;

    sseConnection = new EventSource(sseUrl);

    sseConnection.onopen = () => {
      // Clear any reconnect timer
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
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
      if (sseConnection) {
        sseConnection.close();
        sseConnection = null;
      }
      // Reconnect after 3 seconds
      if (!reconnectTimer) {
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          initRealtimeSSE();
        }, 3000);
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

