import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorMessage, PageState } from '../components/feedback/PageState';
import Icon from '../components/ui/Icon';
import { apiClient } from '../lib/api-client';
import { getErrorMessage, hasHttpStatus } from '../lib/errors';
import type { BookingRecord } from '../lib/api-types';
import type { PaginationMeta } from '../lib/api-client';
import { formatCurrencyINR, formatDateTimeIST } from '../lib/formatters';

const PAGE_SIZE = 20;
type BookingFilter = 'all' | 'upcoming' | 'past' | 'cancelled';

export default function BookingsPage(): JSX.Element {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<BookingFilter>('all');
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

  const filteredBookings = useMemo(
    () =>
      bookings.filter((booking) => {
        const started = Date.parse(booking.event.startsAtUtc) <= Date.now();
        if (filter === 'cancelled') return booking.status === 'cancelled';
        if (filter === 'upcoming') return booking.status === 'confirmed' && !started;
        if (filter === 'past') return started;
        return true;
      }),
    [bookings, filter],
  );

  return (
    <section className="page-wrap space-y-7">
      <header>
        <p className="eyebrow">Your plans</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-950">My bookings</h1>
        <p className="mt-2 text-body text-ink-500">Your tickets, all in one place.</p>
      </header>
      {error && (
        <div className="space-y-3">
          <ErrorMessage>{error}</ErrorMessage>
          <button className="button-secondary" type="button" onClick={() => void loadBookings()}>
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
      {!isLoading && bookings.length > 0 && (
        <p className="text-caption text-ink-500">Filters apply to the current results page.</p>
      )}
      {!isLoading && bookings.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter bookings">
          {(['all', 'upcoming', 'past', 'cancelled'] as const).map((value) => (
            <button
              key={value}
              className={`booking-tab ${filter === value ? 'booking-tab-active' : ''}`}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              type="button"
            >
              {value === 'cancelled'
                ? 'Cancelled bookings'
                : `${value[0]?.toUpperCase()}${value.slice(1)}`}
            </button>
          ))}
        </div>
      )}
      {isLoading && (
        <div className="grid gap-4 tablet:grid-cols-2" role="status" aria-label="Loading bookings">
          <span className="sr-only">Loading bookings…</span>
          {[1, 2].map((item) => (
            <div key={item} className="h-64 animate-pulse rounded-xl bg-surface-muted" />
          ))}
        </div>
      )}
      {!isLoading && !error && bookings.length === 0 && (
        <PageState
          title="No bookings yet"
          message="When you book an event, your tickets will appear here."
          action={
            <Link className="button-primary" to="/events">
              Explore events <Icon name="arrow" size={17} />
            </Link>
          }
        />
      )}
      {!isLoading && bookings.length > 0 && filteredBookings.length > 0 && (
        <div className="grid gap-5 desktop:grid-cols-2">
          {filteredBookings.map((booking) => {
            const hasStarted = Date.parse(booking.event.startsAtUtc) <= Date.now();
            return (
              <article
                className="flex overflow-hidden rounded-xl border border-ink-100 bg-white shadow-sm"
                key={booking.id}
              >
                <div className="event-artwork hidden w-32 shrink-0 tablet:block">
                  <img src={`/event-art/${booking.event.category ?? 'concert'}.svg`} alt="" />
                </div>
                <div className="min-w-0 flex-1 p-5 tablet:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="eyebrow">
                        {booking.event.category ?? 'Event'} · {booking.ticketCount}{' '}
                        {booking.ticketCount === 1 ? 'ticket' : 'tickets'}
                      </p>
                      <h2 className="mt-1 text-heading-md font-bold text-ink-950">
                        {booking.event.name}
                      </h2>
                      <p className="mt-1 text-body-sm text-ink-500">
                        {booking.event.venue} · {formatDateTimeIST(booking.event.startsAtUtc)}
                      </p>
                    </div>
                    <span
                      className={`status-badge ${booking.status === 'confirmed' ? 'bg-success-100 text-success-700' : 'bg-surface-muted text-ink-700'}`}
                    >
                      {booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                    </span>
                  </div>
                  <dl className="mt-5 grid gap-3 border-t border-ink-100 pt-4 text-body-sm tablet:grid-cols-2">
                    <div>
                      <dt className="text-ink-500">Booking reference</dt>
                      <dd className="break-all font-semibold text-ink-950">{booking.id}</dd>
                    </div>
                    <div>
                      <dt className="text-ink-500">Tickets</dt>
                      <dd className="font-semibold text-ink-950">{booking.ticketCount}</dd>
                    </div>
                    <div>
                      <dt className="text-ink-500">Price per ticket</dt>
                      <dd className="font-semibold text-ink-950">
                        {formatCurrencyINR(booking.unitPriceInr)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-500">Booking total</dt>
                      <dd className="font-bold text-ink-950">
                        {formatCurrencyINR(booking.totalPriceInr)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-500">Booked on</dt>
                      <dd className="font-semibold text-ink-950">
                        {formatDateTimeIST(booking.bookedAt)}
                      </dd>
                    </div>
                  </dl>
                  {hasStarted && booking.status === 'confirmed' && (
                    <p className="mt-4 text-body-sm text-warning-700">Event has started</p>
                  )}
                  {booking.status === 'confirmed' && !hasStarted && (
                    <button
                      className="button-secondary mt-5 border-error-700 text-error-700 hover:bg-error-100"
                      disabled={cancellingId === booking.id}
                      onClick={() => void cancelBooking(booking)}
                      type="button"
                      aria-label={`Cancel ${booking.event.name}`}
                    >
                      {cancellingId === booking.id ? 'Cancelling…' : 'Cancel booking'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {!isLoading && bookings.length > 0 && filteredBookings.length === 0 && (
        <PageState
          title="No bookings in this view"
          message="Try another filter to see more of your tickets."
        />
      )}
      {meta && meta.totalPages > 1 && (
        <nav className="flex items-center justify-center gap-4" aria-label="Booking result pages">
          <button
            className="button-secondary"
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
            className="button-secondary"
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
