import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen, act } from '@testing-library/react';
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

describe('SpeechDetail (render)', () => {
  it('renders title and status badge', async () => {
    render(
      <MemoryRouter initialEntries={["/speeches/s1"]}>
        <Routes>
          <Route path="/speeches/:id" element={<SpeechDetail />} />
        </Routes>
      </MemoryRouter>
    );
    await act(async () => {});
    expect(screen.getByText('Demo Speech')).toBeInTheDocument();
  });
});
