import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { useAuth } from '../app/providers';
import EventCard from '../components/ui/EventCard';
import Icon from '../components/ui/Icon';
import { ErrorMessage, PageState } from '../components/feedback/PageState';
import { apiClient } from '../lib/api-client';
import { getErrorMessage } from '../lib/errors';
import type { EventCategory, EventRecord } from '../lib/api-types';
import type { PaginationMeta } from '../lib/api-client';
import { formatDateTimeIST, istDateTimeInputToUtc } from '../lib/formatters';

const PAGE_SIZE = 12;
type CategoryFilter = EventCategory | '';

interface SearchFields {
  name: string;
  venue: string;
  category: CategoryFilter;
  dateFrom: string;
  dateTo: string;
  priceMin: string;
  priceMax: string;
}

const emptySearch: SearchFields = {
  name: '',
  venue: '',
  category: '',
  dateFrom: '',
  dateTo: '',
  priceMin: '',
  priceMax: '',
};

const categories: {
  value: CategoryFilter;
  label: string;
  icon: 'ticket' | 'music' | 'sport' | 'briefcase' | 'theatre';
}[] = [
  { value: '', label: 'All events', icon: 'ticket' },
  { value: 'concert', label: 'Concerts', icon: 'music' },
  { value: 'sports', label: 'Sports', icon: 'sport' },
  { value: 'conference', label: 'Conferences', icon: 'briefcase' },
  { value: 'theatre', label: 'Theatre', icon: 'theatre' },
];

