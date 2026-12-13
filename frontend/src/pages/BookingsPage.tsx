import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorMessage, PageState } from '../components/feedback/PageState';
import { apiClient } from '../lib/api-client';
import { getErrorMessage, hasHttpStatus } from '../lib/errors';
import type { BookingRecord } from '../lib/api-types';
import type { PaginationMeta } from '../lib/api-client';
import { formatCurrencyINR, formatDateTimeIST } from '../lib/formatters';

const PAGE_SIZE = 20;

export default function BookingsPage(): JSX.Element {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadBookings = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setError('');
    try {
      const response = await apiClient.get<BookingRecord[]>(
        `/bookings/me?page=${page}&limit=${PAGE_SIZE}`,
      );
      setBookings(response?.data ?? []);
      setMeta(response?.meta);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Bookings could not be loaded. Try again.'));
    } finally {
      setIsLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function cancelBooking(booking: BookingRecord): Promise<void> {
    if (!window.confirm(`Cancel the booking for ${booking.event.name}?`)) return;
    setCancellingId(booking.id);
    setError('');
    setNotice('');
    try {
      await apiClient.post(`/bookings/${booking.id}/cancel`);
      setNotice('Booking cancelled successfully.');
      await loadBookings();
    } catch (requestError) {
      const message = getErrorMessage(requestError, 'Cancellation failed. Try again.');
      if (hasHttpStatus(requestError, 409)) await loadBookings();
      setError(message);
    } finally {
      setCancellingId('');
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <p className="text-label text-primary-700">Your tickets</p>
        <h1 className="mt-2 text-heading-xl text-ink-950">My bookings</h1>
        <p className="mt-2 text-body text-ink-700">
          View booking details and manage eligible cancellations.
        </p>
      </div>
      {error && (
        <div className="space-y-3">
          <ErrorMessage>{error}</ErrorMessage>
          <button
            className="min-h-11 rounded-md border border-ink-300 px-4 text-label"
            type="button"
            onClick={() => void loadBookings()}
          >
            Try again
          </button>
        </div>
      )}
      {notice && (
        <p
          className="rounded-md bg-success-100 px-4 py-3 text-body-sm text-success-700"
          role="status"
        >
          {notice}
        </p>
      )}
      {isLoading && (
        <p className="py-8 text-center text-body text-ink-500" role="status">
          Loading bookings…
        </p>
      )}
      {!isLoading && !error && bookings.length === 0 && (
        <PageState
          title="No bookings yet"
          message="When you book an event, your tickets will appear here."
          action={
            <Link className="text-primary-700 underline" to="/events">
              Explore events
            </Link>
          }
        />
      )}
      {!isLoading && bookings.length > 0 && (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const hasStarted = Date.parse(booking.event.startsAtUtc) <= Date.now();
            return (
              <article
                className="rounded-lg border border-ink-100 bg-surface p-5 shadow-sm tablet:p-6"
                key={booking.id}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-heading-md text-ink-950">{booking.event.name}</h2>
                    <p className="mt-1 text-body-sm text-ink-700">
                      {booking.event.venue} · {formatDateTimeIST(booking.event.startsAtUtc)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-caption font-semibold ${booking.status === 'confirmed' ? 'bg-success-100 text-success-700' : 'bg-surface-muted text-ink-700'}`}
                  >
                    {booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                  </span>
                </div>
                <dl className="mt-5 grid gap-3 text-body-sm tablet:grid-cols-2 desktop:grid-cols-4">
                  <div>
                    <dt className="text-ink-500">Booking reference</dt>
                    <dd className="break-all font-medium text-ink-950">{booking.id}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Tickets</dt>
                    <dd className="font-medium text-ink-950">{booking.ticketCount}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Price per ticket</dt>
                    <dd className="font-medium text-ink-950">
                      {formatCurrencyINR(booking.unitPriceInr)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Booking total</dt>
                    <dd className="font-medium text-ink-950">
                      {formatCurrencyINR(booking.totalPriceInr)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Booked on</dt>
                    <dd className="font-medium text-ink-950">
                      {formatDateTimeIST(booking.bookedAt)}
                    </dd>
                  </div>
                </dl>
                {hasStarted && (
                  <p className="mt-4 text-body-sm text-warning-700">Event has started</p>
                )}
                {booking.status === 'confirmed' && !hasStarted && (
                  <button
                    className="mt-5 min-h-11 rounded-md border border-error-700 px-4 text-label text-error-700 hover:bg-error-100 disabled:cursor-wait disabled:opacity-60"
                    disabled={cancellingId === booking.id}
                    onClick={() => void cancelBooking(booking)}
                    type="button"
                    aria-label={`Cancel ${booking.event.name}`}
                  >
                    {cancellingId === booking.id ? 'Cancelling…' : 'Cancel booking'}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
      {meta && meta.totalPages > 1 && (
        <nav className="flex items-center justify-center gap-4" aria-label="Booking result pages">
          <button
            className="min-h-11 rounded-md border border-ink-300 px-4 disabled:opacity-50"
            disabled={page <= 1 || isLoading}
            onClick={() => setPage((current) => current - 1)}
            type="button"
          >
            Previous page
          </button>
          <span className="text-body-sm">
            Page {meta.page} of {meta.totalPages}
          </span>
          <button
            className="min-h-11 rounded-md border border-ink-300 px-4 disabled:opacity-50"
            disabled={page >= meta.totalPages || isLoading}
            onClick={() => setPage((current) => current + 1)}
            type="button"
          >
            Next page
          </button>
        </nav>
      )}
    </section>
  );
}
