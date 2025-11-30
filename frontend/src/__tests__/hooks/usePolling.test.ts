import { renderHook, act } from '@testing-library/react';
import { usePolling } from '../../hooks/usePolling';

jest.useFakeTimers();

describe('usePolling', () => {
  it('calls queryFn immediately and at interval until stopCondition met', async () => {
    const queryFn = jest.fn().mockResolvedValueOnce({ status: 'uploaded' }).mockResolvedValueOnce({ status: 'feedback_ready' });
    const stopCondition = (data: any) => data.status === 'feedback_ready';

    const { result } = renderHook(() => usePolling({ queryFn, interval: 1000, enabled: true, stopCondition }));

    // Initial call
    expect(queryFn).toHaveBeenCalledTimes(1);

    // Advance timer to trigger next poll
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });

    expect(queryFn).toHaveBeenCalledTimes(2);
    expect(result.current.error).toBeNull();
  });

  it('supports manual start/stop', async () => {
    const queryFn = jest.fn().mockResolvedValue({});
    const { result } = renderHook(() => usePolling({ queryFn, interval: 500, enabled: false }));

    expect(queryFn).toHaveBeenCalledTimes(0);

    await act(async () => {
      result.current.startPolling();
      jest.advanceTimersByTime(500);
      result.current.stopPolling();
    });

    expect(queryFn).toHaveBeenCalledTimes(1);
  });
});
