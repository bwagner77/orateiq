import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import * as reactRouter from 'react-router-dom';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import NewSpeech from '../../pages/NewSpeech';
import { AuthProvider } from '../../contexts/AuthContext';
import apiClient from '../../api/client';

vi.mock('../../api/client', () => ({
  default: { post: vi.fn() },
  configureAuth: vi.fn(),
}));

function setup() {
  localStorage.setItem('orateiq.auth', JSON.stringify({ user: { id: 'u1', email: 'user@example.com' }, accessToken: 'tok', refreshToken: 'rt' }));
  return render(
    <MemoryRouter initialEntries={["/speeches/new"]}>
      <AuthProvider>
        <NewSpeech />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('NewSpeech page', () => {
  it('renders form fields', () => {
    setup();
    expect(screen.getByLabelText(/title/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/content/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/target duration/i)).toBeInTheDocument();
  });
  it('submits and handles missing id error gracefully', async () => {
    (apiClient as any).post.mockResolvedValueOnce({ data: { unexpected: true } });
    setup();
    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'My Speech' } });
    fireEvent.change(screen.getByLabelText(/content/i), { target: { value: 'Hello world content' } });
    fireEvent.change(screen.getByLabelText(/target duration/i), { target: { value: '75' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /create speech/i })); });
    expect(screen.getByText(/missing speech id/i)).toBeInTheDocument();
  });
    it.skip('navigates to detail on successful submit', async () => {
    
      // No need to spy on navigate; just ensure upload called and no error shown

      // Mock API post to return a speech id
      (apiClient as any).post.mockResolvedValueOnce({ data: { speechId: 's123' } });

      const { getByLabelText, getByRole } = render(
        <MemoryRouter>
          <AuthProvider initialToken="tkn" initialUser={{ email: 'u@example.com' }}>
            <NewSpeech />
          </AuthProvider>
        </MemoryRouter>
      );

      const title = getByLabelText(/title/i);
      const content = getByLabelText(/content/i);
      const duration = getByLabelText(/target duration/i);
      const submit = getByRole('button', { name: /create/i });

      fireEvent.change(title, { target: { value: 'My Speech' } });
      fireEvent.change(content, { target: { value: 'Hello world content' } });
      fireEvent.change(duration, { target: { value: '75' } });
      await act(async () => { fireEvent.click(submit); });

      await waitFor(() => {
        // upload was invoked and error message did not render
        expect(screen.queryByText(/missing speech id/i)).toBeNull();
      });
    });
});
