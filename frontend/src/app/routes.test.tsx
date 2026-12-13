import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AdminRoute, ProtectedRoute } from './routes';
import { useAuth } from './providers';
import type { AuthContextValue, UserRole } from '../lib/auth';

vi.mock('./providers', () => ({ useAuth: vi.fn() }));

function renderRoutes(path: string, role: UserRole | null): void {
  const authValue: AuthContextValue = {
    user: role ? { id: 'user-1', name: 'Test User', email: 'test@example.test', role } : null,
    isAuthenticated: role !== null,
    isAdmin: role === 'admin',
    isLoading: false,
    setUser: vi.fn(),
  };
  vi.mocked(useAuth).mockReturnValue(authValue);

  render(
    <MemoryRouter
      initialEntries={[path]}
      future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
    >
      <Routes>
        <Route path="/login" element={<p>Login page</p>} />
        <Route path="/not-found" element={<p>Not found page</p>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/bookings" element={<p>Bookings page</p>} />
        </Route>
        <Route element={<AdminRoute />}>
          <Route path="/admin/events" element={<p>Admin events page</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('frontend route guards', () => {
  it('redirects an unauthenticated visitor from bookings to login', async () => {
    renderRoutes('/bookings', null);
    expect(await screen.findByText('Login page')).toBeInTheDocument();
  });

  it('redirects an unauthenticated visitor from admin routes to login', async () => {
    renderRoutes('/admin/events', null);
    expect(await screen.findByText('Login page')).toBeInTheDocument();
  });

  it('denies a regular user access to admin routes', async () => {
    renderRoutes('/admin/events', 'user');
    expect(await screen.findByText('Not found page')).toBeInTheDocument();
  });

  it('allows an administrator to open admin routes', async () => {
    renderRoutes('/admin/events', 'admin');
    expect(await screen.findByText('Admin events page')).toBeInTheDocument();
  });
});