export default function EventsPage(): JSX.Element {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [fields, setFields] = useState<SearchFields>(() => ({
    ...emptySearch,
    name: searchParams.get('name') ?? '',
  }));
  const [applied, setApplied] = useState<SearchFields>(() => ({
    ...emptySearch,
    name: searchParams.get('name') ?? '',
  }));
  const [page, setPage] = useState(1);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const queryName = searchParams.get('name') ?? '';
    if (queryName !== applied.name) {
      setFields((current) => ({ ...current, name: queryName }));
      setApplied((current) => ({ ...current, name: queryName }));
      setPage(1);
    }
  }, [searchParams, applied.name]);

  const loadEvents = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      const hasSearch = Object.values(applied).some(Boolean);
      if (applied.name.trim()) params.set('name', applied.name.trim());
      if (applied.venue.trim()) params.set('venue', applied.venue.trim());
      if (applied.category) params.set('category', applied.category);
      if (applied.dateFrom) params.set('dateFrom', istDateTimeInputToUtc(applied.dateFrom));
      if (applied.dateTo) params.set('dateTo', istDateTimeInputToUtc(applied.dateTo));
      if (applied.priceMin) params.set('priceMin', applied.priceMin);
      if (applied.priceMax) params.set('priceMax', applied.priceMax);
      params.set('page', String(page));
      params.set('limit', String(PAGE_SIZE));
      const response = await apiClient.get<EventRecord[]>(
        hasSearch ? `/events/search?${params}` : `/events?${params}`,
      );
      setEvents(response?.data ?? []);
      setMeta(response?.meta);
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          'Events could not be loaded. Check your connection and try again.',
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }, [applied, page]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  function submitSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setPage(1);
    setApplied(fields);
    const query = new URLSearchParams();
    if (fields.name.trim()) query.set('name', fields.name.trim());
    setSearchParams(query, { replace: true });
  }

  function selectCategory(category: CategoryFilter): void {
    const next = { ...fields, category };
    setFields(next);
    setApplied(next);
    setPage(1);
  }

  function clearSearch(): void {
    setFields(emptySearch);
    setApplied(emptySearch);
    setSearchParams({}, { replace: true });
    setPage(1);
  }

  function updateField(key: keyof SearchFields, value: string): void {
    setFields((current) => ({ ...current, [key]: value }));
  }

  const featured = events[0];
  const activeCount = Object.values(applied).filter(Boolean).length;

  return (
    <div className="page-wrap space-y-10 tablet:space-y-12">
      <section className="relative isolate min-h-[330px] overflow-hidden rounded-2xl bg-ink-950 text-white shadow-md tablet:min-h-[360px]">
        {featured ? (
          <img
            className="absolute inset-0 -z-20 h-full w-full object-cover"
            src={`/event-art/${featured.category}.svg`}
            alt=""
          />
        ) : (
          <div className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-primary-700 via-ink-950 to-slate-950" />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/80 via-black/55 to-black/10" />
        <div className="flex min-h-[330px] max-w-3xl flex-col justify-center p-6 tablet:min-h-[360px] tablet:p-10 desktop:p-14">
          <p className="eyebrow text-accent-100">Make room for a good time</p>
          <h1 className="mt-3 max-w-2xl text-3xl font-extrabold leading-tight tracking-tight tablet:text-5xl">
            Your next great story starts here.
          </h1>
          {featured ? (
            <div className="mt-5">
              <p className="text-body-sm font-semibold text-accent-100">
                Featured event · {featured.category}
              </p>
              <p className="mt-1 text-xl font-bold tablet:text-2xl">{featured.name}</p>
              <p className="mt-2 text-body-sm text-white/85">
                {formatDateTimeIST(featured.startsAtUtc)} <span aria-hidden="true">·</span>{' '}
                {featured.venue}
              </p>
              <a className="button-primary mt-6" href={`#event-${featured.id}`}>
                Explore event <Icon name="arrow" size={18} />
              </a>
            </div>
          ) : (
            <p className="mt-4 max-w-prose text-body-lg text-white/80">
              Find live music, big matches and nights worth remembering.
            </p>
          )}
          {isAuthenticated && (
            <Link
              className="mt-4 text-body-sm font-semibold text-white underline underline-offset-4"
              to="/bookings"
            >
              My bookings
            </Link>
          )}
        </div>
        <div className="absolute bottom-6 right-7 hidden h-24 w-24 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white/80 backdrop-blur-sm desktop:flex">
          <Icon name="ticket" size={42} />
        </div>
      </section>

      <section aria-labelledby="discover-heading" className="space-y-5">
        <div className="flex flex-col justify-between gap-2 tablet:flex-row tablet:items-end">
          <div>
            <p className="eyebrow">Explore</p>
            <h2 id="discover-heading" className="mt-1 text-2xl font-bold tracking-tight">
              Find your kind of live
            </h2>
          </div>
          <p className="text-body-sm text-ink-500">
            Thoughtful plans start with a little inspiration.
          </p>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2" aria-label="Event categories">
          {categories.map((category) => (
            <button
              key={category.label}
              className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-body-sm font-semibold transition-colors ${fields.category === category.value ? 'border-primary-700 bg-primary-700 text-white' : 'border-ink-100 bg-white text-ink-700 hover:border-primary-700 hover:text-primary-700'}`}
              type="button"
              aria-pressed={fields.category === category.value}
              onClick={() => selectCategory(category.value)}
            >
              <Icon name={category.icon} size={17} />
              {category.label}
            </button>
          ))}
        </div>
      </section>

      <section className="surface-card p-4 tablet:p-6" aria-label="Search and filter events">
        <form className="grid gap-3 desktop:grid-cols-[1.4fr_1fr_1fr_auto]" onSubmit={submitSearch}>
          <label className="relative block text-caption font-semibold text-ink-700">
            Search events
            <Icon name="search" className="absolute left-3 top-10 text-ink-500" />
            <input
              aria-label="Search events"
              className="field-control mt-2 pl-10"
              type="search"
              value={fields.name}
              onChange={(event) => updateField('name', event.target.value)}
              placeholder="Artist, event or keyword"
            />
          </label>
          <label className="text-caption font-semibold text-ink-700">
            Venue
            <input
              className="field-control mt-2"
              value={fields.venue}
              onChange={(event) => updateField('venue', event.target.value)}
              placeholder="City or venue"
            />
          </label>
          <label className="text-caption font-semibold text-ink-700">
            Category
            <select
              aria-label="Category"
              className="field-control mt-2"
              value={fields.category}
              onChange={(event) => updateField('category', event.target.value)}
            >
              <option value="">All categories</option>
              <option value="concert">Concert</option>
              <option value="sports">Sports</option>
              <option value="conference">Conference</option>
              <option value="theatre">Theatre</option>
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button className="button-primary flex-1" disabled={isLoading} type="submit">
              <Icon name="search" size={17} />
              Search events
            </button>
            <button className="button-secondary" type="button" onClick={clearSearch}>
              Clear
            </button>
          </div>
          <label className="text-caption font-semibold text-ink-700">
            From (IST)
            <input
              className="field-control mt-2"
              type="datetime-local"
              value={fields.dateFrom}
              onChange={(event) => updateField('dateFrom', event.target.value)}
            />
          </label>
          <label className="text-caption font-semibold text-ink-700">
            To (IST)
            <input
              className="field-control mt-2"
              type="datetime-local"
              value={fields.dateTo}
              onChange={(event) => updateField('dateTo', event.target.value)}
            />
          </label>
          <label className="text-caption font-semibold text-ink-700">
            Min price (INR)
            <input
              className="field-control mt-2"
              type="number"
              min="0"
              step="0.01"
              value={fields.priceMin}
              onChange={(event) => updateField('priceMin', event.target.value)}
            />
          </label>
          <label className="text-caption font-semibold text-ink-700">
            Max price (INR)
            <input
              className="field-control mt-2"
              type="number"
              min="0"
              step="0.01"
              value={fields.priceMax}
              onChange={(event) => updateField('priceMax', event.target.value)}
            />
          </label>
        </form>
      </section>

      {error && (
        <div className="space-y-3">
          <ErrorMessage>{error}</ErrorMessage>
          <button className="button-secondary" onClick={() => void loadEvents()} type="button">
            Try again
          </button>
        </div>
      )}
      <section className="space-y-5" aria-labelledby="upcoming-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">The good stuff</p>
            <h2 id="upcoming-heading" className="mt-1 text-2xl font-bold tracking-tight">
              Upcoming events
            </h2>
          </div>
          {!isLoading && !error && (
            <p className="text-body-sm text-ink-500">
              {meta?.total ?? events.length} {activeCount ? 'matching ' : ''}
              {(meta?.total ?? events.length) === 1 ? 'event' : 'events'}
            </p>
          )}
        </div>
        {isLoading && (
          <div
            role="status"
            aria-label="Loading events"
            className="grid gap-5 mobile:grid-cols-1 tablet:grid-cols-2 wide:grid-cols-4"
          >
            <span className="sr-only">Loading events…</span>
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                aria-hidden="true"
                className="h-[330px] animate-pulse rounded-xl bg-surface-muted"
              />
            ))}
          </div>
        )}
        {!isLoading && !error && events.length === 0 && (
          <PageState
            title={activeCount ? 'No events match those filters' : 'No upcoming events'}
            message="Try broadening your search, or check back soon for new events."
          />
        )}
        {!isLoading && !error && events.length > 0 && (
          <>
            <div className="grid gap-5 mobile:grid-cols-1 tablet:grid-cols-2 desktop:grid-cols-3 wide:grid-cols-4">
              {events.map((event) => (
                <div id={`event-${event.id}`} key={event.id}>
                  <EventCard event={event} />
                </div>
              ))}
            </div>
            {meta && meta.totalPages > 1 && (
              <nav
                className="flex items-center justify-center gap-4"
                aria-label="Event result pages"
              >
                <button
                  className="button-secondary"
                  disabled={page <= 1 || isLoading}
                  onClick={() => setPage((current) => current - 1)}
                  type="button"
                >
                  Previous page
                </button>
                <span className="text-body-sm text-ink-700">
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
          </>
        )}
      </section>
    </div>
  );
}
