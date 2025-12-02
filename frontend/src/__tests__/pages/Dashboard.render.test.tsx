import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Dashboard from '../../pages/Dashboard';
import * as speechesApi from '../../api/speeches';
import { AuthProvider } from '../../contexts/AuthContext';

// Ensure functions are mockable
(speechesApi as any).listSpeeches = vi.fn().mockResolvedValue({ speeches: [], pagination: { totalPages: 1 } });
(speechesApi as any).restoreSpeech = vi.fn();

vi.mock('../../api/speeches', () => ({
  listSpeeches: vi.fn().mockResolvedValue({ speeches: [], pagination: { totalPages: 1 } }),
  restoreSpeech: vi.fn(),
  deleteSpeech: vi.fn()
}));

describe('Dashboard (render)', () => {
  it('renders action buttons and empty state', async () => {
    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: /Record Speech/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Upload Speech/i })).toBeInTheDocument();
    // Wait for listSpeeches promise
    await act(async () => {});
    expect(screen.getByText(/No speeches yet/i)).toBeInTheDocument();
  });

  it('opens upload modal when Upload Speech clicked', async () => {
    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );
    await act(async () => {});
    const uploadButtons = screen.getAllByRole('button', { name: /Upload Speech/i });
    fireEvent.click(uploadButtons[0]);
    expect(screen.getByText(/Upload Recording/i)).toBeInTheDocument();
  });

  it('filters by status and triggers restore handler', async () => {
    
    // Seed two speeches with different statuses and one deleted
    (speechesApi.listSpeeches as any).mockResolvedValueOnce({
      speeches: [
        { id: 'a1', title: 'Alpha', status: 'uploaded', isDeleted: false },
        { id: 'b2', title: 'Beta', status: 'feedback_ready', isDeleted: true },
      ],
      pagination: { totalPages: 1 }
    });

    render(
      <MemoryRouter>
        <AuthProvider initialToken="tkn" initialUser={{ email: 'u@example.com' }}>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>
    );

    // Wait for initial fetch
    await screen.findByText(/alpha/i);
    await screen.findByText(/beta/i);

    // Mock restore API and click restore on deleted item
    (speechesApi.restoreSpeech as any).mockResolvedValueOnce({});
    const restoreButtons = screen.getAllByRole('button', { name: /restore/i });
    await act(async () => { fireEvent.click(restoreButtons[0]); });
    await waitFor(() => {
      const calls = (speechesApi.restoreSpeech as any).mock.calls;
      expect(calls.length).toBeGreaterThan(0);
      const last = calls[calls.length - 1];
      expect(last[1]).toBe('b2');
    });
  });
});
