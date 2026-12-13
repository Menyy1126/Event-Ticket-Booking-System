import { Link } from 'react-router-dom';
import type { EventRecord } from '../../lib/api-types';
import { formatCurrencyINR, formatDateTimeIST, getAvailabilityDisplay } from '../../lib/formatters';
import Icon from './Icon';

const categoryLabels: Record<EventRecord['category'], string> = {
  concert: 'Concert',
  sports: 'Sports',
  conference: 'Conference',
  theatre: 'Theatre',
};

export default function EventCard({
  event,
  stretch = true,
}: {
  event: EventRecord;
  stretch?: boolean;
}): JSX.Element {
  const availability = getAvailabilityDisplay(event.availableSeats);
  const isStarted = Date.parse(event.startsAtUtc) <= Date.now();
  const unavailable = availability.variant === 'sold-out' || isStarted;
  const badgeClass =
    availability.variant === 'sold-out'
      ? 'bg-error-100 text-error-700'
      : availability.variant === 'limited'
        ? 'bg-warning-100 text-warning-700'
        : 'bg-success-100 text-success-700';

  return (
    <article
      className={`event-card flex overflow-hidden rounded-xl border border-ink-100 bg-white shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md ${stretch ? 'h-full' : ''}`}
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <Link
          className="event-artwork block h-44"
          to={`/events/${event.id}`}
          aria-label={`View ${event.name}`}
        >
          <img
            src={`/event-art/${event.category}.svg`}
            alt={`${categoryLabels[event.category]} event artwork`}
            loading="lazy"
          />
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-caption font-bold text-ink-950">
            {categoryLabels[event.category]}
          </span>
          {isStarted && (
            <span className="absolute right-3 top-3 status-badge bg-ink-950/85 text-white">
              Event started
            </span>
          )}
        </Link>
        <div className="flex flex-1 flex-col p-4">
          <h3 className="line-clamp-2 min-h-14 text-lg font-bold leading-6 tracking-tight text-ink-950">
            <Link className="hover:text-primary-700" to={`/events/${event.id}`}>
              {event.name}
            </Link>
          </h3>
          <div className="mt-3 space-y-2 text-body-sm text-ink-500">
            <p className="flex items-start gap-2">
              <Icon name="calendar" size={17} className="mt-0.5 shrink-0 text-primary-700" />
              {formatDateTimeIST(event.startsAtUtc)}
            </p>
            <p className="flex items-start gap-2">
              <Icon name="pin" size={17} className="mt-0.5 shrink-0 text-primary-700" />
              <span className="line-clamp-1">{event.venue}</span>
            </p>
          </div>
          <div className="mt-auto flex items-center justify-between gap-2 pt-5">
            <span className="text-lg font-extrabold tracking-tight text-ink-950">
              {formatCurrencyINR(event.ticketPriceInr)}
              <span className="ml-1 text-caption font-medium text-ink-500">/ ticket</span>
            </span>
            <span className={`status-badge shrink-0 ${badgeClass}`}>
              {isStarted ? 'Started' : availability.label}
            </span>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <Link className="button-secondary min-w-0 flex-1" to={`/events/${event.id}`}>
              View event
            </Link>
            {unavailable ? (
              <button className="button-primary min-w-0 flex-1" disabled type="button">
                {isStarted ? 'Started' : 'Sold out'}
              </button>
            ) : (
              <Link className="button-primary min-w-0 flex-1" to={`/events/${event.id}`}>
                Book now <Icon name="arrow" size={17} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
