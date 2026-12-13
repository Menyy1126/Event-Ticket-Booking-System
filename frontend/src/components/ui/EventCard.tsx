import { Link } from 'react-router-dom';
import type { EventRecord } from '../../lib/api-types';
import { formatCurrencyINR, formatDateTimeIST, getAvailabilityDisplay } from '../../lib/formatters';

export default function EventCard({
  event,
  stretch = true,
}: {
  event: EventRecord;
  stretch?: boolean;
}): JSX.Element {
  const availability = getAvailabilityDisplay(event.availableSeats);
  const statusColor =
    availability.variant === 'sold-out'
      ? 'bg-error-100 text-error-700'
      : availability.variant === 'limited'
        ? 'bg-warning-100 text-warning-700'
        : 'bg-success-100 text-success-700';

  return (
    <article
      className={`flex ${stretch ? 'h-full' : ''} flex-col rounded-lg border border-ink-100 bg-surface p-5 shadow-sm`}
    >
      <p className="text-caption font-semibold uppercase tracking-wide text-primary-700">
        {event.category[0]?.toUpperCase()}
        {event.category.slice(1)}
      </p>
      <h2 className="mt-2 text-heading-md text-ink-950">
        <Link className="hover:text-primary-700" to={`/events/${event.id}`}>
          {event.name}
        </Link>
      </h2>
      <p className="mt-3 text-body-sm text-ink-700">{event.venue}</p>
      <p className="mt-1 text-body-sm text-ink-500">{formatDateTimeIST(event.startsAtUtc)}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-6">
        <span className="text-heading-md font-semibold text-ink-950">
          {formatCurrencyINR(event.ticketPriceInr)}
        </span>
        <span className={`rounded-full px-3 py-1 text-caption font-semibold ${statusColor}`}>
          {availability.label}
        </span>
      </div>
      <Link
        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md border border-ink-300 text-label text-ink-700 hover:bg-primary-100 hover:text-primary-700"
        to={`/events/${event.id}`}
      >
        View event
      </Link>
    </article>
  );
}
