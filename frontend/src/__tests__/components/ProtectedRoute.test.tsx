import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProtectedRoute from '../../components/ProtectedRoute';
import { AuthProvider } from '../../contexts/AuthContext';

// Minimal stub provider to force auth state by localStorage preset
function withStoredAuth(children: React.ReactNode, token?: string) {
  if (token) {
    localStorage.setItem('orateiq.auth', JSON.stringify({ user: { id: 'u', email: 'e@example.com' }, accessToken: token, refreshToken: 'r' }));
  } else {
    localStorage.removeItem('orateiq.auth');
  }
  return <AuthProvider>{children}</AuthProvider>;
}

describe('ProtectedRoute', () => {
  it('renders children when authenticated', () => {
    render(<MemoryRouter>{withStoredAuth(<ProtectedRoute><div>Secret</div></ProtectedRoute>, 'tok123')}</MemoryRouter>);
    expect(screen.getByText('Secret')).toBeInTheDocument();
  });
  it('redirects (no child text) when unauthenticated', () => {
    render(<MemoryRouter>{withStoredAuth(<ProtectedRoute><div>Secret</div></ProtectedRoute>)}</MemoryRouter>);
    expect(screen.queryByText('Secret')).toBeNull();
  });
});
