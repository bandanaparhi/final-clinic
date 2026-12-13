/**
 * Persistent dashboard snapshot (IndexedDB).
 *
 * After every successful sync, the raw dashboard data (metrics, appointments,
 * patients, medicines, doctors, invoices) is saved per user. On the next page
 * load or login it is shown immediately while fresh data is fetched in the
 * background, so the dashboard never starts from zeros.
 *
 * IndexedDB instead of localStorage: no ~5 MB cap as invoices grow, and large
 * writes don't block the UI thread. Everything here is best-effort: if storage is
 * unavailable (private mode, quota, old browser) the app just works without it.
 * Snapshots contain patient data, so they are deleted on logout.
 */

const DB_NAME = 'clinic-dashboard-cache';
const DB_VERSION = 1;
const STORE = 'snapshots';
// Bump when the snapshot shape changes; older snapshots are then ignored.
const SNAPSHOT_VERSION = 1;
// Snapshots older than this are not shown at all (data could be badly outdated).
const MAX_SNAPSHOT_AGE_MS = 7 * 24 * 60 * 60 * 1000;

let dbPromise = null;

function openDb() {
  if (typeof window === 'undefined' || !window.indexedDB) return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) {
          req.result.createObjectStore(STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch (_) {
      resolve(null);
    }
  });
  return dbPromise;
}

function run(mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) return resolve(null);
        try {
          const tx = db.transaction(STORE, mode);
          const result = fn(tx.objectStore(STORE));
          tx.oncomplete = () => resolve(result && 'result' in result ? result.result : true);
          tx.onerror = () => resolve(null);
          tx.onabort = () => resolve(null);
        } catch (_) {
          resolve(null);
        }
      })
  );
}

const keyFor = (userId) => `user:${userId}`;

/** Resolve the saved snapshot for a user, or null. Never rejects. */
export async function loadDashboardSnapshot(userId) {
  if (!userId) return null;
  const entry = await run('readonly', (store) => store.get(keyFor(userId)));
  if (!entry || entry.version !== SNAPSHOT_VERSION || !entry.data) return null;
  if (Date.now() - (entry.savedAt || 0) > MAX_SNAPSHOT_AGE_MS) return null;
  return entry;
}

/** Like loadDashboardSnapshot, but gives up after `ms` so a slow disk never delays startup. */
export function loadDashboardSnapshotWithin(userId, ms = 400) {
  return Promise.race([
    loadDashboardSnapshot(userId),
    new Promise((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

export async function saveDashboardSnapshot(userId, data) {
  if (!userId || !data) return;
  await run('readwrite', (store) =>
    store.put({ version: SNAPSHOT_VERSION, savedAt: Date.now(), data }, keyFor(userId))
  );
}

/** Delete every user's snapshot (called on logout). */
export async function clearDashboardSnapshots() {
  await run('readwrite', (store) => store.clear());
}
