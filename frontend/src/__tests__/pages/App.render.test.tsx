import React from 'react';
import { describe, it, expect } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import App from '../../App';
import { AuthProvider } from '../../contexts/AuthContext';

// Seed auth to allow protected routes to render
function renderWithAuth(initialPath: string) {
  localStorage.setItem('orateiq.auth', JSON.stringify({ user: { id: 'u1', email: 'user@example.com' }, accessToken: 'tok', refreshToken: 'rt' }));
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('App (shallow routes)', () => {
  it('renders Dashboard at root when authenticated', () => {
    renderWithAuth('/');
    // Expect dashboard action bar elements (Record / Upload buttons) or heading if present.
    expect(screen.getByRole('button', { name: /upload speech/i })).toBeInTheDocument();
  });
  it('renders Login page heading when navigating to /login', () => {
    localStorage.removeItem('orateiq.auth');
    renderWithAuth('/login');
    const headings = screen.getAllByText(/sign in/i);
    expect(headings[0]).toBeInTheDocument();
  });
});
