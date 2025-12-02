import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Login from '../../pages/Login';
import { AuthProvider } from '../../contexts/AuthContext';
import apiClient from '../../api/client';

vi.mock('../../api/client', () => ({
  default: { post: vi.fn() },
  configureAuth: vi.fn(),
}));

describe('Login page', () => {
  it('submits credentials and navigates on success', async () => {
    (apiClient as any).post.mockResolvedValueOnce({
      data: { accessToken: 'h.' + btoa(unescape(encodeURIComponent(JSON.stringify({ exp: Math.floor(Date.now()/1000)+3600 })))) + '.s', refreshToken: 'rt', user: { id: 'u', email: 'user@example.com' } },
    });
    const { container } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <Login />
        </AuthProvider>
      </MemoryRouter>
    );
    const inputs = container.querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: 'user@example.com' } });
    fireEvent.change(inputs[1], { target: { value: 'password123' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /sign in/i })); });
    expect((apiClient as any).post).toHaveBeenCalledWith('/api/auth/login', { email: 'user@example.com', password: 'password123' });
  });

  it('shows error on failed login', async () => {
    (apiClient as any).post.mockRejectedValueOnce({ response: { data: { error: { message: 'Bad creds' } } } });
    const { container } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <Login />
        </AuthProvider>
      </MemoryRouter>
    );
    const inputs = container.querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: 'wrong@example.com' } });
    fireEvent.change(inputs[1], { target: { value: 'x' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /sign in/i })); });
    expect(screen.getByText('Bad creds')).toBeInTheDocument();
  });
});
