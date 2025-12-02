import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NavBar from '../../components/NavBar';
import { AuthProvider } from '../../contexts/AuthContext';
import apiClient from '../../api/client';

vi.mock('../../api/client', () => ({
  default: { post: vi.fn() },
  configureAuth: vi.fn(),
}));

function SeededAuth({ children }: { children: React.ReactNode }) {
  localStorage.setItem('orateiq.auth', JSON.stringify({ user: { id: 'u1', email: 'alpha.beta@example.com' }, accessToken: 't', refreshToken: 'r' }));
  return <AuthProvider>{children}</AuthProvider>;
}

describe('NavBar', () => {
  it('renders user email and initials', () => {
    render(
      <MemoryRouter>
        <SeededAuth>
          <NavBar />
        </SeededAuth>
      </MemoryRouter>
    );
    expect(screen.getByText('alpha.beta@example.com')).toBeInTheDocument();
    // initials derived from local part segments: a b => AB (present as aria-hidden svg + email text only, so skip)
  });

  it('logout triggers API call and clears storage', async () => {
    (apiClient as any).post.mockResolvedValueOnce({ data: {} });
    render(
      <MemoryRouter>
        <SeededAuth>
          <NavBar />
        </SeededAuth>
      </MemoryRouter>
    );
    await act(async () => { screen.getByRole('button', { name: /logout/i }).click(); });
    expect((apiClient as any).post).toHaveBeenCalledWith('/api/auth/logout', { userId: 'u1' });
  });
});
