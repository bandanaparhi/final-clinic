'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getPatientsPage, isAbortError } from '@/services/api';
import { onClinicDataChange } from '@/services/realtime';

/**
 * The patient registry, paged and searched on the server so the screen never
 * downloads every patient. Typing waits briefly (debounce) and cancels the previous
 * search. The current page reloads after any change to clinic data.
 */
export default function usePatientsPage(search, pageSize = 50) {
  const [page, setPage] = useState(0);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const query = (search || '').trim();
  const lastQueryRef = useRef(query);

  // A new search starts again at the first page.
  if (lastQueryRef.current !== query) {
    lastQueryRef.current = query;
    if (page !== 0) setPage(0);
  }

  useEffect(() => {
    const controller = new AbortController();
    const delay = query ? 250 : 0;
    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const result = await getPatientsPage({
          search: query,
          limit: pageSize,
          offset: page * pageSize,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        // A deletion can leave the current page past the end: step back.
        if (result.items.length === 0 && page > 0 && result.total > 0) {
          setPage(Math.max(0, Math.ceil(result.total / pageSize) - 1));
          return;
        }
        setItems(result.items);
        setTotal(result.total);
        setError(null);
      } catch (err) {
        if (!isAbortError(err)) setError(err.message || "Couldn't load patients");
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, page, pageSize, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => onClinicDataChange(reload), [reload]);

  return {
    items,
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    pageSize,
    setPage,
    isLoading,
    error,
    reload,
  };
}
