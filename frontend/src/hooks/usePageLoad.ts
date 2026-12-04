import { useEffect, useState } from 'react';
import { MOCK_LATENCY_MS } from '../services/mockApi';

/**
 * Returns `true` while a page's data is "loading".
 * Today it waits for the mock latency; swap the timer for a real fetch when the API exists.
 */
export function usePageLoad(ms = MOCK_LATENCY_MS.page): boolean {
  const [loading, setLoading] = useState(ms > 0);

  useEffect(() => {
    if (ms <= 0) return;
    const timer = setTimeout(() => setLoading(false), ms);
    return () => clearTimeout(timer);
  }, [ms]);

  return loading;
}
