import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useRecorder } from '../../hooks/useRecorder';

class MockMediaRecorder {
  ondataavailable: ((e: any) => void) | null = null;
  onstop: (() => void) | null = null;
  state: 'inactive' | 'recording' | 'paused' = 'inactive';
  constructor(public stream: MediaStream, public opts: any) {}
  start() { this.state = 'recording'; }
  pause() { if (this.state === 'recording') this.state = 'paused'; }
  resume() { if (this.state === 'paused') this.state = 'recording'; }
  stop() { this.state = 'inactive'; this.onstop?.(); }
}

describe('useRecorder', () => {
  beforeEach(() => {
    (global as any).MediaRecorder = MockMediaRecorder as any;
    (global as any).navigator = {
      mediaDevices: {
        getUserMedia: vi.fn().mockResolvedValue(new MediaStream()),
      },
    };
  });

  it('starts and stops recording', async () => {
    const { result } = renderHook(() => useRecorder());
    await act(async () => { await result.current.start(); });
    expect(result.current.recording).toBe(true);
    act(() => { result.current.stop(); });
    expect(result.current.recording).toBe(false);
  });

  it('pauses and resumes', async () => {
    const { result } = renderHook(() => useRecorder());
    await act(async () => { await result.current.start(); });
    act(() => { result.current.pause(); });
    expect(result.current.paused).toBe(true);
    act(() => { result.current.resume(); });
    expect(result.current.paused).toBe(false);
  });
});
