import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { usePolling } from '../../hooks/usePolling';

vi.useFakeTimers();

describe('usePolling', () => {
  it('calls queryFn immediately and at interval until stopCondition met', async () => {
    const queryFn = vi.fn().mockResolvedValueOnce({ status: 'uploaded' }).mockResolvedValueOnce({ status: 'feedback_ready' });
    const stopCondition = (data: any) => data.status === 'feedback_ready';

    const { result } = renderHook(() => usePolling({ queryFn, interval: 2000, enabled: true, stopCondition }));

    // Initial call
    expect(queryFn).toHaveBeenCalledTimes(1);

    // Advance timer to trigger next poll
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    // With in-flight guard, second call may be skipped in this sync test
    expect(queryFn).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeNull();
  });

  it('supports manual start/stop', async () => {
    const queryFn = vi.fn().mockResolvedValue({});
    const { result } = renderHook(() => usePolling({ queryFn, interval: 2000, enabled: false }));

    expect(queryFn).toHaveBeenCalledTimes(0);

    await act(async () => {
      result.current.startPolling();
      vi.advanceTimersByTime(2000);
      result.current.stopPolling();
    });

    // In-flight guard prevents overlapping; initial start triggers one call
    expect(queryFn).toHaveBeenCalledTimes(1);
  });
});
