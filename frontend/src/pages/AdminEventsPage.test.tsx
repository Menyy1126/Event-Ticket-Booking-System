import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminEventsPage from './AdminEventsPage';
import { apiClient } from '../lib/api-client';
import { useAuth } from '../app/providers';

vi.mock('../lib/api-client', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() },
}));
vi.mock('../app/providers', () => ({ useAuth: vi.fn() }));

const event = {
  id: 'e1',
  eventCode: 'JAZZ-1',
  name: 'Monsoon Jazz Night',
  venue: 'Mumbai Hall',
  category: 'concert' as const,
  startsAtUtc: '2027-08-15T14:00:00.000Z',
  ticketPriceInr: '1250.00',
  availableSeats: 20,
  createdAt: '',
  updatedAt: '',
};

describe('AdminEventsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 'a1', email: 'admin@example.test', role: 'admin' },
      isAuthenticated: true,
      isAdmin: true,
      isLoading: false,
      setUser: vi.fn(),
    });
  });

  it('creates an event using the documented API fields', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: [event],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: event });
    render(
      <MemoryRouter>
        <AdminEventsPage />
      </MemoryRouter>,
    );
    fireEvent.change(await screen.findByLabelText('Event code'), { target: { value: 'JAZZ-2' } });
    fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'City Jazz' } });
    fireEvent.change(screen.getByLabelText('Venue'), { target: { value: 'Mumbai Hall' } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'concert' } });
    fireEvent.change(screen.getByLabelText('Event date and time (IST)'), {
      target: { value: '2027-08-15T19:30' },
    });
    fireEvent.change(screen.getByLabelText('Ticket price (INR)'), { target: { value: '1250.00' } });
    fireEvent.change(screen.getByLabelText('Available seats'), { target: { value: '20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create event' }));
    expect(await screen.findByText('Event created successfully.')).toBeInTheDocument();
    expect(apiClient.post).toHaveBeenCalledWith(
      '/events',
      expect.objectContaining({
        eventCode: 'JAZZ-2',
        startsAtUtc: '2027-08-15T14:00:00.000Z',
        ticketPriceInr: '1250.00',
        availableSeats: 20,
      }),
    );
  });

  it('confirms event deletion and refreshes event data', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: [event],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
    vi.mocked(apiClient.del).mockResolvedValueOnce(undefined);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(
      <MemoryRouter>
        <AdminEventsPage />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Monsoon Jazz Night' }));
    expect(await screen.findByText('Event deleted successfully.')).toBeInTheDocument();
    expect(apiClient.del).toHaveBeenCalledWith('/events/e1');
  });

  it('updates the selected event with the full documented mutation payload', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: [event],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
    vi.mocked(apiClient.put).mockResolvedValueOnce({ data: { ...event, name: 'Updated Jazz' } });
    render(
      <MemoryRouter>
        <AdminEventsPage />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Monsoon Jazz Night' }));
    fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Updated Jazz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Event updated successfully.')).toBeInTheDocument();
    expect(apiClient.put).toHaveBeenCalledWith(
      '/events/e1',
      expect.objectContaining({
        name: 'Updated Jazz',
        eventCode: event.eventCode,
        availableSeats: 20,
      }),
    );
  });

  it('adds seats to an existing event and refreshes the available capacity', async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({
        data: [event],
        meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        data: [{ ...event, availableSeats: 28 }],
        meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
      });
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { ...event, availableSeats: 28 },
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(
      <MemoryRouter>
        <AdminEventsPage />
      </MemoryRouter>,
    );

    fireEvent.change(await screen.findByLabelText('Seats to add for Monsoon Jazz Night'), {
      target: { value: '8' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add seats to Monsoon Jazz Night' }));

    expect(await screen.findByText('Seats added successfully.')).toBeInTheDocument();
    expect(apiClient.post).toHaveBeenCalledWith('/events/e1/add-seats', { seats: 8 });
  });

  it('does not add seats when the administrator declines confirmation', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: [event],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(
      <MemoryRouter>
        <AdminEventsPage />
      </MemoryRouter>,
    );
    fireEvent.change(await screen.findByLabelText('Seats to add for Monsoon Jazz Night'), {
      target: { value: '8' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add seats to Monsoon Jazz Night' }));
    expect(window.confirm).toHaveBeenCalled();
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it('keeps event cards sized independently from their management controls', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: [event],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });

    render(
      <MemoryRouter>
        <AdminEventsPage />
      </MemoryRouter>,
    );

    const card = await screen.findByRole('article');
    expect(card).not.toHaveClass('h-full');
  });
});
