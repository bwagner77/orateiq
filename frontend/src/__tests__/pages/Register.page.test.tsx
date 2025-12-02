import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Register from '../../pages/Register';
import { AuthProvider } from '../../contexts/AuthContext';
import apiClient from '../../api/client';

vi.mock('../../api/client', () => ({
  default: { post: vi.fn() },
  configureAuth: vi.fn(),
}));

describe('Register page', () => {
  it('validates mismatched passwords', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/register"]}>
        <AuthProvider>
          <Register />
        </AuthProvider>
      </MemoryRouter>
    );
    const inputs = container.querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: 'new@example.com' } });
    fireEvent.change(inputs[1], { target: { value: 'password123' } });
    fireEvent.change(inputs[2], { target: { value: 'different' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /create account/i })); });
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
  });

  it('submits register then login sequence', async () => {
    // first call register, second call login
    (apiClient as any).post
      .mockResolvedValueOnce({ data: {} })
      .mockResolvedValueOnce({ data: { accessToken: 'h.' + btoa(unescape(encodeURIComponent(JSON.stringify({ exp: Math.floor(Date.now()/1000)+3600 })))) + '.s', refreshToken: 'rt', user: { id: 'u', email: 'new@example.com' } } });
    const { container } = render(
      <MemoryRouter initialEntries={["/register"]}>
        <AuthProvider>
          <Register />
        </AuthProvider>
      </MemoryRouter>
    );
    const inputs = container.querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: 'new@example.com' } });
    fireEvent.change(inputs[1], { target: { value: 'password123' } });
    fireEvent.change(inputs[2], { target: { value: 'password123' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /create account/i })); });
    expect((apiClient as any).post).toHaveBeenNthCalledWith(1, '/api/auth/register', { email: 'new@example.com', password: 'password123' });
    expect((apiClient as any).post).toHaveBeenNthCalledWith(2, '/api/auth/login', { email: 'new@example.com', password: 'password123' });
  });
});
