import { useCallback, useEffect, useRef, useState } from 'react';

export function usePolling<T>(options: {
  queryFn: () => Promise<T>;
  interval?: number;
  enabled?: boolean;
  stopCondition?: (data: T) => boolean;
  maxAttempts?: number;
}) {
  const { queryFn, interval = 2000, enabled = true, stopCondition, maxAttempts = 120 } = options;
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const isPollingRef = useRef<boolean>(false);
  const inFlightRef = useRef<boolean>(false);
  const attemptsRef = useRef<number>(0);
  const queryFnRef = useRef(queryFn);
  const stopConditionRef = useRef(stopCondition);
  const maxAttemptsRef = useRef(maxAttempts);
  const intervalRef = useRef(interval);

  // Keep refs updated with latest inputs without changing function identities
  useEffect(() => {
    queryFnRef.current = queryFn;
  }, [queryFn]);
  useEffect(() => {
    stopConditionRef.current = stopCondition;
  }, [stopCondition]);
  useEffect(() => {
    maxAttemptsRef.current = maxAttempts;
  }, [maxAttempts]);
  useEffect(() => {
    intervalRef.current = interval;
  }, [interval]);

  const poll = useCallback(async () => {
    if (inFlightRef.current) return; // prevent overlapping requests
    if (attemptsRef.current >= (maxAttemptsRef.current ?? 120)) {
      stopPolling();
      return;
    }
    inFlightRef.current = true;
    setLoading(true);
    try {
      const result = await queryFnRef.current();
      setData(result);
      if (stopConditionRef.current && stopConditionRef.current(result)) {
        stopPolling();
      }
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'Polling error');
    } finally {
      setLoading(false);
      inFlightRef.current = false;
      attemptsRef.current += 1;
    }
  }, []);

  const startPolling = useCallback(() => {
    if (isPollingRef.current) return;
    isPollingRef.current = true;
    attemptsRef.current = 0;
    poll();
    const minInterval = 2000; // enforce reasonable lower bound to avoid resource exhaustion
    const effectiveInterval = Math.max(intervalRef.current ?? minInterval, minInterval);
    timerRef.current = window.setInterval(poll, effectiveInterval);
  }, [poll]);

  const stopPolling = useCallback(() => {
    isPollingRef.current = false;
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (enabled) {
      startPolling();
    }
    return () => {
      stopPolling();
    };
    // Only react to enabled changes to avoid restarting due to inline functions
  }, [enabled]);

  return { data, loading, error, startPolling, stopPolling };
}
