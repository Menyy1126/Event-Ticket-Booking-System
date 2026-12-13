import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EventDetailsPage from './EventDetailsPage';
import { apiClient } from '../lib/api-client';
import { useAuth } from '../app/providers';

vi.mock('../lib/api-client', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() },
}));
vi.mock('../app/providers', () => ({ useAuth: vi.fn() }));

const event = {
  id: '52ba92ae-ab7f-4e7d-b690-8f17759bd5a7',
  eventCode: 'JAZZ-1',
  name: 'Monsoon Jazz Night',
  venue: 'Mumbai Hall',
  category: 'concert' as const,
  startsAtUtc: '2027-08-15T14:00:00.000Z',
  ticketPriceInr: '1250.00',
  availableSeats: 8,
  createdAt: '',
  updatedAt: '',
};
function renderPage(): void {
  render(
    <MemoryRouter initialEntries={[`/events/${event.id}`]}>
      <Routes>
        <Route path="/events/:id" element={<EventDetailsPage />} />
        <Route path="/login" element={<p>Login destination</p>} />
        <Route path="/bookings" element={<p>Bookings destination</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('EventDetailsPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads event data and redirects guests to login with the event destination', async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      isAuthenticated: false,
      isAdmin: false,
      isLoading: false,
      setUser: vi.fn(),
    });
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: event });
    renderPage();
    expect(await screen.findByRole('heading', { name: event.name })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Book tickets' }));
    expect(await screen.findByText('Login destination')).toBeInTheDocument();
  });

  it('submits the selected ticket count and displays the confirmed booking', async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 'u1', email: 'u@example.test', role: 'user' },
      isAuthenticated: true,
      isAdmin: false,
      isLoading: false,
      setUser: vi.fn(),
    });
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: event })
      .mockResolvedValueOnce({ data: { ...event, availableSeats: 6 } });
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        id: 'b1',
        eventId: event.id,
        ticketCount: 2,
        totalPriceInr: '2500.00',
        status: 'confirmed',
      },
    });
    renderPage();
    fireEvent.change(await screen.findByLabelText('Number of tickets'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Book tickets' }));
    expect(await screen.findByText(/Booking confirmed/)).toBeInTheDocument();
    expect(apiClient.post).toHaveBeenCalledWith(`/events/${event.id}/book`, { tickets: 2 });
  });

  it('refreshes availability and keeps a booking conflict visible', async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 'u1', email: 'u@example.test', role: 'user' },
      isAuthenticated: true,
      isAdmin: false,
      isLoading: false,
      setUser: vi.fn(),
    });
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: event })
      .mockResolvedValueOnce({ data: { ...event, availableSeats: 0 } });
    vi.mocked(apiClient.post).mockRejectedValueOnce(
      Object.assign(new Error('Not enough seats available.'), { statusCode: 409 }),
    );
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Book tickets' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not enough seats available.');
    expect(apiClient.get).toHaveBeenCalledTimes(2);
  });

  it('updates the live ticket total with the quantity controls', async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 'u1', email: 'u@example.test', role: 'user' },
      isAuthenticated: true,
      isAdmin: false,
      isLoading: false,
      setUser: vi.fn(),
    });
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: event });
    renderPage();
    await screen.findByRole('heading', { name: event.name });
    fireEvent.click(screen.getByRole('button', { name: 'Increase tickets' }));
    expect(screen.getByLabelText('Number of tickets')).toHaveValue(2);
    expect(screen.getByText('₹2,500.00')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Decrease tickets' }));
    expect(screen.getByLabelText('Number of tickets')).toHaveValue(1);
  });
});
