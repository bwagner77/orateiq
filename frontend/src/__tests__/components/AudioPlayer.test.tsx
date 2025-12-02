import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import AudioPlayer from '../../components/AudioPlayer';

const getAudioUrlMock = vi.fn().mockResolvedValue({ url: 'https://example.com/audio.wav', ttlSeconds: 600, expiresAt: new Date().toISOString() });
vi.mock('../../api/speeches', () => ({ getAudioUrl: (...args: any[]) => getAudioUrlMock(...args) }));

class MockAudio {
  public currentTime = 0;
  public duration = 90;
  private listeners: Record<string, Function[]> = {};
  constructor(public src: string) {}
  addEventListener(type: string, cb: any) {
    if (!this.listeners[type]) this.listeners[type] = [];
    this.listeners[type].push(cb);
  }
  removeEventListener(type: string, cb: any) {
    this.listeners[type] = (this.listeners[type] || []).filter(f => f !== cb);
  }
  play = vi.fn().mockImplementation(() => {
    // simulate time progression
    this.currentTime = 5;
    this.emit('timeupdate');
  });
  pause = vi.fn().mockImplementation(() => {
    this.emit('timeupdate');
  });
  emit(type: string) {
    (this.listeners[type] || []).forEach(cb => cb());
  }
}

beforeEach(() => {
  (global as any).Audio = MockAudio as any;
  localStorage.setItem('authToken', 'token');
  getAudioUrlMock.mockClear();
  // track last instance for manual event emission
  (global as any).__lastAudio = null;
  const OriginalAudio = (global as any).Audio;
  (global as any).Audio = class extends OriginalAudio {
    constructor(src: string) {
      super(src);
      (global as any).__lastAudio = this;
    }
  };
});

afterEach(() => {
  delete (global as any).Audio;
});

describe('AudioPlayer', () => {
  it('fetches audio URL and renders controls', async () => {
    render(<AudioPlayer speechId="abc123" />);
    // Wait for promise microtask
    await act(async () => {});
    expect(getAudioUrlMock).toHaveBeenCalled();
    const playButton = screen.getByRole('button', { name: /Play/i });
    expect(playButton).toBeInTheDocument();
  });

  it('toggles play/pause', async () => {
    render(<AudioPlayer speechId="abc123" />);
    await act(async () => {});
    const playButton = screen.getByRole('button', { name: /Play/i });
    fireEvent.click(playButton);
    expect(playButton).toHaveAttribute('aria-label', 'Pause');
    fireEvent.click(playButton);
    expect(playButton).toHaveAttribute('aria-label', 'Play');
  });

  it('seeks when range changes', async () => {
    render(<AudioPlayer speechId="abc123" />);
    await act(async () => {});
    const inst = (global as any).__lastAudio;
    act(() => { inst.emit('durationchange'); });
    const slider = screen.getByRole('slider', { name: /Seek audio/i });
    fireEvent.change(slider, { target: { value: '30' } });
    act(() => { inst.currentTime = 30; inst.emit('timeupdate'); });
    expect(screen.getByText(/0:30/)).toBeInTheDocument();
  });
});
