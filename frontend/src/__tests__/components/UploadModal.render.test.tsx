import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom';
import UploadModal from '../../components/UploadModal';
vi.mock('../../hooks/useAudioUpload', () => ({
  useAudioUpload: () => ({
    upload: vi.fn().mockResolvedValue({ speechId: 'test-id' }),
    uploading: false,
    progress: 0,
    error: null,
    reset: vi.fn()
  })
}))

describe('UploadModal (render)', () => {
  beforeEach(() => {
    // Mock localStorage.getItem for authToken
    vi.spyOn(window.localStorage.__proto__, 'getItem').mockImplementation((key: string) => {
      if (key === 'authToken') return 'test-token';
      return null as any;
    });

    // useAudioUpload is mocked at module level above
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  it('renders title and disabled upload button initially', () => {
    render(<UploadModal onClose={() => {}} />);
    expect(screen.getByText(/Upload Recording/i)).toBeInTheDocument();
    const uploadBtn = screen.getByRole('button', { name: /Upload/i });
    expect(uploadBtn).toBeDisabled();
  });
});
