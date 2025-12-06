import { describe, it, expect, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { axe } from 'jest-axe';
import SpeechDetail from '../../pages/SpeechDetail';

vi.mock('../../api/speeches', () => {
  const base = {
    id: 's1',
    title: 'Demo Speech',
    status: 'uploaded',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    transcript: null,
    aiFeedback: null
  };
  return {
    getSpeech: vi.fn().mockResolvedValue(base),
    getSpeechStatus: vi.fn().mockResolvedValue({ status: 'uploaded', updatedAt: base.updatedAt, lastStageTimestamps: {} }),
    updateSpeech: vi.fn(),
    deleteSpeech: vi.fn(),
    getAudioUrl: vi.fn().mockResolvedValue({ url: 'https://example.com/audio.wav', ttlSeconds: 600, expiresAt: new Date().toISOString() })
  };
});

vi.mock('../../api/feedback', () => ({ getFeedback: vi.fn().mockResolvedValue({ feedback: null }) }));

vi.mock('../../hooks/usePolling', () => ({
  usePolling: () => ({ data: { status: 'uploaded', lastStageTimestamps: {}, updatedAt: new Date().toISOString() } })
}));

describe('SpeechDetail (a11y)', () => {
  it('has no detectable accessibility violations', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/speeches/s1"]}>
        <Routes>
          <Route path="/speeches/:id" element={<SpeechDetail />} />
        </Routes>
      </MemoryRouter>
    );

    await act(async () => {});

    const results = await axe(container);
    expect(results.violations.length).toBe(0);
  });
});
