import { useCallback, useEffect, useRef, useState } from 'react';

export function usePolling<T>(options: {
  queryFn: () => Promise<T>;
  interval?: number;
  enabled?: boolean;
  stopCondition?: (data: T) => boolean;
}) {
  const { queryFn, interval = 2000, enabled = true, stopCondition } = options;
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const isPollingRef = useRef<boolean>(false);
  const inFlightRef = useRef<boolean>(false);

  const poll = useCallback(async () => {
    if (inFlightRef.current) return; // prevent overlapping requests
    inFlightRef.current = true;
    setLoading(true);
    try {
      const result = await queryFn();
      setData(result);
      if (stopCondition && stopCondition(result)) {
        stopPolling();
      }
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'Polling error');
    } finally {
      setLoading(false);
      inFlightRef.current = false;
    }
  }, [queryFn, stopCondition]);

  const startPolling = useCallback(() => {
    if (isPollingRef.current) return;
    isPollingRef.current = true;
    poll();
    const minInterval = 2000; // enforce reasonable lower bound to avoid resource exhaustion
    const effectiveInterval = Math.max(interval ?? minInterval, minInterval);
    timerRef.current = window.setInterval(poll, effectiveInterval);
  }, [poll, interval]);

  const stopPolling = useCallback(() => {
    isPollingRef.current = false;
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (enabled) startPolling();
    return () => stopPolling();
  }, [enabled, startPolling, stopPolling]);

  return { data, loading, error, startPolling, stopPolling };
}
