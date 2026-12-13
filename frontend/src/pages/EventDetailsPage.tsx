import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorMessage, PageState } from '../components/feedback/PageState';
import Icon from '../components/ui/Icon';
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
      <div className="page-wrap">
        <div className="h-96 animate-pulse rounded-2xl bg-surface-muted" role="status">
          Loading event…
        </div>
      </div>
    );
  if (!event)
    return (
      <div className="page-wrap">
        <PageState
          title="Event unavailable"
          message={error || 'This event could not be found.'}
          action={
            <Link className="button-primary" to="/events">
              Explore events
            </Link>
          }
        />
      </div>
    );

  const availability = getAvailabilityDisplay(event.availableSeats);
  const isStarted = Date.parse(event.startsAtUtc) <= Date.now();
  const unavailable = availability.variant === 'sold-out' || isStarted;

  return (
    <article className="page-wrap space-y-6">
      <Link
        className="inline-flex items-center gap-2 text-body-sm font-semibold text-ink-500 hover:text-primary-700"
        to="/events"
      >
        ← Explore events
      </Link>
      <div className="grid items-start gap-6 desktop:grid-cols-[minmax(0,1.5fr)_minmax(300px,.8fr)]">
        <section className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-sm">
          <div className="event-artwork h-56 tablet:h-80 desktop:h-[420px]">
            <img src={`/event-art/${event.category}.svg`} alt={`${event.category} event artwork`} />
          </div>
          <div className="p-5 tablet:p-8">
            <p className="eyebrow">{event.category}</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-950 tablet:text-4xl">
              {event.name}
            </h1>
            <div className="mt-6 grid gap-4 border-t border-ink-100 pt-6 tablet:grid-cols-2">
              <p className="flex items-start gap-3 text-body text-ink-700">
                <Icon name="calendar" className="mt-0.5 shrink-0 text-primary-700" />
                {formatDateTimeIST(event.startsAtUtc)}
              </p>
              <p className="flex items-start gap-3 text-body text-ink-700">
                <Icon name="pin" className="mt-0.5 shrink-0 text-primary-700" />
                {event.venue}
              </p>
            </div>
          </div>
        </section>

        <aside className="h-fit rounded-2xl border border-ink-100 bg-white p-5 shadow-sm tablet:p-7 desktop:sticky desktop:top-24">
          <p className="eyebrow">Your night out</p>
          <h2 className="mt-2 text-heading-md font-bold text-ink-950">Tickets</h2>
          <p className="mt-3 text-3xl font-extrabold tracking-tight text-ink-950">
            {formatCurrencyINR(event.ticketPriceInr)}
            <span className="ml-1 text-body-sm font-medium text-ink-500">/ ticket</span>
          </p>
          <div className="mt-5 flex items-center justify-between border-y border-ink-100 py-4 text-body-sm">
            <span className="text-ink-500">Availability</span>
            <span
              className={`status-badge ${availability.variant === 'sold-out' ? 'bg-error-100 text-error-700' : availability.variant === 'limited' ? 'bg-warning-100 text-warning-700' : 'bg-success-100 text-success-700'}`}
            >
              {isStarted ? 'Event started' : availability.label}
            </span>
          </div>
          {error && (
            <div className="mt-4">
              <ErrorMessage>{error}</ErrorMessage>
            </div>
          )}
          {!success && (
            <form
              className="mt-5 space-y-4"
              onSubmit={(formEvent) => {
                formEvent.preventDefault();
                void bookTickets(event);
              }}
            >
              <label className="block text-label text-ink-700" htmlFor="ticket-quantity">
                Number of tickets
              </label>
              <div className="flex items-center gap-3">
                <button
                  className="icon-button border border-ink-300"
                  aria-label="Decrease tickets"
                  type="button"
                  disabled={unavailable || isBooking || quantity <= 1}
                  onClick={() => setQuantity((count) => Math.max(1, count - 1))}
                >
                  <Icon name="minus" />
                </button>
                <input
                  id="ticket-quantity"
                  aria-label="Number of tickets"
                  className="field-control max-w-24 text-center font-bold"
                  type="number"
                  min="1"
                  max={event.availableSeats}
                  step="1"
                  value={quantity}
                  disabled={unavailable || isBooking}
                  onChange={(formEvent) => setQuantity(Number(formEvent.target.value))}
                />
                <button
                  className="icon-button border border-ink-300"
                  aria-label="Increase tickets"
                  type="button"
                  disabled={unavailable || isBooking || quantity >= event.availableSeats}
                  onClick={() => setQuantity((count) => Math.min(event.availableSeats, count + 1))}
                >
                  <Icon name="plus" />
                </button>
              </div>
              <div className="flex items-center justify-between border-t border-ink-100 pt-4 text-body-sm">
                <span className="text-ink-500">Total</span>
                <strong className="text-lg text-ink-950">
                  {formatCurrencyINR(Number(event.ticketPriceInr) * quantity)}
                </strong>
              </div>
              <p className="text-caption text-ink-500">
                Final availability and price are confirmed by the server.
              </p>
              <button
                className="button-primary w-full"
                disabled={
                  unavailable || isBooking || quantity < 1 || quantity > event.availableSeats
                }
                type="submit"
              >
                {isBooking ? 'Booking…' : 'Book tickets'}
                <Icon name="arrow" size={17} />
              </button>
            </form>
          )}
          {success && (
            <div className="mt-5 space-y-3 rounded-md bg-success-100 p-5" role="status">
              <h2 className="text-heading-md font-bold text-success-700">Booking confirmed</h2>
              <p className="text-body text-ink-700">
                {success.ticketCount} tickets · {formatCurrencyINR(success.totalPriceInr)}
              </p>
              <p className="text-body-sm text-ink-700">Booking reference: {success.id}</p>
              <Link className="button-primary w-full" to="/bookings">
                View my bookings
              </Link>
            </div>
          )}
        </aside>
      </div>
    </article>
  );
}
