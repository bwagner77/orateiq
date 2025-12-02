import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useRecorder } from '../../hooks/useRecorder';

class MockMediaStream {
  getTracks() { return [{ stop: vi.fn() }]; }
}

class MockMediaRecorder {
  static isTypeSupported(_mt: string) { return true; }
  ondataavailable: ((e: any) => void) | null = null;
  onstop: (() => void) | null = null;
  state: 'inactive' | 'recording' | 'paused' = 'inactive';
  constructor(public stream: MediaStream, public opts: any) {}
  start(_timeslice?: number) {
    this.state = 'recording';
    this.ondataavailable?.({ data: new Blob(["data"], { type: 'audio/webm' }) });
  }
  pause() { if (this.state === 'recording') this.state = 'paused'; }
  resume() { if (this.state === 'paused') this.state = 'recording'; }
  stop() { this.state = 'inactive'; this.onstop?.(); }
}

describe('useRecorder', () => {
  beforeEach(() => {
    (global as any).MediaStream = MockMediaStream as any;
    (global as any).MediaRecorder = MockMediaRecorder as any;
    (global as any).navigator = {
      mediaDevices: {
        getUserMedia: vi.fn().mockResolvedValue(new MockMediaStream()),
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

  it('falls back mimeType when opus unsupported', async () => {
    (global as any).MediaRecorder.isTypeSupported = () => false;
    const { result } = renderHook(() => useRecorder());
    await act(async () => { await result.current.start(); });
    act(() => { result.current.stop(); });
  });

  it('collects audio chunks on dataavailable', async () => {
    const { result } = renderHook(() => useRecorder());
    await act(async () => { await result.current.start(); });
    expect(result.current.audioChunks.length).toBeGreaterThan(0);
    act(() => { result.current.stop(); });
  });

  it('auto-stops when reaching maxDurationSeconds', async () => {
    const { result } = renderHook(() => useRecorder({ maxDurationSeconds: 1 }));
    await act(async () => { await result.current.start(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 1100)); });
    expect(result.current.recording).toBe(false);
  });
});
