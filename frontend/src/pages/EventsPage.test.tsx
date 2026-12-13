import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EventsPage from './EventsPage';
import { apiClient } from '../lib/api-client';
import { useAuth } from '../app/providers';

vi.mock('../lib/api-client', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() },
}));
vi.mock('../app/providers', () => ({ useAuth: vi.fn() }));

const event = {
  id: '52ba92ae-ab7f-4e7d-b690-8f17759bd5a7',
  eventCode: 'CONCERT-1',
  name: 'Monsoon Jazz Night',
  venue: 'Mumbai Hall',
  category: 'concert',
  startsAtUtc: '2027-08-15T14:00:00.000Z',
  ticketPriceInr: '1250.00',
  availableSeats: 8,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};

function renderPage(): void {
  render(
    <MemoryRouter initialEntries={['/events']}>
      <EventsPage />
    </MemoryRouter>,
  );
}

describe('EventsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      isAuthenticated: false,
      isAdmin: false,
      isLoading: false,
      setUser: vi.fn(),
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it('does not show the protected bookings action to a visitor', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
    });
    renderPage();

    await screen.findByText('No upcoming events');
    expect(screen.queryByRole('link', { name: 'My bookings' })).not.toBeInTheDocument();
  });

  it('shows the bookings action to an authenticated user', async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 'user-1', email: 'user@example.test', role: 'user' },
      isAuthenticated: true,
      isAdmin: false,
      isLoading: false,
      setUser: vi.fn(),
    });
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
    });
    renderPage();

    await screen.findByText('No upcoming events');
    expect(screen.getByRole('link', { name: 'My bookings' })).toHaveAttribute('href', '/bookings');
  });

  it('loads and displays events with event details, INR price, and IST time', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: [event],
      meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Monsoon Jazz Night' })).toBeInTheDocument();
    expect(screen.getByText('Mumbai Hall')).toBeInTheDocument();
    const eventCard = screen
      .getByRole('heading', { name: 'Monsoon Jazz Night' })
      .closest('article');
    expect(within(eventCard as HTMLElement).getByText('Concert')).toBeInTheDocument();
    expect(screen.getByText('15 Aug 2027, 7:30 PM IST')).toBeInTheDocument();
    expect(screen.getByText('Limited availability')).toBeInTheDocument();
    expect(screen.getByText('₹1,250.00')).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/events?page=1&limit=12');
  });

  it('shows an empty state when the event API returns no results', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
    });
    renderPage();
    expect(await screen.findByText('No upcoming events')).toBeInTheDocument();
  });

  it('shows an error and retries a failed event request', async () => {
    vi.mocked(apiClient.get)
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce({
        data: [event],
        meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
      });
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Monsoon Jazz Night' })).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledTimes(2);
  });

  it('searches and filters through the documented search endpoint', async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: [], meta: { page: 1, limit: 12, total: 0, totalPages: 0 } })
      .mockResolvedValueOnce({
        data: [event],
        meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
      });
    renderPage();
    await screen.findByText('No upcoming events');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search events' }), {
      target: { value: 'Jazz' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Category' }), {
      target: { value: 'concert' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search events' }));

    await screen.findByRole('heading', { name: 'Monsoon Jazz Night' });
    expect(apiClient.get).toHaveBeenLastCalledWith(
      '/events/search?name=Jazz&category=concert&page=1&limit=12',
    );
  });

  it('uses documented pagination metadata to load the next result page', async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({
        data: [event],
        meta: { page: 1, limit: 12, total: 13, totalPages: 2 },
      })
      .mockResolvedValueOnce({ data: [], meta: { page: 2, limit: 12, total: 13, totalPages: 2 } });
    renderPage();
    await screen.findByRole('heading', { name: 'Monsoon Jazz Night' });
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await waitFor(() => expect(apiClient.get).toHaveBeenLastCalledWith('/events?page=2&limit=12'));
  });

  it('applies a category chip through the documented search API', async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: [], meta: { page: 1, limit: 12, total: 0, totalPages: 0 } })
      .mockResolvedValueOnce({
        data: [event],
        meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
      });
    renderPage();
    await screen.findByText('No upcoming events');
    fireEvent.click(screen.getByRole('button', { name: 'Concerts' }));
    await screen.findByRole('heading', { name: 'Monsoon Jazz Night' });
    expect(apiClient.get).toHaveBeenLastCalledWith(
      '/events/search?category=concert&page=1&limit=12',
    );
  });
});
