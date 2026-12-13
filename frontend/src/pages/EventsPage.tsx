import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../app/providers';
import EventCard from '../components/ui/EventCard';
import { ErrorMessage, PageState } from '../components/feedback/PageState';
import { apiClient } from '../lib/api-client';
import { getErrorMessage } from '../lib/errors';
import type { EventCategory, EventRecord } from '../lib/api-types';
import type { PaginationMeta } from '../lib/api-client';
import { istDateTimeInputToUtc } from '../lib/formatters';

const PAGE_SIZE = 12;

interface SearchFields {
  name: string;
  venue: string;
  category: string;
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

export default function EventsPage(): JSX.Element {
  const { isAuthenticated } = useAuth();
  const [fields, setFields] = useState<SearchFields>(emptySearch);
  const [applied, setApplied] = useState<SearchFields>(emptySearch);
  const [page, setPage] = useState(1);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadEvents = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      const hasSearch = Object.values(applied).some(Boolean);
      if (hasSearch) {
        if (applied.name) params.set('name', applied.name.trim());
        if (applied.venue) params.set('venue', applied.venue.trim());
        if (applied.category) params.set('category', applied.category);
        if (applied.dateFrom) params.set('dateFrom', istDateTimeInputToUtc(applied.dateFrom));
        if (applied.dateTo) params.set('dateTo', istDateTimeInputToUtc(applied.dateTo));
        if (applied.priceMin) params.set('priceMin', applied.priceMin);
        if (applied.priceMax) params.set('priceMax', applied.priceMax);
        params.set('page', String(page));
        params.set('limit', String(PAGE_SIZE));
      } else {
        params.set('page', String(page));
        params.set('limit', String(PAGE_SIZE));
      }
      const path = hasSearch ? `/events/search?${params}` : `/events?${params}`;
      const response = await apiClient.get<EventRecord[]>(path);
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
  }

  function clearSearch(): void {
    setFields(emptySearch);
    setApplied(emptySearch);
    setPage(1);
  }

  function updateField(key: keyof SearchFields, value: string): void {
    setFields((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-4 rounded-lg bg-primary-700 p-6 text-white tablet:flex-row tablet:items-end tablet:p-8">
        <div>
          <p className="text-label text-primary-100">Find your next live moment</p>
          <h1 className="mt-2 text-heading-xl font-bold">Upcoming events</h1>
          <p className="mt-2 max-w-prose text-body text-primary-100">
            Discover concerts, theatre, sports and conferences across India.
          </p>
        </div>
        {isAuthenticated && (
          <Link
            to="/bookings"
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-surface px-4 text-label text-primary-700 hover:bg-primary-100"
          >
            My bookings
          </Link>
        )}
      </section>

      <form
        className="grid gap-4 rounded-lg border border-ink-100 bg-surface p-5 shadow-sm tablet:grid-cols-2 desktop:grid-cols-4"
        onSubmit={submitSearch}
      >
        <label className="text-label text-ink-700">
          Search events
          <input
            aria-label="Search events"
            className="mt-2 min-h-11 w-full rounded-md border border-ink-300 bg-surface px-3 text-body font-normal"
            type="search"
            value={fields.name}
            onChange={(event) => updateField('name', event.target.value)}
            placeholder="Name or keyword"
          />
        </label>
        <label className="text-label text-ink-700">
          Venue
          <input
            className="mt-2 min-h-11 w-full rounded-md border border-ink-300 bg-surface px-3 text-body font-normal"
            value={fields.venue}
            onChange={(event) => updateField('venue', event.target.value)}
            placeholder="City or venue"
          />
        </label>
        <label className="text-label text-ink-700">
          Category
          <select
            aria-label="Category"
            className="mt-2 min-h-11 w-full rounded-md border border-ink-300 bg-surface px-3 text-body font-normal"
            value={fields.category}
            onChange={(event) => updateField('category', event.target.value as EventCategory | '')}
          >
            <option value="">All categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
        </label>
        <div className="flex flex-wrap items-end gap-2">
          <button
            className="min-h-11 flex-1 rounded-md bg-primary-700 px-4 text-label text-white hover:bg-primary-600 disabled:cursor-wait disabled:opacity-60"
            disabled={isLoading}
            type="submit"
          >
            Search events
          </button>
          <button
            className="min-h-11 rounded-md border border-ink-300 px-4 text-label text-ink-700 hover:bg-surface-muted"
            type="button"
            onClick={clearSearch}
          >
            Clear
          </button>
        </div>
        <label className="text-label text-ink-700">
          From (IST)
          <input
            className="mt-2 min-h-11 w-full rounded-md border border-ink-300 bg-surface px-3 text-body font-normal"
            type="datetime-local"
            value={fields.dateFrom}
            onChange={(event) => updateField('dateFrom', event.target.value)}
          />
        </label>
        <label className="text-label text-ink-700">
          To (IST)
          <input
            className="mt-2 min-h-11 w-full rounded-md border border-ink-300 bg-surface px-3 text-body font-normal"
            type="datetime-local"
            value={fields.dateTo}
            onChange={(event) => updateField('dateTo', event.target.value)}
          />
        </label>
        <label className="text-label text-ink-700">
          Minimum price (INR)
          <input
            className="mt-2 min-h-11 w-full rounded-md border border-ink-300 bg-surface px-3 text-body font-normal"
            type="number"
            min="0"
            step="0.01"
            value={fields.priceMin}
            onChange={(event) => updateField('priceMin', event.target.value)}
          />
        </label>
        <label className="text-label text-ink-700">
          Maximum price (INR)
          <input
            className="mt-2 min-h-11 w-full rounded-md border border-ink-300 bg-surface px-3 text-body font-normal"
            type="number"
            min="0"
            step="0.01"
            value={fields.priceMax}
            onChange={(event) => updateField('priceMax', event.target.value)}
          />
        </label>
      </form>

      {error && (
        <div className="space-y-3">
          <ErrorMessage>{error}</ErrorMessage>
          <button
            className="min-h-11 rounded-md border border-ink-300 px-4 text-label text-ink-700 hover:bg-surface-muted"
            onClick={() => void loadEvents()}
            type="button"
          >
            Try again
          </button>
        </div>
      )}
      {isLoading && (
        <div
          role="status"
          aria-label="Loading events"
          className="grid gap-5 mobile:grid-cols-1 tablet:grid-cols-2 wide:grid-cols-3"
        >
          <span className="sr-only">Loading events…</span>
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              aria-hidden="true"
              className="h-64 animate-pulse rounded-lg border border-ink-100 bg-surface-muted"
            />
          ))}
        </div>
      )}
      {!isLoading && !error && events.length === 0 && (
        <PageState
          title={
            Object.values(applied).some(Boolean)
              ? 'No events match your search'
              : 'No upcoming events'
          }
          message="Try changing your filters or check back soon for new events."
        />
      )}
      {!isLoading && !error && events.length > 0 && (
        <>
          <div className="grid gap-5 mobile:grid-cols-1 tablet:grid-cols-2 wide:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
          {meta && meta.totalPages > 1 && (
            <nav className="flex items-center justify-center gap-4" aria-label="Event result pages">
              <button
                className="min-h-11 rounded-md border border-ink-300 px-4 text-label disabled:cursor-not-allowed disabled:opacity-50"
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
                className="min-h-11 rounded-md border border-ink-300 px-4 text-label disabled:cursor-not-allowed disabled:opacity-50"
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
    </div>
  );
}
