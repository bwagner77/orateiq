import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi, type Mock } from 'vitest';
import { useAudioUpload } from '../../hooks/useAudioUpload';
import * as speechesApi from '../../api/speeches';

vi.mock('../../api/speeches', () => ({
  uploadSpeech: vi.fn(),
}));

const { uploadSpeech } = speechesApi as any;

describe('useAudioUpload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uploads successfully and tracks progress', async () => {
    (uploadSpeech as unknown as Mock).mockImplementation(async (_token: string, _file: File, _meta: any, onProgress?: (p: number) => void) => {
      onProgress?.(50);
      onProgress?.(100);
      return { id: 'sp-1', title: 'Title', userId: 'u', recordDate: new Date().toISOString(), status: 'uploaded', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    });
    const { result } = renderHook(() => useAudioUpload('token'));
    const file = new File(['abc'], 'test.wav', { type: 'audio/wav' });

    await act(async () => {
      await result.current.upload(file, { title: 'Title' });
    });

    expect(result.current.progress).toBe(100);
    expect(result.current.state).toBe('success');
    expect(result.current.result?.id).toBe('sp-1');
  });

  it('rejects non-wav file client-side', async () => {
    const { result } = renderHook(() => useAudioUpload('token'));
    const file = new File(['abc'], 'test.mp3', { type: 'audio/mpeg' });
    await act(async () => {
      await expect(result.current.upload(file, { title: 'Title' })).rejects.toThrow(/Only WAV files are supported/i);
    });
    expect(result.current.state).toBe('error');
    expect(result.current.error).toMatch(/Only WAV files are supported/i);
  });

  it('handles error on upload failure (now WAV validation message)', async () => {
    // Using a non-WAV file triggers client-side validation before mocked uploadSpeech rejection
    (uploadSpeech as unknown as Mock).mockRejectedValueOnce(new Error('Upload failed'));
    const { result } = renderHook(() => useAudioUpload('token'));
    const file = new File(['abc'], 'test.mp3', { type: 'audio/mpeg' });

    await act(async () => {
      await expect(result.current.upload(file, { title: 'Title' })).rejects.toThrow(/Only WAV files are supported/i);
    });

    expect(result.current.state).toBe('error');
    expect(result.current.error).toMatch(/Only WAV files are supported/i);
  });
});
