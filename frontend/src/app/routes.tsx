/**
 * Application route definitions.
 *
 * Routes follow ARCHITECTURE.md §3.2 exactly.
 * ProtectedRoute and AdminRoute enforce access control at the UI level.
 * Backend authorization remains authoritative. (AGENTS.md §13.4)
 */

import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './providers';

/** Redirects unauthenticated visitors to /login */
export function ProtectedRoute(): JSX.Element {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading)
    return (
      <p className="p-8 text-body text-ink-700" role="status">
        Checking your session…
      </p>
    );
  return isAuthenticated ? (
    <Outlet />
  ) : (
    <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
  );
}

/** Shows a forbidden message to non-admin authenticated users */
export function AdminRoute(): JSX.Element {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading)
    return (
      <p className="p-8 text-body text-ink-700" role="status">
        Checking your session…
      </p>
    );
  if (!isAuthenticated)
    return (
      <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
    );
  if (!isAdmin) return <Navigate to="/not-found" replace />;
  return <Outlet />;
}
