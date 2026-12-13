import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../../app/providers';
import { apiClient } from '../../lib/api-client';
import { ErrorMessage } from '../feedback/PageState';

export default function AppShell({ children }: { children: ReactNode }): JSX.Element {
  const { user, isAuthenticated, isAdmin, isLoading, setUser } = useAuth();
  const navigate = useNavigate();
  const [logoutError, setLogoutError] = useState('');
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function logout(): Promise<void> {
    setIsLoggingOut(true);
    setLogoutError('');
    try {
      await apiClient.post('/auth/logout');
      setUser(null);
      navigate('/events', { replace: true });
    } catch {
      setLogoutError('You could not be signed out. Check your connection and try again.');
    } finally {
      setIsLoggingOut(false);
    }
  }

  const linkClass = ({ isActive }: { isActive: boolean }): string =>
    `min-h-11 inline-flex items-center rounded-md px-3 text-label ${isActive ? 'bg-primary-100 text-primary-700' : 'text-ink-700 hover:bg-surface-muted'}`;

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-ink-100 bg-surface">
        <div className="mx-auto flex max-w-content flex-wrap items-center justify-between gap-3 px-4 py-3 tablet:px-6 desktop:px-8">
          <Link className="text-heading-md font-bold text-ink-950" to="/events">
            Evently
          </Link>
          <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1">
            <NavLink className={linkClass} to="/events">
              Events
            </NavLink>
            {isAuthenticated && (
              <NavLink className={linkClass} to="/bookings">
                My bookings
              </NavLink>
            )}
            {isAdmin && (
              <NavLink className={linkClass} to="/admin/events">
                Manage events
              </NavLink>
            )}
            {!isLoading && !isAuthenticated && (
              <NavLink className={linkClass} to="/login">
                Log in
              </NavLink>
            )}
            {!isLoading && !isAuthenticated && (
              <Link
                className="min-h-11 inline-flex items-center rounded-md bg-primary-700 px-4 text-label text-white hover:bg-primary-600"
                to="/register"
              >
                Register
              </Link>
            )}
            {isAuthenticated && (
              <>
                <span className="hidden px-2 text-body-sm text-ink-500 tablet:inline">
                  {user?.name ?? user?.email}
                </span>
                <button
                  className="min-h-11 rounded-md px-3 text-label text-ink-700 hover:bg-surface-muted disabled:cursor-wait disabled:opacity-60"
                  disabled={isLoggingOut}
                  onClick={() => void logout()}
                  type="button"
                >
                  {isLoggingOut ? 'Signing out…' : 'Log out'}
                </button>
              </>
            )}
          </nav>
        </div>
      </header>
      {logoutError && (
        <div className="mx-auto max-w-content px-4 pt-4 tablet:px-6 desktop:px-8">
          <ErrorMessage>{logoutError}</ErrorMessage>
        </div>
      )}
      <main className="mx-auto min-h-[calc(100vh-64px)] max-w-content px-4 py-8 tablet:px-6 desktop:px-8 desktop:py-12">
        {children}
      </main>
    </div>
  );
}
