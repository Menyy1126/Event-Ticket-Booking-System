/**
 * Root application component.
 *
 * Mounts all providers and the router.
 * Route structure follows ARCHITECTURE.md §3.2.
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './providers';
import AppShell from '../components/layout/AppShell';
import { ProtectedRoute, AdminRoute } from './routes';

// Pages — stubs at this stage; filled in during feature phases
import EventsPage from '../pages/EventsPage';
import EventDetailsPage from '../pages/EventDetailsPage';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import BookingsPage from '../pages/BookingsPage';
import AdminEventsPage from '../pages/AdminEventsPage';
import NotFoundPage from '../pages/NotFoundPage';

export default function App(): JSX.Element {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppShell>
          <Routes>
            {/* Public routes */}
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:id" element={<EventDetailsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Authenticated user routes */}
            <Route element={<ProtectedRoute />}>
              <Route path="/bookings" element={<BookingsPage />} />
            </Route>

            {/* Admin-only routes */}
            <Route element={<AdminRoute />}>
              <Route path="/admin/events" element={<AdminEventsPage />} />
            </Route>

            {/* Root redirect */}
            <Route path="/" element={<Navigate to="/events" replace />} />

            {/* Not found */}
            <Route path="/not-found" element={<NotFoundPage />} />
            <Route path="*" element={<Navigate to="/not-found" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </AuthProvider>
  );
}
