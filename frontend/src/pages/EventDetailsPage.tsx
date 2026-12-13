import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorMessage, PageState } from '../components/feedback/PageState';
import { useAuth } from '../app/providers';
import { apiClient } from '../lib/api-client';
import { getErrorMessage, hasHttpStatus } from '../lib/errors';
import type { BookingRecord, EventRecord } from '../lib/api-types';
import { formatCurrencyINR, formatDateTimeIST, getAvailabilityDisplay } from '../lib/formatters';

export default function EventDetailsPage(): JSX.Element {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isBooking, setIsBooking] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<BookingRecord | null>(null);

  const loadEvent = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setError('');
    try {
      const response = await apiClient.get<EventRecord>(`/events/${id}`);
      setEvent(response?.data ?? null);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Event details could not be loaded. Try again.'));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadEvent();
  }, [loadEvent]);

  async function bookTickets(eventToBook: EventRecord): Promise<void> {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/events/${eventToBook.id}` } });
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > eventToBook.availableSeats) {
      setError('Choose a ticket quantity within the available seat count.');
      return;
    }
    setIsBooking(true);
    setError('');
    try {
      const response = await apiClient.post<BookingRecord>(`/events/${eventToBook.id}/book`, {
        tickets: quantity,
      });
      if (response?.data) setSuccess(response.data);
      await loadEvent();
    } catch (requestError) {
      const message = getErrorMessage(
        requestError,
        'Your booking could not be completed. Try again.',
      );
      if (hasHttpStatus(requestError, 409)) await loadEvent();
      setError(message);
    } finally {
      setIsBooking(false);
    }
  }

  if (isLoading)
    return (
      <p className="py-12 text-center text-body text-ink-500" role="status">
        Loading event…
      </p>
    );
  if (!event)
    return (
      <PageState
        title="Event unavailable"
        message={error || 'This event could not be found.'}
        action={
          <Link className="text-primary-700 underline" to="/events">
            Browse events
          </Link>
        }
      />
    );

  const availability = getAvailabilityDisplay(event.availableSeats);
  const isStarted = Date.parse(event.startsAtUtc) <= Date.now();
  const unavailable = availability.variant === 'sold-out' || isStarted;

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <Link className="text-body-sm text-primary-700 hover:underline" to="/events">
        ← All events
      </Link>
      <section className="rounded-lg border border-ink-100 bg-surface p-6 shadow-sm tablet:p-8">
        <p className="text-caption font-semibold capitalize tracking-wide text-primary-700">
          {event.category}
        </p>
        <h1 className="mt-2 text-heading-xl text-ink-950">{event.name}</h1>
        <dl className="mt-6 grid gap-5 tablet:grid-cols-2">
          <div>
            <dt className="text-label text-ink-500">Venue</dt>
            <dd className="mt-1 text-body text-ink-950">{event.venue}</dd>
          </div>
          <div>
            <dt className="text-label text-ink-500">Date and time</dt>
            <dd className="mt-1 text-body text-ink-950">{formatDateTimeIST(event.startsAtUtc)}</dd>
          </div>
          <div>
            <dt className="text-label text-ink-500">Ticket price</dt>
            <dd className="mt-1 text-heading-lg text-ink-950">
              {formatCurrencyINR(event.ticketPriceInr)}
            </dd>
          </div>
          <div>
            <dt className="text-label text-ink-500">Availability</dt>
            <dd className="mt-1 text-body text-ink-950">
              {availability.label}
              {isStarted ? ' · Event has started' : ''}
            </dd>
          </div>
        </dl>
        {error && (
          <div className="mt-5">
            <ErrorMessage>{error}</ErrorMessage>
          </div>
        )}
        {!success && (
          <form
            className="mt-8 space-y-4 border-t border-ink-100 pt-6"
            onSubmit={(formEvent) => {
              formEvent.preventDefault();
              void bookTickets(event);
            }}
          >
            <label className="block text-label text-ink-700" htmlFor="ticket-quantity">
              Number of tickets
            </label>
            <input
              id="ticket-quantity"
              aria-label="Number of tickets"
              className="min-h-11 w-full rounded-md border border-ink-300 px-3 text-body tablet:w-40"
              type="number"
              min="1"
              max={event.availableSeats}
              step="1"
              value={quantity}
              disabled={unavailable || isBooking}
              onChange={(formEvent) => setQuantity(Number(formEvent.target.value))}
            />
            <p className="text-body-sm text-ink-700">
              Estimated total: {formatCurrencyINR(Number(event.ticketPriceInr) * quantity)}. Final
              price and availability are confirmed by the server.
            </p>
            <button
              className="min-h-11 w-full rounded-md bg-primary-700 px-5 text-label text-white hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50 tablet:w-auto"
              disabled={unavailable || isBooking || quantity < 1 || quantity > event.availableSeats}
              type="submit"
            >
              {isBooking ? 'Booking…' : 'Book tickets'}
            </button>
          </form>
        )}
        {success && (
          <div className="mt-8 space-y-3 rounded-md bg-success-100 p-5" role="status">
            <h2 className="text-heading-md text-success-700">Booking confirmed</h2>
            <p className="text-body text-ink-700">
              {success.ticketCount} tickets · {formatCurrencyINR(success.totalPriceInr)}
            </p>
            <p className="text-body-sm text-ink-700">Booking reference: {success.id}</p>
            <Link
              className="inline-flex min-h-11 items-center text-label text-primary-700 underline"
              to="/bookings"
            >
              View my bookings
            </Link>
          </div>
        )}
      </section>
    </article>
  );
}
