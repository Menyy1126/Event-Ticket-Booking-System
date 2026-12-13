import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BookingsPage from './BookingsPage';
import { apiClient } from '../lib/api-client';
import { useAuth } from '../app/providers';

vi.mock('../lib/api-client', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() },
}));
vi.mock('../app/providers', () => ({ useAuth: vi.fn() }));

const booking = {
  id: 'booking-12345678',
  userId: 'u1',
  eventId: 'e1',
  ticketCount: 2,
  unitPriceInr: '1250.00',
  totalPriceInr: '2500.00',
  status: 'confirmed' as const,
  bookedAt: '2027-01-01T00:00:00.000Z',
  cancelledAt: null,
  event: {
    id: 'e1',
    name: 'Monsoon Jazz Night',
    venue: 'Mumbai Hall',
    category: 'concert' as const,
    startsAtUtc: '2027-08-15T14:00:00.000Z',
  },
};

describe('BookingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 'u1', email: 'u@example.test', role: 'user' },
      isAuthenticated: true,
      isAdmin: false,
      isLoading: false,
      setUser: vi.fn(),
    });
  });

  it("lists the user's booking and confirms before cancelling", async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({
        data: [booking],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        data: [{ ...booking, status: 'cancelled', cancelledAt: '2027-01-02T00:00:00.000Z' }],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { ...booking, status: 'cancelled', cancelledAt: '2027-01-02T00:00:00.000Z' },
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(
      <MemoryRouter>
        <BookingsPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Monsoon Jazz Night')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel Monsoon Jazz Night' }));
    expect(await screen.findByText('Cancelled')).toBeInTheDocument();
    expect(apiClient.post).toHaveBeenCalledWith('/bookings/booking-12345678/cancel');
    expect(apiClient.get).toHaveBeenCalledTimes(2);
  });

  it('shows an empty state when no bookings exist', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
    render(
      <MemoryRouter>
        <BookingsPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('No bookings yet')).toBeInTheDocument();
  });

  it('refreshes history and keeps a cancellation conflict visible', async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({
        data: [booking],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        data: [{ ...booking, status: 'cancelled' }],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });
    vi.mocked(apiClient.post).mockRejectedValueOnce(
      Object.assign(new Error('This booking has already been cancelled.'), { statusCode: 409 }),
    );
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(
      <MemoryRouter>
        <BookingsPage />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel Monsoon Jazz Night' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This booking has already been cancelled.',
    );
    expect(await screen.findByText('Cancelled')).toBeInTheDocument();
  });

  it('filters the current booking page by cancellation status', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: [
        booking,
        {
          ...booking,
          id: 'cancelled-1',
          status: 'cancelled',
          cancelledAt: '2027-01-02T00:00:00.000Z',
        },
      ],
      meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
    });
    render(
      <MemoryRouter>
        <BookingsPage />
      </MemoryRouter>,
    );
    await screen.findAllByRole('heading', { name: 'Monsoon Jazz Night' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelled bookings' }));
    expect(screen.getByText('cancelled-1')).toBeInTheDocument();
    expect(screen.queryByText('booking-12345678')).not.toBeInTheDocument();
  });
});
