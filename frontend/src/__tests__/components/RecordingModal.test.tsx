import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import RecordingModal from '../../components/RecordingModal';

// Mock hooks and API utilities
vi.mock('../../hooks/useRecorder', () => ({
  useRecorder: () => ({
    supported: true,
    recording: false,
    paused: false,
    duration: 0,
    audioChunks: [new Blob(['data'], { type: 'audio/webm' })],
    start: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    stop: vi.fn(),
    reset: vi.fn()
  })
}));

const uploadSpeechMock = vi.fn().mockResolvedValue({ id: 'speech-123' });
const convertToWavMock = vi.fn().mockResolvedValue(new Blob(['wavdata'], { type: 'audio/wav' }));

vi.mock('../../api/speeches', () => ({ uploadSpeech: (...args: any[]) => uploadSpeechMock(...args) }));
vi.mock('../../utils/audioConverter', () => ({ convertToWav: (...args: any[]) => convertToWavMock(...args) }));

beforeEach(() => {
  localStorage.setItem('authToken', 'token');
  uploadSpeechMock.mockClear();
  convertToWavMock.mockClear();
  (global as any).URL = (global as any).URL || {};
  (global as any).URL.createObjectURL = vi.fn().mockReturnValue('blob://preview');
});

describe('RecordingModal', () => {
  it('shows upload button when blob ready and title entered', async () => {
    const onClose = vi.fn();
    const onSuccess = vi.fn();
    render(<RecordingModal open={true} onClose={onClose} onSuccess={onSuccess} />);
    // Title input should be present
    const titleInput = screen.getAllByRole('textbox')[0];
    fireEvent.change(titleInput, { target: { value: 'Practice Session' } });
    const uploadBtn = screen.getByRole('button', { name: /Upload Recording/i });
    expect(uploadBtn).toBeEnabled();

    await act(async () => {
      fireEvent.click(uploadBtn);
    });

    expect(convertToWavMock).toHaveBeenCalled();
    expect(uploadSpeechMock).toHaveBeenCalled();
    expect(onSuccess).toHaveBeenCalledWith('speech-123');
    expect(onClose).toHaveBeenCalled();
  });

  it('shows validation error when title missing', async () => {
    render(<RecordingModal open={true} onClose={vi.fn()} onSuccess={vi.fn()} />);
    const uploadBtn = screen.getByRole('button', { name: /Upload Recording/i });
    await act(async () => {
      fireEvent.click(uploadBtn);
    });
    expect(screen.getByText(/Please enter a title/i)).toBeInTheDocument();
    expect(uploadSpeechMock).not.toHaveBeenCalled();
  });
});
