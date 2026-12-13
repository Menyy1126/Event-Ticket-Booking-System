import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import type { FormEvent, ReactNode } from 'react';
import { useAuth } from '../../app/providers';
import { apiClient } from '../../lib/api-client';
import { ErrorMessage } from '../feedback/PageState';
import Icon from '../ui/Icon';

export default function AppShell({ children }: { children: ReactNode }): JSX.Element {
  const { user, isAuthenticated, isAdmin, isLoading, setUser } = useAuth();
  const navigate = useNavigate();
  const [logoutError, setLogoutError] = useState('');
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [search, setSearch] = useState('');

  async function logout(): Promise<void> {
    setIsLoggingOut(true);
    setLogoutError('');
    try {
      await apiClient.post('/auth/logout');
      setUser(null);
      setIsMenuOpen(false);
      navigate('/events', { replace: true });
    } catch {
      setLogoutError('You could not be signed out. Check your connection and try again.');
    } finally {
      setIsLoggingOut(false);
    }
  }

  function searchEvents(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const query = new URLSearchParams();
    if (search.trim()) query.set('name', search.trim());
    navigate(`/events${query.size ? `?${query}` : ''}`);
    setIsMenuOpen(false);
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }): string =>
    `nav-link ${isActive ? 'nav-link-active' : ''}`;

  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-30 border-b border-ink-100 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex min-h-[72px] max-w-[1440px] items-center justify-between gap-4 px-4 tablet:px-6 desktop:px-10">
          <Link className="flex shrink-0 items-center" to="/events" aria-label="Tixora home">
            <img className="h-10 w-auto" src="/tixora-logo.png" alt="Tixora" />
          </Link>

          <form className="hidden max-w-md flex-1 desktop:flex" onSubmit={searchEvents}>
            <label className="sr-only" htmlFor="nav-event-search">
              Search events
            </label>
            <div className="relative w-full">
              <Icon
                name="search"
                className="pointer-events-none absolute left-3 top-3 text-ink-500"
              />
              <input
                id="nav-event-search"
                className="field-control rounded-full pl-10"
                placeholder="Search events, venues..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </form>

          <button
            className="icon-button desktop:hidden"
            type="button"
            aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            <Icon name={isMenuOpen ? 'close' : 'menu'} />
          </button>

          <nav
            aria-label="Main navigation"
            className={`${isMenuOpen ? 'flex' : 'hidden'} absolute left-0 right-0 top-[72px] flex-col gap-2 border-b border-ink-100 bg-white p-4 shadow-md desktop:static desktop:flex desktop:flex-row desktop:items-center desktop:border-0 desktop:bg-transparent desktop:p-0 desktop:shadow-none`}
          >
            <form className="flex gap-2 desktop:hidden" onSubmit={searchEvents}>
              <label className="sr-only" htmlFor="mobile-event-search">
                Search events
              </label>
              <input
                id="mobile-event-search"
                className="field-control min-w-0 flex-1"
                placeholder="Search events, venues..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <button className="button-primary" type="submit" aria-label="Search events">
                <Icon name="search" />
              </button>
            </form>
            <NavLink className={navLinkClass} to="/events" onClick={() => setIsMenuOpen(false)}>
              Events
            </NavLink>
            {isAuthenticated && (
              <NavLink className={navLinkClass} to="/bookings" onClick={() => setIsMenuOpen(false)}>
                My bookings
              </NavLink>
            )}
            {isAdmin && (
              <NavLink
                className={navLinkClass}
                to="/admin/events"
                onClick={() => setIsMenuOpen(false)}
              >
                Manage events
              </NavLink>
            )}
            {!isLoading && !isAuthenticated && (
              <NavLink className={navLinkClass} to="/login" onClick={() => setIsMenuOpen(false)}>
                Log in
              </NavLink>
            )}
            {!isLoading && !isAuthenticated && (
              <Link
                className="button-primary desktop:ml-1"
                to="/register"
                onClick={() => setIsMenuOpen(false)}
              >
                Get started
              </Link>
            )}
            {isAuthenticated && (
              <details className="relative desktop:ml-2">
                <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-full border border-ink-100 py-1 pl-1 pr-3 text-body-sm font-semibold text-ink-700 hover:bg-surface-muted">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-100 text-primary-700">
                    <Icon name="user" size={17} />
                  </span>
                  <span className="max-w-32 truncate">{user?.name ?? user?.email}</span>
                </summary>
                <div className="mt-2 min-w-48 rounded-md border border-ink-100 bg-white p-2 shadow-md desktop:absolute desktop:right-0">
                  <p className="truncate px-3 py-2 text-caption text-ink-500">{user?.email}</p>
                  <button
                    className="min-h-10 w-full rounded-sm px-3 text-left text-body-sm font-semibold text-ink-700 hover:bg-surface-muted disabled:opacity-50"
                    disabled={isLoggingOut}
                    onClick={() => void logout()}
                    type="button"
                  >
                    {isLoggingOut ? 'Signing out…' : 'Log out'}
                  </button>
                </div>
              </details>
            )}
            {isAuthenticated && (
              <button
                className="nav-link"
                disabled={isLoggingOut}
                onClick={() => void logout()}
                type="button"
              >
                {isLoggingOut ? 'Signing out…' : 'Log out'}
              </button>
            )}
          </nav>
        </div>
      </header>
      {logoutError && (
        <div className="page-wrap pb-0">
          <ErrorMessage>{logoutError}</ErrorMessage>
        </div>
      )}
      <main>{children}</main>
      <footer className="border-t border-ink-100 bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-6 text-body-sm text-ink-500 tablet:flex-row tablet:items-center tablet:justify-between tablet:px-6 desktop:px-10">
          <Link className="font-bold text-ink-950" to="/events">
            Tixora
          </Link>
          <p>Find your next live moment.</p>
          <p>Events across India · Prices in INR</p>
        </div>
      </footer>
    </div>
  );
}
