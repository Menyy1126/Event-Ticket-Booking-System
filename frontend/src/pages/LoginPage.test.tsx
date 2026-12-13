import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from './LoginPage';
import { apiClient } from '../lib/api-client';
import { useAuth } from '../app/providers';

vi.mock('../lib/api-client', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() },
}));
vi.mock('../app/providers', () => ({ useAuth: vi.fn() }));

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      isAuthenticated: false,
      isAdmin: false,
      isLoading: false,
      setUser: vi.fn(),
    });
  });

  it('logs in and returns to the requested destination', async () => {
    const user = {
      id: 'user-1',
      email: 'person@example.test',
      role: 'user' as const,
      name: 'Person',
    };
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: user });
    render(
      <MemoryRouter initialEntries={[{ pathname: '/login', state: { from: '/bookings' } }]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/bookings" element={<p>Bookings destination</p>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: user.email } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Bookings destination')).toBeInTheDocument();
    expect(apiClient.post).toHaveBeenCalledWith('/auth/login', {
      email: user.email,
      password: 'secret-password',
    });
  });

  it('shows the API error without losing entered credentials', async () => {
    vi.mocked(apiClient.post).mockRejectedValueOnce(new Error('Invalid email or password.'));
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'person@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(screen.getByLabelText('Email')).toHaveValue('person@example.test');
  });
});
