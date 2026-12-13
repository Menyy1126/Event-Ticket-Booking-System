import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import EventCard from '../components/ui/EventCard';
import { ErrorMessage, PageState } from '../components/feedback/PageState';
import { apiClient } from '../lib/api-client';
import { getErrorMessage } from '../lib/errors';
import type { EventCategory, EventInput, EventRecord } from '../lib/api-types';
import type { PaginationMeta } from '../lib/api-client';
import { istDateTimeInputToUtc, utcToIstDateTimeInput } from '../lib/formatters';

const blankForm = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert' as EventCategory,
  dateTime: '',
  ticketPriceInr: '',
  availableSeats: '',
};

export default function AdminEventsPage(): JSX.Element {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(blankForm);
  const [seatCounts, setSeatCounts] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [addingSeatsId, setAddingSeatsId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const seatsOnPage = events.reduce((total, event) => total + event.availableSeats, 0);
  const soldOutOnPage = events.filter((event) => event.availableSeats === 0).length;

  const loadEvents = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setError('');
    try {
      const response = await apiClient.get<EventRecord[]>(`/events?page=${page}&limit=100`);
      setEvents(response?.data ?? []);
      setMeta(response?.meta);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Events could not be loaded. Try again.'));
    } finally {
      setIsLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  function updateField(key: keyof typeof blankForm, value: string): void {
    setForm((current) => ({
      ...current,
      [key]: key === 'category' ? (value as EventCategory) : value,
    }));
  }

  function resetForm(): void {
    setForm(blankForm);
    setEditingId('');
  }

  function beginEdit(event: EventRecord): void {
    setEditingId(event.id);
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: utcToIstDateTimeInput(event.startsAtUtc),
      ticketPriceInr: event.ticketPriceInr,
      availableSeats: String(event.availableSeats),
    });
    setNotice('');
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setIsSaving(true);
    setError('');
    setNotice('');
    try {
      const payload: EventInput = {
        eventCode: form.eventCode.trim(),
        name: form.name.trim(),
        venue: form.venue.trim(),
        category: form.category,
        startsAtUtc: istDateTimeInputToUtc(form.dateTime),
        ticketPriceInr: form.ticketPriceInr,
        availableSeats: Number(form.availableSeats),
      };
      if (!/^\d{1,10}(\.\d{1,2})?$/.test(payload.ticketPriceInr))
        throw new Error('Enter a valid price with up to two decimal places.');
      if (!Number.isSafeInteger(payload.availableSeats) || payload.availableSeats < 0)
        throw new Error('Available seats must be a whole number of zero or more.');
      if (editingId) {
        await apiClient.put(`/events/${editingId}`, payload);
        setNotice('Event updated successfully.');
      } else {
        await apiClient.post('/events', payload);
        setNotice('Event created successfully.');
      }
      resetForm();
      await loadEvents();
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Event could not be saved. Try again.'));
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteEvent(event: EventRecord): Promise<void> {
    if (
      !window.confirm(`Delete “${event.name}”? Events with any booking history cannot be deleted.`)
    )
      return;
    setDeletingId(event.id);
    setError('');
    setNotice('');
    try {
      await apiClient.del(`/events/${event.id}`);
      setNotice('Event deleted successfully.');
      await loadEvents();
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Event could not be deleted. Try again.'));
    } finally {
      setDeletingId('');
    }
  }

  async function addSeats(event: EventRecord): Promise<void> {
    const seats = Number(seatCounts[event.id]);
    if (!Number.isSafeInteger(seats) || seats < 1) {
      setError('Seats to add must be a whole number of at least 1.');
      return;
    }
    if (!window.confirm(`Add ${seats} seats to ${event.name}?`)) return;

    setAddingSeatsId(event.id);
    setError('');
    setNotice('');
    try {
      const response = await apiClient.post<EventRecord>(`/events/${event.id}/add-seats`, {
        seats,
      });
      if (!response?.data) throw new Error('The updated event was not returned.');
      setEvents((current) =>
        current.map((currentEvent) =>
          currentEvent.id === event.id ? response.data : currentEvent,
        ),
      );
      setSeatCounts((current) => ({ ...current, [event.id]: '' }));
      setNotice('Seats added successfully.');
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Seats could not be added. Try again.'));
    } finally {
      setAddingSeatsId('');
    }
  }

  return (
    <section className="page-wrap">
      <div className="admin-layout grid gap-8">
        <aside className="h-fit rounded-xl border border-ink-100 bg-white p-4 desktop:sticky desktop:top-24">
          <p className="eyebrow px-3 py-2">Workspace</p>
          <nav
            aria-label="Admin navigation"
            className="mt-2 flex gap-2 overflow-x-auto desktop:flex-col"
          >
            <a className="nav-link nav-link-active" href="#admin-overview">
              Overview
            </a>
            <a className="nav-link" href="#admin-create">
              Create event
            </a>
            <a className="nav-link" href="#admin-events">
              Events
            </a>
          </nav>
          <p className="mt-5 hidden rounded-md bg-primary-100 p-3 text-caption leading-5 text-ink-700 desktop:block">
            Manage upcoming events, capacity and availability from one place.
          </p>
        </aside>
        <div className="min-w-0 space-y-8">
          <header id="admin-overview">
            <p className="eyebrow">Administration</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-950">
              Manage events
            </h1>
            <p className="mt-2 text-body text-ink-500">
              Manage upcoming events and ticket availability.
            </p>
            <div className="mt-6 grid gap-3 desktop:grid-cols-3">
              <div className="surface-card p-4">
                <p className="text-caption font-semibold text-ink-500">Upcoming events</p>
                <p className="mt-2 text-2xl font-extrabold text-ink-950">
                  {meta?.total ?? events.length}
                </p>
                <p className="mt-1 text-caption text-ink-500">Across all result pages</p>
              </div>
              <div className="surface-card p-4">
                <p className="text-caption font-semibold text-ink-500">Seats available</p>
                <p className="mt-2 text-2xl font-extrabold text-ink-950">
                  {seatsOnPage.toLocaleString('en-IN')}
                </p>
                <p className="mt-1 text-caption text-ink-500">Events on this page</p>
              </div>
              <div className="surface-card p-4">
                <p className="text-caption font-semibold text-ink-500">Sold out</p>
                <p className="mt-2 text-2xl font-extrabold text-ink-950">{soldOutOnPage}</p>
                <p className="mt-1 text-caption text-ink-500">Events on this page</p>
              </div>
            </div>
          </header>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          {notice && (
            <p
              role="status"
              className="rounded-md bg-success-100 px-4 py-3 text-body-sm text-success-700"
            >
              {notice}
            </p>
          )}
          <form
            id="admin-create"
            className="grid gap-4 rounded-lg border border-ink-100 bg-surface p-5 shadow-sm tablet:grid-cols-2 desktop:grid-cols-3"
            onSubmit={(event) => void submit(event)}
          >
            <h2 className="text-heading-md text-ink-950 tablet:col-span-2 desktop:col-span-3">
              {editingId ? 'Edit event' : 'Create event'}
            </h2>
            <label className="text-label text-ink-700">
              Event code
              <input
                className="mt-2 min-h-11 w-full rounded-md border border-ink-300 px-3 text-body font-normal"
                required
                maxLength={100}
                value={form.eventCode}
                onChange={(event) => updateField('eventCode', event.target.value)}
              />
            </label>
            <label className="text-label text-ink-700">
              Event name
              <input
                className="mt-2 min-h-11 w-full rounded-md border border-ink-300 px-3 text-body font-normal"
                required
                maxLength={255}
                value={form.name}
                onChange={(event) => updateField('name', event.target.value)}
              />
            </label>
            <label className="text-label text-ink-700">
              Venue
              <input
                className="mt-2 min-h-11 w-full rounded-md border border-ink-300 px-3 text-body font-normal"
                required
                maxLength={255}
                value={form.venue}
                onChange={(event) => updateField('venue', event.target.value)}
              />
            </label>
            <label className="text-label text-ink-700">
              Category
              <select
                className="mt-2 min-h-11 w-full rounded-md border border-ink-300 bg-surface px-3 text-body font-normal"
                value={form.category}
                onChange={(event) => updateField('category', event.target.value)}
              >
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
            </label>
            <label className="text-label text-ink-700">
              Event date and time (IST)
              <input
                className="mt-2 min-h-11 w-full rounded-md border border-ink-300 px-3 text-body font-normal"
                type="datetime-local"
                required
                value={form.dateTime}
                onChange={(event) => updateField('dateTime', event.target.value)}
              />
            </label>
            <label className="text-label text-ink-700">
              Ticket price (INR)
              <input
                className="mt-2 min-h-11 w-full rounded-md border border-ink-300 px-3 text-body font-normal"
                type="number"
                min="0"
                max="9999999999.99"
                step="0.01"
                required
                value={form.ticketPriceInr}
                onChange={(event) => updateField('ticketPriceInr', event.target.value)}
              />
            </label>
            <label className="text-label text-ink-700">
              Available seats
              <input
                className="mt-2 min-h-11 w-full rounded-md border border-ink-300 px-3 text-body font-normal"
                type="number"
                min="0"
                step="1"
                required
                value={form.availableSeats}
                onChange={(event) => updateField('availableSeats', event.target.value)}
              />
            </label>
            <div className="flex flex-wrap items-end gap-3 tablet:col-span-2 desktop:col-span-3">
              <button
                className="min-h-11 rounded-md bg-primary-700 px-5 text-label text-white hover:bg-primary-600 disabled:cursor-wait disabled:opacity-60"
                disabled={isSaving}
                type="submit"
              >
                {isSaving ? 'Saving…' : editingId ? 'Save changes' : 'Create event'}
              </button>
              {editingId && (
                <button
                  className="min-h-11 rounded-md border border-ink-300 px-5 text-label text-ink-700"
                  disabled={isSaving}
                  onClick={resetForm}
                  type="button"
                >
                  Stop editing
                </button>
              )}
            </div>
          </form>
          <section id="admin-events" className="space-y-4">
            <h2 className="text-heading-lg text-ink-950">Upcoming events</h2>
            {isLoading && (
              <p role="status" className="py-8 text-center text-body text-ink-500">
                Loading events…
              </p>
            )}
            {!isLoading && !error && events.length === 0 && (
              <PageState
                title="No upcoming events"
                message="Create an event to begin managing the schedule."
              />
            )}
            {!isLoading && events.length > 0 && (
              <div className="grid gap-4 tablet:grid-cols-2 wide:grid-cols-3">
                {events.map((event) => (
                  <div key={event.id} className="space-y-2">
                    <EventCard event={event} stretch={false} />
                    <div className="flex gap-2">
                      <button
                        className="min-h-11 flex-1 rounded-md border border-ink-300 text-label text-ink-700 hover:bg-primary-100"
                        type="button"
                        onClick={() => beginEdit(event)}
                      >
                        Edit {event.name}
                      </button>
                      <button
                        className="min-h-11 flex-1 rounded-md border border-error-700 text-label text-error-700 hover:bg-error-100 disabled:opacity-60"
                        type="button"
                        aria-label={`Delete ${event.name}`}
                        disabled={deletingId === event.id}
                        onClick={() => void deleteEvent(event)}
                      >
                        {deletingId === event.id ? 'Deleting…' : 'Delete'}
                      </button>
                    </div>
                    <form
                      className="flex flex-wrap items-end gap-2 rounded-md border border-ink-100 p-3"
                      onSubmit={(submitEvent) => {
                        submitEvent.preventDefault();
                        void addSeats(event);
                      }}
                    >
                      <label className="min-w-32 flex-1 text-caption text-ink-700">
                        Seats to add
                        <input
                          className="mt-1 min-h-11 w-full rounded-md border border-ink-300 px-3 text-body font-normal"
                          aria-label={`Seats to add for ${event.name}`}
                          type="number"
                          min="1"
                          step="1"
                          required
                          value={seatCounts[event.id] ?? ''}
                          onChange={(inputEvent) =>
                            setSeatCounts((current) => ({
                              ...current,
                              [event.id]: inputEvent.target.value,
                            }))
                          }
                        />
                      </label>
                      <button
                        className="min-h-11 rounded-md border border-ink-300 px-4 text-label text-ink-700 hover:bg-primary-100 disabled:cursor-wait disabled:opacity-60"
                        type="submit"
                        disabled={addingSeatsId === event.id}
                      >
                        {addingSeatsId === event.id
                          ? 'Adding seats…'
                          : `Add seats to ${event.name}`}
                      </button>
                    </form>
                  </div>
                ))}
              </div>
            )}
            {meta && meta.totalPages > 1 && (
              <nav
                className="flex items-center justify-center gap-4"
                aria-label="Admin event result pages"
              >
                <button
                  className="min-h-11 rounded-md border border-ink-300 px-4 disabled:opacity-50"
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
        </div>
      </div>
    </section>
  );
}
