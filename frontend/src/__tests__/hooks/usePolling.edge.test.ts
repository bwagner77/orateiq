import { describe, it, expect, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { usePolling } from '../../hooks/usePolling'

describe('usePolling edge cases', () => {
  it('does nothing when disabled', async () => {
    const queryFn = vi.fn().mockResolvedValue({ ok: true })
    const onUpdate = vi.fn()
    const { result } = renderHook(() => usePolling({ queryFn, interval: 10, enabled: false, onUpdate }))
    // When disabled, hook should not start polling; some implementations may not set isPolling
    expect(result.current.isPolling === false || result.current.isPolling === undefined).toBe(true)
    expect(queryFn).not.toHaveBeenCalled()
  })

  it('cleans interval on unmount', async () => {
    vi.useFakeTimers()
    const queryFn = vi.fn().mockResolvedValue({ ok: true })
    const onUpdate = vi.fn()
    const { unmount } = renderHook(() => usePolling({ queryFn, interval: 10, enabled: true, onUpdate }))
    unmount()
    // advance timers to ensure no further calls
    vi.advanceTimersByTime(50)
    expect(queryFn).toHaveBeenCalledTimes(1) // initial call only
    vi.useRealTimers()
  })
})
